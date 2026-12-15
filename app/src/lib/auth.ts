import { requireIdentity } from "../../cursor/identity.js";

export type Viewer = {
  sub: string;
  stage: "production" | "preview";
  name: string;
  email: string;
  kind: "person" | "key";
};

/** Solo personas (Santi). Rechaza API keys para mutaciones de pesos. */
export async function requirePerson(request: Request): Promise<Viewer | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (identity.kind === "key") {
    return Response.json(
      { error: "unauthorized", reason: "person_required" },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }
  return {
    sub: identity.sub,
    stage: identity.stage === "preview" ? "preview" : "production",
    name: identity.name || "",
    email: identity.email || "",
    kind: "person",
  };
}

export const noStore = { "cache-control": "private, no-store" };
