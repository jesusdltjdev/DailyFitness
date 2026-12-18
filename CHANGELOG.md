# Registro de cambios

Todos los cambios relevantes de **DailyFitness** se documentan en este archivo siguiendo el formato [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y versionado semántico ([SemVer](https://semver.org/lang/es/)).

## [Unreleased]

## [0.6.6] - 2026-12-18

### Corregido

- **El *briefing* y Resumen dan las mismas cifras del día**: con el mismo perfil Demo, Resumen mostraba «Sueño 7 h 52 m · Eficiencia 91 % · VHR 62 ms» (de la API) y el *briefing* «7 h 48 m · 95 % · 68 ms» (datos fijos de la maqueta). Al cargar `GET /api/v1/users/{id}/dashboard`, el perfil toma de la API el sueño, la eficiencia, la VHR, su rango basal, la FC en reposo, el ACWR y el Estado físico, como ya hacía con las kcal; la diapositiva de VHR usa la serie de 7 días, la media y el pico de 14 días de la API, y la ventana de sueño sale de la duración medida. Los datos fijos de Carlos, Sofía, Marcos y Elena pasan a ser iguales a la instantánea de la API (también los textos que citan esas cifras) y el «Ratio» de carga de Entreno sale del mismo ACWR. Pruebas nuevas por perfil comparan el *briefing* con Resumen y los datos fijos con la instantánea.
- **El botón «¿Qué mirar?» de la cabecera del móvil responde siempre al toque**: su área de pulsación de 44 px era un pseudoelemento `::after` que algunas herramientas detectaban como una capa encima del botón. Ahora el propio botón mide 44 px de alto y la pastilla visible va dentro; una prueba e2e en un móvil táctil de 390×844 comprueba que nada lo tapa y que un toque abre la hoja del recorrido.

### Documentación

- **Registro de cambios sin códigos internos de revisión**: las entradas anteriores dicen qué revisión motivó cada cambio sin sus identificadores internos, y desaparece la línea que los explicaba.
- **Capturas y GIF del README tomados de nuevo con una sola fuente para las cifras del día**: `demo-corto.gif`, las cinco composiciones `movil-*.webp` y las tres imágenes fijas muestran en Resumen, Salud y el *briefing* las mismas cifras (Carlos: 7 h 52 m · 91 % · 62 ms; Sofía: 4 h 28 m, VHR 32 ms y «Descanso obligatorio»), y la documentación técnica cita las auditorías por su fecha, sin identificadores internos.
- **Pies de foto del README sin número de versión**: indican solo la fecha de la captura, para que no se queden atrás en cada versión.
- **`SECURITY.md` enlaza el formulario privado de avisos** de GitHub y explica el aviso conocido de `orjson 3.13.0` (PYSEC-2026-4403 a 4406): la API no le pasa entradas de terceros (el trazado de LangSmith está apagado por defecto y FastAPI usa el `json` estándar) y `pip-audit` lo seguirá mostrando hasta que haya versión corregida. El doc 12 recoge el mismo aviso.

## [0.6.5] - 2026-12-18

### Documentación

- **Documentación pública al día y material heredado eliminado**: el README describe la demo de `v0.6.4` (Sofía con descanso obligatorio por veto, nombres reales de los escenarios, 11 versiones publicadas, cifras de respaldo de citas coherentes y el seguimiento en #403); se eliminan los documentos de diseño de la fase oscura y de escritorio, los *prompts* de IA, la arquitectura móvil heredada, los registros archivados, notas internas y la carpeta `assets/` sin uso; `AGENTS.md`, las reglas de `.agents/` (ahora en inglés) y la plantilla de PR se ajustan al flujo actual; el índice maestro pierde la columna de fechas y `GLOBAL_LOG` y `DESIGN_LOG` recogen las versiones `v0.6.1`–`v0.6.4` y los tableros de iPhone del 2026-12-18.
- **Capturas, GIF y grabación del README tomados de nuevo con `v0.6.4`**: `demo-corto.gif`, las cinco composiciones `movil-*.webp` y las tres imágenes fijas muestran ya a Sofía con «Descanso obligatorio», la sesión de calidad en Z4 de Carlos y «Estado físico»; textos alternativos y pies de foto descritos de nuevo. El GIF corto se puede reproducir con `apps/web/scripts/record-short-gif.mjs` y entra en la prueba de presupuesto de tamaño; la guía «Grabar la demo» usa el servidor de desarrollo de Vite. Se quitan restos sin uso (`VITE_ENABLE_LIVE_COACH` en `.env.example`, una excepción de `.gitignore` de `assets/`) y `pyyaml` pasa a ser dependencia de desarrollo de la API, que ya usaba una prueba. El README deja de incluir la grabación larga de la maqueta (se borran `demo-movil.webp` y `.mp4`), y la latencia de Groq (p95 de 2,2 s) aparece junto a la del modelo local.
- **Documentación técnica alineada con el código de `v0.6.4`** (#405): el recorrido de arquitectura, el detalle técnico, los diagramas, el esquema de la base de datos, la evaluación RAG, las pruebas y CI, el despliegue y la guía de grabación describen ya la demo en vivo con Groq, el *guardrail* `UNGROUNDED_TERM` con su resultado `trimmed`, los seis *jobs* de CI y los cuatro perfiles Demo; los ADR 002, 004, 005, 006, 013 y 017 llevan notas fechadas en lugar de reescribirse. Se quita la variable sin uso `VITE_ENABLE_LIVE_COACH` de `compose.yaml` y las cabeceras de las 24 fichas de `knowledge/` pasan a ser YAML válido (títulos entre comillas y `refs:` como lista), con el mismo resultado de ingesta byte a byte.

## [0.6.4] - 2026-12-18

### Añadido

- **El Coach ya no nombra zonas ni tipos de sesión que sus citas no respaldan** (#305): el nuevo *guardrail* `UNGROUNDED_TERM` devuelve a reparación un `coach_rationale` con una zona (`Z1`–`Z5`) o un tipo de sesión (rodaje, series, tirada larga, descanso…) que ningún fragmento citado nombra, e indica qué fragmentos sí lo hacen. Si la corrección solo falla por eso o por una cifra sin respaldo, se quitan esas frases (`outcome = "trimmed"`) en lugar de servir el texto genérico del *fallback*; un fallo de seguridad o de estructura sigue yendo al *fallback*, que ahora cita los fragmentos que nombran sus propios términos. Con `qwen4-swift` en local (14 perfiles, dos ejecuciones por lado) las citas respaldadas pasan de 3 y 5 a 9 y 9 de 14, con seguridad, citas del corpus y *Hit Rate@5* en 14/14 y los *fallback* en 0-1. La comprobación sigue siendo léxica; la comparación con un juez semántico que pide #305 queda pendiente (doc 08 §7.11).

## [0.6.3] - 2026-12-18

### Añadido

- **Recorrido de 60 s y «Acerca del proyecto» en la vitrina de la demo**: en portátil, un botón del encabezado abre 4 pasos guiados (Coach con «Ver evidencia utilizada» resaltada, regla de veto por fatiga, sesión perdida sin acumular y plan de Entreno) que cambian de perfil y de vista con el estado existente, sin backend; en móvil, «¿Qué mirar?» abre los mismos pasos en una hoja. Se cierra con Escape y el cierre se recuerda solo en `sessionStorage`. El panel lateral añade el bloque «Acerca del proyecto» (enlaces al repositorio y al README, versión y autoría por usuario de GitHub).

### Documentación

- **«Del diseño a la app» en el README**: el panel de evidencias del Coach como tablero de Penpot junto a la misma pantalla en la demo, para que la fase de diseño se vea sin acceso al archivo de Penpot.
- **La primera pantalla del README vende el proyecto en inglés** (resumen en inglés arriba, el resto sigue en español): frase de presentación, botón de la demo en vivo, GIF de 21 s (`demo-corto.gif`, 1,1 MB) con el recorrido Resumen, briefing, Coach con «Ver evidencia utilizada» y Entreno, bloque «Try it in 30 seconds», «What I built» con cifras, *stack* en palabras clave y tres capturas de `v0.6.2` (`movil-vistazo.webp`). El aviso del art. 50 y los límites quedan a la vista arriba; el detalle anterior baja a «English summary» y a la guía en español. Capturas, grabación de 60 s y la insignia de la demo se han vuelto a tomar con el código de `v0.6.2` (datos inventados).

### Corregido

- **Detalles vistos en una revisión de usabilidad sobre producción** (pruebas manuales, 2026-12-18): los nombres de escenario de la vitrina ya no se cortan a media palabra («Elena · Sesión no reali…»), pasan a dos líneas; el chip de objetivo de Nutrición muestra la unidad («Mantenimiento · ±0 kcal», «Volumen · +250 kcal») en lugar de un «0» suelto.
- **Un solo nombre en español para la métrica de 0 a 100** (visto en la revisión de usabilidad): «Fitness Score» pasa a «Estado físico» en Salud, el *briefing*, el perfil y el día 1, como ya decía Resumen. Una prueba impide que vuelva la etiqueta en inglés.
- **El Coach y el plan de hoy ya cuentan lo mismo en el escenario por defecto** (visto en la revisión de usabilidad): la maqueta de Carlos mostraba «Rodaje aeróbico Z2 + Tren Superior A» mientras el plan guardado y la instantánea del Coach de `demo-optimo` son una sesión de calidad en Z4. La maqueta pasa a «Sesión de calidad Z4 · 50 min + Tren Superior A» (gimnasio ligero de tren superior tras un día duro) y una prueba lo ata a ese plan. La API ya tenía plan e instantánea alineados (`test_rf14_migrations_and_snapshots.py`).
- **Los tres perfiles demo restantes cuentan lo mismo que su plan guardado y la instantánea del Coach** (continuación del punto anterior; el recorrido de 60 s lleva a Sofía y Elena): Sofía pasa de «rodaje suave Z2 · 30 min» a **descanso obligatorio por veto** (el plan guardado de `demo-fatiga` ya es descanso y el Coach lo confirma; se conserva «Hacer otra cosa» como actividad contra la recomendación y «Aceptar descanso»); Marcos pasa de «cambio sugerido, Series 4×1.000 m» a la **doble sesión guardada** (rodaje Z2 de 45 min y Tren Superior A con la bandera `HYBRID_SPACING`) y su nombre pasa a «Marcos · Doble sesión»; Elena pasa de descanso a **rodaje suave Z2 de 30 min**. La prueba `copyAndPlanConsistency.test.ts` lee las instantáneas del repositorio y comprueba los cuatro escenarios.

## [0.6.2] - 2026-12-18

### Documentación

- **El README declara los colores hexadecimales heredados** fuera de los *tokens* de diseño (unos 490 en la maqueta móvil) en «Limitaciones conocidas», con la prueba `designTokenLeaks.test.ts` que impide que crezcan (#383).
- **Primeros resultados de `eval-rag` con un modelo en la nube** (Groq, `openai/gpt-oss-20b`, 2026-12-16 a 2026-12-18): 11 de 14 perfiles medidos; 11/11 superan los *guardrails*, citan solo el corpus y aciertan en *Hit Rate@5*; p95 de 2,2 s; **solo 2/11 con las citas respaldadas por el texto** (modelo local: 7/14). README y doc 08 §7.10 con la tabla, el antes y después del arreglo y lo que no demuestran (#303).

### Seguridad

- **El límite de frecuencia del *firewall* cubre todas las rutas de la API** (auditoría de seguridad): la regla de 120 peticiones por 60 s y por IP contaba solo `/api/*`; ahora cuenta también `/health`, `/ready` y las rutas inexistentes, que hacían una consulta a la base de datos sin límite. Publicada en Vercel el 2026-12-18; el JSON versionado y el doc 12 §4.1–4.2 reflejan la configuración real.
- **Dependencia transitiva `semver` fijada en 7.8.6** (alerta de Dependabot, moderada): las versiones anteriores tenían un ReDoS al analizar rangos; se añade un *override* de pnpm como los de `cross-spawn` y `js-yaml` (#387).

### Corregido

- **Demo en vivo con Groq: el `400 json_validate_failed` ya no tira la ejecución a la primera**: la tanda de `eval-rag` del 2026-12-18 mostró `LLM_HTTP_400: invalid_request_error: json_validate_failed` en varios perfiles. Con Groq ese error se reintenta una vez con la misma petición (mismo hueco de reintento que un `429` o un `5xx`, cuenta contra el presupuesto, el peor caso sigue en 4 llamadas) y, si se repite, se sirve el *snapshot*; el registro guarda solo el código depurado, nunca `failed_generation`. La petición a Groq añade `max_completion_tokens = 4096` y `reasoning_effort = "low"` en `openai/gpt-oss-*`, para que el razonamiento no agote la salida antes del JSON. El esquema estricto se genera del modelo Pydantic del borrador (`app/agent/strict_schema.py`) y es idéntico al anterior; Mistral y el modelo local no cambian. Pruebas sin red en `tests/unit/test_groq_structured_output.py`.
- **El regulador de tokens por minuto ya no se bloquea para siempre tras una ejecución grande**: el estimador usa el consumo real de la ejecución anterior; si esa ejecución pasaba del tope (8.356 tokens frente a 8.000 en la tanda de `eval-rag` del 2026-12-18), ninguna ejecución posterior cabía y la demo servía el *snapshot* (o el *runner* esperaba) indefinidamente. Ahora una ventana vacía siempre admite la ejecución; el `429` del proveedor sigue mandando. Prueba en `tests/unit/test_live_budget_tpm.py`.
- **El pie del perfil muestra la versión real** (auditoría de paridad con Penpot): decía «DailyFitness v1.0» con el proyecto en 0.6.x; ahora lee la versión de `apps/web/package.json`, la única que se sube al publicar (#389).

## [0.6.1] - 2026-12-18

Corrige la ubicación del paginador de sesiones de `0.6.0`, actualiza las capturas y la grabación de la demo y recoge una ronda completa de auditorías (pruebas manuales, tres auditorías de dominio, seguridad y lógica web) con sus arreglos.

### Cambiado

- **Barrido mecánico de colores a tokens en la maqueta móvil** (ronda de QA visual): 583 literales hexadecimales de `apps/web/src/mobile` cuyo valor es exactamente el de un token (`bg-[#007AFF]` → `bg-domain-running`, `fill="#FFFFFF"` → `var(--color-surface-card)`, …) pasan a la clase o variable del token en 25 archivos; los literales bajan de 1074 a 491 y las 28 capturas de las pantallas principales son idénticas byte a byte antes y después. Una prueba nueva (`designTokenLeaks.test.ts`) impide que vuelvan literales con valor de token y que el total de literales suba por encima de 491.
- **Pruebas nuevas de la API a partir de las propuestas de las pruebas manuales**: errores de `POST /training-plan/generate` (400 de proveedor y clave, 404 sin historial, 502/503, guardado del plan), el 422 del handler de `daily/decision` y `plans/preview`, el 404 de la sincronización de Garmin, los límites del presupuesto diario, las ramas defensivas del lector FIT, los títulos de `problem+json`, las reglas de Perfil y la vía en vivo del Coach (503 y quién se guarda). Solo pruebas: la cobertura de `app/` pasa de 57 a 26 líneas sin cubrir.
- **El ejecutor de `eval-rag` con Groq guarda el texto del error del proveedor** (#344): cuando una llamada falla (`provider_error`), el registro de la ejecución añade `error_detail` con el mensaje ya depurado de claves y datos, y lo muestra en la línea de progreso, en lugar de dejar solo el código genérico. Solo afecta a `tests/evals/groq_runner.py`, que no forma parte de la API.
- **Dos casos límite documentados sin cambiar el comportamiento** (auditoría de dominio): el doc 10 §4.1 explica que el modo regreso cuenta hoy como día sin sesión hasta que se registra una (con la última carrera hace exactamente 28 días se activa y, si hoy se corre, se desactiva ese día), y el doc 02 explica que en perfiles extremos proteína y grasa mínima pueden superar las kcal del día.
- **README rehecho para quien revisa el proyecto**: bloque «Para quien revisa el proyecto» en la primera pantalla, índice compacto y «Cómo se construyó» tras la demo; los diagramas detallados, las tablas de `eval-rag` y el arranque y las pruebas completos pasan sin cambios a `docs/core/14-DETALLE-TECNICO.md`, y la trazabilidad deja de afirmar que cada cambio cierra un *issue*.
- **ADR-013 pasa a política aceptada**: la demo puede usar Groq porque solo envía datos inventados y sin identificadores; antes de procesar usuarios o datos personales reales se migra a un proveedor alojado en la UE con DPA, sin entrenamiento con datos de API y `json_schema` estricto, y la elección concreta se difiere hasta un disparador (primer usuario real, cuentas #311 o datos de Garmin fuera del equipo). El README, el doc 09, el doc 12 y los índices dejan de llamarla «decisión abierta».
- **README**: nueva sección «Verifica la metodología en 2 minutos» (requisitos, diseño, ADR, contrato, pruebas, puerta de calidad, seguridad, gobernanza, límites y la trazabilidad de `CU-10` de punta a punta), un aviso breve para quien revisa el proyecto en la cabecera y la viñeta «Methodology at a glance» en el resumen en inglés.
- **Resumen: la tarjeta «Entrenamiento» es un paginador**: la primera diapositiva es la sesión de running de hoy y, deslizando o con los puntos, aparece una vista previa de la sesión de gimnasio (rutina, minutos, hasta 3 grupos musculares, primer ejercicio y «Abrir entrenamiento», que abre Live Gym). Con una sola sesión hoy no hay puntos; la diapositiva seleccionada se conserva al volver de un detalle. Sustituye a los puntos decorativos y a la fila «Gimnasio · …» del pie (#338).
- **Capturas y grabación de la demo**: `movil-portada.webp`, `demo-movil.webp` y `.mp4` y las imágenes fijas se han vuelto a tomar con el código de esta versión (deslizamiento de la tarjeta «Entrenamiento» del Resumen a la vista previa de gimnasio y vuelta, y pestaña Entreno con las dos tarjetas completas), con datos inventados; el guion `record-demo.spec.ts` incluye ese tramo.

### Corregido

- **El plan de 4 semanas generado en vivo solo pone sesiones en los días que el deportista puede entrenar** (visto en las pruebas manuales): `POST /api/v1/training-plan/generate` no leía los días disponibles del objetivo guardado, así que un modelo podía proponer (y el plan guardaba) sesiones en días que el deportista marcó como no disponibles, al contrario que el plan de arranque y ADR-012. Ahora los días llegan al *prompt* (`training_days`), una regla nueva `UNAVAILABLE_DAY` rechaza una sesión en un día libre no disponible, la reparación por código lo deja en descanso y el plan de respaldo mueve las sesiones de la semana tipo al día disponible más cercano donde no rompen ninguna regla. Sin objetivo guardado, los 7 días siguen disponibles. Docs 10 §4 y 08 §5.2 al día.
- **La instantánea del principiante de la demo (`demo-inicio`) sigue su curva** (seguimiento de una corrección anterior): el plan guardado seguía en 1,0 / 1,05 / 1,05 / 0,7; se regeneran solo el plan y las dos prescripciones de `demo-inicio` con el modelo local `qwen4-swift` (Basalt) por el mismo cauce y las mismas validaciones, y el plan queda en 1,0 / 1,0 / 1,05 / 0,7 con las 25 reglas de calidad cumplidas. Una prueba de integración compara la serie guardada con `LEVEL_RULES`. Los otros tres perfiles no cambian.
- **Pequeños arreglos de la auditoría de lógica web (ronda 2)**: los porcentajes llevan espacio antes del signo en toda la maqueta («62 %» en fatiga, ritmos, pasos, SpO₂, fases de sueño, grasa corporal y progreso de peso); el progreso de peso muestra «0,0 kg logrados» en lugar de «−0,0»; una hoja sin nada que pulsar recibe el foco sin convertirse en una parada de tabulación; una versión de producción sin `VITE_API_BASE_URL` (que apuntaría a `localhost`) muestra un aviso visible en lugar de fallar en silencio; y se eliminan tres tablas de etiquetas sin uso y 21 reexportaciones del barril `data/` que nada importaba.
- **Un valor nuevo de la API ya no tumba el panel** (auditoría de lógica web, ronda 2): un `hrv_status`, `acwr_status` o disciplina de sesión que esta versión de la web no conoce se muestra como «Sin clasificar» con un color neutro en lugar de dejar Resumen, Salud y el calendario de constancia con el mensaje de error de red.
- **El perfil creado por el usuario fecha todo con su propio «hoy»**: tras el alta, el plan usaba la fecha real pero la cabecera del briefing seguía en «Sábado, 5 de diciembre», igual que la cabecera de Resumen sin datos de la API, el registro de actividad, la última actividad, el historial, el resumen de gimnasio y el registro de peso. Ahora el perfil creado por el usuario toma esas etiquetas del «hoy» de la fuente de datos (fecha local del dispositivo con la API) y los perfiles demo siguen en el `as_of` de la API (5 dic 2026). La hora del registro de peso es la hora local real para el usuario (la demo mantiene 07:35), el identificador de cada registro ya no depende del reloj, y las gráficas sin datos de la API cuentan sus días desde ese mismo «hoy» en lugar de la fecha de Madrid.
- **La aplicación ya no puede quedarse en una página en blanco ante un error de dibujo** (ronda de QA visual): una frontera de errores en la raíz muestra un aviso en castellano con «Reintentar» si un componente falla al renderizar. El síntoma descrito (página en blanco con la API caída) no se reproduce: el script abortaba `**/api/**`, que también captura los módulos `/src/api/*.ts` del servidor de Vite; con la API caída la maqueta ya mostraba su tarjeta de error. Prueba e2e nueva con todas las llamadas `/api/v1` caídas.
- **Objetivos táctiles de al menos 44×44 px, contraste y textos completos en la maqueta móvil** (ronda de QA visual): nueva utilidad `hit-area` (área de pulsación de 44 px sin cambiar el tamaño visual) en los pasos del Gimnasio en vivo, la navegación y el cierre del briefing, los enlaces del cajón de evidencia, las celdas del plan, los modales de Nutrición, el menú, el onboarding y el ajuste de entrenamiento; la tinta de Grasas (`color.macro.fatInk`) pasa de `#9A6700` a `#8A5C00` (4,25:1 → 5,07:1 sobre `#EFEFF4`); el ajuste de entrenamiento en solo lectura deja de atenuar el texto con opacidad (gris `#6C6C72`, ≥ 4,5:1); la duración de la sesión del combustible, las cifras de la última carrera, el objetivo de Entreno y el aviso de seguridad del briefing se parten en dos líneas en lugar de cortarse con «…»; la tira de estructura de Resumen lleva leyenda. Prueba e2e nueva con los controles de Live Gym, plan, briefing, evidencia, modales y onboarding.
- **La trampa de foco de las hojas incluye los desplegables `<summary>`**: el selector de elementos enfocables de `useModalA11y` no contaba `details > summary`, así que en una hoja cuyo último elemento enfocable es un desplegable (p. ej. el cajón «Evidencia utilizada» con citas sin enlaces DOI ni URL) Tab volvía siempre al botón «Cerrar» y «Detalles técnicos» no se podía abrir con el teclado. Con citas con enlaces (la demo actual) ya se alcanzaba.
- **Las pruebas e2e ya no caducan el 19 de abril de 2027**: tres especificaciones que se incorporan contra FastAPI con el reloj real (`phone-main-flow`, `training-and-gym`, `data-views`) elegían carreras fijas el 18 y el 25 abr 2027; desde el día siguiente la API las rechaza por no ser futuras y la CI de `main` fallaría en todas las PR. Ahora eligen la carrera a los mismos días de hoy que tenían respecto al día de la demo (134 y 141) y comprueban la etiqueta que devuelve `pickRaceDayFromToday`.
- **Un error interno ya no aparece en inglés en la pantalla**: si algo fallaba al preparar los datos (p. ej. la API añade un estado de VFC que esta versión de la web no conoce), la tarjeta de error de Resumen mostraba «Cannot read properties of undefined (reading 'label')». Ahora solo se muestra el texto de los errores que la fuente de datos lanza a propósito (ya redactados en español); cualquier otro error muestra el mensaje en español de esa acción. Afecta a las ocho acciones asíncronas de la maqueta y al guardado de la configuración de entrenamiento.
- **La fecha de carrera cuenta desde el mismo «hoy» que la API**: en la demo en vivo el calendario de «Fecha objetivo» dejaba elegir desde el 5 dic 2026 (el día fijo de la demo) y contaba las semanas desde ese día, pero la vista previa del plan manda la fecha real del navegador y la API rechaza una carrera que no sea posterior a hoy; elegir, por ejemplo, el 10 dic 2026 el día 18 acababa en el error 422 de «Revisa tus respuestas», y las semanas mostradas no eran las del plan. Ahora el calendario y las semanas usan el «hoy» de la fuente de datos (fecha local en la API, el día de la demo en las simulaciones): solo se pueden elegir días desde mañana hasta hoy + 730, y si la fecha de carrera por defecto (18 abr 2027) ya ha pasado se propone una a 19 semanas. El aviso «Plazo corto» compara ahora el número de semanas del plan tal como lo cuenta la API (días ÷ 7 + 1), así que ya no avisa cuando el plan no se acorta (p. ej. un 10K a 49-52 días). Pruebas con el reloj fijado en días hostiles (cambios de hora, fin de año, 29 de febrero) y varias zonas horarias.
- **Las validaciones del dominio rechazan `NaN` e infinitos** (auditoría de dominio): `require_positive`, `require_non_negative` y `require_range` dan el mismo `DomainValidationError` que a un valor fuera de límites. Antes un `NaN` pasaba (toda comparación con él es falsa) y, por ejemplo, una lectura de VFC `NaN` llegaba al cálculo. La API ya los rechazaba en la entrada; esto protege la ingesta local de Garmin. Regla añadida a la tabla de casos límite del doc 02.
- **Documentación al día** (ronda 2 de QA): la tabla de plantillas de consulta lista las 16 de `knowledge/query_templates.json` y una prueba vigila que no vuelvan a divergir; tres etiquetas de los *fixtures* demo recuperan sus tildes; ADR-002 anota que Recharts ya no se usa; el README cita las pruebas de la CI de `main` (2393 de la API y 316 de la web); y se retira de las versiones antiguas la viñeta sobre el «hoy» de la demo que una edición automática había repetido bajo cada «Corregido».
- **El «hoy» de la demo es un único día en toda la maqueta móvil** (ronda 2 de QA): el briefing y Entreno decían «Viernes, 4 de diciembre» mientras Resumen, Salud y Nutrición, que vienen de la API demo (`as_of` 2026-12-05), decían «Sábado, 5 de diciembre», y la puntuación Fitness del briefing (86/52/74/81) no coincidía con la de la API (88/45/82/88). `CANONICAL_MOCK_DATE_ISO` pasa a 2026-12-05 y de ella derivan la cabecera, el briefing, la hoja del plan, el historial y los rótulos de actividad; en los cuatro perfiles demo el sábado es el día de hoy y el viernes ya está hecho. La prueba `demoToday.test.ts` falla si dos pantallas vuelven a discrepar.
- **El plan de respaldo del Coach respeta el tope de carrera del nivel en los días dobles**: con un techo Z2 o Z3 (p. ej. `MODULATE_TO_Z2`), un día de carrera y gimnasio se cambia por un rodaje suave, y su duración solo se limitaba por el volumen de toda la sesión, que incluye la fuerza; un principiante con tope de 22 min (110 % de su carrera más larga de los últimos 30 días, doc 11 §2.2) recibía 30 min, que la propia guarda rechaza (`RUN_PEAK`). Ahora el rodaje nunca pasa ese tope. Nueva prueba de rejilla: el respaldo pasa siempre `check_draft` (tipos de sesión, niveles, topes y *flags*).
- **El aviso del Art. 50 es un único texto en la maqueta móvil** (ronda 2 de QA): `RNF-05` pedía una variante «Propuesta generada con IA…» para la vista móvil que el código había unificado a propósito el 2026-12-14 (idéntica al `ai_disclaimer` de la API y al README); se corrige el requisito y una prueba (`copyConsistency.test.ts`) vigila que el README, `RNF-05` y `06-COMPONENT_SPECS` citen el mismo texto que `MOBILE_AI_NOTICE`.
- **Espacio ante `%` unificado en el texto de la app** (revisión de textos de la ronda de QA): «Eficiencia 91 %», «−18 %», «Descanso (30 %)», porcentajes de sueño, composición corporal y objetivo de nutrición ya no omiten el espacio que usa el resto de la app (convención es-ES). Se actualizan las pruebas que lo fijaban.
- **El avance semanal no deja subir una semana de puesta a punto** (auditoría de dominio): el factor de una semana `taper` venía tal cual del esquema que envía el navegador (hasta 2,0) y se saltaba el tope de +10 % y los mínimos de nivel y `ACWR`. Ahora nunca pasa del primer factor de la puesta a punto (0,75). CU-08 lo recoge.
- **El cajón «Evidencia utilizada» muestra el `chunk_id` y la relevancia de cada cita** (RF-10 / CU-04): un apartado plegable «Detalles técnicos» (cerrado por defecto, accesible con teclado) enseña el identificador del fragmento en monoespaciado y «Relevancia 0,87» con una línea que la explica, sin jerga de RRF. El README ya no promete una puntuación RRF visible.
- **El tope de carrera del 110 % ya no lo fija un inicio accidental** (auditoría de dominio): una sola carrera grabada de menos de 2 min en 30 días dejaba el tope en 1 min (o 0) y el plan mostraba carreras de 1 min. Ahora las carreras grabadas de menos de 10 min no cuentan y el tope nunca baja de 10 min. Docs 10 §4.1 y 11 actualizados.
- **Prueba del guardián de privacidad en Windows**: `test_privacy_guard.py` usaba el primer `bash` del `PATH`, que en Windows suele ser el lanzador de WSL y no abre rutas de Windows (20 pruebas fallaban con código 127); ahora busca el `bash` de Git for Windows (junto a `git` o en su carpeta de instalación) y solo se omite, con el motivo dicho, si no hay ninguno. En Linux y en la CI no cambia nada y la guardia comprueba lo mismo.
- **No hay días duros desde la fecha de carrera** (auditoría de dominio): con un maratón al día siguiente, el plan inicial ponía una sesión de calidad `Z4` el mismo día de la carrera y seguía con rodajes y una tirada larga los días después; el esqueleto de 4 semanas hacía lo mismo si la carrera caía dentro de la semana 4. Ahora el día de la carrera y los 2 siguientes son descanso, y hasta el 7.º día después, como mucho suave (la calidad, las series y la tirada larga pasan a rodaje suave; en el plan inicial, el gimnasio pesado pasa a la sesión ligera de tren superior). El contrato no cambia (la carrera no es un tipo de sesión). Nueva propiedad sobre objetivos × distancias a la carrera; doc 10 §4 y nota en ADR-012.
- **Progresión semanal del principiante (RF-03)**: el esqueleto de periodización usaba la misma curva (1,0 / 1,05 / 1,1 / 0,7) para todos los niveles; ahora el principiante sigue la documentada en la sección 4.1 del doc 10 (1,0 / 1,0 / 1,05 / 0,7) en la vista previa del plan, el esqueleto de 4 semanas, los bloques de carrera y el semanal que avanza el plan, con el tope del ACWR sin cambios y sin tocar a intermedio ni con experiencia. La instantánea de `demo-inicio` se regenera aparte (ver «Corregido» más abajo).
- **Con un aviso de seguridad P0, la recuperación activa del Coach es corta y en `Z1`** (auditoría de dominio): el veto (0 % de recorte en la tabla del doc 02) dejaba servir una «recuperación activa» tan larga como la sesión prevista (75 min en `Z1`), mientras que un aviso más suave (`MODULATE_TO_Z2`) la limitaba a 60. Ahora, con `SEVERE_BIOMETRIC_ANOMALY`, `VETO_Z4_Z5` u `OVERLOAD_SPIKE`, la recuperación activa es solo `Z1`, dura 20 min como máximo y nunca más que el recorte del aviso de volumen más suave (nuevo código `P0_RECOVERY`). La tabla del doc 02 no cambia. La propiedad «entradas peores nunca aflojan la decisión» comprueba ahora también el volumen.
- **La prueba e2e del flujo principal ya no depende del día de la semana**: el plan inicial lo construye el servidor con la fecha real, así que en un día de descanso la tarjeta del día 1 muestra «Ver briefing» en lugar de «Empezar sesión» y la prueba fallaba (p. ej. en jueves). Ahora se ejecuta dos veces, forzando que hoy sea un día de sesión (hoy es el día de tirada larga) o de descanso (hoy no está disponible), y cada variante comprueba lo que debe mostrar.
- **Entreno**: la pestaña vuelve a mostrar la tarjeta de running y la tarjeta completa de gimnasio (mapa corporal, barra, tres ejercicios y «Elegir otra rutina») por separado, sin paginador ni puntos; el paginador de «Sesiones de hoy» (#299) estaba pensado para la tarjeta «Entrenamiento» del Resumen y se traslada allí (#339).
- **Gimnasio en vivo**: el temporizador de descanso vuelve a empezar con el tiempo de recuperación completo al marcar una serie como OK (#337).
- **Pruebas e2e**: la prueba del alta ya no supone que el plan de aviso corto tenga un día de descanso hoy, así que no depende del día de la semana (#340).

### Seguridad

- **Imagen `pgvector` y CLI de Vercel fijados** (auditoría de seguridad): `compose.yaml`, `scripts/dev/worker-db.compose.yaml` y el servicio de base de datos de la CI usan `pgvector/pgvector:0.8.7-pg17@sha256:…` en lugar de solo la etiqueta, y `deploy.yml` instala el CLI de Vercel en versión exacta sin *scripts* de instalación. No se añade *lockfile* a propósito: en el *runner* solo se instalan `vercel` y su binario nativo, ambos fijados por el propio CLI, y un *lockfile* listaría unos 360 paquetes opcionales de otras plataformas (uno con `tar` 7.5.11 y avisos abiertos) que darían alertas imposibles de corregir. SECURITY.md y docs 07 y 12 actualizados.
- **Las cabeceras de IP solo cuentan donde las escribe un *proxy*** (auditoría de seguridad): `x-real-ip` / `x-forwarded-for` se aceptaban siempre, así que fuera de Vercel (`compose.yaml`, la imagen Docker) cualquiera elegía su propio tope por IP. Ahora solo cuentan con `VERCEL` (lo define Vercel en cada despliegue) o `TRUST_PROXY_HEADERS=true`; si no, cuenta el par del *socket*, y el arranque avisa (`client_ip_headers_untrusted`) si la demo en vivo está activa en producción sin confiar en ellas. Además, la API se niega a arrancar con `APP_ENV=local` en Vercel (`APP_ENV_LOCAL_ON_VERCEL`). `.env.example`, doc 12 §6.5 y ADR-014 actualizados.
- **Dos afirmaciones de seguridad corregidas en la documentación** (auditoría de seguridad): el doc 12 §3 decía que los `422` repiten la entrada del cliente, cuando desde la tercera tanda solo devuelven `loc` y `type`; y el README decía que la demo «no admite claves ni Modo Live», anterior a la vía en vivo del servidor: ahora explica que no admite claves propias y que su única llamada a un modelo usa una clave del servidor que nunca sale de Vercel.
- **El tope por IP de la demo en vivo agrupa cada IPv6 en su /64** (auditoría de seguridad): la clave era la dirección completa, así que quien tiene una /64 (2^64 direcciones) podía rotar dentro de ella y estrenar tope en cada petición; y cualquier texto en la cabecera de IP contaba como un cliente nuevo. Ahora una IPv6 cuenta como su /64, una IPv4 vista como IPv6 (`::ffff:…`) como la IPv4, y un valor que no es una dirección como el par del *socket*. Hoy la API no tiene dirección IPv6 (sin registro AAAA), así que es preventivo.
- **Un `500` inesperado lleva ya todas las cabeceras** (auditoría de seguridad): el manejador de errores de Starlette queda fuera de todos los *middlewares*, así que un `500` salía sin cabeceras de seguridad, sin `X-Request-ID`, sin `Cache-Control: no-store` y sin CORS, aunque el doc 12 decía lo contrario. El nuevo *middleware* más interno `catch_unexpected` lo convierte en el `problem+json` `INTERNAL_ERROR` y deja la traza solo en el registro.
- **El presupuesto diario de la demo en vivo falla cerrado** (auditoría de seguridad): si la tabla compartida `live_budget_usage` no respondía en 300 ms, cada instancia pasaba a su propio contador en memoria, y bastaba con ocupar el *pool* con peticiones simultáneas para que cada instancia gastase el tope global entero (una prueba con dos instancias admitía 4 ejecuciones con un tope de 2 y el contador compartido seguía en 0). Ahora la ejecución se rechaza con el nuevo motivo `budget_store_down` y se sirve el *snapshot*, sin 5xx. ADR-014 (nota del 2026-12-18), doc 12 §6.5, doc 08 y diagramas actualizados.
- **La guarda de privacidad detecta claves de la API de Neon** (auditoría de seguridad 2026-12-18): `tools/privacy-guard.sh` buscaba URL de conexión de Neon con contraseña, pero no las claves `napi_…` de su API, que controlan todo el proyecto de base de datos (ramas, roles y contraseñas), no un solo usuario. Nueva forma en la lista de credenciales y caso en `test_privacy_guard.py`.

## [0.6.0] - 2026-12-14

Primera versión publicada desde `0.5.0`. Las secciones `0.5.1` y `0.5.2`, que nunca se etiquetaron ni se publicaron, se fusionan aquí.

### Añadido

- **Coach en vivo en la demo pública con Groq**: proveedor `groq` solo de servidor (clave nunca en la petición, URL fija `https://api.groq.com/openai/v1`), elegido con `LIVE_PROVIDER=groq|mistral` (por defecto `mistral`); un único *kill switch* (`ENABLE_LIVE_DEMO`) y presupuestos genéricos (`LIVE_DAILY_BUDGET`, `LIVE_DAILY_BUDGET_PER_IP`; los nombres `ENABLE_MISTRAL_LIVE` y `MISTRAL_DAILY_BUDGET[_PER_IP]` siguen funcionando). Groq está alojado en EE. UU. y solo es aceptable porque la demo envía datos inventados; la versión oficial usará un proveedor solo de la UE (ADR-013, propuesto) (#261, #285).
- **Presupuesto diario de la demo en vivo compartido entre instancias**: tabla `live_budget_usage` (migración 017) con reserva atómica; el ámbito por IP es un HMAC diario, nunca la IP en claro; si la base no responde en 300 ms se usa el contador en memoria (#289).
- **Gobernador de *tokens* por minuto** (`LIVE_TPM_LIMIT`, `0` = apagado): sirve el *snapshot* al instante cuando la ventana o un 429 (`retry-after`) no admiten otra ejecución; el presupuesto cuenta **llamadas al proveedor** (reserva el peor caso de 4 y devuelve las no usadas) (#277).
- **Guarda de configuración**: la API falla en voz alta (una línea de registro y `/ready` con `live_demo: "misconfigured"`) cuando los topes de la demo en vivo no admiten ni una ejecución (#284).
- **Monitorización sintética programada** de la demo pública (`tools/smoke-prod.sh`, flujo `synthetic-monitoring.yml`) (#287).
- **Comprobación de la documentación en la CI**: enlaces, anclas y rutas citadas (#283).
- **Pruebas de mutación del dominio puro**: primera pasada sobre los módulos críticos de seguridad (#281) y segunda sobre diez módulos más (`training_load`, `hrv_recovery`, `progression`, `strength_progression`, `athlete_level`, `session_targets`, `health_trends`, `fitness_score`, `plan_skeleton`, `cold_start_plan`: de 63-93 % a 96-100 %, vivos restantes equivalentes); guía `docs/backend/10-PRUEBAS_DE_MUTACION.md` (#290).
- **Pruebas de la API**: *fuzz* con Schemathesis (#275), segunda tanda de pruebas de propiedades del dominio (#263) y ejecutor de `eval-rag` con límite de ritmo y reanudable para el plan gratuito de Groq (#286).
- **Vista móvil**: pasada de accesibilidad con axe, teclado y objetivos táctiles (#266); mensaje de límite con tiempo de espera y pruebas de los estados de error (#276); carga diferida de pantallas con presupuesto de tamaño del *bundle* (#268); activos de la demo reproducibles con *script* de captura (#280).
- **Dependency review** en las PR (#278) y comprobación de los correos de autor de los *commits* (`tools/check-commit-emails.sh`) (#269).
- **Pruebas de la API y de la web**: tabla *red-team* del filtro no-MDR de salida (#318); cobertura de los servicios de niveles, carreras, historial y rutinas (#319); tercera tanda de pruebas de propiedades del dominio, 19 propiedades (#321); tercera pasada de mutación sobre `records` (51,7 % a 100 %) y `strength_records` (42,5 % a 95,0 %) (#327); pruebas unitarias de utilidades de fecha, ayudantes del *briefing*, textos de evidencia, *steppers* y accesibilidad de los modales (#317).
- **Pruebas e2e de la vista móvil**: Salud, Nutrición y Live Gym (#333); *reflow* a 320 px, colores forzados, texto grande y contraste (#328).
- **Documentación de la API**: descripción de las 38 rutas que no la tenían y ejemplos en los esquemas del contrato OpenAPI, sin cambios de comportamiento (#322).
- **Documentación**: diagramas de arquitectura en Mermaid (`docs/core/ARQUITECTURA_DIAGRAMAS.md`) (#320) y ADR-014 a ADR-018 (presupuesto compartido de la demo, gobernador de *tokens* por minuto, paginador de Entreno, versión única, monitorización sintética) (#315).
- **Seguridad y cadena de suministro**: licencias de terceros en `NOTICE` y `pip-audit` con lista de riesgos aceptados (#325); la guarda de privacidad detecta además rutas `.fitlog`, correos, coordenadas, IBAN, teléfonos y datos de perfil de Garmin (#329).
- **Desarrollo local**: *scripts* `doctor` y `up` para preparar el entorno con un solo comando y sección «Inicio rápido» en `CONTRIBUTING.md` (#331).

### Cambiado

- **Una sola fuente de versión**: `apps/api/pyproject.toml`, `apps/api/app/main.py`, `apps/api/uv.lock`, `apps/web/package.json` y `openapi.json` comparten el mismo número (#269).
- **Un solo sistema de captura de la demo**: el README usa el WebP animado de `docs/assets/demo/` (~60 s) y la guía `docs/frontend/08-GRABAR_LA_DEMO.md` sustituye al sistema de captura y al GIF anteriores (#282).
- **Textos es-ES de la vista móvil revisados** y un único aviso del art. 50 del Reglamento de IA, idéntico al `AI_DISCLAIMER` de la API (#273).
- **Quickstart local verificado desde un clon limpio** y *healthcheck* de la API en `compose` (#274); verificación de las referencias del corpus (#272); auditoría final de honestidad del README, los documentos y el registro de cambios (#264).
- **Gobernanza**: fusiones con correo *noreply* (#269) y sin `--author-email` en los comandos de fusión, que impedía la fusión automática (#279).
- **CI**: flujos endurecidos (#262). **Dependencias**: `uvicorn[standard]` (#240) y `@types/node` (#260).
- Por defecto `LIVE_DAILY_BUDGET_PER_IP` pasa de 5 a 20 llamadas (#277).
- **CI más rápida**: caché de Playwright y de capas de imagen, y las PR que solo tocan documentación omiten los pasos pesados (los *checks* requeridos siguen informando) (#324).
- **Pruebas independientes de la fecha real**: e2e con reloj congelado, `VITEST_FAKE_NOW` para Vitest y `PYTEST_FAKE_TODAY` para las pruebas unitarias de la API (#326); aserciones débiles reforzadas tras una revisión de calidad de las pruebas (#335).
- **Rendimiento de la primera carga**: el color de fondo se pinta antes del JavaScript y el presupuesto del *bundle* de entrada es más estricto (#330).
- **Documentación**: guía de la demo corregida para cambiar de rutina desde el menú de la tarjeta de gimnasio (#301), cifras de versión y migraciones al día (#302) y tercera auditoría de honestidad (cifras de pruebas, ADR 013-018, llamadas de IA de la demo, puertas de auditoría) (#334).
- **Entreno: «Sesiones de hoy» como pager con puntos**: running y gimnasio del mismo día se deslizan en horizontal con dos puntos (el gimnasio es la segunda sesión); la tarjeta de gimnasio pasa a ser breve, con el botón «Empezar entrenamiento», y «…» abre «Elegir otra rutina»; la tarjeta grande con el mapa corporal se ve ahora en el detalle de la rutina. Con una sola sesión no hay puntos (#299).


### Corregido

- **Filtro no-MDR más amplio y guarda de privacidad**; los *endpoints* sin estado quedan documentados (#270).
- **Filtro no-MDR de salida endurecido**: bloquea unidades de dosis, pastillas, antibióticos, recetas y afirmaciones de producto sanitario o de validación clínica, y las variantes de selección y U+034F ya no parten un término (#318).
- **Filtro no-MDR**: ya no rechaza cifras en ml (por ejemplo «60 ml por kilo y minuto» o «500 ml de agua») como si fueran una dosis (#332).
- **Seguridad de la CI**: la saneación de `tools/check-doc-links.mjs` se repite hasta estabilizarse (CodeQL) y las imágenes base de Docker se fijan por *digest* (#323).
- **Filtro no-MDR**: deja de bloquear «frecuencia cardiaca» y resiste los trucos con Unicode (#292).
- **Resumen de errores del proveedor**: se ocultan también fragmentos de la clave (cualquier tramo de 8 o más caracteres compartidos, sin distinguir mayúsculas), claves partidas por caracteres de control o de ancho cero, credenciales *Basic*, `Bearer:`/`bearer=` y claves de Google `AIza`; solo se analizan los primeros 1000 caracteres (#294).
- **Primer día**: «Empezar sesión» en la tarjeta del Día 1 abre la sesión de hoy (gimnasio en vivo o sesión previa de running), no el *briefing* (#297).
- **Maqueta móvil**: los paneles laterales de la demo siguen accesibles en ventanas bajas (#298).
- **Endurecimiento de los *endpoints* públicos** (auditoría M1 y L1): `prescribe-demo` guarda 5 minutos (máx. 16 entradas, por usuario y variante) el *snapshot* almacenado, así que repetirlo no vuelve a leer la base (nunca se guardan resultados en vivo ni 404); `POST`, `PUT` y `PATCH` sin `Content-Length` o con `Transfer-Encoding` distinto de `identity` responden `411 LENGTH_REQUIRED` (antes, el cuerpo fragmentado esquivaba el límite de 64 KiB) (#271).
- **Contrato de la API alineado con los validadores**: `openapi.json` publica `minimum`/`maximum` en cada carga semanal de `plans/advance` y `uniqueItems` en los días y *flags* repetibles; respuestas 400 y fecha y hora locales corregidas tras el *fuzz*; el *fuzz* de regresión ya incluye `positive_data_acceptance` (ST202) (#275, #288).
- **Errores del proveedor LLM diagnosticables**: el mensaje de `LLMError` y el registro añaden un resumen corto y seguro del cuerpo de error (`type`, `code`, `message`; máx. 300 caracteres, claves y `Bearer …` sustituidos por `[redacted]`) y las cabeceras numéricas `retry-after` y `x-ratelimit-*` (#267).
- **`prescribe-demo` devolvía 500** ante errores que no eran del proveedor: ahora cae al *snapshot* ante cualquier excepción y registra solo el tipo y el código seguro; los valores de entorno se limpian de espacios, saltos de línea y BOM (U+FEFF) (#261).
- **Documentación**: se elimina la afirmación de que el plan gratuito de Mistral permite usar la API (responde 402; exige crédito de pago) (#261).

## [0.5.0] - 2026-12-14

### Añadido

- **Vista móvil conectada a más casos de uso**: Resumen, Salud y Nutrición leen `GET /api/v1/users/{id}/dashboard` y marcan como ilustrativo lo que la API no sirve (`CU-01`); el *briefing* muestra la prescripción guardada y la hoja «Evidencia utilizada» (`CU-04`); «Posponer / Descanso» y «Restaurar sesión» recalculan la nutrición con `POST /api/v1/nutrition/recalculate` sin guardar nada (`CU-05`) (#207, #208, #210).
- **Historial semanal real (`CU-08`)**: la semilla Demo incluye el historial de planes semanales, el *dashboard* lo devuelve y el avance semanal de la vista móvil lo muestra (#225, #237).
- **Entreno**: plan de la semana, vista de 30 días con arrastre y barra de estructura proporcional de la sesión (#253).
- **Coach en vivo en la demo pública, primera versión con Mistral (UE)**: `POST /api/v1/coach/prescribe-demo` genera la redacción en el servidor con solo cifras sin identificadores, apagado por defecto (`ENABLE_MISTRAL_LIVE=false`), con presupuesto diario global y por IP, *kill switch* y respaldo al *snapshot* ante cualquier error (#247). Mistral exige crédito de pago (su plan gratuito responde HTTP 402), por lo que la demo usa Groq desde `0.5.1`.
- **Plataforma de la API**: errores `application/problem+json`, identificador de petición, *log* de acceso y *endpoint* de disponibilidad (*readiness*) (#216).
- **Pruebas basadas en propiedades** (Hypothesis) del dominio puro (#212).
- **Medición en producción** de la latencia de los *endpoints* deterministas (#204), grabación reproducible de la demo de 90 s (#220).
- **Resumen en inglés** al inicio del `README.md` (#232).

### Cambiado

- **Vista móvil adaptable**: carcasa responsive con modales contenidos y menú lateral en móvil (#251); anillo del Resumen centrado y *Daily Briefing* sin desplazamiento (#257).
- **Respaldo de las citas**: el anclaje de cifras del razonamiento del Coach en la evidencia citada sube el apoyo léxico de 5 a 10 de 13 casos (#226).
- **Calidad del plan**: los corredores con gimnasio conservan un día de gimnasio ligero cuando los días de carrera llenan la semana (#235).
- **Escritorio retirado**: se elimina la vista de escritorio anterior (≈ 12 500 líneas), sus pruebas E2E y dependencias (`recharts`), y se ajusta la CSP de imágenes (#230, #244, #245, #248, #249).
- **CI y cadena de suministro**: acciones fijadas por SHA, flujo de seguridad, SBOM y Dependabot agrupado (#214), más actualizaciones de dependencias (#238, #239, #241, #242).


### Corregido

- **Gráficos de la vista móvil**: el eje muestra los últimos 7 días terminando hoy y los datos son fieles a la API (#255).

### Seguridad

- El Coach en la nube solo recibe cifras sin identificadores y con presupuesto acotado; la clave del proveedor en vivo vive solo en el servidor (#247; Mistral en `0.5.0`, Groq desde `0.5.1`).
- Cadena de suministro endurecida: acciones fijadas por SHA, SBOM y auditorías de dependencias en CI (#214).
- Auditoría de honestidad de `README.md` y documentación frente al código, la CI y el despliegue (#218); `CODE_OF_CONDUCT.md` (#229).

## [0.4.0] - 2026-12-13

### Añadido

- **Maqueta móvil conectada a la API (`CU-06` a `CU-10`)**: el alta de 8 pasos envía enfoque, objetivo, fecha y disponibilidad a `POST /api/v1/plans/preview` (con aviso de plazo corto y paso de volumen condicional), el avance semanal usa `POST /api/v1/plans/advance`, y la sesión no realizada y la decisión diaria (aceptar o rechazar con veto) también pasan por la API. La demo sigue siendo *stateless* y sin texto libre (`ADR-011`) (#165, #178, #183, #184, #185, #190, #193).
- **Plan de entrenamiento con objetivo de carrera**: el dominio puro calcula la periodización (`ADR-012`), el plan en frío, el avance semanal, la recolocación de una carrera no realizada y la decisión diaria; el perfil guarda objetivo, fecha y disponibilidad semanal (migración 016) (#168, #170, #171, #172, #173, #174, #176).
- **Evidencia para objetivos de carrera**: 4 documentos nuevos en `knowledge/` (5K, media maratón, maratón y Hyrox; 16 fragmentos con referencias verificadas en PubMed), plantillas `race_goal_*` con *embeddings* offline y 4 perfiles `eval-rag` más (`EVAL-11` a `EVAL-14`) (#177).
- **Demo con 4 perfiles de objetivo**: perfiles `demo-optimo`, `demo-fatiga`, `demo-doble` y `demo-inicio` con *snapshots* de plan y prescripciones generados con `qwen3.5-9b-coach`, y métrica de calidad del plan (progresión, descarga y reglas) (#181, #187).
- **Medición del respaldo de las citas**: comprobación léxica determinista (sin LLM) en `eval-rag`, publicada sin umbral (6 de 13 casos respaldados con el modelo real) (#180).
- **Medición de HNSW a escala**: *recall@10* y latencia con vectores sintéticos de 47 a 50 000 filas (`apps/api/scripts/benchmark_hnsw.py`) (#189).
- **Prueba E2E del flujo principal conectado** de la vista móvil con Playwright (#199).
- **Configuración de entrenamiento (`CU-11`)**: de solo lectura en los perfiles Demo y revalidada con `POST /api/v1/plans/preview` en el escenario de alta; también el resumen de la actividad alternativa y el estado del Día 1 (#182).


### Corregido

- **Calidad del plan**: descarga en un primer bloque largo (bloques de 3+1 semanas), días de calidad en las semanas de carga y día de gimnasio ligero de tren superior en lugar de descanso cuando choca con el primer día de calidad (#192, #201).

### Cambiado

- **Evaluación `eval-rag`**: nueva ejecución con 14 perfiles y el modelo real (`qwen3.5-9b-coach`) con 14/14 en las cuatro métricas, 9 borradores aceptados, 5 reparados y 0 sustituidos; mediana 5,3 s, máximo 11,0 s (#152, #197).
- **Latencia del Modo Live** medida con el modelo local (#154).

### Documentación

- **Recorrido de arquitectura** (`docs/core/00-RECORRIDO-DE-ARQUITECTURA.md`) e índice de ADR, `ADR-011` (maqueta móvil conectada) y `ADR-012` (objetivo, fecha y cadencia), casos de uso `CU-06` a `CU-11` y modos de delegación entre agentes (#156, #157, #166, #195).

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

[Unreleased]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.6.6...HEAD
[0.6.6]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.6.5...v0.6.6
[0.6.5]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.6.4...v0.6.5
[0.6.4]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.6.3...v0.6.4
[0.6.3]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.6.2...v0.6.3
[0.6.2]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.6.1...v0.6.2
[0.6.1]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/jesusdltjdev/DailyFitness/compare/v0.1.0-design-freeze...v0.1.0
