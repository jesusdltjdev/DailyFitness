# Grabar la demo

Grabación reproducible, sin audio, de la maqueta móvil conectada a la API (390×844, ~62 s). Solo se ven perfiles Demo inventados; no hace falta el modelo local (el Coach sirve *snapshots*). Genera los activos de [`docs/assets/demo/`](../assets/demo/): `demo-movil.webp` (el del README, < 1 MB), `demo-movil.mp4` y tres imágenes fijas.

Piezas: `apps/web/e2e/record-demo.spec.ts` (solo corre con `RECORD_DEMO=1`; CI lo omite), `apps/web/scripts/encode-demo.mjs` y `apps/web/src/demoAssets.test.ts` (presupuesto de tamaño).

## Comandos

Desde la raíz del repositorio (puertos de ejemplo; ver [`07-TESTING_AND_CI.md`](../infra/07-TESTING_AND_CI.md) §2):

```sh
# 1. Base de datos desechable y API (PowerShell: .\scripts\dev\worker-db.ps1 create democapture)
sh scripts/dev/worker-db.sh create democapture          # imprime DATABASE_URL
cd apps/api && APP_ENV=local DATABASE_URL=<url> CORS_ALLOWED_ORIGINS=http://localhost:4173 \
  ENABLE_LIVE_COACH=false uv run uvicorn app.main:app --port 8391 &

# 2. Compilar y servir la web contra esa API (el origen de CORS debe coincidir)
cd apps/web && VITE_API_BASE_URL=http://localhost:8391 pnpm exec vite build
pnpm exec vite preview --port 4173 --strictPort &

# 3. Grabar (vídeo .webm y PNG en test-results/, ignorado por git)
E2E_BASE_URL=http://localhost:4173 RECORD_DEMO=1 pnpm exec playwright test record-demo

# 4. Codificar a docs/assets/demo/ (FFMPEG apunta al binario si no está en el PATH)
FFMPEG=<ruta a ffmpeg> node scripts/encode-demo.mjs <video.webm> test-results/demo ../../docs/assets/demo
```

Si el Coach muestra `coach-prescription-error`, la API no admite el origen de la web: revisa `CORS_ALLOWED_ORIGINS`. Después, `pnpm vitest run` comprueba el presupuesto de tamaño.

## Guion de voz (~60 s)

| Qué se ve | Qué decir |
| :--- | :--- |
| Carlos (perfil Demo): Resumen, Salud, Entreno (tarjetas de running y gimnasio) y Nutrición; en Resumen, la tarjeta Entrenamiento se desliza a la vista previa de gimnasio (punto 2) y vuelve | «DailyFitness es un entrenador híbrido de running y fuerza. Todo lo que ves usa datos inventados.» |
| Briefing diario y diapositiva del Coach | «Cada día un briefing decide qué toca, con reglas deterministas; el Coach solo lo explica.» |
| Hoja «Evidencia utilizada» | «Cada recomendación enseña su evidencia: estudios con su DOI. Orientación deportiva, no consejo médico.» |
| Menú, Elena con sesión no realizada, «Semana reorganizada» y «Entendido» | «Si fallo una sesión, no se acumula carga: el plan la recoloca y avisa de lo que no cambia.» |

**Limitación honesta (al final):** «Es una demo sin estado: no guarda nada y los textos del Coach son *snapshots* precalculados o, si el modo en vivo está activo, los genera Groq con cifras inventadas; todavía no hay cuentas ni aplicación nativa.»
