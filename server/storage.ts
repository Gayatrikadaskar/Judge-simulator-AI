import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { SimulationSession } from '../src/types.ts';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'simulations.json');

interface StoreShape {
  simulations: SimulationSession[];
}

let writeQueue: Promise<void> = Promise.resolve();

function ensureStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial: StoreShape = { simulations: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
  }
}

function readStore(): StoreShape {
  ensureStore();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreShape>;
    if (Array.isArray(parsed.simulations)) {
      return { simulations: parsed.simulations };
    }
    return { simulations: [] };
  } catch {
    return { simulations: [] };
  }
}

function writeStoreAtomic(data: StoreShape): Promise<void> {
  writeQueue = writeQueue.then(() => {
    ensureStore();
    const tmpFile = path.resolve(DATA_DIR, `simulations.${crypto.randomUUID()}.tmp`);
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  });
  return writeQueue;
}

export function isValidSimulationId(id: string): boolean {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
}

export function listSimulations(): SimulationSession[] {
  const store = readStore();
  return [...store.simulations].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function getSimulationById(id: string): SimulationSession | null {
  if (!isValidSimulationId(id)) return null;
  const store = readStore();
  return store.simulations.find((s) => s.id === id) ?? null;
}

export async function saveSimulation(session: SimulationSession): Promise<SimulationSession> {
  if (!isValidSimulationId(session.id)) {
    throw new Error('Invalid simulation ID format.');
  }
  const store = readStore();
  const idx = store.simulations.findIndex((s) => s.id === session.id);
  const now = new Date().toISOString();
  const normalized: SimulationSession = {
    ...session,
    updatedAt: now,
    createdAt: session.createdAt || now,
  };

  if (idx >= 0) {
    store.simulations[idx] = normalized;
  } else {
    store.simulations.unshift(normalized);
  }

  await writeStoreAtomic(store);
  return normalized;
}

export async function deleteSimulation(id: string): Promise<boolean> {
  if (!isValidSimulationId(id)) return false;
  const store = readStore();
  const before = store.simulations.length;
  store.simulations = store.simulations.filter((s) => s.id !== id);
  if (store.simulations.length === before) return false;
  await writeStoreAtomic(store);
  return true;
}
