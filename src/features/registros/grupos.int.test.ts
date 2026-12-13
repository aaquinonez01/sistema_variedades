import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { limpiarBase, prismaPrueba as db } from '@/test/db';
import { cobrarSaldo, abonarGrupo } from './cobrar-saldo';
import { crearRegistro } from './crear-registro';
import { cerrarGrupo, devolverTrajes, entregarGarantia } from './devolver';
import { esquemaNuevoRegistro } from './esquemas';
import { buscarRegistros, gruposDeLaBusqueda } from './buscar';
import { obtenerGrupo } from './obtener-grupo';
import { obtenerRegistro } from './obtener-registro';
import { retirarDelGrupo } from './pasar-a-retiro';

const HOY = '2026-12-12';

function sticker(extra: Record<string, unknown> = {}) {
  return esquemaNuevoRegistro.parse({
    ticketAlquiler: 'A045',
    tipoGarantia: 'CEDULA',
    numeroDocumento: '0912345678',
    nombreCliente: 'Jean Vivanco',
    celular: '0994166458',
    trajes: [{ descripcion: 'Pirata', piezas: '3' }],
    valorTotal: '20',
    valorRecibido: '0',
    fechaAlquiler: '2026-12-08',
    esApartado: false,
    ...extra,
  });
}

async function trajesDe(registroId: number) {
  return (await db.traje.findMany({ where: { registroId }, orderBy: { id: 'asc' } })).map(
    (t) => t.id,
  );
}

beforeEach(async () => {
  await limpiarBase();
  await db.user.create({
    data: { id: 'ana', name: 'Ana Morales', email: 'ana@usuarios.local', role: 'ADMIN' },
  });
});
afterAll(() => db.$disconnect());

describe('un ticket con varios trajes (caso 1: una persona alquila todo)', () => {
  it('guarda cada traje con sus piezas y un resumen en el registro', async () => {
    const { id } = await crearRegistro(
      sticker({
        trajes: [
          { descripcion: 'Pirata', piezas: '3' },
          { descripcion: 'Reno', piezas: '2' },
        ],
      }),
      'ana',
      db,
    );
    const r = await obtenerRegistro(id, db);
    expect(r?.trajes.map((t) => [t.descripcion, t.piezas])).toEqual([
      ['Pirata', 3],
      ['Reno', 2],
    ]);
    expect(r).toMatchObject({ descripcionAlquiler: 'Pirata · Reno', numeroPrendas: 5 });
  });

  it('se puede devolver por partes; la garantía sale solo con todo de vuelta', async () => {
    const { id } = await crearRegistro(
      sticker({
        valorRecibido: '20',
        trajes: [
          { descripcion: 'Pirata', piezas: '3' },
          { descripcion: 'Reno', piezas: '2' },
        ],
      }),
      'ana',
      db,
    );
    const [pirata, reno] = await trajesDe(id);
    await expect(
      devolverTrajes({ trajeIds: [pirata!], entregar: true }, 'ana', db),
    ).rejects.toThrow('faltan 1 traje por devolver');
    // El intento fallido no dejó nada a medias.
    expect((await db.traje.findUniqueOrThrow({ where: { id: pirata! } })).devueltoEn).toBeNull();

    await devolverTrajes({ trajeIds: [pirata!] }, 'ana', db);
    expect((await db.registro.findUniqueOrThrow({ where: { id } })).estadoDocumento).toBe(
      'GUARDADO',
    );
    await devolverTrajes({ trajeIds: [reno!], entregar: true }, 'ana', db);
    const r = await db.registro.findUniqueOrThrow({ where: { id }, include: { garantia: true } });
    expect(r.estadoDocumento).toBe('RETIRADO');
    expect(r.garantia?.estado).toBe('RETIRADO');
  });

  it('sin garantía, el ticket se cierra solo al volver todo y pagar', async () => {
    const { id } = await crearRegistro(
      sticker({ tipoGarantia: 'NINGUNO', numeroDocumento: '' }),
      'ana',
      db,
    );
    await devolverTrajes({ trajeIds: await trajesDe(id) }, 'ana', db);
    expect((await db.registro.findUniqueOrThrow({ where: { id } })).estadoDocumento).toBe(
      'GUARDADO',
    );
    await cobrarSaldo(id, 20, 'ana', db);
    expect((await db.registro.findUniqueOrThrow({ where: { id } })).estadoDocumento).toBe(
      'RETIRADO',
    );
  });
});

describe('la misma cédula en varios tickets', () => {
  it('no se guarda dos veces: el segundo ticket usa la misma garantía', async () => {
    const a = await crearRegistro(sticker({ valorRecibido: '20' }), 'ana', db);
    const b = await crearRegistro(
      sticker({ ticketAlquiler: 'A046', valorRecibido: '20', fechaAlquiler: '2026-12-10' }),
      'ana',
      db,
    );
    expect(await db.garantia.count()).toBe(1);
    const ra = await db.registro.findUniqueOrThrow({ where: { id: a.id } });
    const rb = await db.registro.findUniqueOrThrow({ where: { id: b.id } });
    expect(ra.garantiaId).toBe(rb.garantiaId);

    // Devuelve el primer ticket: se cierra, pero la cédula sigue guardada por el otro.
    await devolverTrajes({ trajeIds: await trajesDe(a.id) }, 'ana', db);
    expect((await db.registro.findUniqueOrThrow({ where: { id: a.id } })).estadoDocumento).toBe(
      'RETIRADO',
    );
    await expect(entregarGarantia(ra.garantiaId!, 'ana', db)).rejects.toThrow(
      'faltan 1 traje por devolver',
    );
    await devolverTrajes({ trajeIds: await trajesDe(b.id), entregar: true }, 'ana', db);
    expect((await db.garantia.findFirstOrThrow()).estado).toBe('RETIRADO');
  });

  it('cada ticket lleva su propio cobro, y la garantía espera a que se pague todo', async () => {
    const a = await crearRegistro(sticker({ valorRecibido: '20' }), 'ana', db);
    const b = await crearRegistro(sticker({ ticketAlquiler: 'A046' }), 'ana', db);
    await devolverTrajes({ trajeIds: await trajesDe(a.id) }, 'ana', db);
    await expect(
      devolverTrajes({ trajeIds: await trajesDe(b.id), entregar: true }, 'ana', db),
    ).rejects.toThrow('Primero cobra el saldo pendiente de $20.00');
    await devolverTrajes({ trajeIds: await trajesDe(b.id) }, 'ana', db);
    await cobrarSaldo(b.id, 20, 'ana', db);
    const g = await db.garantia.findFirstOrThrow();
    await entregarGarantia(g.id, 'ana', db);
    expect(
      (await db.registro.findMany({ select: { estadoDocumento: true } })).map(
        (r) => r.estadoDocumento,
      ),
    ).toEqual(['RETIRADO', 'RETIRADO']);
  });
});

describe('grupo (caso 2: cada integrante viene por su cuenta)', () => {
  async function crearGrupo() {
    const primero = await crearRegistro(
      sticker({
        ticketAlquiler: 'A101',
        nombreCliente: 'Luis',
        numeroDocumento: '0911111111',
        valorRecibido: '0',
        valorTotal: '0',
        grupo: {
          modo: 'NUEVO',
          nombre: 'Escuela Rosario',
          responsable: 'Prof. Marta',
          totalAcordado: '100',
        },
      }),
      'ana',
      db,
    );
    const grupoId = primero.grupoId!;
    const segundo = await crearRegistro(
      sticker({
        ticketAlquiler: 'A102',
        nombreCliente: 'Sofía',
        numeroDocumento: '0922222222',
        valorTotal: '0',
        valorRecibido: '30',
        esApartado: true,
        fechaApartado: '2026-12-08',
        fechaAlquiler: '',
        grupo: { modo: 'EXISTENTE', grupoId },
      }),
      'ana',
      db,
    );
    return { grupoId, primero, segundo };
  }

  it('comparte un solo monto: lo que paga cada uno baja el saldo del grupo', async () => {
    const { grupoId, primero } = await crearGrupo();
    const g = await obtenerGrupo(grupoId, db);
    expect(g?.avance).toMatchObject({ total: 100, pagado: 30, saldo: 70, acordado: true });
    expect((await obtenerRegistro(primero.id, db))?.saldo).toBe(70);
    await cobrarSaldo(primero.id, 20, 'ana', db);
    await abonarGrupo(grupoId, 10, 'ana', db);
    expect((await obtenerGrupo(grupoId, db))?.avance.saldo).toBe(40);
    await expect(abonarGrupo(grupoId, 50, 'ana', db)).rejects.toThrow();
  });

  it('cada integrante deja su garantía, pero ninguna sale hasta que vuelva el 100 %', async () => {
    const { grupoId, primero, segundo } = await crearGrupo();
    // Alguien viene a retirar el apartado de Sofía y deja su propia cédula.
    await retirarDelGrupo(
      grupoId,
      {
        trajeIds: await trajesDe(segundo.id),
        retiradoPor: 'Mamá de Sofía',
        ticketRetiro: 'R20',
        fechaAlquiler: HOY,
        garantia: { tipoGarantia: 'CEDULA', numeroDocumento: '0933333333' },
        pago: '70',
      },
      'ana',
      db,
    );
    expect(await db.garantia.count({ where: { grupoId } })).toBe(3);
    expect((await obtenerGrupo(grupoId, db))?.avance.saldo).toBe(0);

    // Luis devuelve lo suyo: su cédula NO sale todavía.
    await devolverTrajes({ trajeIds: await trajesDe(primero.id) }, 'ana', db);
    const g1 = await db.garantia.findFirstOrThrow({ where: { numeroDocumento: '0911111111' } });
    await expect(entregarGarantia(g1.id, 'ana', db)).rejects.toThrow('faltan 1 traje');
    await expect(cerrarGrupo(grupoId, 'ana', db)).rejects.toThrow('faltan 1 traje por devolver');

    // Vuelve el último traje y se cierra todo en un paso.
    await devolverTrajes({ trajeIds: await trajesDe(segundo.id), entregar: true }, 'ana', db);
    const grupo = await db.grupo.findUniqueOrThrow({ where: { id: grupoId } });
    expect(grupo.cerradoEn).toBeInstanceOf(Date);
    expect(
      (await db.garantia.findMany({ where: { grupoId } })).every((x) => x.estado === 'RETIRADO'),
    ).toBe(true);
    expect(await db.registro.count({ where: { grupoId, estadoDocumento: 'GUARDADO' } })).toBe(0);
  });

  it('no cierra el grupo con saldo pendiente', async () => {
    const { grupoId, primero, segundo } = await crearGrupo();
    await retirarDelGrupo(
      grupoId,
      { trajeIds: await trajesDe(segundo.id), ticketRetiro: 'R21', fechaAlquiler: HOY },
      'ana',
      db,
    );
    await devolverTrajes(
      { trajeIds: [...(await trajesDe(primero.id)), ...(await trajesDe(segundo.id))] },
      'ana',
      db,
    );
    await expect(cerrarGrupo(grupoId, 'ana', db)).rejects.toThrow(
      'Primero cobra el saldo pendiente de $70.00',
    );
    await abonarGrupo(grupoId, 70, 'ana', db);
    await cerrarGrupo(grupoId, 'ana', db);
    expect((await db.grupo.findUniqueOrThrow({ where: { id: grupoId } })).cerradoEn).not.toBeNull();
  });

  it('un ticket R se usa para todo lo que retira una persona, no para otra', async () => {
    const { grupoId, segundo } = await crearGrupo();
    const ids = await trajesDe(segundo.id);
    await retirarDelGrupo(
      grupoId,
      { trajeIds: ids, ticketRetiro: 'R30', fechaAlquiler: HOY },
      'ana',
      db,
    );
    const otro = await crearRegistro(
      sticker({
        ticketAlquiler: 'A103',
        numeroDocumento: '0944444444',
        valorTotal: '0',
        esApartado: true,
        fechaApartado: '2026-12-08',
        fechaAlquiler: '',
        grupo: { modo: 'EXISTENTE', grupoId },
      }),
      'ana',
      db,
    );
    await expect(
      retirarDelGrupo(
        grupoId,
        { trajeIds: await trajesDe(otro.id), ticketRetiro: 'R30', fechaAlquiler: HOY },
        'ana',
        db,
      ),
    ).rejects.toThrow('El ticket R030 ya está en uso');
  });

  it('se encuentra por el nombre del grupo, el responsable o la cédula de un integrante', async () => {
    const { grupoId } = await crearGrupo();
    expect((await gruposDeLaBusqueda('rosario', db)).map((g) => g.id)).toEqual([grupoId]);
    expect((await gruposDeLaBusqueda('marta', db)).map((g) => g.id)).toEqual([grupoId]);
    expect((await gruposDeLaBusqueda('0922222222', db)).map((g) => g.id)).toEqual([grupoId]);
    expect((await gruposDeLaBusqueda('A101', db)).map((g) => g.id)).toEqual([grupoId]);
    expect(await buscarRegistros('escuela rosario', {}, db)).toHaveLength(2);
  });
});
