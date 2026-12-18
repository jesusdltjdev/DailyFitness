# Política de seguridad

## Versiones soportadas

| Rama / versión | Soporte de seguridad |
| :--- | :--- |
| `main` (Web MVP actual) | Sí |
| Ramas de trabajo y fases no implementadas (`ADR-003` móvil) | No |

## Cómo informar de una vulnerabilidad

**No abras un *issue* público** para informar de un fallo de seguridad o privacidad.

1. Usa el [formulario privado de avisos de GitHub](https://github.com/jesusdltjdev/DailyFitness/security/advisories/new) (pestaña **Security → Advisories → Report a vulnerability** de este repositorio).
2. Si el canal privado no estuviera disponible, contacta directamente con `@jesusdltjdev` a través de su perfil de GitHub.

Incluye, en la medida de lo posible:

* Descripción del problema e impacto estimado.
* Componente afectado (`apps/web`, `apps/api`, configuración de despliegue o CI).
* Pasos mínimos para reproducirlo (sin adjuntar datos reales de salud ni credenciales).

Al tratarse de un proyecto de portafolio mantenido por una sola persona, los avisos se revisan con la mayor diligencia posible; el objetivo de primera respuesta es de 5 días laborables.

## Política de secretos y datos personales

* **Cero secretos en el repositorio:** nunca se versionan claves de API, claves BYOK, archivos `.env`, volcados de base de datos ni sesiones o exportaciones biométricas (`.fit`, `.gpx`, `.tcx`).
* **Guarda automática en CI:** cada *pull request* ejecuta [`tools/privacy-guard.sh`](tools/privacy-guard.sh) (job `privacy`), que falla ante archivos prohibidos, patrones con forma de credencial o datos personales con forma reconocible (correos, coordenadas, IBAN, teléfonos, identificadores de Garmin).
* **Demo pública aislada:** la demo desplegada solo contiene perfiles sintéticos de solo lectura protegidos por *Row Level Security* (RLS), no admite claves BYOK y excluye el perfil personal. La única llamada a un proveedor de IA es `POST /api/v1/coach/prescribe-demo`, solo si el interruptor del servidor `ENABLE_LIVE_DEMO` está activado (apagado por defecto en el código): la clave vive en el servidor, el *prompt* lleva solo cifras inventadas sin identificadores y hay presupuesto diario y respaldo al *snapshot*.

## Auditoría y documentación de seguridad

* Auditoría del despliegue público (CORS, CSP, cabeceras, límites de tamaño, caché y *firewall*): [`docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md`](docs/infra/12-DEPLOYMENT_SECURITY_AUDIT.md).
* Requisitos de privacidad y cumplimiento UE para la app final (borrador): [`docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md`](docs/core/09-FINAL_APP_PRIVACY_AND_EU_COMPLIANCE.md).

## Cadena de suministro

* Las acciones de GitHub se fijan por SHA de *commit*; las imágenes base de Docker y la imagen `pgvector` de `compose.yaml`, `scripts/dev/worker-db.compose.yaml` y del servicio de la CI, por *digest* (con la etiqueta delante y en un comentario); el CLI de Vercel de `deploy.yml` se instala en versión exacta y sin *scripts* de instalación (sin *lockfile* a propósito: en el *runner* solo se instalan dos paquetes, ambos fijados por el propio CLI; ver el comentario en `deploy.yml`). Los *workflows* usan permisos mínimos y Dependabot propone actualizaciones semanales con *cooldown* de 3 días (`npm`, `uv`, `github-actions`, `docker`, `docker-compose`).
* En `security.yml`, `pip-audit` falla ante avisos con versión corregida y ante los aceptados sin corrección cuya fecha de aceptación ha caducado (no es un *check* obligatorio del *ruleset*), y `pnpm audit` y OpenSSF Scorecard solo informan; cada *release* adjunta SBOM CycloneDX. Detalle en [`docs/infra/07-TESTING_AND_CI.md`](docs/infra/07-TESTING_AND_CI.md).

## Avisos conocidos

* **`orjson 3.13.0` (PYSEC-2026-4403 a 4406):** dependencia transitiva (`langgraph` → `langchain-core` → `langsmith`) sin versión corregida publicada todavía. Por lo que hemos comprobado, la API no pasa entradas de terceros por `orjson`:
  * Solo `langsmith` importa `orjson`, para serializar trazas, y el trazado de LangSmith está apagado por defecto: solo se activa con `LANGSMITH_TRACING` o `LANGCHAIN_TRACING_V2` a `true`, y esas variables no aparecen en el código, en `compose.yaml` ni en `.env.example`. La observabilidad opcional usa Langfuse.
  * FastAPI responde con el `json` de la biblioteca estándar (la API no usa `ORJSONResponse`) y el código de la API no importa `orjson` ni `langsmith`.
  * El *job* `pip-audit` de `security.yml` lo sigue mostrando en su resumen («aceptado sin corrección») hasta que haya una versión corregida. La aceptación caduca el 2027-03-15: a partir de esa fecha el *job* falla hasta que se revise. Cualquier aviso que sí tenga corrección lo hace fallar ya.

Licencias de terceros: [`NOTICE`](NOTICE).
