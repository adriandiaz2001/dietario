/** Una hoja de calendario con la esquina a medio arrancar. */
export const Mark = ({ size = 30 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="mark">
    <path d="M5 7a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v13l-8 8H8a3 3 0 0 1-3-3z" className="paper" />
    <path d="M5 7a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v4H5z" className="top" /><path d="M27 20h-5a3 3 0 0 0-3 3v5z" className="curl" />
  </svg>
);
export const Logo = () => <span className="logo"><Mark /><b>Dietario</b></span>;
