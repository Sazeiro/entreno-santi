export type QueuedSet = {
  client_id: string;
  device_id: string;
  fecha: string;
  posicion?: string | null;
  fase_id?: string | null;
  sesion_id?: string | null;
  bloque_titulo?: string | null;
  ejercicio: string;
  serie_n: number;
  kg: number;
  reps?: number | null;
  rpe?: number | null;
  nota?: string | null;
  updated_at: string;
};

const DB_NAME = "entreno-santi-weights";
const STORE = "queue";
const DEVICE_KEY = "entreno:device_id";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "client_id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (id) return id;
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return "anonymous";
  }
}

export async function queueUpsert(item: QueuedSet): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function queueAll(): Promise<QueuedSet[]> {
  const db = await openDb();
  const rows = await new Promise<QueuedSet[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result as QueuedSet[]);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return rows;
}

export async function queueRemove(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    for (const id of ids) store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function syncQueue(): Promise<{ ok: boolean; synced: number; error?: string }> {
  const pending = await queueAll();
  if (!pending.length) return { ok: true, synced: 0 };
  try {
    const res = await fetch("/api/weights", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ items: pending }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      return { ok: false, synced: 0, error: (j as { error?: string }).error || res.statusText };
    }
    await queueRemove(pending.map((p) => p.client_id));
    return { ok: true, synced: pending.length };
  } catch (e) {
    return { ok: false, synced: 0, error: e instanceof Error ? e.message : "offline" };
  }
}

const LAST_CACHE = "entreno:last_kg:";

export function cacheLastKg(ejercicio: string, kg: number, fecha: string) {
  try {
    localStorage.setItem(LAST_CACHE + ejercicio.toLowerCase(), JSON.stringify({ kg, fecha }));
  } catch {}
}

export function readCachedLastKg(ejercicio: string): { kg: number; fecha: string } | null {
  try {
    const raw = localStorage.getItem(LAST_CACHE + ejercicio.toLowerCase());
    if (!raw) return null;
    const j = JSON.parse(raw);
    if (typeof j.kg === "number") return j;
  } catch {}
  return null;
}

export async function fetchLastKg(ejercicio: string): Promise<{ kg: number; fecha: string } | null> {
  const cached = readCachedLastKg(ejercicio);
  try {
    const res = await fetch(`/api/weights/last?ejercicio=${encodeURIComponent(ejercicio)}`);
    if (!res.ok) return cached;
    const j = await res.json();
    if (j.last) {
      const out = { kg: Number(j.last.kg), fecha: j.last.fecha as string };
      cacheLastKg(ejercicio, out.kg, out.fecha);
      return out;
    }
  } catch {
    return cached;
  }
  return cached;
}
