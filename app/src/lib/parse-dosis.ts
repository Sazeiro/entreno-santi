/** Extrae series×reps de textos del plan ("4×6", "4x8", etc.). */
export function parseDosis(dosis: string): { series: number; reps: number | null } {
  const s = String(dosis || "");
  const m = s.match(/(\d+)\s*[×xX]\s*(\d+)/);
  if (m) return { series: Math.min(Math.max(+m[1], 1), 12), reps: +m[2] };
  const m2 = s.match(/(\d+)\s*[×xX]/);
  if (m2) return { series: Math.min(Math.max(+m2[1], 1), 12), reps: null };
  return { series: 0, reps: null };
}
