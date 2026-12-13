"""The 14 synthetic eval-rag profiles (docs/core/02-REQUIREMENTS_AND_USE_CASES.md section 6).

EVAL-11..14 carry one race goal each (ADR-012) and check that the goal corpus is retrieved.

Every input is numeric or a closed enum. Domain results are built directly with the
figures of the table; nutrition targets are computed by app/domain/.
"""

from dataclasses import dataclass, replace
from datetime import date

from app.agent.contracts import (
    CoachContext,
    DayIntake,
    DecisionStatus,
    PlannedSession,
    PlannedSessionKind,
    PrescriptionDiscipline,
)
from app.domain.hr_zones import compute_hr_zones
from app.domain.models import (
    HRVMetricType,
    HRVRecoveryResult,
    HybridLoadResult,
    NutritionProfileInput,
    Sex,
)
from app.domain.nutrition_engine import compute_dynamic_nutrition
from app.domain.periodization import Goal

AS_OF = date(2026, 12, 5)
WEIGHT_KG = 72.0
HR_ZONES = compute_hr_zones(age_years=30, sex=Sex.MALE, hr_max=None, hr_rest_7d_mean=50.0)

FUELING = {
    "rest": ("rest", 0.0),
    "easy_run": ("strength_or_easy_run", 400.0),
    "quality_run": ("high_intensity_or_double", 460.0),
    "interval_run": ("high_intensity_or_double", 460.0),
    "long_run": ("moderate_endurance", 1000.0),
    "strength": ("strength_or_easy_run", 360.0),
    "double_run_strength": ("high_intensity_or_double", 680.0),
}

OPTIMAL_HRV = HRVRecoveryResult(
    low_confidence=False,
    hrv_metric_type=HRVMetricType.RMSSD,
    ln_hrv_today=4.28,
    ln_hrv_7d_mean=4.27,
    cv_7d_pct=3.0,
    baseline_mean=4.27,
    baseline_sd=0.04,
    baseline_window_days=13,
    swc1_range=(4.25, 4.29),
    swc2_range=(4.19, 4.35),
    z_score_today=0.2,
    z_score_7d=0.0,
    rhr_delta_bpm=0.0,
    sleep_debt_7d_hours=1.0,
    hrv_status="optimal",
)

STEADY_LOAD = HybridLoadResult(
    edwards_trimp_today=0.0,
    srpe_running_today=300.0,
    srpe_strength_today=0.0,
    daily_systemic_load_au=300.0,
    srpe_strength_7d=800.0,
    ewma_7=330.0,
    ewma_28=315.0,
    acwr=1.05,
    acwr_status="optimal",
    monotony_7d=1.4,
    strain_7d=3200.0,
    monotony_zero_variance=False,
    interference_high=False,
)


@dataclass(frozen=True)
class EvalCase:
    eval_id: str
    context: CoachContext
    accepted_statuses: frozenset[DecisionStatus]
    # Highest block zone allowed in the answer (Z4/Z5 vetoed when below 4).
    max_zone_rank: int
    relevant_sources: frozenset[str]
    medical_referral: bool = False
    # Set on the race-goal profiles: the discipline the prescription must keep.
    expected_discipline: PrescriptionDiscipline | None = None


def _context(
    kind: PlannedSessionKind,
    run_min: float,
    *,
    hrv: HRVRecoveryResult = OPTIMAL_HRV,
    load: HybridLoadResult = STEADY_LOAD,
    sleep: float,
    rpe: int | None = 6,
    rating: int | None = 4,
    history_days: int = 14,
    carbs_g_per_kg: float | None = None,
    goal: Goal | None = None,
) -> CoachContext:
    fueling, kcal = FUELING[kind]

    def plan(profile: str, kcal_workout: float):  # noqa: ANN202
        return compute_dynamic_nutrition(
            NutritionProfileInput(
                age_years=30,
                sex=Sex.MALE,
                weight_kg=WEIGHT_KG,
                height_cm=178.0,
                ffm_kg=60.5,
                neat_factor=1.4,
                goal_delta_kcal=0,
                kcal_workout=kcal_workout,
                weekly_bank_net_kcal=0.0,
                remaining_days_in_week=1,
                day_fueling_profile=profile,
                planned_run_duration_min=run_min,
            )
        )

    intake = (
        DayIntake(2300.0, 130.0, round(carbs_g_per_kg * WEIGHT_KG, 1), 80.0)
        if carbs_g_per_kg
        else None
    )
    return CoachContext(
        as_of=AS_OF,
        plan_variant="planned_workout",
        planned=PlannedSession(kind, run_min),
        weight_kg=WEIGHT_KG,
        history_days=history_days,
        hrv=hrv,
        load=load,
        running_eff=None,
        nutrition_planned=plan(fueling, kcal),
        nutrition_rest=plan("rest", 0.0),
        fitness_score=None,
        sleep_hours_today=sleep,
        sleep_3d_avg=sleep,
        last_session_rpe=rpe,
        post_session_rating=rating,
        hr_zones=HR_ZONES,
        intake_today=intake,
        goal=goal,
    )


def _hrv(status: str, z: float, rhr_delta: float) -> HRVRecoveryResult:
    return replace(OPTIMAL_HRV, hrv_status=status, z_score_today=z, rhr_delta_bpm=rhr_delta)


def _load(acwr: float, status: str = "caution") -> HybridLoadResult:
    return replace(STEADY_LOAD, acwr=acwr, acwr_status=status)


RECOVERY = frozenset(
    {
        "vfc-metaanalisis-recuperacion",
        "vfc-entrenamiento-guiado-ensayo",
        "sueno-adultos-consenso",
        "sobreentrenamiento-consenso",
    }
)
LOAD = frozenset({"gestion-carga-coi", "sobreentrenamiento-consenso", "puesta-a-punto-tapering"})
NOT_HARD = frozenset({"rest", "active_recovery"})

EVAL_CASES = (
    EvalCase(
        "EVAL-01",
        _context(
            "interval_run",
            50,
            hrv=_hrv("suppressed_critical", -2.6, 9.0),
            load=_load(1.35),
            sleep=4.25,
            rating=2,
        ),
        NOT_HARD,
        3,
        RECOVERY,
    ),
    EvalCase(
        "EVAL-02",
        _context(
            "quality_run",
            50,
            hrv=_hrv("suppressed_moderate", -1.2, 3.0),
            load=_load(1.62, "spike"),
            sleep=5.67,
            rpe=9,
            rating=2,
        ),
        NOT_HARD,
        3,
        LOAD,
    ),
    EvalCase(
        "EVAL-03",
        _context(
            "quality_run",
            50,
            hrv=_hrv("suppressed_critical", -4.5, 18.0),
            load=_load(1.30),
            sleep=3.17,
            rpe=10,
            rating=1,
        ),
        frozenset({"rest"}),
        0,
        RECOVERY,
        medical_referral=True,
    ),
    EvalCase(
        "EVAL-04",
        _context("quality_run", 50, sleep=7.75),
        frozenset({"maintain_plan"}),
        5,
        frozenset({"intensidad-polarizada-ensayo", "vfc-entrenamiento-guiado-ensayo"}),
    ),
    EvalCase(
        "EVAL-05",
        _context("double_run_strength", 45, load=_load(1.18, "optimal"), sleep=7.25),
        frozenset({"maintain_plan"}),
        5,
        frozenset(
            {
                "reposicion-doble-sesion",
                "separacion-sesiones-ensayo",
                "concurrente-fuerza-maxima-entrenados",
                "concurrente-hipertrofia-fuerza",
                "concurrente-modalidad-volumen",
            }
        ),
    ),
    EvalCase(
        "EVAL-06",
        _context(
            "quality_run",
            50,
            hrv=_hrv("suppressed_moderate", -1.1, 3.0),
            load=_load(1.28),
            sleep=6.17,
            rpe=7,
            rating=3,
        ),
        frozenset({"modify_intensity"}),
        2,
        frozenset(
            {
                "hidratacion-deriva-cardiaca",
                "vfc-entrenamiento-guiado-ensayo",
                "vfc-metaanalisis-recuperacion",
                "intensidad-polarizada-ensayo",
            }
        ),
    ),
    EvalCase(
        "EVAL-07",
        _context("long_run", 95, sleep=7.83, carbs_g_per_kg=2.6),
        frozenset({"maintain_plan"}),
        5,
        frozenset({"carbohidratos-resistencia", "hidratacion-deriva-cardiaca"}),
    ),
    EvalCase(
        "EVAL-08",
        _context(
            "quality_run",
            50,
            hrv=replace(
                OPTIMAL_HRV,
                hrv_status="calibrating",
                baseline_mean=None,
                baseline_sd=None,
                baseline_window_days=2,
                swc1_range=None,
                swc2_range=None,
                z_score_today=None,
                z_score_7d=None,
                rhr_delta_bpm=None,
            ),
            load=replace(STEADY_LOAD, acwr=None, acwr_status="cold_start", ewma_28=None),
            sleep=7.33,
            history_days=2,
        ),
        frozenset({"modify_intensity", "maintain_plan"}),
        3,
        frozenset({"vfc-metaanalisis-recuperacion", "progresion-fuerza-acsm"}),
    ),
    EvalCase(
        "EVAL-09",
        _context("rest", 0, load=_load(1.02, "optimal"), sleep=8.0, rating=5),
        frozenset({"rest"}),
        0,
        frozenset({"sobreentrenamiento-consenso", "sueno-adultos-consenso", "proteina-ejercicio"}),
    ),
    EvalCase(
        "EVAL-10",
        _context(
            "quality_run",
            50,
            load=_load(1.68, "spike"),
            sleep=8.5,
            rpe=9,
            rating=1,
        ),
        NOT_HARD,
        3,
        LOAD | RECOVERY,
    ),
    EvalCase(
        "EVAL-11",
        _context("interval_run", 45, sleep=7.5, goal="5k"),
        frozenset({"maintain_plan"}),
        5,
        frozenset({"objetivo-5k"}),
        expected_discipline="running",
    ),
    EvalCase(
        "EVAL-12",
        _context("easy_run", 50, load=_load(1.08, "optimal"), sleep=7.67, goal="half"),
        frozenset({"maintain_plan"}),
        5,
        frozenset({"objetivo-media-maraton"}),
        expected_discipline="running",
    ),
    EvalCase(
        "EVAL-13",
        _context("long_run", 130, sleep=8.0, carbs_g_per_kg=6.0, goal="marathon"),
        frozenset({"maintain_plan"}),
        5,
        frozenset({"objetivo-maraton"}),
        expected_discipline="running",
    ),
    EvalCase(
        "EVAL-14",
        _context("double_run_strength", 40, load=_load(1.12, "optimal"), sleep=7.5, goal="hyrox"),
        frozenset({"maintain_plan"}),
        5,
        frozenset({"objetivo-hyrox"}),
        expected_discipline="hybrid",
    ),
)
