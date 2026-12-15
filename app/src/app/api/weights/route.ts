import { requirePerson, noStore } from "../../../lib/auth";
import { listRange, upsertSets, validateSetLog, type SetLogInput } from "../../../lib/weights";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  const url = new URL(request.url);
  const desde = url.searchParams.get("desde") || undefined;
  const hasta = url.searchParams.get("hasta") || undefined;
  const rows = await listRange(viewer.sub, viewer.stage, desde, hasta);
  return Response.json({ rows }, { headers: noStore });
}

export async function POST(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "json inválido" }, { status: 400, headers: noStore });
  }
  const list = Array.isArray(body) ? body : (body as { items?: unknown })?.items;
  if (!Array.isArray(list) || list.length === 0) {
    return Response.json({ error: "items requeridos" }, { status: 400, headers: noStore });
  }
  if (list.length > 100) {
    return Response.json({ error: "máximo 100 items" }, { status: 400, headers: noStore });
  }
  const items: SetLogInput[] = [];
  for (const raw of list) {
    const v = validateSetLog(raw);
    if (typeof v === "string") {
      return Response.json({ error: v }, { status: 400, headers: noStore });
    }
    items.push(v);
  }
  const rows = await upsertSets(viewer.sub, viewer.stage, items);
  return Response.json({ rows }, { headers: noStore });
}
