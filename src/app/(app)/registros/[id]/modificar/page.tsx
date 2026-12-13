import { EncabezadoPagina } from '@/components/ui/encabezado-pagina';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { FormularioSticker } from '@/features/registros/componentes/formulario-sticker';
import { registroComoEntrada } from '@/features/registros/modificar-registro';
import { puedeModificar } from '@/features/registros/puede-modificar';
import { prisma } from '@/lib/db';
import { hoyEnEcuador } from '@/lib/fecha';
import { usuarioActualORedirigir } from '@/lib/sesion';

export const metadata = { title: 'Modificar registro · Registro de Garantías' };

async function Contenido({ params }: { params: PageProps<'/registros/[id]/modificar'>['params'] }) {
  const usuario = await usuarioActualORedirigir();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [valores, registro] = await Promise.all([
    registroComoEntrada(id),
    prisma.registro.findFirst({
      where: { id, deletedAt: null },
      select: {
        createdById: true,
        createdAt: true,
        ticketAlquiler: true,
        trajes: { where: { fechaRetiro: { not: null } }, select: { id: true }, take: 1 },
        grupo: { select: { nombre: true, totalAcordado: true } },
        estadoDocumento: true,
        updatedAt: true,
      },
    }),
  ]);
  if (!valores || !registro) notFound();
  if (!puedeModificar({ id: usuario.id, rol: usuario.rol }, registro)) {
    return (
      <p role="alert" className="bg-saldo-suave text-saldo rounded-xl px-4 py-3 font-medium">
        No tienes permiso para modificar este registro.
      </p>
    );
  }
  return (
    <div>
      <EncabezadoPagina
        migas={[
          { texto: 'Buscar', href: '/buscar' },
          { texto: registro.ticketAlquiler, href: `/registros/${id}` },
          { texto: 'Modificar' },
        ]}
        titulo={`Modificar ${registro.ticketAlquiler}`}
        descripcion="Cada cambio queda en el historial con tu nombre."
      />
      <FormularioSticker
        modo="modificar"
        registroId={id}
        valores={valores}
        version={registro.updatedAt.toISOString()}
        retirado={registro.trajes.length > 0}
        grupo={
          registro.grupo
            ? { nombre: registro.grupo.nombre, acordado: registro.grupo.totalAcordado !== null }
            : null
        }
        hoy={hoyEnEcuador()}
      />
    </div>
  );
}

export default function Modificar({ params }: PageProps<'/registros/[id]/modificar'>) {
  return (
    <Suspense fallback={<div className="bg-papel-hondo h-[560px] animate-pulse rounded-2xl" />}>
      <Contenido params={params} />
    </Suspense>
  );
}
