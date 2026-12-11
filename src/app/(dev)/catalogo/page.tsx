import { notFound } from 'next/navigation';
import { Atajo } from '@/components/ui/atajo';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { EstadoBadge } from '@/components/ui/estado-badge';
import { Monto } from '@/components/ui/monto';
import { Ticket } from '@/components/ui/ticket';

export const metadata = { title: 'Catálogo visual · Registro de Garantías' };

/** Catálogo del sistema de diseño para revisión. No existe en producción. */
export default function Catalogo() {
  if (process.env.NODE_ENV === 'production') notFound();

  return (
    <main className="mx-auto max-w-5xl space-y-14 px-6 py-12">
      <header className="space-y-2">
        <p className="text-marca text-sm font-semibold tracking-wider uppercase">
          Sistema de diseño
        </p>
        <h1 className="text-4xl font-bold">Registro de Garantías</h1>
        <p className="text-tinta-suave max-w-2xl">
          Papel cálido y tinta oscura. El color solo comunica estado: ámbar cuando el documento está
          en custodia, verde cuando ya se entregó, coral cuando hay saldo por cobrar.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Registros como tickets</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Ticket numero="A045" subtitulo="Grupo 1–50" acento="guardado">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-sans text-base font-semibold">Jean Vivanco</h3>
                <p className="text-tinta-suave text-sm">Traje de galleta · 3 prendas</p>
              </div>
              <EstadoBadge estado="GUARDADO" />
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt className="text-tinta-tenue text-xs">Garantía</dt>
                <dd className="font-medium">Cédula</dd>
              </div>
              <div>
                <dt className="text-tinta-tenue text-xs">Total</dt>
                <dd>
                  <Monto valor={20} />
                </dd>
              </div>
              <div>
                <dt className="text-tinta-tenue text-xs">Saldo</dt>
                <dd>
                  <Monto valor={10} resaltarSiPositivo />
                </dd>
              </div>
            </dl>
          </Ticket>

          <Ticket numero="A012" subtitulo="Retiro R007" acento="retirado">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-sans text-base font-semibold">María José Cedeño</h3>
                <p className="text-tinta-suave text-sm">Disfraz de reno · 2 prendas</p>
              </div>
              <EstadoBadge estado="RETIRADO" />
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt className="text-tinta-tenue text-xs">Garantía</dt>
                <dd className="font-medium">Licencia</dd>
              </div>
              <div>
                <dt className="text-tinta-tenue text-xs">Total</dt>
                <dd>
                  <Monto valor={15} />
                </dd>
              </div>
              <div>
                <dt className="text-tinta-tenue text-xs">Saldo</dt>
                <dd>
                  <Monto valor={0} resaltarSiPositivo />
                </dd>
              </div>
            </dl>
          </Ticket>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Formulario de carga</h2>
        <div className="bg-superficie shadow-elevado grid gap-5 rounded-2xl p-6 md:grid-cols-3">
          <Campo
            etiqueta="Ticket"
            name="ticket"
            defaultValue="A046"
            atajo="Tab"
            className="font-mono"
          />
          <Campo
            etiqueta="Nombre del cliente"
            name="nombre"
            placeholder="Como aparece en el documento"
          />
          <Campo
            etiqueta="Celular"
            name="celular"
            error="El celular es obligatorio"
            placeholder="09…"
          />
          <Campo etiqueta="Valor total" name="total" defaultValue="$20.00" className="font-mono" />
          <Campo
            etiqueta="Valor recibido"
            name="recibido"
            defaultValue="$10.00"
            className="font-mono"
          />
          <Campo etiqueta="Observación" name="obs" ayuda="Ej.: no llevó el gorrito" />
          <div className="flex items-center gap-3 md:col-span-3">
            <Boton tamano="lg">
              Guardar <Atajo tecla="Enter" />
            </Boton>
            <Boton variante="secundario" tamano="lg">
              Limpiar
            </Boton>
            <span className="text-tinta-suave ml-auto text-sm">
              Saldo: <Monto valor={10} resaltarSiPositivo />
            </span>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Botones y estados</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Boton>Marcar retirado</Boton>
          <Boton variante="secundario">Modificar</Boton>
          <Boton variante="peligro">Eliminar</Boton>
          <Boton variante="fantasma">Cancelar</Boton>
          <Boton disabled>Deshabilitado</Boton>
          <EstadoBadge estado="GUARDADO" />
          <EstadoBadge estado="RETIRADO" />
        </div>
      </section>
    </main>
  );
}
