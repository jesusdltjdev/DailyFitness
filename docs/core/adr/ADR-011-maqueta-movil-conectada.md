# ADR-011: La web es la maqueta del iPhone, conectada a la API y sin escrituras en la demo

| Campo | Valor |
| :--- | :--- |
| **Estado** | Aceptado |
| **Fecha** | 2026-12-13 |
| **Responsable** | `jesusdltjdev` |
| **Seguimiento** | 2026-12-14: la vista de escritorio heredada (`/?legacy=1`) se retiró (#228); su código queda archivado fuera del repositorio |
| **Resuelve** | `ADR-003` §4 («Pantallas y gráficas de `apps/web`: no se reutilizan») |
| **Relación** | `ADR-005` (demo con *snapshots*), `ADR-006` (protección de la API pública), `RF-02` y `CU-05` (decisión *stateless*) |
| **Referencias** | notas de decisión privadas del propietario (2026-12-09), `docs/core/10-STRUCTURED_TRAINING_PLAN.md` §4 y §10 |

## 1. Contexto

El producto final es la app del iPhone (`ADR-003`, implementación fuera del alcance actual). La web alojada pasó de ser un panel de evaluación a una **maqueta de esa app**: una carcasa de teléfono centrada, pantallas copiadas del diseño móvil de Penpot y un panel lateral para cambiar de perfil Demo o ejecutar el *onboarding*. Hoy la maqueta guarda sus respuestas solo en el navegador y casi no llama a la API, de modo que el flujo principal (objetivo, plan de 4 semanas, sugerencia diaria, sesión no realizada) no está probado de extremo a extremo.

`ADR-003` §4 dijo que las pantallas de `apps/web` no se reutilizarían porque la app nativa se rehacía según el diseño móvil. Eso sigue siendo cierto para el código de React Native, pero ya no describe la web: ahora la web **es** la maqueta de ese diseño.

## 2. Decisión

| Tema | Decisión |
| :--- | :--- |
| Papel de la web | Maqueta del iPhone. Vista por defecto: móvil. No habrá maqueta de escritorio antes de cerrar el hito «hecho» (D6) |
| Demo sin escrituras | Los *endpoints* nuevos de la demo son ***stateless***: el navegador guarda las respuestas, la API calcula con ellas y **no escribe nada**, como `CU-05`. Al recargar o cambiar de perfil, todo vuelve al estado inicial |
| Qué persiste | Solo el **perfil personal local** (migración 016: objetivo, fecha, días disponibles, día de tirada larga, gimnasio). Nunca en producción pública |
| Contrato | Un único cliente generado desde `openapi.json`. Las pantallas piden datos mediante una capa de acceso (*data seam*) que en la demo llama a la API y no inventa cifras |
| Datos Demo | Siguen siendo de solo lectura (`is_demo=true`, `SET LOCAL`, disparador de `RF-02`); los planes y sesiones precalculados siguen la regla de `ADR-005` |
| Vista antigua | `/?legacy=1` se retira en la versión `v0.5.0`, cuando la maqueta cubra sus flujos |
| `ADR-003` §4 | Se enmienda: el código de `apps/web` no pasa a Expo, pero las pantallas diseñadas, el cliente generado y los tokens sí son la referencia de la app nativa |

### Forma de los *endpoints* *stateless*

Cuerpo con enumerados y números cerrados (`RF-05`, `extra="forbid"`), sin identificadores de persona ni texto libre; respuesta calculada por el dominio determinista (`app/domain/`). Sin LLM en tiempo de petición en producción (`ADR-005`). Los *endpoints* quedan bajo el límite de 120 peticiones por minuto y por IP y el tope de 64 KiB de `ADR-006`. Las respuestas de `POST` llevan `no-store`; las lecturas Demo mantienen la caché de 5 minutos.

**Los *endpoints* *stateless* no imponen seguridad.** Confían por diseño en los `safety_flags` que envía el cliente (`/api/v1/plans/*`, `/api/v1/daily/decision`): un cliente que omita una bandera P0 recibe el plan sin ajustar. Solo afecta al propio dispositivo de la persona y no elude el grafo del coach, que deriva las banderas en el servidor. Nadie debe tratarlos como una barrera de seguridad.

## 3. Opciones valoradas

**3.1 Dónde guarda el navegador las respuestas**

| Opción | Coste |
| :--- | :--- |
| **Opción recomendada, Decidido: estado en memoria de la pestaña** (regla actual de la maqueta) | Nada que borrar ni que informar; al recargar se pierde, que es lo que `RF-02` ya promete |
| `sessionStorage` | Sobrevive a una recarga, pero guarda datos de salud en el dispositivo y obliga a una nota de privacidad |
| `localStorage` | Persiste entre visitas y deja de ser una demo reversible |

**3.2 Cómo se calcula un plan nuevo en la demo**

| Opción | Coste |
| :--- | :--- |
| **Opción recomendada, Decidido: esqueleto determinista calculado en la petición; sesiones de los 4 perfiles desde *snapshots*** | Respuesta rápida y sin coste de inferencia; hay que regenerar *snapshots* al cambiar el contrato (`ADR-005`) |
| Modelo local en cada petición | Imposible en Vercel Hobby y rompe `ADR-005` |
| Modelo en la nube con clave del propietario | Coste y consentimiento sin cuentas (D5); fuera del hito «hecho» |

## 4. Consecuencias

- **A favor:** la maqueta demuestra un cliente real de la API sin abrir superficie de escritura pública; coherencia con `CU-05`, `RF-02` y `ADR-006`; una sola vista que mantener tras `v0.5.0`.
- **En contra:** la demo no recuerda nada entre visitas; cada pantalla nueva exige su *endpoint* y su contrato; hasta `v0.5.0` conviven dos interfaces.
- **Riesgo:** peticiones `POST` de cálculo en una API pública; lo acotan `ADR-006`, el tamaño de cuerpo y la ausencia de acceso a la base de datos en esos *endpoints*.
- **Impacto en documentos:** enmienda de `ADR-003` §4 (nota de resolución), `RF-02` ampliado a los *endpoints* nuevos, `doc 10` §6 (persistencia y modos).

## Aprobado por el propietario (2026-12-13)

1. La web es la maqueta del iPhone y la vista móvil es la predeterminada hasta el hito «hecho».
2. Los *endpoints* de la demo son *stateless*: no escriben y el navegador guarda las respuestas en memoria (opción 3.1 recomendada).
3. Solo el perfil personal local persiste (migración 016).
4. `/?legacy=1` se retira en `v0.5.0` y `ADR-003` §4 se enmienda como se indica.
5. Planes de la demo: esqueleto determinista más *snapshots* (opción 3.2 recomendada).
