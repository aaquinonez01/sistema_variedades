import type { PrismaClient } from '@/generated/prisma/client';
import { registrarAuditoria } from '@/features/auditoria/registrar';
import { prisma } from '@/lib/db';
import { bloquearGrupo, cuentaDeGrupo } from './cuentas';
import { ErrorDeNegocio } from './errores';
import { esquemaDatosGrupo, type DatosGrupoEntrada } from './esquemas';

/** Corrige los datos del grupo: nombre, responsable, celular, precio acordado u observación. */
export async function modificarGrupo(
  grupoId: number,
  entrada: DatosGrupoEntrada,
  usuarioId: string,
  db: PrismaClient = prisma,
) {
  const parsed = esquemaDatosGrupo.safeParse(entrada);
  if (!parsed.success) throw new ErrorDeNegocio(parsed.error.issues[0]!.message);
  const d = parsed.data;
  return db.$transaction(async (tx) => {
    await bloquearGrupo(tx, grupoId);
    const g = await tx.grupo.findUnique({ where: { id: grupoId } });
    if (!g) throw new ErrorDeNegocio('El grupo no existe');
    if (g.cerradoEn) throw new ErrorDeNegocio('Este grupo ya está cerrado');
    const antes = {
      nombre: g.nombre,
      responsable: g.responsable,
      celular: g.celular,
      totalAcordado: g.totalAcordado === null ? null : Number(g.totalAcordado),
      observacion: g.observacion,
    };
    const despues = {
      nombre: d.nombre,
      responsable: d.responsable,
      celular: d.celular ?? g.celular,
      totalAcordado: d.totalAcordado ?? null,
      observacion: d.observacion ?? null,
    };
    const cambiados = (Object.keys(antes) as (keyof typeof antes)[]).filter(
      (k) => antes[k] !== despues[k],
    );
    if (cambiados.length === 0) return { cambiados };
    await tx.grupo.update({ where: { id: grupoId }, data: { ...despues, updatedById: usuarioId } });
    if ((await cuentaDeGrupo(tx, grupoId)).saldo < 0) {
      throw new ErrorDeNegocio('El precio acordado no puede ser menor que lo ya pagado');
    }
    await registrarAuditoria(tx, {
      modulo: 'GRUPOS',
      accion: 'MODIFICAR_GRUPO',
      usuarioId,
      entidadId: String(grupoId),
      antes: Object.fromEntries(cambiados.map((k) => [k, antes[k]])),
      despues: Object.fromEntries(cambiados.map((k) => [k, despues[k]])),
    });
    return { cambiados };
  });
}
