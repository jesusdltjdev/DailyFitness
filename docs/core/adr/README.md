# Índice de ADR — DailyFitness

Registro de decisiones de arquitectura. Cada fila enlaza al ADR completo; la columna «Decisión» es un resumen de una línea, no sustituye al documento.

| ADR | Título | Estado | Decisión en una línea |
| :--- | :--- | :--- | :--- |
| [001](ADR-001-mobile-native-expo-supabase.md) | React Native (Expo) + MMKV + Supabase frente a PWA | Sustituido por 003 | Propuesta móvil inicial; solo referencia histórica |
| [002](ADR-002-web-mvp-react-fastapi-langgraph.md) | Web MVP desacoplado (React + FastAPI + LangGraph + Neon `pgvector`) | Aceptado, enmendado por 004, 005, 011 y 013 | Monorepo con `apps/web`, `apps/api` pura en `app/domain/`, RAG con LangGraph y Neon; alojamiento enmendado por 004 |
| [003](ADR-003-mobile-react-native-final-app.md) | App final en React Native (Expo) sobre FastAPI | Aceptado como diseño; sin implementar | La app nativa final reutiliza la API; no se implementa en el alcance actual |
| [004](ADR-004-vercel-hobby-neon-free-hosting.md) | Vercel Hobby + Neon Free | Aceptado (enmendado) | Web y API como Vercel Functions en `fra1` junto a Neon; se descarta Google Cloud |
| [005](ADR-005-demo-precomputed-local-llm-snapshots.md) | Demo con *snapshots* y modelo local | Aceptado, enmendado por 013-015 | La demo sirve prescripciones precalculadas con `qwen3.5-9b-coach`: *snapshot* por defecto y respaldo; en vivo con Groq según 013-015 |
| [006](ADR-006-public-api-traffic-protection.md) | Protección de la API pública | Aceptado (enmendado) | Caché CDN de 5 min, 120 peticiones/60 s por IP en todas las rutas y `/docs` oculto en producción |
| [007](ADR-007-athlete-levels-per-discipline.md) | Niveles de atleta por disciplina | Aceptado | Tres niveles independientes para carrera y fuerza, cambio automático con aviso y deshacer |
| [008](ADR-008-osm-tiles-demo-routes-only.md) | Teselas OSM solo en rutas Demo | Sustituido por 011 | Retirado con la vista de escritorio (`v0.5.0`); solo referencia histórica |
| [009](ADR-009-auto-merge-and-shared-worker-postgres.md) | Auto-merge y PostgreSQL compartido para agentes | Aceptado | `main` exige cinco *checks* y los *workers* comparten un contenedor PostgreSQL |
| [010](ADR-010-run-interval-detection-and-display-gap.md) | Intervalos y GAP informativo | Aceptado | Intervalos por vueltas FIT o velocidad con marca manual; el GAP solo se muestra |
| [011](ADR-011-maqueta-movil-conectada.md) | Maqueta móvil conectada | Aceptado | La web es la maqueta del iPhone, conectada a la API; los *endpoints* de la demo son *stateless* |
| [012](ADR-012-objetivo-fecha-y-cadencia-del-plan.md) | Objetivo, fecha de carrera y cadencia del plan | Aceptado | Objetivo cerrado, fecha opcional y plan rodante con descarga; sin texto libre |
| [013](ADR-013-proveedor-ue-version-oficial.md) | Política del proveedor de IA: Groq en la demo, proveedor UE antes del uso real | Aceptada (política); elección de proveedor diferida | La demo usa Groq con datos inventados; antes de usuarios o datos reales se migra a un proveedor UE con DPA; el proveedor se elige en ese momento (comparativa con fuentes como referencia) |
| [014](ADR-014-presupuesto-diario-compartido-demo-en-vivo.md) | Presupuesto diario compartido de la demo en vivo | Aceptado | Contador en PostgreSQL (migración 017) por día y cliente con HMAC; el presupuesto nunca bloquea ni da 5xx |
| [015](ADR-015-gobernador-tpm-y-respaldo-con-snapshot.md) | Gobernador de tokens por minuto y respaldo con *snapshot* | Aceptado | Ventana de 60 s por instancia y códigos de motivo; toda negativa cae al *snapshot* |
| [016](ADR-016-entreno-sesiones-de-hoy-como-paginador.md) | Entreno: sesiones de hoy como paginador | Sustituido en Entreno (2026-12-16) | La decisión original (paginador en Entreno, PR #299) quedó superada: Entreno vuelve a las tarjetas de running y gimnasio por separado, sin paginador; `SessionsPager` solo sigue en la tarjeta «Entrenamiento» del Resumen (#338, #339) |
| [017](ADR-017-version-unica-del-producto.md) | Versión única del producto | Propuesta (parcialmente aplicada) | Un número en cinco archivos; falta un *check* automático |
| [018](ADR-018-monitorizacion-sintetica-de-la-demo.md) | Monitorización sintética de la demo pública | Aceptado | Humo cada 6 h con una sola petición de IA e incidencia automática |

Visión de conjunto: [Recorrido de arquitectura](../00-RECORRIDO-DE-ARQUITECTURA.md).
