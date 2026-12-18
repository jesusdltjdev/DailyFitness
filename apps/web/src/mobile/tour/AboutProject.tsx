import { version as APP_VERSION } from "../../../package.json";

const REPO_URL = "https://github.com/jesusdltjdev/DailyFitness";
const README_URL = `${REPO_URL}#readme`;
const AUTHOR_URL = "https://github.com/jesusdltjdev";

const LINK =
  "inline-flex min-h-[44px] items-center rounded-full border border-border-hairline bg-surface-card px-3.5 text-[12px] font-semibold text-domain-running-ink hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink";

export function AboutProject() {
  return (
    <section
      aria-label="Acerca del proyecto"
      className="space-y-1.5 rounded-[16px] border border-border-hairline bg-surface-subtle/60 p-3"
    >
      <h3 className="text-[11px] font-bold uppercase tracking-wide text-text-primary">
        Acerca del proyecto
      </h3>
      <p className="text-[11px] leading-relaxed text-text-secondary">
        Proyecto de portfolio: una app de entrenamiento con un Coach de IA que cita sus fuentes. Los
        datos son inventados y no es consejo médico.
      </p>
      <div className="flex flex-wrap gap-2 pt-0.5">
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
          Código en GitHub
        </a>
        <a href={README_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
          README
        </a>
      </div>
      <p className="text-[11px] text-text-muted">
        v{APP_VERSION} · Hecho por{" "}
        <a
          href={AUTHOR_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-domain-running-ink underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
        >
          jesusdltjdev
        </a>
      </p>
    </section>
  );
}
