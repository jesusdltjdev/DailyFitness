export const AI_NOTICE = "Generado por IA · Orientación deportiva, no consejo médico";

export function App() {
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-3xl font-semibold">DailyFitness</h1>
      <footer className="mt-8 text-sm">{AI_NOTICE}</footer>
    </main>
  );
}
