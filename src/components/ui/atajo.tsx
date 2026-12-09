/** Tecla de atajo visible, p. ej. "/" para buscar. */
export function Atajo({ tecla }: { tecla: string }) {
  return (
    <kbd className="border-borde bg-papel-hondo text-tinta-suave rounded border px-1.5 py-0.5 font-mono text-[11px] leading-none">
      {tecla}
    </kbd>
  );
}
