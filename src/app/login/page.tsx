import { Suspense } from 'react';
import { FormularioLogin } from './formulario-login';

export const metadata = { title: 'Entrar · Registro de Garantías' };

async function Formulario({ searchParams }: { searchParams: PageProps<'/login'>['searchParams'] }) {
  const { motivo } = await searchParams;
  const aviso =
    motivo === 'desactivado'
      ? 'Tu usuario está desactivado. Habla con el administrador.'
      : undefined;
  return <FormularioLogin aviso={aviso} />;
}

export default function Login({ searchParams }: PageProps<'/login'>) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="from-lateral relative hidden overflow-hidden bg-gradient-to-br to-[#1e3a8a] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <p className="text-sm font-semibold tracking-[0.2em] text-white/70 uppercase">
          Registro de Garantías
        </p>
        <div className="space-y-6">
          <TicketDecorativo />
          <h1 className="max-w-md text-5xl leading-[1.05] font-bold">
            Cada documento, en su lugar y con su historia.
          </h1>
          <p className="max-w-sm text-white/75">
            Registra las garantías del día, encuéntralas por ticket, nombre o cédula y deja
            constancia de cada entrega.
          </p>
        </div>
        <p className="text-xs text-white/50">Uso interno del local</p>
      </section>

      <section className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2">
            <h2 className="text-3xl font-bold">Entrar</h2>
            <p className="text-tinta-suave">Usa el usuario que te dio el administrador.</p>
          </div>
          <Suspense fallback={<div className="h-64" />}>
            <Formulario searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

function TicketDecorativo() {
  return (
    <div
      aria-hidden
      className="flex w-fit -rotate-3 overflow-hidden rounded-2xl bg-white/10 shadow-2xl ring-1 ring-white/20 backdrop-blur"
    >
      <div className="bg-guardado-suave text-guardado px-6 py-5">
        <span className="block font-mono text-4xl font-bold">A045</span>
        <span className="text-[11px] font-semibold tracking-wider uppercase">Grupo 1–50</span>
      </div>
      <div className="border-l-2 border-dashed border-white/30 px-6 py-5">
        <span className="block text-sm text-white/70">Documento</span>
        <span className="font-semibold">Cédula · Guardado</span>
      </div>
    </div>
  );
}
