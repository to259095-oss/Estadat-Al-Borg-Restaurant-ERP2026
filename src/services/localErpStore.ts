import fs from 'fs';
import path from 'path';
import { createSeedErpState } from '../data/seedErpData.ts';
import type { ErpState } from '../types/erp.ts';

const SERVER_STATE_DIR = path.resolve('/tmp/estadat-server-state');
const ERP_STATE_FILE = path.join(SERVER_STATE_DIR, 'erp-state.json');

let cachedErpState: ErpState | null = null;

function ensureDir() {
  fs.mkdirSync(SERVER_STATE_DIR, { recursive: true });
}

export function getFallbackErpState(): ErpState {
  if (cachedErpState) {
    return cachedErpState;
  }
  try {
    if (fs.existsSync(ERP_STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ERP_STATE_FILE, 'utf-8')) as ErpState;
      if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.menuItems)) {
        cachedErpState = parsed;
        return cachedErpState;
      }
    }
  } catch {
    // fall back to seed
  }
  cachedErpState = createSeedErpState();
  return cachedErpState;
}

export function setFallbackErpState(nextState: ErpState): ErpState {
  cachedErpState = nextState;
  try {
    ensureDir();
    fs.writeFileSync(ERP_STATE_FILE, JSON.stringify(nextState), 'utf-8');
  } catch {
    // ignore disk write errors in ephemeral container
  }
  return cachedErpState;
}

export function resetFallbackErpState(): ErpState {
  const seed = createSeedErpState();
  return setFallbackErpState(seed);
}

export function readLocalJsonStore<T>(filename: string, fallback: T): T {
  try {
    const safeName = path.basename(filename);
    const fullPath = path.join(SERVER_STATE_DIR, safeName);
    if (fs.existsSync(fullPath)) {
      return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as T;
    }
  } catch {
    // return fallback
  }
  return fallback;
}

export function writeLocalJsonStore<T>(filename: string, value: T): void {
  try {
    ensureDir();
    const safeName = path.basename(filename);
    const fullPath = path.join(SERVER_STATE_DIR, safeName);
    fs.writeFileSync(fullPath, JSON.stringify(value, null, 2), 'utf-8');
  } catch {
    // ignore ephemeral disk errors
  }
}
