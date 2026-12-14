"""Maps stored history to domain inputs: the dashboard and the coach graph context.

Day conventions: `today` is the latest recorded night. Training load covers completed
days, so today counts only once it has a rated session. Unrated sessions (no RPE yet) are
left out of every load input. All arithmetic lives in app/domain/.
"""

from dataclasses import dataclass
from datetime import date, timedelta
from statistics import fmean

from app.agent.contracts import (
    CoachContext,
    DayIntake,
    PlannedSession,
    PlannedSessionKind,
    PlanVariant,
)
from app.db.history import AthleteHistory, NutritionRow, WorkoutRow
from app.domain.athlete_level import (
    RETURN_VOLUME_FACTOR,
    AthleteProfile,
    TrainingRecord,
    athlete_profile,
)
from app.domain.fitness_score import compute_fitness_score
from app.domain.history import PlannedDay, SessionRecord, compute_plan_weeks
from app.domain.hr_zones import compute_hr_zones
from app.domain.hrv_recovery import compute_hrv_recovery
from app.domain.models import (
    FitnessScoreResult,
    GroupStrengthProgression,
    HRVMetricType,
    HRVRecoveryResult,
    HRZonesResult,
    HybridLoadResult,
    MuscleGroup,
    NutritionPlanResult,
    NutritionProfileInput,
    RunningEfficiencyInput,
    RunningEfficiencyResult,
    Sex,
    StrengthSetInput,
)
from app.domain.nutrition_engine import compute_dynamic_nutrition
from app.domain.plan_rules import (
    HARD_KINDS,
    RUN_MIN,
    light_gym_days,
    planned_run_minutes,
    recorded_day_is_hard,
)
from app.domain.running_efficiency import compute_running_efficiency
from app.domain.safety_guardrails import evaluate_safety_guardrails
from app.domain.session_targets import best_e1rm_by_exercise, recent_run_speed
from app.domain.strength_progression import compute_strength_progression
from app.domain.training_load import compute_hybrid_load
from app.domain.weekly_advance import HISTORY_WEEKS
from app.schemas.dashboard import (
    Dashboard,
    DayBalance,
    DayEntry,
    NutritionBudget,
    NutritionIntake,
    PlanWeekEntry,
    ProfileSummary,
    WorkoutEntry,
)
from app.schemas.nutrition import NutritionRecalculation

DISPLAY_DAYS = 14
# Planned days carry no clock time (DailyFitness convention): tomorrow's session counts as
# 12 h away, and the two parts of a double session as 6 h apart.
NEXT_DAY_SESSION_H = 12.0
DOUBLE_SESSION_GAP_H = 6.0


@dataclass(frozen=True)
class _Window:
    history: AthleteHistory
    today: date
    first_day: date
    load_through: date

    def days(self, start: date, end: date) -> list[date]:
        return [start + timedelta(days=i) for i in range((end - start).days + 1)]

    def sessions(self, day: date) -> list[WorkoutRow]:
        return [w for w in self.history.workouts if w.workout_date == day]

    def load(self, day: date, discipline: str | None = None) -> float:
        return sum(
            w.duration_min * w.srpe
            for w in _rated(self.sessions(day))
            if discipline in (None, w.discipline)
        )

    def nutrition(self, day: date) -> NutritionRow | None:
        return next((n for n in self.history.nutrition if n.log_date == day), None)


def _rated(workouts: list[WorkoutRow]) -> list[WorkoutRow]:
    return [w for w in workouts if w.srpe is not None]


def _window(history: AthleteHistory) -> _Window:
    today = history.biometrics[-1].metric_date
    rated = _rated(history.workouts)
    first_day = min([history.biometrics[0].metric_date, *(w.workout_date for w in rated[:1])])
    trained_today = any(w.workout_date == today for w in rated)
    load_through = today if trained_today else today - timedelta(days=1)
    return _Window(history, today, first_day, load_through)


def _hrv(window: _Window) -> HRVRecoveryResult:
    history = window.history
    nights = {b.metric_date: b for b in history.biometrics}
    days = window.days(window.first_day, window.today)
    previous_hr = [b.hr_rest_bpm for b in history.biometrics[:-1] if b.hr_rest_bpm is not None]
    metric = HRVMetricType(history.user.preferred_hrv_metric)
    return compute_hrv_recovery(
        hrv_metric_type=metric,
        # The database foreign key already forbids mixing metrics for one user.
        series_metric_types=(metric,),
        hrv_ms_history=tuple(nights[d].hrv_ms if d in nights else None for d in days),
        hr_rest_today=history.biometrics[-1].hr_rest_bpm,
        hr_rest_baseline=fmean(previous_hr) if previous_hr else None,
        sleep_hours_last_7d=tuple(
            nights[d].sleep_hours if d in nights else None for d in days[-7:]
        ),
        target_sleep_hours=history.user.target_sleep_hours,
    )


def _load(window: _Window) -> HybridLoadResult:
    days = window.days(window.first_day, window.load_through)
    latest = _rated(window.sessions(window.load_through))
    zones = {
        zone: sum((w.zone_minutes or {}).get(f"z{zone}", 0.0) for w in latest)
        for zone in (1, 2, 3, 4, 5)
    }
    yesterday = window.today - timedelta(days=1)
    last_24h = [w for w in window.history.workouts if w.workout_date >= yesterday]
    leg_days = {s.workout_date for s in window.history.strength_sets if s.primary_group == "pierna"}
    return compute_hybrid_load(
        daily_systemic_loads=tuple(window.load(day) for day in days),
        today_zone_minutes=zones,
        today_running_srpe=window.load(window.load_through, "running"),
        today_strength_srpe=window.load(window.load_through, "strength"),
        strength_loads_last_7d=tuple(window.load(day, "strength") for day in days[-7:]),
        has_leg_strength_24h=any(day >= yesterday for day in leg_days),
        has_high_or_long_run_24h=any(
            w.discipline == "running"
            and (
                w.duration_min > 60
                or (w.zone_minutes or {}).get("z4", 0) + (w.zone_minutes or {}).get("z5", 0) > 0
            )
            for w in last_24h
        ),
    )


def _plan(
    window: _Window,
    *,
    kcal_workout: float,
    fueling: str,
    run_minutes: float,
    bank: float,
    hours_to_next_session: float | None = None,
) -> NutritionPlanResult:
    user = window.history.user
    return compute_dynamic_nutrition(
        NutritionProfileInput(
            age_years=user.age_years,
            sex=Sex(user.sex),
            weight_kg=user.weight_kg,
            height_cm=user.height_cm,
            ffm_kg=user.ffm_kg,
            neat_factor=user.neat_factor,
            goal_delta_kcal=user.goal_delta_kcal,
            protein_g_per_kg=user.protein_g_per_kg,
            kcal_workout=kcal_workout,
            weekly_bank_net_kcal=bank,
            # Days left in the Monday-Sunday week after today.
            remaining_days_in_week=6 - window.today.weekday(),
            day_fueling_profile=fueling,
            planned_run_duration_min=run_minutes,
            hours_to_next_session=hours_to_next_session,
        )
    )


def _week_balance(window: _Window) -> list[tuple[date, float]]:
    base = _plan(window, kcal_workout=0, fueling="rest", run_minutes=0, bank=0).kcal_base_goal
    monday = window.today - timedelta(days=window.today.weekday())
    return [
        (
            log.log_date,
            log.intake_kcal
            - base
            - sum(w.estimated_kcal or 0.0 for w in window.sessions(log.log_date)),
        )
        for log in window.history.nutrition
        if monday <= log.log_date < window.today
    ]


@dataclass(frozen=True)
class _PlannedDay:
    kind: PlannedSessionKind
    run_minutes: float
    workout_kcal: float
    fueling: str


def _planned_day(window: _Window) -> _PlannedDay | None:
    """Today's planned session: the 4-week plan first (RF-14), then the nutrition log."""
    plan = next((d for d in window.history.plan_days if d.plan_date == window.today), None)
    if plan is not None:
        return _PlannedDay(
            plan.session_kind,
            plan.run_duration_min,
            plan.planned_workout_kcal,
            plan.fueling_profile,
        )
    log = window.nutrition(window.today)
    if log is None:
        return None
    return _PlannedDay(
        log.planned_session_kind,
        log.planned_run_duration_min,
        log.planned_workout_kcal,
        log.planned_day_fueling_profile,
    )


def _hours_to_next_session(window: _Window, today: _PlannedDay) -> float | None:
    """Time to the next training after today's first one, from the stored plan."""
    if today.kind == "double_run_strength":
        return DOUBLE_SESSION_GAP_H
    tomorrow = window.today + timedelta(days=1)
    trains_tomorrow = any(
        d.plan_date == tomorrow and d.session_kind not in ("rest", "mobility")
        for d in window.history.plan_days
    )
    return NEXT_DAY_SESSION_H if trains_tomorrow else None


def _budget(window: _Window) -> NutritionBudget:
    week = _week_balance(window)
    bank = -sum(balance for _, balance in week)
    rest = _plan(window, kcal_workout=0, fueling="rest", run_minutes=0, bank=bank)
    day = _planned_day(window)
    planned = (
        rest
        if day is None
        else _plan(
            window,
            kcal_workout=day.workout_kcal,
            fueling=day.fueling,
            run_minutes=day.run_minutes,
            bank=bank,
            hours_to_next_session=_hours_to_next_session(window, day),
        )
    )
    return NutritionBudget(
        planned=planned,
        rest=rest,
        weekly_bank_net_kcal=round(bank, 1),
        week_balance=[DayBalance(date=day, balance_kcal=round(kcal, 1)) for day, kcal in week],
    )


def recalculate_nutrition(
    history: AthleteHistory, plan_variant: PlanVariant
) -> NutritionRecalculation:
    """CU-05: total rest drops the training fuel. `history` needs at least one night."""
    window = _window(history)
    budget = _budget(window)
    return NutritionRecalculation(
        as_of=window.today,
        plan_variant=plan_variant,
        nutrition=budget.rest if plan_variant == "total_rest" else budget.planned,
    )


def _efficiency_of(run: WorkoutRow) -> RunningEfficiencyResult:
    return compute_running_efficiency(
        RunningEfficiencyInput(
            duration_min=run.duration_min,
            distance_m=run.distance_m,
            hr_avg=run.hr_avg_bpm,
            is_interval=run.is_interval,
            primary_zone=run.primary_zone,
            speed_cv=run.speed_cv,
            **(run.half_splits or {}),
        )
    )


def _running_efficiency(window: _Window) -> RunningEfficiencyResult | None:
    runs = [w for w in window.history.workouts if w.discipline == "running" and w.half_splits]
    if not runs:
        return None
    evaluated = [_efficiency_of(run) for run in runs]
    steady = [eff for eff in evaluated if eff.pa_hr_status != "not_applicable"]
    return steady[-1] if steady else evaluated[-1]


def _strength_sets(window: _Window, start: date, end: date) -> tuple[StrengthSetInput, ...]:
    return tuple(
        StrengthSetInput(
            exercise_id=s.exercise_id,
            primary_group=MuscleGroup(s.primary_group),
            secondary_groups=tuple(MuscleGroup(group) for group in s.secondary_groups),
            weight_kg=s.weight_kg,
            reps=s.reps,
            load_convention=s.load_convention,
            is_bilateral_pair=s.is_bilateral_pair,
            is_warmup=s.is_warmup,
        )
        for s in window.history.strength_sets
        if start <= s.workout_date < end
    )


def _strength(window: _Window) -> list[GroupStrengthProgression]:
    """Compares the last 7 days against the 7 before them."""
    current_start = window.today - timedelta(days=6)
    baseline_start = current_start - timedelta(days=7)
    progression = compute_strength_progression(
        baseline_sets=_strength_sets(window, baseline_start, current_start),
        current_sets=_strength_sets(window, current_start, window.today + timedelta(days=1)),
    )
    return list(progression.values())


def _e1rm(window: _Window) -> dict[str, float]:
    """Best e1RM per exercise over the whole lookback window."""
    return best_e1rm_by_exercise(
        _strength_sets(window, window.first_day, window.today + timedelta(days=1))
    )


def _run_speed(history: AthleteHistory) -> float | None:
    runs = [w for w in history.workouts if w.discipline == "running" and w.distance_m]
    return recent_run_speed(
        tuple(w.distance_m or 0.0 for w in runs), tuple(w.duration_min for w in runs)
    )


def _fitness(
    window: _Window, hrv: HRVRecoveryResult, load: HybridLoadResult, target: NutritionPlanResult
) -> FitnessScoreResult:
    night = window.history.biometrics[-1]
    intake = window.nutrition(window.today)
    rated = _rated(window.history.workouts)
    last = rated[-1] if rated else None
    return compute_fitness_score(
        sleep_hours=night.sleep_hours,
        target_sleep_hours=window.history.user.target_sleep_hours,
        hrv_z_score_today=hrv.z_score_today,
        actual_kcal=intake.intake_kcal if intake else None,
        target_kcal=target.kcal_today,
        actual_protein_g=intake.protein_g if intake else None,
        target_protein_g=target.protein_g,
        acwr=load.acwr,
        session_adherence_pct=last.session_adherence_pct if last else None,
    )


def _day(window: _Window, day: date) -> DayEntry:
    night = next((b for b in window.history.biometrics if b.metric_date == day), None)
    log = window.nutrition(day)
    return DayEntry(
        date=day,
        sleep_hours=night.sleep_hours if night else None,
        sleep_efficiency_pct=night.sleep_efficiency_pct if night else None,
        hrv_ms=night.hrv_ms if night else None,
        hr_rest_bpm=night.hr_rest_bpm if night else None,
        source_device=night.source_device if night else None,
        training_load_au=window.load(day),
        nutrition=NutritionIntake(
            intake_kcal=log.intake_kcal,
            protein_g=log.protein_g,
            carbs_g=log.carbs_g,
            fat_g=log.fat_g,
        )
        if log
        else None,
    )


def _weekly_history(history: AthleteHistory, as_of: date) -> list[PlanWeekEntry]:
    weeks = compute_plan_weeks(
        planned=tuple(
            PlannedDay(row.log_date, row.planned_session_kind) for row in history.planned_kinds
        ),
        sessions=tuple(
            SessionRecord(a.workout_date, a.discipline, a.duration_min, a.srpe)
            for a in history.activity
        ),
        as_of=as_of,
        max_weeks=HISTORY_WEEKS,
    )
    return [
        PlanWeekEntry(
            week_start=week.start,
            week_end=week.end,
            sessions_planned=week.sessions_planned,
            sessions_done=week.sessions_done,
            sessions_missed=week.sessions_missed,
            training_load_au=week.training_load_au,
        )
        for week in weeks
    ]


def _workout(row: WorkoutRow) -> WorkoutEntry:
    return WorkoutEntry(
        date=row.workout_date,
        discipline=row.discipline,
        duration_min=row.duration_min,
        srpe=row.srpe,
        post_session_rating=row.post_session_rating,
        estimated_kcal=row.estimated_kcal,
        distance_m=row.distance_m,
        hr_avg_bpm=row.hr_avg_bpm,
        primary_zone=row.primary_zone,
        zone_minutes=row.zone_minutes,
        source_device=row.source_device,
    )


@dataclass(frozen=True)
class _Recent:
    """Guardrail inputs read straight from the latest rows."""

    sleep_hours_today: float | None
    sleep_3d_avg: float | None
    last_session_rpe: int | None
    post_session_rating: int | None


def _recent(history: AthleteHistory) -> _Recent:
    rated = _rated(history.workouts)
    last = rated[-1] if rated else None
    sleeps = [b.sleep_hours for b in history.biometrics[-3:] if b.sleep_hours is not None]
    return _Recent(
        sleep_hours_today=history.biometrics[-1].sleep_hours,
        sleep_3d_avg=fmean(sleeps) if sleeps else None,
        last_session_rpe=last.srpe if last else None,
        post_session_rating=last.post_session_rating if last else None,
    )


def athlete_of(history: AthleteHistory, as_of: date) -> AthleteProfile:
    """Levels, return mode and recent runs from the 156-week activity window."""
    records = [
        TrainingRecord(a.workout_date, a.discipline, a.duration_min) for a in history.activity
    ]
    user = history.user
    return athlete_profile(user.runner_level, user.strength_level, records, as_of)


def _was_hard(workouts: list[WorkoutRow], day: date) -> bool:
    sessions = [w for w in workouts if w.workout_date == day]
    runs = [w for w in sessions if w.discipline == "running"]
    return recorded_day_is_hard(
        run_minutes=sum(w.duration_min for w in runs),
        has_strength=any(w.discipline == "strength" for w in sessions),
        has_interval_run=any(w.is_interval for w in runs),
    )


def _today_session(
    day: _PlannedDay | None,
    athlete: AthleteProfile,
    as_of: date,
    *,
    after_hard_day: bool = False,
    light_gym: bool = False,
) -> PlannedSession:
    """Today's planned session for the athlete's levels. A hard run day becomes an easy run
    after a recorded hard day, and a short one in return mode after a break
    (docs/core/11-ATHLETE_LEVELS_RESEARCH.md); `light_gym` serves a gym day as the light
    upper-body session (ADR-012)."""
    profile = athlete.session(as_of, athlete.max_run_min(as_of))
    if day is None:
        return PlannedSession("rest", profile=profile)
    returning = athlete.running_return_on(as_of)
    if (returning or after_hard_day) and day.kind in HARD_KINDS:
        factor = RETURN_VOLUME_FACTOR if returning else 1.0
        easy = planned_run_minutes(RUN_MIN[athlete.running]["easy_run"], factor)
        minutes = min(day.run_minutes, easy) if day.run_minutes > 0 else easy
        return PlannedSession("easy_run", minutes, profile)
    upper_body = light_gym and day.kind == "strength"
    return PlannedSession(day.kind, day.run_minutes, profile, upper_body=upper_body)


def _light_gym_today(window: _Window, today_kind: str, *, after_hard_day: bool) -> bool:
    """`light_gym_days` over the stored plan up to tomorrow, with today's kind and yesterday's
    hardness, recorded or planned."""
    planned = {d.plan_date: d.session_kind for d in window.history.plan_days}
    first = min([*planned, window.today])
    dates = [first + timedelta(days=i) for i in range((window.today - first).days + 2)]
    kinds = [today_kind if d == window.today else planned.get(d, "rest") for d in dates]
    yesterday = window.today - timedelta(days=1)
    hard = [
        kind in HARD_KINDS or (after_hard_day and d == yesterday)
        for d, kind in zip(dates, kinds, strict=True)
    ]
    return len(dates) - 2 in light_gym_days(kinds, hard)


def build_coach_context(history: AthleteHistory, plan_variant: PlanVariant) -> CoachContext:
    """Numeric, identifier-free input of the coach graph. Same day conventions as above."""
    window = _window(history)
    hrv, load, budget = _hrv(window), _load(window), _budget(window)
    log = window.nutrition(window.today)
    athlete = athlete_of(history, window.today)
    recent = _recent(history)
    today = _planned_day(window)
    after_hard_day = _was_hard(history.workouts, window.today - timedelta(days=1))
    light_gym = today is not None and _light_gym_today(
        window, today.kind, after_hard_day=after_hard_day
    )
    return CoachContext(
        as_of=window.today,
        plan_variant=plan_variant,
        planned=_today_session(
            today, athlete, window.today, after_hard_day=after_hard_day, light_gym=light_gym
        ),
        weight_kg=history.user.weight_kg,
        history_days=len(history.biometrics),
        hrv=hrv,
        load=load,
        running_eff=_running_efficiency(window),
        nutrition_planned=budget.planned,
        nutrition_rest=budget.rest,
        fitness_score=_fitness(window, hrv, load, budget.planned).fitness_score,
        sleep_hours_today=recent.sleep_hours_today,
        sleep_3d_avg=recent.sleep_3d_avg,
        last_session_rpe=recent.last_session_rpe,
        post_session_rating=recent.post_session_rating,
        hr_zones=hr_zones(history),
        intake_today=DayIntake(log.intake_kcal, log.protein_g, log.carbs_g, log.fat_g)
        if log
        else None,
        strength=tuple(_strength(window)),
        e1rm_kg=_e1rm(window),
        run_speed_m_per_min=_run_speed(history),
        athlete=athlete,
    )


def hr_zones(history: AthleteHistory) -> HRZonesResult:
    """Karvonen with the last 7 nights of resting HR, else the profile's; else %HRmax."""
    user = history.user
    recent_hr = [b.hr_rest_bpm for b in history.biometrics[-7:] if b.hr_rest_bpm is not None]
    return compute_hr_zones(
        age_years=user.age_years,
        sex=Sex(user.sex),
        hr_max=user.hr_max,
        hr_rest_7d_mean=fmean(recent_hr) if recent_hr else user.hr_rest,
    )


def build_dashboard(history: AthleteHistory) -> Dashboard:
    """`history` must hold at least one night of biometrics."""
    window = _window(history)
    user = history.user
    hrv, load, budget = _hrv(window), _load(window), _budget(window)
    efficiency = _running_efficiency(window)
    recent = _recent(history)
    safety = evaluate_safety_guardrails(
        history_days=len(history.biometrics),
        hrv=hrv,
        load=load,
        running_eff=efficiency,
        nutrition=budget.planned,
        sleep_hours_today=recent.sleep_hours_today,
        sleep_3d_avg=recent.sleep_3d_avg,
        last_session_rpe=recent.last_session_rpe,
        post_session_rating=recent.post_session_rating,
        runner_level=user.runner_level,
    )
    shown_from = max(window.first_day, window.today - timedelta(days=DISPLAY_DAYS - 1))
    return Dashboard(
        profile=ProfileSummary(
            user_id=user.user_id, display_label=user.display_label, is_demo=user.is_demo
        ),
        as_of=window.today,
        load_through=window.load_through,
        days=[_day(window, day) for day in window.days(shown_from, window.today)],
        workouts=[_workout(w) for w in history.workouts if w.workout_date >= shown_from],
        fitness=_fitness(window, hrv, load, budget.planned),
        hrv=hrv,
        load=load,
        safety=safety,
        nutrition=budget,
        hr_zones=hr_zones(history),
        running_efficiency=efficiency,
        strength=_strength(window),
        weekly_history=_weekly_history(history, window.today),
    )


def hrv_recovery(history: AthleteHistory) -> HRVRecoveryResult:
    """`history` must hold at least one night of biometrics."""
    return _hrv(_window(history))
