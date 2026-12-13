import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import { formatearMonto } from '@/components/ui/monto';
import { registrarAuditoria } from '@/features/auditoria/registrar';
import { prisma } from '@/lib/db';
import { aFechaSql } from '@/lib/fecha';
import { registrarBitacora } from './bitacora';
import { bloquearGrupo, cuentaDeGrupo } from './cuentas';
import { ErrorDeNegocio, mensajeTicketDuplicado } from './errores';
import { resumenDeTrajes, type GrupoDelTicket, type NuevoRegistro } from './esquemas';
import { garantiaParaTicket } from './garantias';
import { revisarTicketRetiroLibre } from './ticket-retiro';

type Tx = Prisma.TransactionClient;

/** El grupo del ticket: ninguno, uno abierto que ya existe o uno nuevo que se crea aquí. */
async function grupoParaTicket(
  tx: Tx,
  grupo: GrupoDelTicket,
  datos: NuevoRegistro,
  usuarioId: string,
): Promise<number | null> {
  if (grupo.modo === 'NINGUNO') return null;
  if (grupo.modo === 'EXISTENTE') {
    const g = await tx.grupo.findUnique({
      where: { id: grupo.grupoId! },
      select: { id: true, cerradoEn: true },
    });
    if (!g) throw new ErrorDeNegocio('El grupo no existe');
    if (g.cerradoEn) throw new ErrorDeNegocio('Ese grupo ya está cerrado');
    await bloquearGrupo(tx, g.id);
    return g.id;
  }
  const nuevo = await tx.grupo.create({
    data: {
      nombre: grupo.nombre!,
      responsable: grupo.responsable!,
      celular: grupo.celular ?? datos.celular,
      totalAcordado: grupo.totalAcordado ?? null,
      createdById: usuarioId,
    },
    select: { id: true, nombre: true, responsable: true, celular: true },
  });
  await registrarAuditoria(tx, {
    modulo: 'GRUPOS',
    accion: 'CREAR_GRUPO',
    usuarioId,
    entidadId: String(nuevo.id),
    despues: {
      nombre: nuevo.nombre,
      responsable: nuevo.responsable,
      celular: nuevo.celular,
      totalAcordado: grupo.totalAcordado ?? null,
    },
  });
  return nuevo.id;
}

export async function crearRegistro(
  datos: NuevoRegistro,
  usuarioId: string,
  db: PrismaClient = prisma,
): Promise<{ id: number; ticketAlquiler: string; grupoId: number | null }> {
  try {
    return await db.$transaction(async (tx) => {
      // Un apartado que aún no se retira no tiene fecha de alquiler ni devolución:
      // se fijan el día que el cliente vuelve con su ticket R.
      const pendiente = datos.esApartado && !datos.ticketRetiro;
      const grupoId = await grupoParaTicket(tx, datos.grupo, datos, usuarioId);
      const acordado =
        grupoId !== null &&
        (await tx.grupo.findUniqueOrThrow({ where: { id: grupoId } })).totalAcordado !== null;
      // Con precio acordado el ticket no lleva valor propio: todo va a la cuenta del grupo.
      const valorTotal = acordado ? 0 : datos.valorTotal;
      if (datos.ticketRetiro) await revisarTicketRetiroLibre(tx, datos.ticketRetiro);

      const garantia = await garantiaParaTicket(tx, datos, {
        titular: datos.nombreCliente,
        ticketAlquiler: datos.ticketAlquiler,
        grupoId,
        usuarioId,
      });
      const salida = pendiente ? null : new Date();
      const registro = await tx.registro.create({
        data: {
          ticketAlquiler: datos.ticketAlquiler,
          esApartado: datos.esApartado,
          garantiaId: garantia?.id ?? null,
          grupoId,
          nombreCliente: datos.nombreCliente,
          celular: datos.celular,
          ...resumenDeTrajes(datos.trajes),
          valorTotal,
          valorRecibido: datos.valorRecibido,
          observacion: datos.observacion ?? null,
          fechaAlquiler: !pendiente && datos.fechaAlquiler ? aFechaSql(datos.fechaAlquiler) : null,
          fechaDevolucionAcordada:
            !pendiente && datos.fechaDevolucionAcordada
              ? aFechaSql(datos.fechaDevolucionAcordada)
              : null,
          fechaApartado: datos.fechaApartado ? aFechaSql(datos.fechaApartado) : null,
          // Un alquiler normal sale ese día; un apartado que ya trae ticket R se cargó después
          // de que el cliente retiró el disfraz.
          etapa: pendiente ? 'ALQUILER' : 'RETIRO',
          createdById: usuarioId,
          trajes: {
            create: datos.trajes.map((t) => ({
              descripcion: t.descripcion,
              piezas: t.piezas,
              fechaRetiro: salida,
              ticketRetiro: datos.ticketRetiro ?? null,
            })),
          },
        },
        select: { id: true, ticketAlquiler: true },
      });

      if (grupoId !== null) {
        const cuenta = await cuentaDeGrupo(tx, grupoId);
        if (cuenta.saldo < 0) {
          throw new ErrorDeNegocio(
            `Lo recibido supera el saldo del grupo (${formatearMonto(cuenta.saldo + datos.valorRecibido)})`,
          );
        }
      }

      await registrarBitacora(tx, {
        registroId: registro.id,
        usuarioId,
        accion: 'CREAR',
        despues: {
          ticketAlquiler: datos.ticketAlquiler,
          ...(datos.ticketRetiro && { ticketRetiro: datos.ticketRetiro }),
          nombreCliente: datos.nombreCliente,
          celular: datos.celular,
          trajes: datos.trajes.map((t) => `${t.descripcion} (${t.piezas})`),
          tipoGarantia: datos.tipoGarantia,
          numeroDocumento: datos.numeroDocumento,
          montoGarantia: datos.montoGarantia,
          ...(garantia?.reutilizada && { reutilizada: true }),
          ...(grupoId !== null && { grupo: grupoId }),
          valorTotal,
          valorRecibido: datos.valorRecibido,
          esApartado: datos.esApartado,
          fechaApartado: datos.fechaApartado,
          ...(!pendiente && {
            fechaAlquiler: datos.fechaAlquiler,
            fechaDevolucionAcordada: datos.fechaDevolucionAcordada,
          }),
          observacion: datos.observacion,
        },
      });
      return { ...registro, grupoId };
    });
  } catch (error) {
    const duplicado = mensajeTicketDuplicado(error, datos);
    if (duplicado) throw new ErrorDeNegocio(duplicado);
    throw error;
  }
}

/** Último ticket A cargado, para sugerir el siguiente. */
export async function ultimoTicketAlquiler(db: PrismaClient = prisma): Promise<string | null> {
  const ultimo = await db.registro.findFirst({
    where: { deletedAt: null },
    orderBy: { id: 'desc' },
    select: { ticketAlquiler: true },
  });
  return ultimo?.ticketAlquiler ?? null;
}
