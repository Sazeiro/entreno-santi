import { requirePerson, noStore } from "../../../../lib/auth";
import { listRange, rowsToCsv } from "../../../../lib/weights";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  const url = new URL(request.url);
  const desde = url.searchParams.get("desde") || undefined;
  const hasta = url.searchParams.get("hasta") || undefined;
  const rows = await listRange(viewer.sub, viewer.stage, desde, hasta);
  const csv = rowsToCsv(rows);
  return new Response(csv, {
    headers: {
      ...noStore,
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="entreno-santi-pesos.csv"',
    },
  });
}
