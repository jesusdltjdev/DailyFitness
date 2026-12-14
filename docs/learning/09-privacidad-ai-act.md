# 09. Privacidad y Art. 50 del Reglamento de IA

Archivos: `tools/privacy-guard.sh`, `apps/api/app/agent/coach.py` (qué se envía al LLM), `apps/api/app/agent/output_guardrails.py`, `apps/api/app/domain/safety_guardrails.py`, `apps/web/src/mobile/briefing/CoachRecommendationCard.tsx` y `apps/web/src/mobile/types.ts` (avisos), `apps/api/scripts/setup_database.py`. Análisis completo (borrador, no es asesoría legal): [doc 09](../core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md). Mapas: [ADR-008](../core/adr/ADR-008-osm-tiles-demo-routes-only.md).

## Qué hace

**Datos fuera del repositorio y de la demo**

- `tools/privacy-guard.sh` (*job* `privacy` de CI) falla si se versiona un archivo de salud o de credenciales (`.fit`, `.gpx`, `.tcx`, volcados, `.env`, tokens de Garmin…), SQL fuera de `apps/api/db/` o una cadena con forma de clave (AWS, Google, OpenAI, GitHub, URL de Neon con contraseña…).
- El perfil personal (`personal-garmin`) solo existe en local: `setup_database.py` lo quita del *seed* antes de cargarlo en Neon (`without_personal_profile`, que aborta si no lo encuentra), RLS lo oculta fuera de `APP_ENV=local` ([03](03-bd-rls-demo.md)) y los *smoke checks* esperan `404` para él ([08](08-despliegue.md)).
- Ya no se piden teselas de OpenStreetMap: la vista de escritorio que las usaba se retiró ([ADR-008](../core/adr/ADR-008-osm-tiles-demo-routes-only.md), histórico).

**Minimización hacia el LLM**

- El *prompt* lleva una lista cerrada de campos numéricos, sin nombre ni identificadores. Lo comprueban `test_prompt_is_numeric_and_identifier_free` (ni `user_id` ni `demo-` en el *prompt*) y `test_provider_receives_only_the_allowed_athlete_fields` (`tests/unit/test_coach_agent.py`). La tabla de campos está en doc 09 §3.
- Quitar el nombre **no anonimiza**: siguen siendo datos de salud (RGPD arts. 4 y 9, doc 09 §2).
- Las trazas a Langfuse solo se envían para perfiles Demo y solo con códigos de violación, no con el texto del borrador (`traced_run` en `app/api/coach.py`).

**Reglamento de IA (Art. 50) y frontera no-MDR**

- Aviso de IA visible: `AI_NOTICE` («Generado por IA · Orientación deportiva, no consejo médico», `CoachCard.tsx`) en la web de escritorio y `MOBILE_AI_NOTICE` en la maqueta móvil (`apps/web/src/mobile/types.ts`). `apps/web/src/App.test.tsx` comprueba que se muestra.
- Finalidad de bienestar y deporte, no sanitaria (Reglamento 2017/745, MDR): `output_guardrails.py` rechaza borradores con términos médicos (`MEDICAL_TERMS`: diagnóstico, enfermedad, fármaco, tratamiento…), y una anomalía biométrica grave fuerza descanso y un aviso fijo de consultar a un sanitario (`test_severe_anomaly_forces_rest`, `test_severe_anomaly_always_carries_the_referral_notice`).

## Por qué así

- El repositorio y la demo son públicos: un solo `.fit` versionado publicaría ubicación y salud. La comprobación es automática porque la disciplina humana falla.
- Art. 50 obliga a informar de que el contenido lo genera una IA (aplicable desde el 2 de agosto de 2026, doc 09 `AI-01`).
- Si la app diagnosticara o tratara, sería un producto sanitario con otra regulación. Los *guardrails* mantienen la frontera.

## Límites honestos

Doc 09 §6 y §9 listan lo pendiente: marcado legible por máquina (Art. 50.2, `AI-02`), justificar que no es alto riesgo (`AI-03`), revisar con un experto el aviso de «anomalía biométrica» (`MDR-01`, parcial). Es un borrador sin revisión legal.

## Qué se rompe si lo quitas

| Si quitas… | Falla |
| :--- | :--- |
| Una extensión de `forbidden_paths` | Nada en CI hasta que alguien versione ese archivo: por eso hay que probar el guardián ([ejercicio 10](ejercicios.md)) |
| `AI_NOTICE` de la tarjeta | `apps/web/src/App.test.tsx` |
| `MEDICAL_TERMS` | `tests/unit/test_coach_agent.py::test_output_guardrails_reject_unsafe_drafts` |
| La lista cerrada de campos | `test_provider_receives_only_the_allowed_athlete_fields` |

## Cómo probarlo

```bash
bash tools/privacy-guard.sh
cd apps/api && uv run pytest tests/unit/test_coach_agent.py -k "prompt or provider or unsafe or referral" -q
```
