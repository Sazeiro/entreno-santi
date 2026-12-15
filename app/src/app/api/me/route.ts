import { requirePerson, noStore } from "../../../lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await requirePerson(request);
  if (viewer instanceof Response) return viewer;
  return Response.json(
    { name: viewer.name, email: viewer.email, stage: viewer.stage },
    { headers: noStore },
  );
}
