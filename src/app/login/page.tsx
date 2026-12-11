import Image from 'next/image';
import { Suspense } from 'react';
import { FormularioLogin } from './formulario-login';

export const metadata = { title: 'Entrar · Variedades Alejandra' };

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
    <main className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#e4dbd6] px-12 pt-10 pb-12 lg:flex">
        <span aria-hidden className="franja-marca absolute inset-x-0 top-0 h-1.5" />
        <p className="text-lateral/70 text-xs font-semibold tracking-[0.22em] uppercase">
          Uso interno del local
        </p>
        <Image
          src="/marca/logo.png"
          alt="Variedades Alejandra — Ropa de trabajo y trajes de alquiler"
          width={1001}
          height={350}
          priority
          className="mx-auto w-full max-w-[560px]"
        />
        <div className="text-lateral space-y-2">
          <h1 className="text-3xl leading-tight font-bold">
            Cada garantía, en su lugar y con su historia.
          </h1>
          <p className="text-lateral/75 max-w-md">
            Registra los documentos del día, encuéntralos por ticket, nombre o cédula y deja
            constancia de cada entrega.
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm space-y-8">
          <Image
            src="/marca/isotipo.png"
            alt=""
            width={449}
            height={350}
            className="h-12 w-auto lg:hidden"
            priority
          />
          <div className="space-y-2">
            <p className="text-celeste text-sm font-semibold">Registro de garantías</p>
            <h2 className="text-3xl font-bold">Bienvenido de nuevo</h2>
            <p className="text-tinta-suave">Entra con el usuario que te dio el administrador.</p>
          </div>
          <div className="bg-superficie border-borde/70 shadow-flotante rounded-2xl border p-6">
            <Suspense fallback={<div className="h-64" />}>
              <Formulario searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
      </section>
    </main>
  );
}
