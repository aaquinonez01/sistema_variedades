import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { crearRegistro } from './crear-registro';
import { esquemaNuevoRegistro } from './esquemas';
import { marcarRetirado } from './marcar-retirado';
import { pasarARetiro } from './pasar-a-retiro';

function sticker(extra: Record<string, unknown> = {}) {
  return esquemaNuevoRegistro.parse({
    ticketAlquiler: 'A045',
    tipoGarantia: 'NINGUNO',
    nombreCliente: 'Jean Vivanco',
    celular: '0994166458',
    descripcionAlquiler: 'Traje de galleta',
    numeroPrendas: '3',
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
    const r = await db.registro.findUniqueOrThrow({ where: { id } });
    expect(r).toMatchObject({ ticketRetiro: 'R007', etapa: 'RETIRO', estadoDocumento: 'GUARDADO' });
    expect(r.fechaRetiroDisfraz).toBeInstanceOf(Date);
  });

  it('avisa si el ticket R ya está en uso por un documento guardado', async () => {
    await crearRegistro(sticker({ ticketRetiro: 'R7' }), 'ana', db);
    await expect(
      crearRegistro(sticker({ ticketAlquiler: 'A046', ticketRetiro: 'R007' }), 'ana', db),
    ).rejects.toThrow('Ya hay un documento guardado con el ticket R007');
  });
});

describe('pasarARetiro', () => {
  it('anota el ticket R, la fecha y lo deja en el historial', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    await pasarARetiro(id, { ticketRetiro: 'r12' }, 'ana', db);
    const r = await db.registro.findUniqueOrThrow({
      where: { id },
      include: { bitacora: { orderBy: { id: 'asc' } } },
    });
    expect(r).toMatchObject({ ticketRetiro: 'R012', etapa: 'RETIRO', updatedById: 'ana' });
    expect(r.fechaRetiroDisfraz).toBeInstanceOf(Date);
    expect(r.bitacora.map((b) => b.accion)).toEqual(['CREAR', 'PASAR_A_RETIRO']);
  });

  it('puede actualizar la garantía si recién deja su documento', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    await pasarARetiro(
      id,
      { ticketRetiro: 'R12', tipoGarantia: 'CEDULA', numeroDocumento: '0912345678' },
      'ana',
      db,
    );
    const r = await db.registro.findUniqueOrThrow({ where: { id } });
    expect(r).toMatchObject({ tipoGarantia: 'CEDULA', numeroDocumento: '0912345678' });
  });

  it('solo aplica a apartados', async () => {
    const { id } = await crearRegistro(
      sticker({ esApartado: false, fechaApartado: '' }),
      'ana',
      db,
    );
    await expect(pasarARetiro(id, { ticketRetiro: 'R1' }, 'ana', db)).rejects.toThrow(
      'Solo los apartados pasan a Retiro',
    );
  });

  it('no se puede pasar dos veces', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    await pasarARetiro(id, { ticketRetiro: 'R1' }, 'ana', db);
    await expect(pasarARetiro(id, { ticketRetiro: 'R2' }, 'ana', db)).rejects.toThrow(
      'Este apartado ya pasó a Retiro con el ticket R001',
    );
  });

  it('no aplica si el documento ya fue entregado', async () => {
    const { id } = await crearRegistro(sticker({ valorRecibido: '20' }), 'ana', db);
    await marcarRetirado(id, 'ana', db);
    await expect(pasarARetiro(id, { ticketRetiro: 'R1' }, 'ana', db)).rejects.toThrow(
      'Este documento ya fue retirado',
    );
  });

  it('avisa si el ticket R está ocupado por otro documento guardado', async () => {
    await crearRegistro(sticker({ ticketRetiro: 'R5' }), 'ana', db);
    const { id } = await crearRegistro(sticker({ ticketAlquiler: 'A046' }), 'ana', db);
    await expect(pasarARetiro(id, { ticketRetiro: 'R005' }, 'ana', db)).rejects.toThrow(
      'Ya hay un documento guardado con el ticket R005',
    );
  });

  it('rechaza un ticket inválido', async () => {
    const { id } = await crearRegistro(sticker(), 'ana', db);
    await expect(pasarARetiro(id, { ticketRetiro: 'A1' }, 'ana', db)).rejects.toThrow(
      'Ticket inválido: usa R seguido del número (R007)',
    );
  });
});
