from app.db.history import AthleteHistory
from app.schemas.profile import ProfileDetail
from app.services.dashboard import hr_zones


def build_profile(history: AthleteHistory) -> ProfileDetail:
    user = history.user
    return ProfileDetail(
        user_id=user.user_id,
        display_label=user.display_label,
        is_demo=user.is_demo,
        age_years=user.age_years,
        sex=user.sex,
        weight_kg=user.weight_kg,
        height_cm=user.height_cm,
        target_sleep_hours=user.target_sleep_hours,
        protein_g_per_kg=user.protein_g_per_kg,
        goal_delta_kcal=user.goal_delta_kcal,
        runner_level=user.runner_level,
        last_data_date=history.biometrics[-1].metric_date if history.biometrics else None,
        hr_zones=hr_zones(history),
    )
