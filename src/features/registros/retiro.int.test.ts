import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { crearRegistro } from './crear-registro';
import { esquemaNuevoRegistro } from './esquemas';
import { pasarARetiro } from './pasar-a-retiro';

const HOY = '2026-12-12';

function sticker(extra: Record<string, unknown> = {}) {
  return esquemaNuevoRegistro.parse({
    ticketAlquiler: 'A045',
    tipoGarantia: 'NINGUNO',
    nombreCliente: 'Jean Vivanco',
    celular: '0994166458',
    trajes: [{ descripcion: 'Traje de galleta', piezas: '3' }],
    valorTotal: '20',
    valorRecibido: '10',
    fechaAlquiler: '2026-12-08',
    esApartado: true,
    fechaApartado: '2026-12-08',
    ...extra,
  });
}

beforeEach(async () => {
  await limpiarBase();
  await db.user.create({
    data: { id: 'ana', name: 'Ana Morales', email: 'ana@usuarios.local', role: 'ALQUILER' },
  });
});
afterAll(() => db.$disconnect());

describe('cargar un apartado que ya trae ticket R', () => {
  it('queda en etapa RETIRO con la fecha de retiro del disfraz', async () => {
    const { id } = await crearRegistro(sticker({ ticketRetiro: 'R7' }), 'ana', db);
    const r = await db.registro.findUniqueOrThrow({ where: { id }, include: { trajes: true } });
    expect(r).toMatchObject({ etapa: 'RETIRO', estadoDocumento: 'GUARDADO' });
    expect(r.trajes[0]).toMatchObject({ ticketRetiro: 'R007' });
    expect(r.trajes[0]!.fechaRetiro).toBeInstanceOf(Date);
  });

  it('avisa si el ticket R ya está en uso por un documento guardado', async () => {
    await crearRegistro(sticker({ ticketRetiro: 'R7' }), 'ana', db);
    await expect(
      crearRegistro(sticker({ ticketAlquiler: 'A046', ticketRetiro: 'R007' }), 'ana', db),
    ).rejects.toThrow('El ticket R007 ya está en uso (A045)');
  });
});

describe('fechas de un apartado', () => {
  it('sin ticket R no tiene fecha de alquiler ni devolución', async () => {
    const { id } = await crearRegistro(
      sticker({ fechaDevolucionAcordada: '2026-12-20' }),
      'ana',
      db,
    );
    const r = await db.registro.findUniqueOrThrow({ where: { id } });
    expect(r.fechaAlquiler).toBeNull();
    expect(r.fechaDevolucionAcordada).toBeNull();
    expect(r.fechaApartado).toEqual(new Date('2026-12-08'));
  });

  it('al retirar, ese día queda como fecha de alquiler junto con la devolución', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    await pasarARetiro(
      id,
      { ticketRetiro: 'R3', fechaAlquiler: HOY, fechaDevolucionAcordada: '2026-12-15' },
      'ana',
      db,
    );
    const r = await db.registro.findUniqueOrThrow({ where: { id } });
    expect(r.fechaAlquiler).toEqual(new Date(HOY));
    expect(r.fechaDevolucionAcordada).toEqual(new Date('2026-12-15'));
  });

  it('un apartado cargado con ticket R exige la fecha en que retiró', () => {
    const r = esquemaNuevoRegistro.safeParse({
      ...sticker(),
      fechaAlquiler: '',
      ticketRetiro: 'R1',
    });
    expect(r.success).toBe(false);
  });
});

describe('pagar al retirar', () => {
  it('paga el resto en el mismo paso y queda en el historial como cobro al retirar', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    const res = await pasarARetiro(
      id,
      { ticketRetiro: 'R4', fechaAlquiler: HOY, pago: '10' },
      'ana',
      db,
    );
    expect(res.saldo).toBe(0);
    const r = await db.registro.findUniqueOrThrow({
      where: { id },
      include: { bitacora: { orderBy: { id: 'asc' } } },
    });
    expect(Number(r.valorRecibido)).toBe(20);
    expect(r.bitacora.map((b) => b.accion)).toEqual(['CREAR', 'PASAR_A_RETIRO', 'COBRAR']);
    expect(r.bitacora[2]!.cambios).toMatchObject({
      despues: { cobrado: 10, saldo: 0, momento: 'RETIRO' },
    });
  });

  it('puede pagar solo una parte', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    const res = await pasarARetiro(
      id,
      { ticketRetiro: 'R4', fechaAlquiler: HOY, pago: '4' },
      'ana',
      db,
    );
    expect(res.saldo).toBe(6);
  });

  it('si el pago supera el saldo no se anota nada', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    await expect(
      pasarARetiro(id, { ticketRetiro: 'R4', fechaAlquiler: HOY, pago: '50' }, 'ana', db),
    ).rejects.toThrow('El cobro no puede superar el saldo de $10.00');
    const r = await db.registro.findUniqueOrThrow({ where: { id }, include: { trajes: true } });
    expect(r.trajes[0]!.ticketRetiro).toBeNull();
    expect(r.fechaAlquiler).toBeNull();
  });
});

describe('pasarARetiro', () => {
  it('anota el ticket R, la fecha y lo deja en el historial', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    await pasarARetiro(id, { ticketRetiro: 'r12', fechaAlquiler: HOY }, 'ana', db);
    const r = await db.registro.findUniqueOrThrow({
      where: { id },
      include: { bitacora: { orderBy: { id: 'asc' } }, trajes: true },
    });
    expect(r).toMatchObject({ etapa: 'RETIRO', updatedById: 'ana' });
    expect(r.trajes[0]).toMatchObject({ ticketRetiro: 'R012' });
    expect(r.trajes[0]!.fechaRetiro).toBeInstanceOf(Date);
    expect(r.bitacora.map((b) => b.accion)).toEqual(['CREAR', 'PASAR_A_RETIRO']);
  });

  it('puede actualizar la garantía si recién deja su documento', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    await pasarARetiro(
      id,
      {
        ticketRetiro: 'R12',
        fechaAlquiler: HOY,
        garantia: { tipoGarantia: 'CEDULA', numeroDocumento: '0912345678' },
      },
      'ana',
      db,
    );
    const r = await db.registro.findUniqueOrThrow({ where: { id }, include: { garantia: true } });
    expect(r.garantia).toMatchObject({ tipo: 'CEDULA', numeroDocumento: '0912345678' });
  });

  it('solo aplica a apartados', async () => {
    const { id } = await crearRegistro(
      sticker({ esApartado: false, fechaApartado: '' }),
      'ana',
      db,
    );
    await expect(
      pasarARetiro(id, { ticketRetiro: 'R1', fechaAlquiler: HOY }, 'ana', db),
    ).rejects.toThrow('Solo los apartados pasan a Retiro');
  });

  it('no se puede pasar dos veces', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    await pasarARetiro(id, { ticketRetiro: 'R1', fechaAlquiler: HOY }, 'ana', db);
    await expect(
      pasarARetiro(id, { ticketRetiro: 'R2', fechaAlquiler: HOY }, 'ana', db),
    ).rejects.toThrow('Este apartado ya pasó a Retiro con el ticket R001');
  });

  it('no aplica si el documento ya fue entregado', async () => {
    const { id } = await crearRegistro(sticker({ valorRecibido: '20' }), 'ana', db);
    await db.registro.update({ where: { id }, data: { estadoDocumento: 'RETIRADO' } });
    await expect(
      pasarARetiro(id, { ticketRetiro: 'R1', fechaAlquiler: HOY }, 'ana', db),
    ).rejects.toThrow('Este registro ya está cerrado');
  });

  it('avisa si el ticket R está ocupado por otro documento guardado', async () => {
    await crearRegistro(sticker({ ticketRetiro: 'R5' }), 'ana', db);
    const { id } = await crearRegistro(sticker({ ticketAlquiler: 'A046' }), 'ana', db);
    await expect(
      pasarARetiro(id, { ticketRetiro: 'R005', fechaAlquiler: HOY }, 'ana', db),
    ).rejects.toThrow('El ticket R005 ya está en uso (A045)');
  });

  it('rechaza un ticket inválido', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    await expect(
      pasarARetiro(id, { ticketRetiro: 'A1', fechaAlquiler: HOY }, 'ana', db),
    ).rejects.toThrow('Ticket inválido: usa R seguido del número (R007)');
  });
});
