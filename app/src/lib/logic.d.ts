export const DIAS: string[];
export const DIAS_LARGO: Record<string, string>;
export function hoyEnZona(zona?: string, ahora?: Date): string;
export function aDia(iso: string): number;
export function aIso(n: number): string;
export function sumarDias(iso: string, k: number): string;
export function diaSemana(iso: string): string;
export function lunesDe(iso: string): string;
export function semanaRelativa(iso: string, inicioIso: string): number;
export function fechaLinda(iso: string, conDia?: boolean): string;
export function fechaCorta(iso: string): string;
export function resolverFecha(valor: string, plan: unknown): string | null;
export function contextoDe(plan: unknown, ctx: unknown): { posicion?: string };
export function planDeGrupo(plan: unknown, ctx: unknown): unknown;
export function idsPosicion(plan: unknown): string[];
export function minimosDe(
  iso: string,
  plan: unknown,
  posicion: string | null,
): { titulo: string; items: { ejercicio: string; meta: string }[] } | null;
export function indicacionesGymDe(
  iso: string,
  plan: unknown,
): { desde: string; titulo?: string; texto: string; notaLapo?: string } | null;
export function avisoFechaDe(iso: string, fase: unknown): string | null;
export function fasesOrdenadas(plan: unknown): unknown[];
export function faseDe(iso: string, plan: unknown): { fase: unknown; siguiente: unknown };
export function diaDelPlan(iso: string, plan: unknown, ctx?: unknown): any;
export function conEleccion(d: any, id: string | null): any;
export function semanaDelPlan(iso: string, plan: unknown, ctx?: unknown): any[];
