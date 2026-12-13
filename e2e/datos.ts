import 'dotenv/config';
import { Client } from 'pg';

// Datos de prueba insertados directo con SQL: Playwright carga las pruebas como CommonJS y
// el cliente generado de Prisma es ESM. La lógica de negocio ya la cubren las pruebas de integración.

type Registro = {
  ticketAlquiler: string;
  nombreCliente: string;
  numeroDocumento: string;
  descripcionAlquiler: string;
  numeroPrendas: number;
  valorTotal: number;
  valorRecibido: number;
  fechaAlquiler: string;
  estadoDocumento: 'GUARDADO' | 'RETIRADO';
  esApartado: boolean;
};

async function conCliente<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const c = new Client({ connectionString: process.env.DATABASE_URL_E2E });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

export function sembrarRegistro(datos: Partial<Registro> = {}): Promise<number> {
  const r: Registro = {
    ticketAlquiler: 'A900',
    nombreCliente: 'José Pérez',
    numeroDocumento: '0912345678',
    descripcionAlquiler: 'Disfraz de reno',
    numeroPrendas: 2,
    valorTotal: 25,
    valorRecibido: 15,
    fechaAlquiler: '2026-12-08',
    estadoDocumento: 'GUARDADO',
    esApartado: false,
    ...datos,
  };
  return conCliente(async (c) => {
    const autor = `(SELECT id FROM "user" WHERE username = 'ana')`;
    const cerrado = r.estadoDocumento === 'RETIRADO';
    const { rows: garantia } = await c.query<{ id: number }>(
      `INSERT INTO "Garantia" ("tipo", "numeroDocumento", "titular", "guardadaCon", "estado",
         "fechaEntrega", "createdById")
       VALUES ('CEDULA', $1, $2, $3, $4, CASE WHEN $5 THEN now() END, ${autor})
       RETURNING id`,
      [r.numeroDocumento, r.nombreCliente, r.ticketAlquiler, r.estadoDocumento, cerrado],
    );
    const { rows } = await c.query<{ id: number }>(
      `INSERT INTO "Registro" ("ticketAlquiler", "garantiaId", "nombreCliente",
         "celular", "descripcionAlquiler", "numeroPrendas", "valorTotal", "valorRecibido",
         "fechaAlquiler", "estadoDocumento", "esApartado", "fechaApartado", "createdById",
         "updatedAt")
       VALUES ($1, $2, $3, '0994166458', $4, $5, $6, $7, $8, $9, $10,
         CASE WHEN $10 THEN $8::date END, ${autor}, now())
       RETURNING id`,
      [
        r.ticketAlquiler,
        garantia[0]!.id,
        r.nombreCliente,
        r.descripcionAlquiler,
        r.numeroPrendas,
        r.valorTotal,
        r.valorRecibido,
        r.fechaAlquiler,
        r.estadoDocumento,
        r.esApartado,
      ],
    );
    const id = rows[0]!.id;
    // Un apartado todavía no se retira; un registro cerrado ya devolvió el traje.
    await c.query(
      `INSERT INTO "Traje" ("registroId", "descripcion", "piezas", "fechaRetiro", "devueltoEn")
       VALUES ($1, $2, $3, CASE WHEN NOT $4 THEN $5::timestamp END,
         CASE WHEN $6 AND NOT $4 THEN now() END)`,
      [id, r.descripcionAlquiler, r.numeroPrendas, r.esApartado, r.fechaAlquiler, cerrado],
    );
    return id;
  });
}

export function borrarRegistros() {
  return conCliente((c) =>
    c.query(
      'TRUNCATE "Bitacora", "Traje", "Registro", "Garantia", "Grupo" RESTART IDENTITY CASCADE',
    ),
  );
}

/**
 * Solo para la base de pruebas: la auditoría no deja borrar a quien tiene movimientos
 * (en producción un usuario se desactiva, nunca se borra), así que se vacía antes.
 */
export function borrarUsuario(usuario: string) {
  return conCliente(async (c) => {
    await c.query('TRUNCATE "Bitacora"');
    await c.query('DELETE FROM "user" WHERE username = $1', [usuario]);
  });
}
