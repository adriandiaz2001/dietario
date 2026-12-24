'use client';
export default function Error({ reset }: { reset: () => void }) { return <main className="legal" data-c="rojo"><h1>Algo se ha roto</h1><p>Tus datos siguen guardados. Prueba a cargar la página otra vez.</p><p><button className="btn" onClick={reset}>Reintentar</button></p></main>; }
