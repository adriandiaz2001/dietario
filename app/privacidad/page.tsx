import type { Metadata } from 'next';
import { Logo } from '@/components/Logo';

export const metadata: Metadata = { title: 'Privacidad' };
export const dynamic = 'force-dynamic';
export default function Page() {
  const contact = process.env.CONTACT_EMAIL;
  return (
    <main className="legal" data-c="rojo"><a href="/"><Logo /></a><h1>Qué guardamos y qué no</h1>
      <h2>Se guarda</h2><p>Tu nombre, tu correo y lo que apuntas en el panel: tareas, hábitos, ánimo, notas y movimientos. La contraseña y el código de recuperación no se guardan tal cual, sino como una huella que no permite recuperarlos.</p>
      <p>Para frenar a quien intente adivinar contraseñas se cuentan los intentos por conexión y por correo durante un máximo de una hora, también como huella.</p>
      <h2>No se guarda</h2><p>No hay anuncios, analítica ni rastreadores, y tus datos no se comparten con nadie. Las tipografías y los iconos se sirven desde esta misma web.</p>
      <h2>Galletas</h2><p>Una sola, necesaria para mantener tu sesión abierta durante 30 días.</p>
      <h2>Quién puede verlo</h2><p>Los datos no están cifrados de extremo a extremo: quien administra el servidor podría acceder a ellos. No apuntes contraseñas ni números de tarjeta.</p>
      <h2>Tus derechos</h2><p>En Ajustes puedes descargar una copia de todo o eliminar la cuenta. Al eliminarla se borran los datos de la base de datos en el momento; las copias de seguridad del proveedor pueden tardar unos días más.</p>
      {contact && <p>Para cualquier duda, escribe a <a href={`mailto:${contact}`}>{contact}</a>.</p>}
    </main>
  );
}
