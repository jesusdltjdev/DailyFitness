# Captura de la demo (90 s)

Grabación reproducible, sin audio, del recorrido principal de la maqueta móvil conectada a la API: alta (objetivo, fecha de carrera, días), plan de 4 semanas, sesión no realizada recolocada y hoja de evidencia del Coach. Usa Playwright con viewport de iPhone (390×844) y ritmo pausado. Solo se ven perfiles Demo inventados; no se necesita el modelo local (el Coach sirve *snapshots*).

## Comandos

Desde la raíz del repositorio (puertos de ejemplo; ver [`07-TESTING_AND_CI.md`](../../docs/infra/07-TESTING_AND_CI.md) §2):

```sh
# 1. Base de datos desechable y stack local (PowerShell: .\scripts\dev\worker-db.ps1 create democapture)
sh scripts/dev/worker-db.sh create democapture          # imprime DATABASE_URL
cd apps/api && APP_ENV=local DATABASE_URL=<url> CORS_ALLOWED_ORIGINS=http://localhost:5391 \
  ENABLE_LIVE_COACH=false uv run uvicorn app.main:app --port 8391 &
cd apps/web && VITE_API_BASE_URL=http://localhost:8391 VITE_ENABLE_LIVE_COACH=false \
  pnpm dev --port 5391 --strictPort &

# 2. Grabar (genera tools/demo-capture/out/demo-capture.webm, ignorado por git)
E2E_BASE_URL=http://localhost:5391 node tools/demo-capture/capture.mjs

# 3. Convertir con ffmpeg (si no está instalado, usa la imagen de Docker)
cd tools/demo-capture/out
FF="docker run --rm -v $PWD:/w -w /w --entrypoint ffmpeg jrottenberg/ffmpeg:7-alpine -y -loglevel error"
$FF -i demo-capture.webm -c:v libx264 -pix_fmt yuv420p -crf 23 -movflags +faststart -an demo-capture.mp4
$FF -i demo-capture.webm -vf "fps=5,scale=250:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=40:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" demo-capture.gif
```

El GIF resultante (≈2,4 MB) es el que se versiona en [`docs/assets/demo-movil.gif`](../../docs/assets/demo-movil.gif); el `.webm` y el `.mp4` (≈7 MB y ≈1,8 MB) no se suben al repositorio. El script imprime la marca de tiempo de cada bloque; si cambias el ritmo (`PACE` en `capture.mjs`), ajusta el guion.

## Guion de voz (90 s)

| Tiempo | Qué se ve | Qué decir |
| :--- | :--- | :--- |
| 0:00–0:03 | Resumen del perfil Demo | «DailyFitness es un entrenador híbrido de running y fuerza. Todo lo que ves usa datos inventados.» |
| 0:03–0:31 | Alta: enfoque Running, 10K, fecha del 18 de abril, martes y sábado extra | «Empiezo eligiendo objetivo y fecha de la carrera, y marco los días que puedo entrenar. No hay campos de texto: todo son opciones cerradas.» |
| 0:31–0:43 | Plan inicial y plan de 4 semanas | «Con eso el motor determinista construye un plan de cuatro semanas, en bloques con descarga, sin subir más de un 10 % de volumen.» |
| 0:43–1:07 | Elena: briefing diario y sesión del jueves recolocada | «Si fallo una sesión, no se acumula carga: el plan la recoloca en un día libre y avisa de que la rutina de gimnasio no cambia. Si no hay hueco, se descarta.» |
| 1:07–1:30 | Sofía: veto de seguridad y hoja «Evidencia utilizada» | «Con poco sueño y variabilidad cardíaca crítica, las reglas de seguridad vetan las series. Desde la recomendación del Coach abro la evidencia: estudios con su DOI, orientación deportiva, no consejo médico.» |

**Limitación honesta (decir al final):** «Es una demo sin estado: no guarda nada y los textos del Coach son *snapshots* precalculados con un modelo local; todavía no hay cuentas ni aplicación móvil nativa.»
