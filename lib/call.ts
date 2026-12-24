/** Llama a la API y devuelve siempre un objeto; si algo va mal, con `error` listo para enseñar. */
export async function call(url: string, data: unknown, method = 'POST'): Promise<{ error?: string; [k: string]: unknown }> {
  try {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const j = await r.json().catch(() => ({}));
    return r.ok ? j : { error: j.error || 'Algo ha fallado. Inténtalo otra vez.' };
  } catch { return { error: 'No hay conexión. Comprueba tu red e inténtalo otra vez.' }; }
}
