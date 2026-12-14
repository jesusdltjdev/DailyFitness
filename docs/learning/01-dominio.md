# 01. Motor de dominio puro

Carpeta: `apps/api/app/domain/`. Especificación completa: [doc 02b, motor matemático](../core/02-DOMAIN_MATH_ENGINE.md). Decisión de arquitectura: [ADR-002](../core/adr/ADR-002-web-mvp-react-fastapi-langgraph.md).

## Qué hace

Toma números (biometría, cargas, respuestas cerradas del usuario) y devuelve decisiones deterministas: zonas, carga, límite de seguridad del día, plan, nutrición. Los módulos clave:

| Módulo | Qué calcula |
| :--- | :--- |
| `training_load.py` | Carga cardio (TRIMP de Edwards), carga sistémica (sRPE de Foster), monotonía y ACWR con EWMA (λ agudo 2/(7+1), crónico 2/(28+1)) |
| `hrv_recovery.py` | HRV log-transformada frente a la línea base personal, deriva de la FC en reposo y deuda de sueño |
| `hr_zones.py` | Zonas Z1-Z5 por Karvonen (%FCR) con Tanaka/Gulati y %FCmáx de reserva |
| `safety_guardrails.py` | *Flags* de seguridad previos al LLM; si saltan varios, gana el límite más restrictivo (`LIMITS`, `P0_FLAGS`) |
| `nutrition_engine.py` | Presupuesto Mifflin-St Jeor, banco semanal acotado, suelo RED-S y combustible planificado |
| `periodization.py` | Bloques de 4 semanas (3 de carga + 1 de descarga, factores 1.0/1.05/1.1/0.7) contados hacia atrás desde la carrera |
| `cold_start_plan.py` | Plan inicial (CU-07): 4 semanas de esquema + 7 días detallados |
| `weekly_advance.py`, `replacement.py`, `daily_decision.py` | Avance semanal (CU-08), recolocar una sesión perdida (CU-10), aceptar o rechazar el día (CU-09) |
| `athlete_level.py` | Nivel por disciplina, que cambia solo por constancia ([ADR-007](../core/adr/ADR-007-athlete-levels-per-discipline.md)) |
| `models.py`, `numeric.py` | Tipos compartidos, `DomainValidationError`, redondeo *half-up* y validación de rangos |

## Por qué así

- **Testable sin infraestructura**: más de mil tests unitarios corren en segundos sin red ni base de datos (`uv run pytest tests/unit -q`).
- **Seguridad antes del LLM**: el límite del día lo decide `safety_guardrails.py`, no un modelo. El LLM solo redacta dentro de ese límite (ver [05](05-coach-local-vs-nube.md)).
- **Determinismo**: la misma entrada da la misma salida; eso permite *snapshots* reproducibles y *endpoints* cacheables.
- **Reutilizable**: la futura app nativa usaría la misma API ([ADR-003](../core/adr/ADR-003-mobile-react-native-final-app.md)).

## Qué se rompe si lo quitas

- Si el dominio importara FastAPI, SQL o un LLM, ya no se podría probar aislado y la seguridad dependería de la infraestructura. Lo impide `tests/unit/domain/test_guardrails_and_purity.py::test_domain_imports_only_pure_modules`, que recorre el AST de cada módulo y solo admite la lista `ALLOWED_IMPORTS` (librería estándar acotada y `app`; ojo: admite todo `app`, no solo `app.domain`).
- Sin `safety_guardrails.py`, un día con HRV crítica podría recibir series en Z4-Z5. Lo vigila `test_each_veto_trigger_alone_caps_at_z1`.
- Sin la validación de `numeric.py`, una carga negativa daría un ACWR absurdo (`test_load_and_recovery.py::test_negative_load_is_rejected`). En la API, `DomainValidationError` se convierte en `422 INVALID_PROFILE_DATA` (`app/main.py`, `invalid_domain_input`).

## Cómo probarlo

```bash
cd apps/api
uv run pytest tests/unit/domain -q
uv run pytest --cov=app/domain --cov-fail-under=90   # umbral de la DoD y de CI
```

Constructores de datos de prueba: `tests/unit/domain/builders.py`.
