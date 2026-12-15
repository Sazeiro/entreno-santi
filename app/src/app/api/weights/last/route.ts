import { requirePerson, noStore } from "../../../../lib/auth";
import { lastForExercise } from "../../../../lib/weights";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  const ejercicio = new URL(request.url).searchParams.get("ejercicio")?.trim() || "";
  if (!ejercicio) {
    return Response.json({ error: "ejercicio requerido" }, { status: 400, headers: noStore });
  }
  const last = await lastForExercise(viewer.sub, viewer.stage, ejercicio);
  return Response.json({ last }, { headers: noStore });
}
