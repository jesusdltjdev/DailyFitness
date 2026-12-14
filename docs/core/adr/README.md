# Índice de ADR — DailyFitness

Registro de decisiones de arquitectura. Cada fila enlaza al ADR completo; la columna «Decisión» es un resumen de una línea, no sustituye al documento.

| ADR | Título | Estado | Decisión en una línea |
| :--- | :--- | :--- | :--- |
| [001](ADR-001-mobile-native-expo-supabase.md) | React Native (Expo) + MMKV + Supabase frente a PWA | Sustituido por 003 | Propuesta móvil inicial; solo referencia histórica |
| [002](ADR-002-web-mvp-react-fastapi-langgraph.md) | Web MVP desacoplado (React + FastAPI + LangGraph + Neon `pgvector`) | Aceptado | Monorepo con `apps/web`, `apps/api` pura en `app/domain/`, RAG con LangGraph y Neon; alojamiento enmendado por 004 |
| [003](ADR-003-mobile-react-native-final-app.md) | App final en React Native (Expo) sobre FastAPI | Aceptado como diseño; sin implementar | La app nativa final reutiliza la API; no se implementa en el alcance actual |
| [004](ADR-004-vercel-hobby-neon-free-hosting.md) | Vercel Hobby + Neon Free | Aceptado | Web y API como Vercel Functions en `fra1` junto a Neon; se descarta Google Cloud |
| [005](ADR-005-demo-precomputed-local-llm-snapshots.md) | Demo con *snapshots* y modelo local | Aceptado | La demo sirve prescripciones precalculadas con `qwen3.5-9b-coach`; sin LLM en peticiones de producción |
| [006](ADR-006-public-api-traffic-protection.md) | Protección de la API pública | Aceptado | Caché CDN de 5 min, 120 peticiones/60 s por IP y `/docs` oculto en producción |
| [007](ADR-007-athlete-levels-per-discipline.md) | Niveles de atleta por disciplina | Aceptado | Tres niveles independientes para carrera y fuerza, cambio automático con aviso y deshacer |
| [008](ADR-008-osm-tiles-demo-routes-only.md) | Teselas OSM solo en rutas Demo | Sustituido por 011 | Retirado con la vista de escritorio (`v0.5.0`); solo referencia histórica |
| [009](ADR-009-auto-merge-and-shared-worker-postgres.md) | Auto-merge y PostgreSQL compartido para agentes | Aceptado | `main` exige cinco *checks* y los *workers* comparten un contenedor PostgreSQL |
| [010](ADR-010-run-interval-detection-and-display-gap.md) | Intervalos y GAP informativo | Aceptado | Intervalos por vueltas FIT o velocidad con marca manual; el GAP solo se muestra |
| [011](ADR-011-maqueta-movil-conectada.md) | Maqueta móvil conectada | Aceptado | La web es la maqueta del iPhone, conectada a la API; los *endpoints* de la demo son *stateless* |
| [012](ADR-012-objetivo-fecha-y-cadencia-del-plan.md) | Objetivo, fecha de carrera y cadencia del plan | Aceptado | Objetivo cerrado, fecha opcional y plan rodante con descarga; sin texto libre |

| [013](ADR-013-proveedor-ue-version-oficial.md) | Proveedor de IA solo UE para la versión oficial | Propuesta (sin decidir) | Comparativa con fuentes; recomendación provisional Mistral; decisión abierta del propietario |

Visión de conjunto: [Recorrido de arquitectura](../00-RECORRIDO-DE-ARQUITECTURA.md).
