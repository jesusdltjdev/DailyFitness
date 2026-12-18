# ADR-013: Política del proveedor de IA: Groq en la demo, proveedor de la UE antes del uso real

| Campo | Valor |
| :--- | :--- |
| **Estado** | **Aceptada (política); elección de proveedor diferida** |
| **Fecha** | 2026-12-16 (propuesta inicial: 2026-12-14) |
| **Responsable** | `jesusdltjdev` (decide) |
| **Relación** | `ADR-003` (proveedor de IA en servidor), `ADR-005` (*snapshots*), `doc 09` (privacidad y cumplimiento UE, borrador) |
| **Fuentes** | Páginas de cada proveedor, leídas el 2026-12-14 (URL en cada fila). Donde no pude confirmar una cifra en la página del proveedor, pone **no verificado** |

> **Este documento no afirma cumplimiento del RGPD ni del Reglamento de IA.** La política de abajo fija *cuándo* hay que cambiar de proveedor y *qué* debe cumplir; el proveedor concreto sigue sin elegirse y el `README.md` lo dice así.

## Decisión (2026-12-16)

El propietario decidió que la regla depende de los datos que se procesan, no de la fecha de la versión:

1. **Demo pública:** puede usar **Groq** (EE. UU., plan gratuito) porque solo envía **datos inventados y sin identificadores** (perfiles Demo de solo lectura, sin claves BYOK, nunca desde un perfil personal).
2. **Uso real:** antes de procesar a ningún usuario real ni datos personales o de salud reales, el proveedor de IA se **migra a uno alojado en la UE** con contrato de encargado (DPA), **sin entrenamiento con los datos de la API** y salida estricta `json_schema`.
3. **Elección diferida:** el proveedor concreto se elegirá en ese momento con la tabla comparativa de §3, que se conserva como referencia con sus marcas **no verificado** (precios, límites y condiciones cambian: reconfirmarlos ese día). La recomendación de §4 es provisional y no obliga.
4. **Disparadores que fuerzan la migración** (el primero que ocurra):
   - el primer usuario real;
   - las cuentas de usuario ([#311](https://github.com/jesusdltjdev/DailyFitness/issues/311));
   - datos de Garmin que salgan del equipo local (hoy son de uso solo local).

Mientras no ocurra ningún disparador, el diseño actual (proveedor de servidor agnóstico, presupuesto diario, interruptor de apagado y respaldo al *snapshot*) es suficiente y no hay trabajo pendiente en el código.

## 1. Contexto

La demo pública usa Groq (EE. UU., plan gratuito) para el Coach en vivo, con cifras inventadas y sin identificadores. El **uso real** con datos personales debe usar un proveedor alojado en la UE para poder decir con honestidad que el tratamiento ocurre en la UE (RGPD; el aviso del art. 50 del Reglamento de IA ya se muestra).

El servidor ya es agnóstico: `LIVE_PROVIDER=groq|mistral`, cliente compatible con OpenAI y salida estricta `json_schema`, clave solo en servidor, presupuesto diario, interruptor de apagado y respaldo al *snapshot*. El plan gratuito de Mistral del propietario devolvió HTTP 402: la documentación lo confirma (sin saldo prepagado, las llamadas de modelo fallan con 402, código 2314; ver fila Mistral, «Gratis»).

## 2. Factores de decisión

1. Inferencia **realmente** en la UE y empresa sin matriz fuera de la UE (o con transferencias mínimas y documentadas).
2. DPA, sin entrenamiento con datos de API, retención conocida.
3. **`json_schema` estricto** y sin herramientas (requisito del repositorio).
4. Un modelo de clase `gpt-oss-20b` o mejor, para reutilizar lo medido.
5. Coste bajo y predecible; un particular en España debe poder pagar.
6. Límites compatibles con el diseño de una ejecución por minuto.
7. Poco rozamiento de alta y cambio de código mínimo.

## 3. Opciones

Supuesto de coste: una ejecución en vivo ≈ 4 500 tokens, repartidos 3 500 de entrada + 1 000 de salida (hipótesis mía, no medida). Importes en la moneda en que publica el proveedor; no se convierten.

| Criterio | Mistral (La Plateforme) | Scaleway Generative APIs | OVHcloud AI Endpoints | IONOS AI Model Hub | STACKIT AI Model Serving |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Dónde corre la inferencia / sede** | Endpoint regional UE o EE. UU. a elegir; el proceso ocurre en la región elegida «salvo transferencias limitadas y salvaguardadas a subencargados que pueden estar fuera de la región» ([anuncio](https://mistral.ai/news/regional-inference-open-models-new-compute/), 2026-12-14). Sede: Francia (Mistral SAS: no verificado en página oficial hoy; lo da una fuente secundaria) | «Hecho en Europa» según su anuncio ([nota](https://www.scaleway.com/en/news/scaleway-launches-generative-apis-a-drop-in-alternative-to-openai-apis-100percent-made-in-europe/), solo visto en resultado de búsqueda, 2026-12-14). Centro de datos y sede: no verificado | Catálogo en `oai.endpoints.kepler.ai.cloud.ovh.net` ([modelo](https://www.ovhcloud.com/en-ca/public-cloud/ai-endpoints/catalog/gpt-oss-20b/), 2026-12-14). Región de inferencia y sede: **no verificado** | Lista de precios aplicable a IONOS CLOUD GmbH, IONOS Cloud Solutions Spain S.L.U. y IONOS CLOUD France SAS ([precios](https://docs.ionos.com/support/general-information/price-list/ionos-cloud-eur-en), 2026-12-14). Región de inferencia: **no verificado** | Región `EU01` ([precios](https://stackit.com/en/products/data-ai/stackit-ai-model-serving), 2026-12-14); «nube soberana» del grupo Schwarz Digits (texto de la propia página). Sede: no verificado |
| **DPA / sin entrenamiento / retención** | DPA público en legal.mistral.ai ([DPA](https://legal.mistral.ai/terms/data-processing-addendum)): solo vi un fragmento; **cláusula de no entrenamiento y retención: no verificado**. Fuentes secundarias dicen: sin entrenamiento en planes de pago, 30 días de retención. El plan gratuito *Experiment* sí puede entrenar con las entradas (fuente secundaria) | **no verificado** | **no verificado** (el modelo se rige por las condiciones particulares de Public Cloud, apéndice 10 «AI Endpoints»: [guía](https://docs.ovhcloud.com/en/guides/public-cloud/ai-machine-learning/ai-endpoints-structured-output.md), 2026-12-14; no leí su contenido) | **no verificado** (el FAQ confirma que los reintentos se cobran y que no hay descuento por caché: [FAQ](https://docs.ionos.com/cloud/ai/ai-model-hub/faqs.md), 2026-12-14) | «Sus datos y consultas ni se almacenan ni se usan para entrenar modelos» ([producto](https://stackit.com/en/products/data-ai/stackit-ai-model-serving), 2026-12-14); DPA y retención: no verificado |
| **Chat completions compatible OpenAI** | Sí, y ya está en el código (`api.eu.mistral.ai/v1`); semilla como `random_seed` | Sí («OpenAI-compatible», [página](https://www.scaleway.com/en/generative-apis/), título en búsqueda, 2026-12-14) | Sí, confirmado con cliente `openai` ([modelo](https://www.ovhcloud.com/en-ca/public-cloud/ai-endpoints/catalog/gpt-oss-20b/), 2026-12-14) | Sí según fuente secundaria (Eden AI); doc oficial no leída: no verificado | Sí: base `https://api.openai-compat.model-serving.eu01.onstackit.cloud/v1` (resultado de búsqueda de docs.stackit.cloud, 2026-12-14) |
| **`json_schema` estricto, sin herramientas** | La documentación oficial ofrece «structured outputs personalizados con tu propio esquema» ([doc](https://docs.mistral.ai/capabilities/structured-output/custom_structured_output/), 2026-12-14); que sea *estricto* con `Mistral Small 4`: **no verificado** (cubre `test_mistral_provider.py`, pero no con `eval-rag`) | Un agregador lo da para gpt-oss-120b; página oficial: **no verificado** | **Sí**: el catálogo lista formatos `raw_text`, `json_object`, `json_schema` para gpt-oss-20b ([modelo](https://www.ovhcloud.com/en-ca/public-cloud/ai-endpoints/catalog/gpt-oss-20b/), 2026-12-14). Rigor del esquema: no verificado | **no verificado** | **no verificado** |
| **Modelos** | `Mistral Small 4`, `Mistral Large 4`, `Ministral 3`, `Magistral`, `GLM 5.x`, `DeepSeek V4.1 Flash`… ([precios](https://mistral.ai/pricing/api/), 2026-12-14). **No hay gpt-oss-20b**: lo sustituiría `Mistral Small 4` (ya es el valor por defecto `mistral_model`) | gpt-oss-120b y Qwen3 235B, según su anuncio (agosto de 2025); catálogo actual no leído | gpt-oss-20b y gpt-oss-120b, Llama 3.3 70B… ([modelo](https://www.ovhcloud.com/en-ca/public-cloud/ai-endpoints/catalog/gpt-oss-20b/), 2026-12-14). **Mismo modelo que en Groq** | gpt-oss-120b, Qwen3.5/3.8, Mistral Small 24B, Llama 3.3 70B ([modelos](https://docs.ionos.com/cloud/ai/ai-model-hub/models/llms.md), 2026-12-14). **Sin gpt-oss-20b**; el más cercano: gpt-oss-120b | gpt-oss-20b y 120b, Gemma 4 31B, Llama 3.3 70B, Qwen3.x… ([precios](https://stackit.com/en/products/data-ai/stackit-ai-model-serving), 2026-12-14). **Mismo modelo que en Groq** |
| **Precio por 1 M tokens (entrada / salida)** | `Mistral Small 4`: $0,15 / $0,6 ([precios](https://mistral.ai/pricing/api/), 2026-12-14) | Agregadores: ≈ $0,15 / $0,60 para gpt-oss-120b; **no verificado en la tabla oficial** (bloquea la lectura automática) | gpt-oss-20b: $0,06 / $0,24 ([modelo](https://www.ovhcloud.com/en-ca/public-cloud/ai-endpoints/catalog/gpt-oss-20b/), 2026-12-14; otra búsqueda dio 0,04 € / 0,15 € y puede variar por región: confirmar en la región de facturación) | gpt-oss-120b: 0,15 € / 0,65 €; Mistral Small 24B: 0,1 € / 0,3 € ([precios](https://docs.ionos.com/support/general-information/price-list/ionos-cloud-eur-en), 2026-12-14). Oferta «solo para uso comercial», precios netos de impuestos | gpt-oss-20b: 0,15 € / 0,25 €; gpt-oss-120b: 0,45 € / 0,65 € ([producto](https://stackit.com/en/products/data-ai/stackit-ai-model-serving), 2026-12-14) |
| **Coste de 1 ejecución / 100 al día** (cálculo mío con la fila anterior) | ≈ $0,0011 / ≈ $0,11 al día (≈ $3,4 al mes) con `Mistral Small 4` | no verificado | ≈ $0,00045 / ≈ $0,045 al día con gpt-oss-20b | ≈ 0,0012 € / ≈ 0,12 € al día con gpt-oss-120b | ≈ 0,0008 € / ≈ 0,08 € al día con gpt-oss-20b |
| **Crédito o nivel gratuito** | Plan gratuito: **sin uso de API** (402 hasta tener saldo prepagado o plan Pro/Team) ([límites](https://docs.mistral.ai/deployment/laplateforme/tier/), 2026-12-14) | Primer millón de tokens gratis en modelos por token, según FAQ de Scaleway (visto en resultado de búsqueda, 2026-12-14); condiciones exactas: no verificado | Sin alta, solo *playground* anónimo (2 pet./min por IP). Crédito gratuito con clave: **no verificado** | No verificado (existen condiciones de prueba en su documentación; no leídas) | Prueba gratuita de 30 días con alta revisada a mano; token en 24 h ([producto](https://stackit.com/en/products/data-ai/stackit-ai-model-serving), 2026-12-14) |
| **Límites (RPM / TPM) frente a 1 ejecución/min** | Por modelo, en el panel de administración; **cifras no publicadas en docs** ([límites](https://docs.mistral.ai/deployment/laplateforme/tier/), 2026-12-14). Se pueden pedir más | Cuotas por organización en TPM y consultas/min; valores por defecto: **no verificado** | Con clave: 400 pet./min por proyecto y modelo; anónimo: 2 pet./min por IP ([modelo](https://www.ovhcloud.com/en-ca/public-cloud/ai-endpoints/catalog/gpt-oss-20b/), 2026-12-14) | **no verificado** | Por proyecto y modelo; gpt-oss-20b: 80 RPM y 200 000 TPM (resultado de búsqueda de [docs](https://docs.stackit.cloud/products/data-and-ai/ai-model-serving/how-tos/rate-limits-on-shared-models-_stackit-ai-model-serving/), 2026-12-14). TPM = entrada + 5 × salida. Puede devolver 429 por saturación del modelo compartido |
| **Pago por un particular en España** | **no verificado** (saldo prepagado por la consola) | Tarjeta válida da los límites base; verificar identidad los sube (FAQ, resultado de búsqueda). Métodos exactos: no verificado | **no verificado** | Oferta «solo para uso comercial»: **posible barrera para un particular**; métodos no verificados | Servicio orientado a empresas; alta revisada a mano; métodos de pago: **no verificado** |
| **Fricción de alta** | Baja: el código ya lo soporta; falta añadir saldo | **no verificado** | Baja para probar; cuenta Public Cloud para clave: no verificado | Cuenta IONOS Cloud + DCD; no verificado | Media-alta: aprobación manual |
| **RGPD / Schrems** | Sede en Francia (no verificado hoy); subencargados que pueden estar fuera de la región (texto del propio anuncio; lista en trust.mistral.ai, **no leída**) | Matriz, sede y subencargados: **no verificado** | Sede y subencargados: **no verificado** | Sede y subencargados: **no verificado** (lista de precios menciona entidades de Alemania, España y Francia) | Se presenta como parte de Schwarz Digits (página oficial); subencargados: **no verificado** |

## 4. Recomendación (provisional; no obliga)

**Mistral con `Mistral Small 4` en el endpoint de la UE, pagando saldo prepagado**, y OVHcloud (gpt-oss-20b) o STACKIT como alternativa si se quiere el mismo modelo.

Motivos:

- El código y los tests ya lo soportan (`LIVE_PROVIDER=mistral`, `api.eu.mistral.ai`); solo falta saldo. Es el cambio con menos riesgo.
- Coste insignificante: unos 3–4 $ al mes con 100 ejecuciones al día (cálculo mío con el supuesto de §3).
- Las cifras de límites que necesitamos (una ejecución por minuto) caben sobradamente en cualquier opción con cifras publicadas.

Qué lo cambiaría:

- Si `Mistral Small 4` no cumple `json_schema` estricto o falla las pruebas de *guardrails* → OVHcloud o STACKIT con gpt-oss-20b (mismo modelo que en Groq; menor riesgo de regresión).
- Si el propietario no acepta transferencias a subencargados fuera de la UE → solo un proveedor cuya cadena sea íntegramente europea, **una vez verificada** (no lo está hoy en esta tabla).
- Si no puede pagar con los métodos de Mistral → OVHcloud o Scaleway (métodos por verificar).
- Si IONOS exige acreditar uso comercial, queda fuera para un particular.

## 5. Consecuencias

- Hasta que ocurra un disparador, la demo sigue con Groq y el README y el aviso del art. 50 no cambian.
- Cambiar de modelo obliga a repetir la evaluación de *guardrails* y a medir latencia: ninguna cifra de este ADR sustituye esa medición.
- Mistral y los demás cobran por token y por reintento (IONOS lo confirma; en el resto no verificado): el presupuesto diario existente sigue siendo necesario.
- Los precios cambian: reconfirmar el día del cambio.

## 6. Qué se decidirá al ocurrir un disparador

1. **Proveedor**: Mistral (recomendado), OVHcloud, STACKIT, Scaleway u otro.
2. **Presupuesto** mensual máximo (referencia: ≈ 3–4 $/mes con 100 ejecuciones al día).
3. **Quién paga** y con qué método (tarjeta personal, saldo prepagado).
4. Si acepta o no subencargados fuera de la UE descritos por el proveedor.

## 7. Qué cambiará en el código al migrar (no se toca ahora)

- `apps/api/app/config.py`: ampliar `live_provider: Literal["groq", "mistral"]` con el nuevo valor (solo si no es Mistral); añadir `<proveedor>_api_key` y `<proveedor>_model`; actualizar `live_demo_key`, la selección de clave y el comentario del límite TPM.
- `apps/api/app/agent/llm.py`: entrada en `BASE_URLS` (lista cerrada de URL base), alta en `SERVER_KEY_PROVIDERS`, nombre del campo de semilla en `live_client` (`seed_field`), modelo por defecto.
- `apps/api/app/agent/contracts.py`: `LLMProviderName`; regenerar `openapi.json` y el cliente web si cambia el esquema.
- `.env.example` y documentación (`doc 09`, README solo cuando se decida).
- Pruebas: `tests/unit/test_mistral_provider.py` y `test_live_budget_tpm.py` como plantilla para el proveedor nuevo; mapeo de errores 402/429/5xx.

## 8. Lista *go / no-go* para el uso real

- [ ] Evaluación de *guardrails* y `eval-rag` repetida con el modelo nuevo (no basta con la del modelo local).
- [ ] Latencia p95 medida contra el objetivo de 8 s (hoy solo medida con el modelo local).
- [ ] Mapeo de códigos de error comprobado (402 sin saldo, 429, 5xx) con respaldo al *snapshot*.
- [ ] Interruptor de apagado probado en producción.
- [ ] Presupuesto diario y tope de TPM ajustados a los límites reales del proveedor.
- [ ] DPA, retención y subencargados leídos en la fuente oficial; solo entonces se actualiza el README y el aviso del art. 50.
- [ ] Datos inventados e identificadores fuera de las peticiones, comprobado.

**Actualización 2026-12-18 (modelo de Mistral):** donde §3 dice que `Mistral Small 4` «ya es el valor por defecto `mistral_model`», léase: el valor por defecto es el alias `mistral-small-latest` (`apps/api/app/config.py`), que hoy apunta a Small 4, sin verificar.
