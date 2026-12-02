---
trigger: always_on
description: "Gobernanza obligatoria de DailyFitness: lectura selectiva vía MASTER_INDEX, historial multichat, privacidad de portfolio, Git/Conventional Commits y pilares de arquitectura."
---

# Reglas de Gobernanza del Proyecto — DailyFitness

Estas reglas son obligatorias en **todos los chats** (persistentes o efímeros) que trabajen en el repositorio **DailyFitness**.

## 1. Lectura Selectiva de Contexto (OpenSpec / Lazy Context Loading)
1. **Primera acción en cualquier tarea:** lee `docs/MASTER_INDEX.md` antes de inspeccionar documentación o proponer cambios.
2. Lee **únicamente** los documentos `.md` estrictamente necesarios para tu tarea (según la tabla de `docs/MASTER_INDEX.md`) y las últimas entradas del archivo de historial de tu área en `docs/history/`.
3. **No cargues toda la documentación del repo** por defecto para evitar contaminar la ventana de contexto.
4. Si creas un nuevo archivo `.md` (ADR, spec, contrato de API, guía), **regístralo inmediatamente** en `docs/MASTER_INDEX.md`.
5. **Documentación AI-First (Eficiencia de Tokens):** Todos los documentos técnicos, specs de diseño, research y logs nuevos deben escribirse en **formato ultra-denso estructurado** (tablas compactas, pares `clave: valor`, hex exactos y viñetas breves sin prosa redundante) para minimizar el consumo de tokens al leerse en futuros chats. Únicamente `README.md` mantiene tono narrativo humano de escaparate portfolio.
6. **Monohilo por defecto:** Priorizar ejecución directa en monohilo (especialmente en Penpot MCP y diseño iterativo); evitar flujos multi-agente pesados (`/teamwork`) para optimizar el presupuesto semanal de tokens.

## 2. Continuidad Multichat (`docs/history/`)
- Logs por área: `docs/history/GLOBAL_LOG.md`, `docs/history/FRONTEND_LOG.md`, `docs/history/BACKEND_LOG.md`, `docs/history/DESIGN_LOG.md` (ampliable a nuevas áreas si es necesario).
- **Actualización obligatoria** en el log del área correspondiente (y una línea/entrada en `GLOBAL_LOG.md` si impacta a varias áreas) cuando:
  - Se complete un cambio importante o se cierre un hito.
  - Se tome una decisión técnica o de diseño relevante.
  - Se acumulen **3–5 prompts con modificaciones efectivas**.
  - Siempre **antes de cerrar un chat efímero**.
- Cada entrada debe incluir: `YYYY-MM-DD`, chat/contexto origen, **qué se cambió**, **por qué se decidió así**, **archivos afectados** y **pendientes para futuros chats**.

## 3. Privacidad Absoluta y Estándar Portfolio
- Este repositorio es público/mostrable para portfolio técnico. **PROHIBIDO** incluir o commitear:
  - Datos personales reales (nombre real si no es genérico, correos privados, cuentas personales).
  - Secretos, claves API, tokens (incluido `userToken` de Penpot MCP en `.agents/mcp_config.json`), archivos `.env` o certificados.
  - Datos biométricos reales o exportaciones de salud (`.fit`, `.gpx`, `.tcx`, `export.xml`).
  - Rutas absolutas del equipo local (usar siempre rutas relativas a la raíz del repositorio).
- Usar siempre **datos sintéticos/mock seguros** para pruebas, capturas y demos.
- Mantener `.env.example` sincronizado (solo nombres de variables, sin valores reales).
- Auditar `git status` y `git diff --cached` antes de cada commit.

## 4. Gobernanza Git y Conventional Commits
- `main` debe permanecer **siempre estable y compilable**.
- Usar ramas descriptivas: `feat/<tema>`, `fix/<tema>`, `docs/<tema>`, `design/<tema>`, `chore/<tema>`, `refactor/<tema>`.
- **Conventional Commits obligatorios en inglés** (estándar internacional de portfolio):
  - Formato: `<type>(<scope>): <imperative summary>` (ej. `feat(home): add horizontal fitness score hero card`, `docs(openspec): initialize master index and governance`).
  - Tipos permitidos: `feat`, `fix`, `docs`, `design`, `style`, `refactor`, `perf`, `test`, `chore`, `ci`.
- **Commits atómicos:** agrupa cambios lógicamente por unidad funcional o documental; nunca mezcles refactorizaciones, docs y features en un mega-commit.
- **Auto-commit en rama de trabajo:** Cuando un bloque pase QA (`overflow: []`, PNG @2x PASS) y la auditoría de privacidad (cero datos personales, secretos o rutas locales), ejecuta directamente `git add` + `git commit` (Conventional Commits) en la rama activa sin esperar confirmación (**PROHIBIDO** hacer `push` o commits directos a `main` sin permiso explícito).
- **Memoria de optimización MCP:** Si durante la ejecución descubres un patrón, limitación, truco de rendimiento o *workaround* real de Penpot MCP (ej. timeouts, instanciación, layouts, `growType`), añádelo en 1–2 líneas ultra-concisas en `## Optimizaciones y Gotchas MCP` de `docs/design/PENPOT_MCP_PLAYBOOK.md` (solo hallazgos útiles y no redundantes).

## 5. Pilares Innegociables de DailyFitness
- **Stack móvil:** React Native (Expo), TypeScript estricto, NativeWind, React Native Reanimated, `react-native-mmkv` (caché local `<300ms`), `react-native-health` / `react-native-health-connect`, Supabase (PostgreSQL + JSONB + RLS).
- **UI/UX:** Híbrido Premium (*Liquid Glass* sobre `#090A0F` con borde especular `1px` + iconografía y paleta viva Garmin), principio **Data-First**, `tabular-nums` obligatorio en toda cifra numérica y **solo Versión Full** (sin paywalls ni secciones Free/Pro).
- **Diseño visual:** Penpot MCP con capa `AI_FEEDBACK` en magenta `#FF00FF` (ver `docs/MASTER_INDEX.md` para la regla específica de Penpot).
