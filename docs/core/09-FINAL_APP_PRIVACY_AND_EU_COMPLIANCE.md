# 09 — App final: privacidad y cumplimiento en la UE

- **Estado:** Vigente (borrador de trabajo — app final)
- **Versión:** 1.1
- **Última revisión:** 2026-12-08
- **Responsable:** `jesusdltjdev`

Describe lo que la app final debe cumplir; casi nada está implementado todavía. Se revisa en cada cambio de datos, proveedor o funcionalidad, y antes de cada lanzamiento.

> **No es asesoramiento jurídico.** Antes de publicar la app, un profesional de protección de datos debe revisarlo. Las fechas normativas proceden en parte de fuentes secundarias (§10): confirmarlas en EUR-Lex y BOE.

## 1. Producto

| Aspecto | MVP web (actual) | App final |
| :--- | :--- | :--- |
| Público | Evaluadores de empresa | Usuario medio con reloj, **solo mayores de 18 años** |
| Responsable del tratamiento | — | **La empresa** |
| Plataforma | Web | App móvil (Apple Salud y Health Connect no son accesibles desde una web) |
| Datos de salud | Perfiles Demo sintéticos y `personal-garmin` | Apple Salud (iOS) y Health Connect (Android) |
| Garmin Personal API | Perfil personal del propietario, para la demo | No es la vía de los usuarios |
| Gimnasio | Registro en la app (`RF-13`) | Se mantiene |
| Clave de IA | La aporta el evaluador (BYOK) | La custodia el servidor; el usuario no la ve ni la configura |
| Coach | Bajo demanda | Automático: datos → métricas deterministas → RAG → IA → sesión validada |

Notas de ingesta:
* La VFC de Apple Salud es `SDNN` y la de Garmin `RMSSD`: nunca se mezclan (motor matemático §2.4).
* La arquitectura de la app final está en `ADR-003` (React Native).

## 2. Principio de datos

Se envía al proveedor de IA **todo lo necesario para calcular la siguiente sesión y nada más**. Sin nombre, identificadores, fechas de nacimiento, ubicación, rutas GPS, ficheros ni registros en bruto.

Quitar el nombre **no anonimiza**: siguen siendo datos personales de salud (RGPD arts. 4 y 9). En textos legales y de la app no usar «datos anónimos».

## 3. Qué recibe la IA

Lista cerrada, comprobada por `test_provider_receives_only_the_allowed_athlete_fields`.

| Grupo | Campos | Para qué |
| :--- | :--- | :--- |
| Sesión prevista | tipo, duración de carrera, sesión tipo (pasos y ejercicios del catálogo) | Punto de partida |
| Seguridad | avisos, zona y RPE máximos, reducción de volumen, consejo de acudir a un sanitario | Límites obligatorios |
| Métricas | días de historial; VFC (estado, desviación hoy y a 7 días, `LnRMSSD` de hoy, media y CV a 7 días, línea base y bandas SWC); cambio de FC en reposo; sueño (hoy, 3 días y deuda a 7 días); carga (`TRIMP`, `sRPE` de hoy y de fuerza a 7 días, `EWMA` 7 y 28, ACWR y su estado, monotonía, *strain*, interferencia); último RPE y valoración; carrera (deriva Pa:Hr y su estado, `EF`, ritmo medio); *fitness score* | Ajustar intensidad y volumen |
| Zonas de FC | método, FC máxima y de reposo usadas, límites en ppm de Z1-Z5 | Elegir zonas de los pasos |
| Fuerza | `e1RM` por ejercicio del catálogo; por grupo muscular, progreso relativo, series fraccionales y tonelaje de 7 días | Elegir ejercicios y series |
| Nutrición | objetivos de kcal, carbohidratos, proteína y grasa, rangos pre, intra y post, proteína post, carbohidratos ingeridos por kg | Pauta del día |
| Evidencia | fragmentos del corpus propio | Fundamentar (no son datos del usuario) |

Añadir un campo exige justificar su utilidad, actualizar esta tabla, el test y la información al usuario.

**Instrucción de sistema para descanso elegido (Q55, 2026-12-08):** cuando el atleta elige descanso total en un día de entrenamiento, la indicación `"you chose to rest"` / `"elegiste descansar"` llega al proveedor de IA únicamente como instrucción de sistema, no como un nuevo campo de datos personales almacenado ni transmitido.

**Datos que se guardan y no se envían (2026-12-07):** puntuación, fases y horarios de sueño, FC media, respiración y SpO₂ nocturnas, pasos y edad *fitness*. Son datos de salud (los horarios revelan además rutinas): entran en `PRIV-01`, `PRIV-02`, `PRIV-06` y `PRIV-07`. Se muestran tal como los da el reloj, sin rangos ni avisos clínicos (`MDR-01`).

## 4. RGPD

| ID | Requisito | Base | Estado |
| :--- | :--- | :--- | :--- |
| `PRIV-01` | Consentimiento explícito y separado para tratar datos de salud y para enviarlos al proveedor de IA, antes de leer o enviar nada. Retirable en Ajustes con la misma facilidad. Registrar versión y fecha. | Arts. 7 y 9.2.a | Pendiente |
| `PRIV-02` | Política de privacidad en lenguaje claro: datos, finalidad, proveedores, países, plazos, derechos. | Arts. 12–14 | Pendiente |
| `PRIV-03` | Evaluación de impacto (EIPD) antes de tratar datos de usuarios reales. | Art. 35 | Pendiente |
| `PRIV-04` | Contrato de encargado con cada proveedor (IA, base de datos, alojamiento, trazas), sin entrenamiento con datos de usuarios. | Art. 28 | Pendiente |
| `PRIV-05` | Transferencias fuera del EEE con garantía válida; preferir procesamiento en la UE. | Arts. 44–49 | Pendiente |
| `PRIV-06` | Acceso, rectificación, exportación y borrado de cuenta desde la app. | Arts. 15–20 | Pendiente (diseño móvil `P0-08`) |
| `PRIV-07` | Plazos de conservación definidos y borrado automático. | Art. 5.1.e | Pendiente de decidir |
| `PRIV-08` | Registro de actividades de tratamiento. | Art. 30 | Pendiente |
| `PRIV-09` | Procedimiento de brechas: aviso a la autoridad en 72 h y a los afectados si hay riesgo alto. | Arts. 33–34 | Pendiente |
| `PRIV-10` | Evaluar la obligación de designar delegado de protección de datos (datos de salud a gran escala). | Art. 37 | Pendiente |
| `PRIV-11` | **Solo mayores de 18 años** (decidido el 2026-12-07). Declarar y comprobar la edad en el alta y ajustar la clasificación en las tiendas. | Art. 8, LOPDGDD art. 7 | Decidido, sin implementar |
| `PRIV-12` | La sesión es una recomendación que el usuario puede rechazar; no se toman decisiones con efectos jurídicos o similares. Reflejarlo en la EIPD. | Art. 22 | Cubierto en diseño (`RF-11`) |
| `PRIV-13` | Seguridad: cifrado en tránsito y reposo, autenticación, aislamiento por usuario (RLS), clave de IA solo en servidor, límites de uso, sin datos de salud en logs. | Arts. 25 y 32 | Parcial (RLS y logs) |

## 5. Proveedor de IA

* La integración actual con Gemini usa la API para desarrolladores. Según las fuentes consultadas no ofrece residencia en la UE ni retención cero, y conserva las peticiones un tiempo para control de abusos.
* **Para la app final no se usa Gemini** (decidido el 2026-12-07).
* **Candidato para la app final: Mistral** (empresa francesa) con el punto de acceso de la UE (`api.eu.mistral.ai`), contrato de encargado, plan de pago (sin entrenamiento) y retención cero solicitada por escrito. La política está decidida en `ADR-013` (2026-12-16): proveedor alojado en la UE antes de cualquier uso real; la elección concreta se difiere hasta un disparador (primer usuario real, cuentas o datos de Garmin fuera del equipo local). Sin retención cero, las fuentes indican 30 días. Las pruebas del propietario usan un proveedor gratuito (`ADR-003` §9).
* **Demo pública (distinto de la app final):** el proveedor en vivo es **Groq**, alojado en EE. UU., aceptable solo porque la demo envía **datos inventados** (sin datos personales, sin claves BYOK, filas Demo de solo lectura) y nunca desde perfiles personales; con plan gratuito y respaldo al *snapshot*. Antes de procesar usuarios o datos personales reales hay que migrar a un proveedor **alojado en la UE** con DPA, sin entrenamiento con datos de API y `json_schema` estricto (política de `ADR-013`, 2026-12-16; Mistral UE con crédito de pago u otro anfitrión UE). **La elección concreta se difiere hasta ese momento** y no es una afirmación de cumplimiento. El plan gratuito de Mistral no permite usar la API (HTTP 402).
* **Antes de confirmarlo:** firmar el contrato, revisar subencargados fuera de la UE y superar `eval-rag` y los *guardrails* con el modelo elegido.
* Las trazas (Langfuse) de usuarios reales siguen desactivadas hasta que exista contrato y base legal.

## 6. Reglamento de IA y producto sanitario

| ID | Requisito | Estado |
| :--- | :--- | :--- |
| `AI-01` | Art. 50.1: informar a la persona de que interactúa con un sistema de IA, salvo que resulte evidente. Aplicable desde el 2 de agosto de 2026; según las fuentes de §10 (2026-12-07), el *Digital Omnibus* de IA no lo aplazó. | Cubierto en la web (aviso visible en cada salida del Coach, en ambas vistas, y en Privacidad de la vista móvil); sin revisión jurídica |
| `AI-02` | Art. 50.2: marcado legible por máquina del contenido generado. Determinar si aplica como proveedor. | Pendiente de revisar |
| `AI-03` | Documentar por qué el sistema no es de alto riesgo (Anexos I y III). | Pendiente |
| `AI-04` | Alfabetización en IA de quien opera el sistema (art. 4). | Pendiente |
| `MDR-01` | Mantener la finalidad de bienestar y deporte: sin diagnóstico, tratamiento ni predicción de enfermedades, tampoco en el marketing (Reglamento 2017/745). Revisar el aviso de «anomalía biométrica» con un experto. | Parcial (*guardrails*) |

## 7. Tiendas de aplicaciones

| ID | Requisito |
| :--- | :--- |
| `STORE-01` | Apple 5.1.2(i): informar y pedir permiso explícito antes de compartir datos personales con una IA de terceros. |
| `STORE-02` | Apple 5.1.3: datos de HealthKit solo para salud o forma física, nunca publicidad; no guardar datos de salud en iCloud. |
| `STORE-03` | Google Play: declaración de app de salud, política de privacidad y solo los permisos de Health Connect que se usen. |
| `STORE-04` | Borrado de cuenta desde la app y desde la web. |

## 8. Otras normas a revisar

| Norma | Qué mirar |
| :--- | :--- |
| Ley de Accesibilidad Europea | Aplicable desde el 28-06-2025. Confirmar si la app entra y si aplica la exención de microempresa. Mantener WCAG 2.1 AA. |
| Reglamento de Ciberresiliencia | Notificación de vulnerabilidades explotadas desde el 11-09-2026; resto desde el 11-12-2027. Confirmar si la app es «producto con elementos digitales». |
| ePrivacy y LSSI | Consentimiento para cookies o SDK no necesarios; aviso legal. |
| Consumo | Condiciones de servicio, desistimiento y precios si hay suscripción. |
| Espacio Europeo de Datos de Salud (2025/327) | Reglas para apps de bienestar que declaren interoperar con historiales; calendario sin verificar. |
| RGPD, *Digital Omnibus* | Propuesta aún no aprobada; seguirla (revisar en cada release). |

## 9. Decisiones y huecos antes de lanzar

Decidido (2026-12-07): responsable la empresa, solo mayores de 18, sin Gemini y React Native (`ADR-003`). Proveedor de IA de la app final: solo de la UE (política de `ADR-013`, 2026-12-16), con Mistral UE como candidato; la elección concreta se difiere hasta el primer disparador.

Pendiente:
1. Al ocurrir un disparador de `ADR-013` (primer usuario real, cuentas o datos de Garmin fuera del equipo local): elegir el proveedor de IA solo de la UE (candidato: Mistral), firmar su contrato y fijar el presupuesto por usuario.
2. Proveedor de identidad.
3. Cuentas de usuario y autenticación (no existen).
4. Sincronización con Apple Salud y Health Connect (no existe).
5. Plazos de conservación.
6. Corregir «métricas anónimas» en `PC_14` (los textos de permisos y `P0-08` ya se aplicaron en Penpot, PR #28).

## 10. Fuentes consultadas (2026-12-07)

* Reglamento de IA y *Digital Omnibus*: <https://cdp.cooley.com/digital-ai-omnibus-delays-key-deadlines-introduces-new-rules/>, <https://www.praxikon.com/en/posts/article-50-transparency-deadline-2-august-2026>
* Estado del *Omnibus* del RGPD: <https://obligara.com/news/2026-11-23-digital-omnibus-gdpr-one-year>
* Apple: <https://developer.apple.com/app-store/review/guidelines/>, <https://techcrunch.com/2025/11/13/apples-new-app-review-guidelines-clamp-down-on-apps-sharing-personal-data-with-third-party-ai>
* Google Play: <https://support.google.com/googleplay/android-developer/answer/12991134>
* Gemini API y RGPD: <https://www.januscompliance.co.uk/blog/is-the-gemini-api-gdpr-compliant-2026>, <https://www.developersdigest.tech/models/data-retention/google>
* Edad de consentimiento: <https://www.aepd.es/infografias/infografia-consentimiento-menores.pdf>
* Accesibilidad: <https://commission.europa.eu/strategy-and-policy/policies/justice-and-fundamental-rights/disability/european-accessibility-act-eaa_en>
* Ciberresiliencia: <https://digital-strategy.ec.europa.eu/en/policies/cra-reporting>
* Mistral: <https://neu.ie/ireland/eu-data-residency-ai-models/>, <https://sovergate.com/blog/mistral-ai-gdpr-compliance>, <https://docs.prisme.ai/resources/security/llm-provider-data-retention>
