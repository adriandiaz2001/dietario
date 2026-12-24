import type { Data, Item, Kind, Op } from './schema.ts';
import { ALERTS } from './defaults.ts';
import type { State } from './logic.ts';

export type Settings = Data<'settings'>;
export const DEFAULTS: Settings = { theme: 'auto', accent: 'rojo', budgets: {}, sound: true, alerts: ALERTS, tz: '', ignored: [] };
export type Status = 'ok' | 'saving' | 'offline' | 'full' | 'error';
export type Snap = { data: State; settings: Settings; ready: boolean; failed: boolean; status: Status };

export const empty = (): State => ({ task: [], habit: [], day: [], move: [], fixed: [], goal: [], list: [] });
/** Completa lo guardado antes de que existieran algunos campos. */
export const fill = (kind: Kind, data: object) => (kind === 'task' ? { steps: [], ...data } : kind === 'day' ? { am: false, pm: false, ...data } : data);
export const newId = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
export const blankDay = (id: string): Item<'day'> => ({ id, habits: [], mood: 0, note: '', focus: 0, am: false, pm: false });

/** Estado en memoria con cambios inmediatos. Las subclases deciden dónde se guarda. */
export abstract class Store {
  snap: Snap = { data: empty(), settings: DEFAULTS, ready: false, failed: false, status: 'ok' };
  private subs = new Set<() => void>();
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  get = () => this.snap;
  protected set(p: Partial<Snap>) { this.snap = { ...this.snap, ...p }; this.subs.forEach(f => f()); }

  protected static apply(snap: Snap, { kind, id, data }: Op): Snap {
    if (kind === 'settings') return { ...snap, settings: { ...DEFAULTS, ...(data as Settings | null) } };
    const rest = (snap.data[kind] as { id: string }[]).filter(x => x.id !== id);
    return { ...snap, data: { ...snap.data, [kind]: data ? [...rest, { ...fill(kind, data as object), id }] : rest } };
  }
  protected abstract save(op: Op): void;
  abstract start(): () => void;

  put<K extends Exclude<Kind, 'settings'>>(kind: K, item: Item<K>) {
    const { id, ...data } = item;
    const op: Op = { kind, id, data };
    this.set(Store.apply(this.snap, op)); this.save(op);
  }
  del(kind: Exclude<Kind, 'settings'>, id: string) {
    const op: Op = { kind, id, data: null };
    this.set(Store.apply(this.snap, op)); this.save(op);
  }
  settings(p: Partial<Settings>) {
    const op: Op = { kind: 'settings', id: 'settings', data: { ...this.snap.settings, ...p } };
    this.set(Store.apply(this.snap, op)); this.save(op);
  }
  day(id: string, p: Partial<Data<'day'>>) {
    this.put('day', { ...(this.snap.data.day.find(d => d.id === id) ?? blankDay(id)), ...p });
  }
}

const read = <T,>(s: () => Storage, k: string, or: T): T => { try { return JSON.parse(s().getItem(k) ?? '') as T; } catch { return or; } };
const write = (s: () => Storage, k: string, v: unknown) => { try { if (v == null) s().removeItem(k); else s().setItem(k, JSON.stringify(v)); } catch { /* almacenamiento lleno o bloqueado */ } };
const local = () => localStorage, session = () => sessionStorage;

/** Guarda en el servidor. Lo pendiente se conserva en el navegador hasta que el servidor lo confirma. */
export class RemoteStore extends Store {
  private queue: Map<string, Op>;
  private busy = false; private timer = 0; private wait = 1000; private loaded = 0; private rev = 0;
  private key: string;
  constructor(user: string) {
    super();
    this.key = 'dietario-cola:' + user;
    this.queue = new Map(read<[string, Op][]>(local, this.key, []));
  }
  start() {
    void this.load();
    const seen = () => { if (document.visibilityState === 'hidden') void this.flush(); else if (Date.now() - this.loaded > 30_000 && !this.queue.size) void this.load(); };
    const online = () => { void this.flush(); if (!this.snap.ready) void this.load(); };
    document.addEventListener('visibilitychange', seen); addEventListener('online', online);
    return () => { clearTimeout(this.timer); document.removeEventListener('visibilitychange', seen); removeEventListener('online', online); };
  }
  async load() {
    const rev = this.rev;
    this.set({ failed: false });
    try {
      const r = await fetch('/api/data', { cache: 'no-store' });
      if (r.status === 401) return location.assign('/entrar');
      if (!r.ok) throw 0;
      const { items } = await r.json() as { items: Op[] };
      if (this.snap.ready && rev !== this.rev) return; // Has cambiado algo mientras llegaba: vale lo tuyo.
      const data = empty(); let settings = DEFAULTS;
      for (const o of items) if (o.kind === 'settings') settings = { ...DEFAULTS, ...(o.data as Settings) }; else (data[o.kind] as unknown[]).push({ ...fill(o.kind, o.data as object), id: o.id });
      let s: Snap = { ...this.snap, data, settings, ready: true };
      for (const o of this.queue.values()) s = Store.apply(s, o);
      this.loaded = Date.now(); this.set(s);
      void this.flush();
    } catch { this.set({ failed: !this.snap.ready }); }
  }
  protected save(op: Op) {
    this.rev++;
    this.queue.set(op.kind + '/' + op.id, op);
    write(local, this.key, [...this.queue]);
    if (this.snap.status !== 'offline') this.set({ status: 'saving' });
    this.later(350);
  }
  private later(ms: number) { clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.flush(), ms); }
  async flush(): Promise<void> {
    if (this.busy || !this.queue.size) return;
    this.busy = true;
    const batch = [...this.queue].slice(0, 300);
    const settle = () => { for (const [k, o] of batch) if (this.queue.get(k) === o) this.queue.delete(k); write(local, this.key, this.queue.size ? [...this.queue] : null); };
    try {
      const r = await fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops: batch.map(b => b[1]) }) });
      if (r.status === 401) return location.assign('/entrar');
      if (r.status === 413) return this.set({ status: 'full' });
      if (r.status === 400) { settle(); this.set({ status: 'error' }); return void this.load(); }
      if (!r.ok) throw 0;
      settle(); this.wait = 1000;
      this.set({ status: this.queue.size ? 'saving' : 'ok' });
      if (this.queue.size) this.later(50);
    } catch {
      this.set({ status: 'offline' });
      this.later(this.wait = Math.min(this.wait * 2, 30_000));
    } finally { this.busy = false; }
  }
  get pending() { return this.queue.size; }
  clear() { clearTimeout(this.timer); this.queue.clear(); write(local, this.key, null); }
}

const DEMO = 'dietario-vista-previa';
/** Lo que alguien ha creado en la vista previa, sin los ejemplos. Se lleva a su cuenta al registrarse. */
export const demoOps = (): Op[] => read<Op[]>(session, DEMO, []);
export const clearDemo = () => write(session, DEMO, null);

/** Vista previa: no envía nada a ningún sitio. */
export class DemoStore extends Store {
  private seeded: Set<string>; private made = new Map<string, Op>();
  constructor(seed: { data: State; settings: Settings }) {
    super();
    this.seeded = new Set(Object.entries(seed.data).flatMap(([k, l]) => l.map(x => k + '/' + x.id)));
    let s: Snap = { ...this.snap, ...seed, ready: true };
    for (const o of demoOps()) { this.made.set(o.kind + '/' + o.id, o); s = Store.apply(s, o); }
    this.snap = s;
  }
  start() { return () => {}; }
  protected save(op: Op) {
    const k = op.kind + '/' + op.id;
    // Los días mezclan hábitos de ejemplo con los tuyos: se quedan en la vista previa.
    if (op.kind === 'settings' || op.kind === 'day' || this.seeded.has(k)) return;
    if (op.data) this.made.set(k, op); else this.made.delete(k);
    write(session, DEMO, this.made.size ? [...this.made.values()] : null);
  }
}
