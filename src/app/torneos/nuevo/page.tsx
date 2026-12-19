import { CreateForm } from "@/components/tournament-forms";

export const metadata = { title: "Nuevo torneo" };

export default function NewTournamentPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-4xl font-semibold">Nuevo torneo</h1>
      <p className="mt-2 text-muted">El cuadro se arma cuando cierres las inscripciones. Los lugares vacíos quedan en Pase.</p>
      <div className="mt-6">
        <CreateForm />
      </div>
    </main>
  );
}
