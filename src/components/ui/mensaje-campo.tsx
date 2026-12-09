import { AlertCircle } from 'lucide-react';

/** Texto de ayuda o error bajo un campo, enlazado por id para lectores de pantalla. */
export function MensajeCampo({ id, error, ayuda }: { id: string; error?: string; ayuda?: string }) {
  if (error) {
    return (
      <p id={id} className="text-saldo flex items-center gap-1.5 text-[13px] font-medium">
        <AlertCircle aria-hidden className="size-3.5 shrink-0" />
        {error}
      </p>
    );
  }
  return ayuda ? (
    <p id={id} className="text-tinta-tenue text-[13px]">
      {ayuda}
    </p>
  ) : null;
}
