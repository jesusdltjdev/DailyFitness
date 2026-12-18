import { Component, type ErrorInfo, type ReactNode } from "react";

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

/** Root fallback: an unexpected render exception never leaves a blank white page. */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App render error", error, info.componentStack);
  }

  private readonly retry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <main className="flex h-dvh w-full items-center justify-center bg-surface-canvas p-4 text-text-primary">
        <section
          role="alert"
          data-testid="app-error-fallback"
          className="w-full max-w-[390px] space-y-3 rounded-[24px] border border-border-hairline bg-surface-card p-5 shadow-[0_2px_10px_rgba(28,28,30,0.04)]"
        >
          <h1 className="text-[15px] font-bold text-text-primary">No se pudo mostrar la demo</h1>
          <p className="text-[12.5px] leading-relaxed text-text-secondary">
            Ha ocurrido un error inesperado al dibujar la pantalla. No mostramos cifras de ejemplo
            como si fueran reales. Inténtalo de nuevo.
          </p>
          <button
            type="button"
            onClick={this.retry}
            className="min-h-[44px] w-full rounded-[14px] bg-domain-running-ink px-4 py-2.5 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
          >
            Reintentar
          </button>
        </section>
      </main>
    );
  }
}
