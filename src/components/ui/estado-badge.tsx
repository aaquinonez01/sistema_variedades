import { clsx } from 'clsx';

export type Estado = 'GUARDADO' | 'RETIRADO';

const estilos: Record<Estado, { texto: string; clase: string; punto: string }> = {
  GUARDADO: { texto: 'Guardado', clase: 'bg-guardado-suave text-guardado', punto: 'bg-guardado' },
  RETIRADO: { texto: 'Retirado', clase: 'bg-retirado-suave text-retirado', punto: 'bg-retirado' },
};

/** Estado del documento de garantía: en custodia (ámbar) o entregado al cliente (verde). */
export function EstadoBadge({ estado, className }: { estado: Estado; className?: string }) {
  const { texto, clase, punto } = estilos[estado];
  return (
    <span
      data-estado={estado}
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide uppercase',
        clase,
        className,
      )}
    >
      <span aria-hidden className={clsx('size-1.5 rounded-full', punto)} />
      <span>{texto}</span>
    </span>
  );
}
