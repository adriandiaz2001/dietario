'use client';
import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { CATEGORIES, INCOMES, toCents, type Fixed, type Goal, type Habit, type List, type Move, type Task } from '@/lib/logic';
import { newId } from '@/lib/store';
import { Steps } from './Lists';
import { Choice, ColorChoice, Field, Icon, ICONS, Modal, useApp, type FormKind } from './ui';

const TITLES: Record<FormKind, [string, string]> = {
  task: ['Nueva tarea', 'Editar tarea'], habit: ['Nuevo hábito', 'Editar hábito'], move: ['Nuevo movimiento', 'Editar movimiento'],
  fixed: ['Nuevo gasto o ingreso fijo', 'Editar fijo'], goal: ['Nueva hucha', 'Editar hucha'], list: ['Nueva lista', 'Editar lista'],
};
const euros = (c?: number) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ',').replace(/,00$/, ''));

export function ItemForm({ kind, item, defaults, onClose }: { kind: FormKind; item: { id: string } | null; defaults?: object; onClose: () => void }) {
  const { store, t, toast } = useApp();
  const [err, setErr] = useState('');
  const v = { ...defaults, ...item } as Partial<Task & Habit & Move & Fixed & Goal & List>;
  const [type, setType] = useState<'in' | 'out'>(v.type ?? 'out'), [steps, setSteps] = useState(v.steps ?? []);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), g = (k: string) => String(f.get(k) ?? '').trim();
    const id = item?.id ?? newId(), at = v.at ?? Date.now();
    const amount = (k: string) => toCents(g(k));
    if (kind === 'task') {
      if (!g('title')) return setErr('Escribe qué tienes que hacer.');
      const repeat = g('repeat') as Task['repeat'], due = g('due') || (repeat || g('time') ? t : '');
      store.put('task', { id, at, title: g('title'), due, time: g('time'), prio: f.has('prio'), repeat, notes: g('notes'), done: v.done ?? '', steps: steps.filter(x => x.text.trim()) });
    } else if (kind === 'habit') {
      if (!g('name')) return setErr('Ponle nombre al hábito.');
      store.put('habit', { id, at, name: g('name'), icon: g('icon'), color: g('color'), goal: +g('goal'), archived: v.archived ?? false });
    } else if (kind === 'list') {
      if (!g('name')) return setErr('Ponle nombre a la lista.');
      store.put('list', { id, at, name: g('name'), icon: g('icon'), color: g('color'), items: v.items ?? [] });
    } else if (kind === 'goal') {
      const target = amount('target'), saved = amount('saved') ?? (g('saved') ? null : 0);
      if (!g('name')) return setErr('¿Para qué estás ahorrando?');
      if (!target || saved == null) return setErr('Revisa los importes, por ejemplo 1.200 o 49,90.');
      store.put('goal', { id, at, name: g('name'), target, saved, color: g('color'), due: g('due') });
    } else {
      const cents = amount('cents');
      if (!cents) return setErr('Revisa el importe, por ejemplo 12,50.');
      const category = g('category') || 'Otros', base = { id, at, type, cents, concept: g('concept') || category, category };
      if (kind === 'fixed') store.put('fixed', { ...base, day: +g('day') });
      else if (!g('date')) return setErr('Elige una fecha.');
      else store.put('move', { ...base, date: g('date'), fixed: v.fixed ?? '' });
    }
    if (!item) toast('Guardado');
    onClose();
  }
  function remove() {
    const old = store.get().data[kind].find(x => x.id === item!.id);
    onClose();
    if (!old) return;
    store.del(kind, old.id);
    toast('Eliminado', () => store.put(kind, old as never));
  }

  return (
    <Modal title={TITLES[kind][item ? 1 : 0]} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {kind === 'task' && <>
          <Field label="Qué"><input name="title" defaultValue={v.title} maxLength={300} autoFocus /></Field>
          <div className="two">
            <Field label="Día"><input name="due" type="date" defaultValue={v.due} /></Field>
            <Field label="Hora"><input name="time" type="time" defaultValue={v.time} /></Field>
          </div>
          <Steps value={steps} onChange={setSteps} />
          <Choice name="repeat" label="Se repite" value={v.repeat ?? ''} options={[['', 'Nunca'], ['day', 'Cada día'], ['week', 'Cada semana'], ['month', 'Cada mes']]} />
          <Field label="Notas"><textarea name="notes" rows={3} defaultValue={v.notes} maxLength={2000} /></Field>
          <label className="check"><input type="checkbox" name="prio" defaultChecked={v.prio} /> Es importante</label>
        </>}
        {kind === 'list' && <>
          <Field label="Lista"><input name="name" defaultValue={v.name} maxLength={60} placeholder="Compra, maleta, regalos…" autoFocus /></Field>
          <Choice name="icon" label="Icono" value={v.icon ?? 'lista'} options={Object.keys(ICONS).map(k => [k, <Icon key={k} name={k} />, k])} />
          <ColorChoice value={v.color ?? 'verde'} />
        </>}
        {kind === 'habit' && <>
          <Field label="Hábito"><input name="name" defaultValue={v.name} maxLength={80} placeholder="Salir a caminar" autoFocus /></Field>
          <Choice name="goal" label="Días por semana" value={String(v.goal ?? 7)} options={[1, 2, 3, 4, 5, 6, 7].map(n => [String(n), n === 7 ? 'Todos' : n])} />
          <Choice name="icon" label="Icono" value={v.icon ?? 'brillo'} options={Object.keys(ICONS).map(k => [k, <Icon key={k} name={k} />, k])} />
          <ColorChoice value={v.color ?? 'azul'} />
        </>}
        {(kind === 'move' || kind === 'fixed') && <>
          <div className="seg" role="group" aria-label="Tipo">
            <button type="button" aria-pressed={type === 'out'} onClick={() => setType('out')}>Gasto</button>
            <button type="button" aria-pressed={type === 'in'} onClick={() => setType('in')}>Ingreso</button>
          </div>
          <Field label="Importe"><span className="euro"><input name="cents" inputMode="decimal" defaultValue={euros(v.cents)} placeholder="0,00" autoFocus /><b>€</b></span></Field>
          <Field label="Concepto"><input name="concept" defaultValue={v.concept} maxLength={120} placeholder={type === 'in' ? 'Nómina' : 'Supermercado'} /></Field>
          <div className="two">
            <Field label="Categoría"><select name="category" key={type} defaultValue={v.category}>
              {[...new Set([...(type === 'in' ? INCOMES : CATEGORIES), ...(v.category && v.type === type ? [v.category] : [])])].map(c => <option key={c}>{c}</option>)}
            </select></Field>
            {kind === 'move' ? <Field label="Fecha"><input name="date" type="date" defaultValue={v.date ?? t} /></Field>
              : <Field label="Día del mes"><select name="day" defaultValue={v.day ?? 1}>{Array.from({ length: 31 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></Field>}
          </div>
          {kind === 'fixed' && <p className="hint">Cada mes te lo recordaremos y lo apuntas con un toque.</p>}
        </>}
        {kind === 'goal' && <>
          <Field label="Para qué"><input name="name" defaultValue={v.name} maxLength={80} placeholder="Un viaje, un imprevisto…" autoFocus /></Field>
          <div className="two">
            <Field label="Objetivo"><span className="euro"><input name="target" inputMode="decimal" defaultValue={euros(v.target)} placeholder="500" /><b>€</b></span></Field>
            <Field label="Ya tengo"><span className="euro"><input name="saved" inputMode="decimal" defaultValue={euros(v.saved)} placeholder="0" /><b>€</b></span></Field>
          </div>
          <Field label="Para cuándo (opcional)"><input name="due" type="date" defaultValue={v.due} /></Field>
          <ColorChoice value={v.color ?? 'naranja'} />
        </>}
        <p className="err" role="alert">{err}</p>
        <footer>
          {item && kind === 'habit' && <button type="button" className="btn ghost" onClick={() => { store.put('habit', { ...(item as Habit), archived: !v.archived }); onClose(); toast(v.archived ? 'Hábito recuperado' : 'Hábito archivado. Su historial se conserva.'); }}>{v.archived ? 'Recuperar' : 'Archivar'}</button>}
          {item && <button type="button" className="btn ghost danger" onClick={remove}><Trash2 size={18} /> Eliminar</button>}
          <button className="btn">Guardar</button>
        </footer>
      </form>
    </Modal>
  );
}
