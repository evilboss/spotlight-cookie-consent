/**
 * Lightweight observer for window.dataLayer so the demo dashboard can render a
 * live event log. It wraps dataLayer.push (chaining any existing push, e.g. the
 * one GTM installs) and also captures entries pushed before installation.
 */

export interface DataLayerEntry {
  id: number;
  time: string;
  kind: 'command' | 'event' | 'object';
  label: string;
  payload: unknown;
}

type Listener = (entries: DataLayerEntry[]) => void;

const MAX_ENTRIES = 100;
let entries: DataLayerEntry[] = [];
let nextId = 1;
const listeners = new Set<Listener>();
let installed = false;

function isArgumentsLike(value: unknown): value is ArrayLike<unknown> {
  return Object.prototype.toString.call(value) === '[object Arguments]' || Array.isArray(value);
}

function normalize(item: unknown): DataLayerEntry {
  const time = new Date().toLocaleTimeString(undefined, { hour12: false });
  if (isArgumentsLike(item)) {
    const args = Array.from(item);
    const label = args
      .filter((a) => typeof a === 'string')
      .slice(0, 2)
      .join(' · ');
    return { id: nextId++, time, kind: 'command', label: `gtag(${label || '…'})`, payload: args };
  }
  if (item && typeof item === 'object' && 'event' in item) {
    const ev = String((item as { event: unknown }).event);
    return { id: nextId++, time, kind: 'event', label: ev, payload: item };
  }
  return { id: nextId++, time, kind: 'object', label: 'object', payload: item };
}

function record(item: unknown) {
  entries = [normalize(item), ...entries].slice(0, MAX_ENTRIES);
  listeners.forEach((l) => l(entries));
}

export function installDataLayerObserver() {
  if (installed) return;
  installed = true;

  window.dataLayer = window.dataLayer || [];
  // Capture anything pushed before React booted (e.g. consent default) — oldest first.
  window.dataLayer.forEach((item) => record(item));

  const dl = window.dataLayer;
  const originalPush = dl.push.bind(dl);
  dl.push = (...items: unknown[]) => {
    items.forEach(record);
    return originalPush(...items);
  };
}

export function subscribeDataLayer(listener: Listener): () => void {
  listeners.add(listener);
  listener(entries);
  return () => {
    listeners.delete(listener);
  };
}

export function clearDataLayerLog() {
  entries = [];
  listeners.forEach((l) => l(entries));
}
