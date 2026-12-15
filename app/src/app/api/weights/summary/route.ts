import { requirePerson, noStore } from "../../../../lib/auth";
import { exerciseSummary, historyForExercise } from "../../../../lib/weights";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  const ejercicio = new URL(request.url).searchParams.get("ejercicio")?.trim() || "";
  if (ejercicio) {
    const rows = await historyForExercise(viewer.sub, viewer.stage, ejercicio);
    const kgs = rows.map((r) => Number(r.kg));
    const mejor = kgs.length ? Math.max(...kgs) : null;
    const ultimo = rows[0] || null;
    return Response.json(
      {
        ejercicio,
        rows,
        mejor_kg: mejor,
        ultimo: ultimo
          ? { kg: Number(ultimo.kg), reps: ultimo.reps, fecha: ultimo.fecha, serie_n: ultimo.serie_n }
          : null,
      },
      { headers: noStore },
    );
  }
  const summary = await exerciseSummary(viewer.sub, viewer.stage);
  return Response.json({ summary }, { headers: noStore });
}
