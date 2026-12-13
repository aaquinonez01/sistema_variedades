import { expect, test, type Page } from '@playwright/test';
import { entrarComo } from './ayudas';
import { borrarRegistros } from './datos';

test.describe.configure({ mode: 'serial' });
test.beforeAll(() => borrarRegistros());

async function llenar(page: Page, d: { cedula: string; nombre: string; traje: string }) {
  await page.getByLabel('N.º de documento').fill(d.cedula);
  await page.getByLabel('Nombre del cliente').fill(d.nombre);
  await page.getByLabel('Celular', { exact: true }).fill('0994166458');
  await page.getByLabel('Traje', { exact: true }).fill(d.traje);
  await page.getByLabel('Piezas').fill('2');
  await page.getByLabel('Valor total').fill('15');
  await page.getByLabel('Valor recibido').fill('15');
}

test('un grupo: dos integrantes, devolución completa y cierre con sus garantías', async ({
  page,
}) => {
  await entrarComo(page, 'admin');
  await page.goto('/registros/nuevo');
  await expect(page.getByLabel('Ticket')).toHaveValue('A001');

  // Primer integrante: crea el grupo.
  await llenar(page, { cedula: '0911111111', nombre: 'Luis Mora', traje: 'Pirata' });
  await page.getByRole('combobox', { name: '¿Es de un grupo?' }).click();
  await page.getByRole('option', { name: /Grupo nuevo/ }).click();
  await page.getByLabel('Nombre del grupo').fill('Escuela Rosario');
  await page.getByLabel('Responsable').fill('Prof. Marta');
  await page.getByRole('button', { name: /Guardar/ }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('A001 guardado');

  // El siguiente sticker sigue en el mismo grupo.
  await expect(page.getByRole('combobox', { name: 'Grupo', exact: true })).toContainText(
    'Escuela Rosario',
  );
  await llenar(page, { cedula: '0922222222', nombre: 'Sofía Paz', traje: 'Reno' });
  await page.getByRole('button', { name: /Guardar/ }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('A002 guardado');

  // Se encuentra por el nombre del grupo.
  await page.goto('/buscar?q=rosario');
  const tarjeta = page.getByTestId('grupos-encontrados').getByRole('link');
  await expect(tarjeta).toContainText('Escuela Rosario');
  await expect(tarjeta).toContainText('0 de 2 trajes devueltos');
  await tarjeta.click();
  await expect(page).toHaveURL(/\/grupos\/\d+$/);
  await expect(page.getByTestId('ticket-del-grupo')).toHaveCount(2);
  await expect(page.getByTestId('garantias-grupo')).toContainText('0911111111');
  await expect(page.getByTestId('garantias-grupo')).toContainText('0922222222');

  // Vuelve solo un traje: las garantías siguen guardadas.
  const panel = page.getByTestId('panel-devolucion');
  await panel.getByRole('checkbox', { name: /Reno/ }).uncheck();
  await panel.getByRole('button', { name: 'Recibir 1 traje' }).click();
  await expect(page.getByTestId('avance-grupo')).toHaveText('1 de 2');
  await expect(page.getByTestId('estado-grupo')).toHaveText('Abierto');

  // Vuelve el último: se recibe y se cierra el grupo en un paso.
  await panel.getByRole('button', { name: /Recibir y cerrar grupo/ }).click();
  await expect(page.getByTestId('estado-grupo')).toHaveText('Cerrado');
  await expect(page.getByTestId('avance-grupo')).toHaveText('2 de 2');
  await expect(page.getByTestId('garantias-grupo')).not.toContainText('Guardada');

  // Desde la ficha de un integrante se ve el grupo y que su garantía ya salió.
  await page.getByTestId('ticket-del-grupo').first().getByRole('link').first().click();
  await expect(page.getByTestId('aviso-grupo')).toContainText('Escuela Rosario');
  await expect(page.getByTestId('documento-entregado')).toContainText('Garantía entregada');
});
