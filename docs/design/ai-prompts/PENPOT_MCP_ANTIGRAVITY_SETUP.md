# Guía de Integración: Penpot MCP + Antigravity + Capa `AI_FEEDBACK`

**Proyecto:** DailyFitness  
**Última actualización:** 25 de noviembre de 2026  
**Objetivo:** Conectar **Penpot** (editor vectorial tipo Figma, 100 % gratuito y Open Source) con **Google Antigravity** sin límites de cuota mediante **MCP**, añadiendo un protocolo de capa de garabatos (`AI_FEEDBACK`) para que puedas dibujar correcciones a mano alzada sobre cualquier pantalla y Antigravity las interprete y aplique automáticamente.

---

## 1. Conectar Penpot MCP a Google Antigravity

Tienes dos formas oficiales y gratuitas de conectar Penpot con Antigravity. **Empieza por la Opción A (Remota)** porque no exige dejar ningún terminal abierto.

### Opción A: MCP Remoto Oficial (Recomendada — 2 minutos)

1. Abre tu cuenta en [design.penpot.app](https://design.penpot.app).
2. Ve a **Your account → Integrations → MCP Server** y activa el interruptor (**Status: Enabled**).
3. Pulsa **Generate MCP key** y guarda la clave en un lugar seguro (solo se muestra una vez).
4. Copia la **Server URL** completa que aparece en esa misma pantalla (ya lleva incluido tu parámetro `?userToken=TU_CLAVE`).
5. Registra el servidor en Antigravity usando uno de estos dos métodos:
   * **Método rápido (CLI):** ejecuta en tu terminal:
     ```bash
     npx -y add-mcp -g -n penpot
     ```
     y pega la URL cuando te la pida.
   * **Método manual (`mcp_config.json`):** abre el archivo global de configuración MCP de Antigravity (donde Antigravity descubre automáticamente los servidores MCP):
     * **Ruta oficial (Global):** `~/.gemini/config/mcp_config.json` (en Windows: `C:\Users\<TU_USUARIO>\.gemini\config\mcp_config.json`).
     * *(Nunca guardes tu `userToken` dentro del repositorio Git; `.agents/mcp_config.json` está bloqueado en `.gitignore` como doble capa de seguridad).*

     Pega el siguiente bloque:
     ```json
     {
       "mcpServers": {
         "penpot": {
           "url": "PEGA_AQUI_TU_SERVER_URL_CON_USERTOKEN",
           "timeoutSeconds": 120
         }
       }
     }
     ```
     *(Nota: si guardas `.agents/mcp_config.json` dentro del repositorio Git de DailyFitness, añade `.agents/mcp_config.json` a tu `.gitignore` para no subir nunca tu `userToken` a GitHub).*
6. Abre tu archivo de diseño en Penpot y activa la conexión en **File → MCP Server → Connect**.

---

### Opción B: MCP Local (Alternativa sin depender de la nube MCP)

Úsala si prefieres correr el puente en tu propio ordenador o si algún día usas Penpot autohospedado:

1. Abre una terminal y déjala corriendo con:
   ```bash
   npx -y @penpot/mcp@latest
   ```
   Esto levanta el servidor MCP en `http://localhost:4401/mcp` y el servidor del plugin en `http://localhost:4400/manifest.json`.
2. Añade esta configuración en `.agents/mcp_config.json` o `~/.gemini/config/mcp_config.json`:
   ```json
   {
     "mcpServers": {
       "penpot": {
         "url": "http://localhost:4401/mcp",
         "timeoutSeconds": 120
       }
     }
   }
   ```
3. En Penpot (`design.penpot.app`), abre tu archivo de diseño y ve a **Plugins → Load from URL**.
4. Introduce `http://localhost:4400/manifest.json`, ejecuta el plugin y pulsa **Connect to MCP server**.
5. **Importante:** mantén la ventanita del plugin abierta mientras trabajas con Antigravity (si la cierras, se corta el puente).

---

### Verificación rápida de la conexión

Reinicia o recarga los servidores MCP en Antigravity (*Customizations → MCP Servers*) y comprueba que aparecen las herramientas de Penpot (`execute_code`, `export_shape`, `import_image`, `penpot_api_info`).  
Haz una prueba rápida en el chat de Antigravity:

> *"Usa Penpot para decirme el nombre de la página actual y listar los boards visibles."*

---

## 2. Estructura Recomendada de tu Archivo de Penpot (DailyFitness)

Para que Antigravity trabaje rápido, limpio y sin intentar "dibujar" iconos complejos a base de rectángulos:

1. **Página `00_Assets`:** sube aquí tus iconos SVG estilo Garmin (muñeco corriendo + 3 barritas, icono `zz` + estrellita, VHR, llama Kcal, pesas, calendario) y los componentes base (`GlassCard`, `BottomTabBar`). Así Antigravity solo tiene que clonarlos o insertarlos.
2. **Página `01_DailyBriefing`:** 7 boards de `390×844` (iPhone) correspondientes a las 7 pantallas paginadas del *Morning Briefing*.
3. **Página `02_Core_Tabs`:** los 4 boards principales (`Home`, `Salud`, `Entrenamiento`, `Nutricion`) + `Modo_Gimnasio_En_Vivo`.
4. **Convención de capa de garabatos:** en cualquier board donde quieras pedir cambios, crea en la parte **superior** del árbol de capas un grupo/capa llamado exactamente:
   ```text
   AI_FEEDBACK
   ```

---

## 3. Cómo Dibujar Correcciones (Lenguaje Visual de Garabatos)

Cuando quieras corregir algo en un board de Penpot:

1. Bloquea el resto de capas del board (icono del candado) para no mover nada del diseño por accidente.
2. Selecciona o crea el grupo **`AI_FEEDBACK`** arriba del todo dentro del board.
3. Usa siempre **Magenta puro (`#FF00FF`)** para todos tus trazos, círculos, flechas y textos dentro de `AI_FEEDBACK` (este color no existe en la paleta `#090A0F` + Garmin de DailyFitness, así Antigravity distingue tus garabatos del diseño real al instante).
4. Usa estos símbolos rápidos:
   * **Círculo / Rectángulo + texto:** crear o reemplazar lo que hay dentro por lo que describe el texto (ej. *"aquí anillo grande Kcal + 3 barras P/CH/G"*).
   * **Flecha (`→`):** mover el elemento del origen al destino, o conectar una nota escrita fuera del móvil con el bloque exacto al que aplica.
   * **Tachado (`X` o zigzag sobre un elemento):** eliminar ese elemento.
   * **Líneas paralelas / llave (`{`):** ajustar espaciado, alineación o tamaño.
5. En Antigravity, escribe simplemente:
   > *"Aplica el `AI_FEEDBACK` del board `Home`"* (o usa el workflow `/review-penpot-feedback`).

---

## 4. Regla Automática de Antigravity (`.agents/rules/penpot-ai-feedback.md`)

Copia el archivo `penpot-ai-feedback.md` (o crea uno nuevo con el bloque de abajo) **directamente dentro de `.agents/rules/`** en la raíz de tu proyecto (no lo metas en subcarpetas, ya que Antigravity solo escanea archivos `.md` inmediatos dentro de `.agents/rules/`).

```markdown
---
trigger: model_decision
description: "Protocolo obligatorio para diseñar en Penpot e interpretar garabatos, flechas y correcciones de la capa AI_FEEDBACK usando Penpot MCP en el proyecto DailyFitness."
---

# Regla: Diseño en Penpot y Protocolo `AI_FEEDBACK` (DailyFitness)

Aplica esta regla siempre que el usuario pida crear, inspeccionar o modificar diseños en Penpot, o mencionar anotaciones/garabatos en la capa `AI_FEEDBACK`.

## 1. Principios de Diseño (Fuente de Verdad)
- Antes de crear o rediseñar una pantalla en Penpot, consulta `docs/frontend/04-UI_UX_GUIDELINES.md` si existe en el workspace.
- Respeta siempre la estética **Híbrido Premium (Liquid Glass + Garmin)** de DailyFitness:
  - Fondo base: `#090A0F`.
  - Tarjetas *Liquid Glass*: relleno `rgba(255, 255, 255, 0.05)` y borde de `1px` `rgba(255, 255, 255, 0.10)`.
  - Colores vivos e iconografía estilo Garmin.
  - Prioridad **Data-First**: máximo dato visual, mínimo texto narrativo, cifras alineadas y limpias.
- Si existe una página `00_Assets` con iconos SVG o componentes base, reutilízalos/clónalos en lugar de dibujar iconos desde cero con primitivas básicas.

## 2. Flujo Obligatorio para Procesar `AI_FEEDBACK`
Cuando el usuario pida revisar o aplicar correcciones de una pantalla (*Board*), sigue **estrictamente estos 5 pasos en orden**:

### Paso 1 — Inspección visual con garabatos (`export_shape`)
- Localiza el *Board* solicitado (o todos los boards de la página actual que contengan una capa/grupo llamado `AI_FEEDBACK`).
- Llama a `export_shape` en formato **PNG** sobre el *Board* completo **con la capa `AI_FEEDBACK` visible**.
- Analiza visualmente la imagen exportada: identifica trazos en magenta (`#FF00FF`), círculos, flechas, tachados (`X`) y la posición relativa respecto a los componentes de debajo.

### Paso 2 — Lectura precisa de textos y coordenadas (`execute_code`)
- Ejecuta un script en `execute_code` que recorra todos los nodos dentro de `AI_FEEDBACK` y devuelva:
  1. El texto literal de cada capa de texto anotada (para evitar errores de lectura visual).
  2. Las coordenadas y dimensiones (`x`, `y`, `width`, `height`) de cada forma/trazo/flecha.
  3. La lista de capas reales del *Board* (fuera de `AI_FEEDBACK`) cuyos *bounding boxes* intersecten o estén más próximos a cada anotación.
- Si una instrucción del garabato es genuinamente ambigua o contradice otra anotación, pregunta al usuario antes de borrar elementos complejos.

### Paso 3 — Plan breve de cambios
- Enumera en 3–5 líneas concretas qué cambios vas a aplicar sobre qué capas exactas y cómo resolverás cada anotación de `AI_FEEDBACK`.

### Paso 4 — Aplicación limpia y archivado reversible (`execute_code`)
- Aplica los cambios sobre las capas reales del diseño respetando Flex Layout / Auto-Layout, jerarquía de nombres semánticos y los tokens de DailyFitness.
- **No borres destructivamente la capa `AI_FEEDBACK` de golpe**: renómbrala a `AI_FEEDBACK_DONE_[YYYYMMDD_HHMM]` (o muévela dentro de un grupo oculto `AI_FEEDBACK_ARCHIVE`) y márcala como **oculta (`visible = false`)** para que el usuario pueda revisar o deshacer sus notas en cualquier momento.

### Paso 5 — Auto-verificación visual (`export_shape`)
- Una vez oculta la capa de feedback y aplicados los cambios, llama de nuevo a `export_shape` en formato **PNG** sobre el *Board* resultante.
- Comprueba visualmente que no hay textos cortados, elementos solapados, contrastes pobres ni desalineaciones. Si detectas algún fallo visual, corrígelo antes de entregar la respuesta final al usuario.
```

---

## 5. Workflow Opcional Bajo Demanda (`.agents/workflows/review-penpot-feedback.md`)

Si quieres disparar todo el proceso escribiendo solo `/review-penpot-feedback` en el chat de Antigravity, guarda este archivo en `.agents/workflows/review-penpot-feedback.md`:

```markdown
---
description: "Revisa la capa AI_FEEDBACK en el board actual de Penpot, interpreta los garabatos y aplica los cambios."
---

1. Inspecciona la página activa en Penpot y detecta todos los boards que contengan una capa o grupo visible llamado `AI_FEEDBACK`.
2. Para cada board encontrado, exporta un PNG con `export_shape` (con `AI_FEEDBACK` visible) y ejecuta `execute_code` para leer textos literales y coordenadas de intersección con las capas inferiores.
3. Aplica las correcciones solicitadas respetando `docs/frontend/04-UI_UX_GUIDELINES.md`.
4. Archiva y oculta la capa `AI_FEEDBACK` como `AI_FEEDBACK_DONE_[YYYYMMDD_HHMM]` (`visible = false`).
5. Exporta de nuevo un PNG del board limpio con `export_shape`, verifica que no haya errores visuales y preséntame un resumen corto de los cambios aplicados.
```

---

## 6. Solución Rápida de Problemas (Troubleshooting)

* **Antigravity no ve las herramientas de Penpot:** revisa que el JSON de `mcp_config.json` sea válido (sin comas sobrantes) y reinicia el servidor desde *Customizations → MCP Servers → Restart*.
* **Error de conexión en Penpot local (`localhost:4400` / `4401`):**
  * Si usas **Brave**, desactiva el escudo (*Shields*) para `design.penpot.app`.
  * Si usas **Chrome**, acepta el permiso de acceso a la red local cuando aparezca.
  * Verifica que la ventana del plugin dentro de Penpot sigue abierta y muestra el estado **Connected**.
* **Antigravity ignora la regla `.agents/rules/penpot-ai-feedback.md`:** comprueba que el archivo está directamente en `.agents/rules/` (sin subcarpetas) y que el encabezado YAML empieza en la línea 1 exactamente con `trigger: model_decision` (en *snake_case*, nunca `modelDecision`).
* **MCP opera sobre la página equivocada:** el MCP oficial de Penpot actúa siempre sobre la página que tienes **enfocada actualmente** en tu navegador; haz clic en la página correcta de Penpot antes de lanzar el prompt.