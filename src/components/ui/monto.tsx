import { clsx } from 'clsx';

const formato = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function formatearMonto(valor: number): string {
  return formato.format(valor);
}

/** Monto en dólares con cifras alineadas; en coral si es un saldo pendiente. */
export function Monto({
  valor,
  resaltarSiPositivo = false,
  className,
}: {
  valor: number;
  resaltarSiPositivo?: boolean;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        'font-mono tabular-nums',
        resaltarSiPositivo && valor > 0 && 'text-saldo font-semibold',
        className,
      )}
    >
      {formatearMonto(valor)}
    </span>
  );
}
