import { z } from 'zod';
import { ALERTS } from './defaults.ts';

const str = (n: number) => z.string().trim().max(n);
const day = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
const cents = z.number().int().min(0).max(1e11);
const at = z.number().int().min(0);
const hour = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal(''));
const steps = z.array(z.object({ id: str(60), text: str(200).min(1), done: z.boolean() })).max(200);

export const kinds = {
  task: z.object({
    title: str(300).min(1), due: day.or(z.literal('')), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal('')),
    prio: z.boolean(), repeat: z.enum(['', 'day', 'week', 'month']), notes: str(2000), done: day.or(z.literal('')), at,
    // Los campos añadidos después llevan valor por defecto: hay datos y pestañas de antes que no los tienen.
    steps: steps.default([]),
  }),
  habit: z.object({ name: str(80).min(1), icon: str(20), color: str(20), goal: z.number().int().min(1).max(7), archived: z.boolean(), at }),
  day: z.object({ habits: z.array(str(60)).max(100), mood: z.number().int().min(0).max(5), note: str(4000), focus: z.number().int().min(0).max(1440), am: z.boolean().default(false), pm: z.boolean().default(false) }),
  move: z.object({ type: z.enum(['in', 'out']), cents, concept: str(120).min(1), category: str(40).min(1), date: day, fixed: str(60), at }),
  fixed: z.object({ type: z.enum(['in', 'out']), cents, concept: str(120).min(1), category: str(40).min(1), day: z.number().int().min(1).max(31), at }),
  goal: z.object({ name: str(80).min(1), target: cents, saved: cents, color: str(20), due: day.or(z.literal('')), at }),
  list: z.object({ name: str(60).min(1), icon: str(20), color: str(20), items: steps, at }),
  settings: z.object({ theme: z.enum(['auto', 'light', 'dark']), accent: str(20), budgets: z.record(str(40), cents), sound: z.boolean(),
    alerts: z.object({ lead: z.number().int().min(-1).max(1440), morning: hour, streak: z.boolean(), night: hour }).default(ALERTS), tz: str(60).default(''), ignored: z.array(str(120)).max(300).default([]) }),
} as const;

export type Kind = keyof typeof kinds;
export type Data<K extends Kind> = z.infer<(typeof kinds)[K]>;
export type Item<K extends Kind> = Data<K> & { id: string };

const id = z.string().regex(/^[\w-]{1,60}$/);
export const Op = z.object({ kind: z.enum(Object.keys(kinds) as [Kind, ...Kind[]]), id, data: z.unknown().nullable() });
export const Ops = z.object({ ops: z.array(Op).max(500) });
export type Op = { kind: Kind; id: string; data: unknown };

/** Valida una lista de cambios. Devuelve null si alguno no es correcto. */
export function parseOps(input: unknown): Op[] | null {
  const r = Ops.safeParse(input);
  if (!r.success) return null;
  const out: Op[] = [];
  for (const o of r.data.ops) {
    if (o.kind === 'day' && !day.safeParse(o.id).success) return null;
    if (o.data == null) { out.push({ ...o, data: null }); continue; }
    const d = kinds[o.kind].safeParse(o.data);
    if (!d.success) return null;
    out.push({ ...o, data: d.data });
  }
  return out;
}

export const Email = z.string().trim().toLowerCase().max(200).pipe(z.email());
export const Password = z.string().min(8).max(200);
