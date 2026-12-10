# Registro de cambios

Todos los cambios relevantes de **DailyFitness** se documentan en este archivo siguiendo el formato [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y versionado semántico ([SemVer](https://semver.org/lang/es/)).

## [Unreleased]

## [0.3.1] - 2026-12-10

### Añadido

- **Vista previa al compartir la demo**: etiquetas Open Graph e imagen `og.png` (1280×640).

### Corregido

- **Maqueta móvil, Nutrición**: el balance calórico de 7 días marca como hoy el viernes (fecha de la demo), no el jueves.

### Cambiado

- **README**: acceso destacado a la demo en vivo, recorrido de un minuto, capturas de la vista móvil y distinción entre el prototipo móvil y la versión conectada a la API.
- **Licencia**: a partir de este cambio, el proyecto es propietario (todos los derechos reservados). Las versiones hasta `v0.3.0` se publicaron bajo Apache-2.0.

## [0.3.0] - 2026-12-10

### Añadido

- **Maqueta móvil iPhone en web (`ShowcaseShell` por defecto en `/`)**: carcasa interactiva `390×844` con 4 escenarios Demo (`Carlos · Atleta híbrido`, `Sofía · Veto de seguridad`, `Marcos · Cambio moderado`, `Elena · Sesión no realizada`) más flujo de **Onboarding de 8 pasos** con estado local de sesión (`MockStoreContext`) y vista escritorio previa accesible en `/?legacy=1` (#135, #139).
- **Onboarding en frío de 8 pasos y calibración Día 1**: selector de enfoque, objetivo (`5K`, `10K`, `21K`, `42K`, `Hyrox`, `Salud y fitness`), modal `Modal_Fecha_Objetivo`, disponibilidad por días de la semana en círculos, acceso a gimnasio, volumen semanal cerrado y estado inicial `State_01_Calibracion_Dia1` (#136).
- **Daily Briefing inmersivo 1:1 con Penpot (`DB_01`–`DB_06b`)**: vista a pantalla completa sin barra inferior, progreso animado estilo Stories con gesto táctil de deslizado, degradados `Aurora_Top`, hipnograma de sueño, gráfica VFC, mapa muscular frontal/posterior SVG, diapositivas de nutrición `DB_06a`/`DB_06b`, invariantes de veto de seguridad y hoja cerrada `Modal_Registrar_Alternativa` con registro «Hecho contra la recomendación» (#137, #140).
- **Pestañas principales y vistas de detalle completas (`Resumen`, `Salud`, `Entreno`, `Nutrición`)**: calendario mensual `Detail_Calendario_Constancia`, detalles de sueño, VFC, FC en reposo, peso (con modal cerrado) y combustible; vista previa con barras de intervalos `Detail_Entreno_Running_Previo`, plan rodante de 4 semanas (`Tab_03d`), `Tab_03c` Progresión, catálogo `Hub_Rutinas_y_Catalogo`, historial unificado `History_Actividades_Unificado`, detalle de carrera `Detail_Sesion_Running_Rapida`, gimnasio en vivo `Tab_03b` con cambio de rutina y resumen post-sesión `Summary_Gimnasio_PostSesion` (#138, #141, #142).
- **Perfil y ajustes con pantallas de detalle iOS**: `Hub_Perfil_Ajustes` con 11 iconos semánticos y pantallas dedicadas para `Detail_Config_Entrenamiento`, `Detail_Conexiones_Salud`, `Detail_Resumen_Semanal`, `Detail_Unidades_Notificaciones` y `Detail_Privacidad_Export_Borrar` (confirmación cerrada sin texto libre, `RF-05`) (#139, #143).

## [0.2.0] - 2026-12-08

### Añadido

- **Constructor de rutinas de gimnasio (`RF-16`)**: creación, edición, borrado y precarga de rutinas con ejercicios personalizados en API y web, más actualización de diseño `PC_09` (#107, #110).
- **Niveles de atleta por disciplina**: niveles independientes de carrera y fuerza (`beginner`, `intermediate`, `experienced`) con cambios automáticos por constancia, botón de deshacer, aviso de cambio y tarjeta de primer uso (#100, #101).
- **Análisis de intervalos y GAP**: detección de intervalos basada en velocidad, marca manual reversible (`DELETE` para volver a automático), regla de día duro (series + gimnasio) y ritmo ajustado por pendiente (GAP) informativo en el detalle de carrera (#104, #106).
- **Perfil personal y peso**: registro histórico de peso corporal, objetivo energético y edición del perfil personal (#98).
- **Mapas OSM solo en Demo**: teselas raster de OpenStreetMap bajo el trazado de carreras exclusivamente en perfiles Demo; el perfil personal mantiene trazado SVG local (#99).
- **Sesiones de reloj sin valorar y Salud**: valoración post-sesión de entrenos de gimnasio importados de Garmin y rangos de color biométricos en la vista Salud (#97).
- **Récords y nombres en Historial**: detección de récords personales (PRs) y nombres generados automáticamente para cada sesión en Historial (#96).
- **Flujo de publicación y lanzamientos**: `CHANGELOG.md`, `scripts/release/changelog.py`, flujo de *GitHub Release* (`.github/workflows/release.yml`) y despliegue manual con aprobación en entorno `production` (`.github/workflows/deploy.yml`).

### Corregido

- **Coach Demo y descanso elegido**: redacción clara del descanso elegido, reparación determinista del plan antes de aplicar la plantilla y regeneración de *snapshots* Demo (#108).
- **Motor matemático**: rango de proteína, indicador de confianza de VHR, reposición post-entreno condicional y redondeo *half-up* tras la auditoría de dominio (#95).
- **Demo QA web**: ajustes en selector de perfiles, panel de evidencia, tarjeta de peso y accesibilidad en español (#94).

### Documentación

- **Gobernanza y portafolio**: licencia Apache-2.0 (`LICENSE`, `NOTICE`, metadatos SPDX), `SECURITY.md`, `CONTRIBUTING.md`, `CODEOWNERS`, `dependabot.yml`, `codeql.yml`, plantillas de *issues*, cobertura de dominio en `$GITHUB_STEP_SUMMARY` y renovación de `README.md` (#109).
- **Higiene documental y ADRs**: normalización de `docs/design/`, cabeceras de control de 4 líneas, nota de privacidad Q55 en `doc 09`, *backfill* de `ADR-004`–`ADR-010`, índice `docs/MASTER_INDEX.md` actualizado y tableros Penpot de niveles (#105, #111).
- **Economía de contexto y entorno de agentes**: lectura parcial de logs y documentación, archivo de logs históricos, lista «Para agentes» en `MASTER_INDEX.md` y PostgreSQL compartido para *workers* (#102, #103).

## [0.1.0] - 2026-12-08

### Añadido

- **Monorepo Web MVP e infraestructura base**: aplicación web (`React 19`, `Vite 8`, `TypeScript 7`, `Tailwind v4`), API (`FastAPI`, `LangGraph`, `PostgreSQL 17` + `pgvector` HNSW), CI en GitHub Actions y esquema SQL inicial con RLS (#1).
- **Motor determinista y perfiles Demo**: motor fisiológico y nutricional puro en `apps/api/app/domain/` y *seed* determinista con tres atletas Demo sintéticos (`demo-optimo`, `demo-fatiga`, `demo-doble`) (#2, #3, #66).
- **Coach IA, RAG offline y nutrición *stateless***: endpoints de dashboard (`CU-01`), corpus `knowledge/` con embeddings offline `384d` (`CU-03`), grafo LangGraph de 4 nodos con *guardrails* de salida y `eval-rag`, recalculo nutricional sin estado (`CU-05`), trazas Langfuse EU e indicador de *fallback* determinista (#5, #7, #8, #9, #14, #16, #18).
- **Sincronización Garmin y análisis de carrera**: integración local con Garmin Personal API (`RF-03`), métricas de sueño y salud, cálculo de `speed_cv` y `Pa:Hr`, rutas GPS y parciales por kilómetro (#15, #19, #35, #37, #78).
- **Gimnasio en vivo (`RF-13`)**: registro persistente de series en `PC_10`, fusión con sesiones Garmin, importación de series desde ficheros FIT, superseries y resumen post-sesión (#21, #23, #34, #40).
- **Plan estructurado de 4 semanas (`RF-14`)**: contrato ejecutable de sesión del día, plan de 4 semanas, inicio directo en gimnasio y vista calendario con detalle diario (`PC_03`, `PC_15`) (#38, #39, #42, #43, #48).
- **Interfaz Apple Light Mode (32 tokens W3C DTCG)**: vistas Resumen (`PC_01`), Salud y detalle biométrico (`PC_02`/`PC_08`), Progresión (`PC_04`), Nutrición y balance semanal (`PC_05`), *Daily Briefing* en 6 pasos (`PC_06`), Detalle de carrera (`PC_07`), Historial (`PC_11`), Perfil y estados (`PC_12`/`PC_13`) y Coach IA con panel de evidencia (`PC_14`) (#11, #25, #27, #31, #32, #33, #36, #45, #46, #47, #49).
- **Demo pública en Vercel y Neon**: modo demo sin claves BYOK ni llamadas a LLM en tiempo de petición, rol de ejecución de mínimos privilegios (`dailyfitness_app`), nivel de corredor en Perfil y despliegue en Vercel `fra1` (#30, #55, #63, #65).

### Seguridad

- **Endurecimiento de producción**: cabeceras de seguridad en API y web (`apps/web/vercel.json` con CSP), límite de cuerpo de 64 KiB (`413`), CORS restringido, ocultación de `/docs`, `/redoc` y `/openapi.json` en producción, caché CDN de 5 min con `Vary: Origin`, `tools/privacy-guard.sh`, listas blancas en `.dockerignore`/`.gcloudignore` y auditoría de seguridad (`doc 12`) (#50, #79, #91, #93).
- **Dependencias**: parches de seguridad para `cross-spawn` y `js-yaml` (#92).

### Corregido

- **Dominio, Coach y Garmin**: coherencia de datos Demo, marcado de series desde vueltas FIT, contraste de fuentes del corpus RAG, auditoría matemática del motor de dominio y correcciones de planificación y *guardrails* (`EVAL-05`, descanso prescrito, *fallback* P0, espaciado híbrido, `e1RM` de peso corporal, temporizador FIT monotónico y persistencia de `Pa:Hr`) (#51, #56, #57, #58, #59, #60, #61, #62, #64, #69, #70, #72, #76, #81, #85, #86, #88, #89).
- **Web y accesibilidad**: foco visible, enlace de salto, contraste WCAG y favicon, formato numérico y textos en español, menú plegable en móvil y limpieza de estado al cambiar de perfil (#12, #17, #20, #44, #52, #77, #83).

### Documentación

- **Pruebas y especificaciones**: suite E2E con Playwright para flujos Demo, barrido de privacidad del perfil personal, pruebas deterministas sin dependencia del reloj/zona horaria, `ADR-003`, especificación de cumplimiento UE (`doc 09`), investigación de niveles (`doc 11`) e intervalos/GAP (`doc 13`) y `README.md` con capturas de la demo (#6, #10, #13, #22, #24, #26, #29, #41, #53, #54, #67, #68, #71, #73, #74, #80, #82, #84, #87, #90).

[Unreleased]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.3.1...HEAD
[0.3.1]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.1.0-design-freeze...v0.1.0
