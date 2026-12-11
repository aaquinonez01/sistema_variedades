import { expect, test } from '@playwright/test';
import { entrarComo } from './ayudas';
import { borrarRegistros, sembrarRegistro } from './datos';

test.describe.configure({ mode: 'serial' });
test.beforeEach(() => borrarRegistros());

test.describe('Apartado con ticket R', () => {
  test('al cargar un apartado se puede anotar el ticket R', async ({ page }) => {
    await entrarComo(page, 'alquiler');
    await page.goto('/registros/nuevo');
    await expect(page.getByLabel('Ticket R')).toHaveCount(0);

    await page.getByLabel('N.º de documento').fill('0912345678');
    await page.getByLabel('Nombre del cliente').fill('Carla Mendoza');
    await page.getByLabel('Celular').fill('0994166458');
    await page.getByLabel('Descripción del alquiler').fill('Disfraz de hada');
    await page.getByLabel('N.º de prendas').fill('2');
    await page.getByLabel('Valor total').fill('30');
    await page.getByLabel('Valor recibido').fill('10');
    await page.getByText('Es un apartado').click();
    await page.getByRole('textbox', { name: 'Fecha del apartado' }).fill('01/12/2026');
    await page.getByLabel('Ticket R').fill('r7');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('main').getByRole('status')).toContainText('guardado');

    await page.goto('/buscar?q=R7');
    await expect(page.getByTestId('resultado')).toHaveCount(1);
    await expect(page.getByTestId('resultado').first()).toContainText('R007');
  });

  test('desde la ficha, un apartado pasa a Retiro con su ticket R', async ({ page }) => {
    const id = await sembrarRegistro({ ticketAlquiler: 'A050', esApartado: true });
    await entrarComo(page, 'alquiler');
    await page.goto(`/registros/${id}`);
    const panel = page.getByTestId('panel-retiro');
    await expect(panel).toBeVisible();
    await panel.getByLabel('Ticket R').fill('R12');
    await panel.getByRole('button', { name: 'Pasar a Retiro' }).click();

    await expect(panel).toHaveCount(0);
    await expect(page.getByTestId('cabecera')).toContainText('Retiro R012');
    await expect(page.getByTestId('historial')).toContainText('Pasó a Retiro con el ticket R012');
  });

  test('devolución no ve el panel de retiro', async ({ page }) => {
    const id = await sembrarRegistro({ ticketAlquiler: 'A051', esApartado: true });
    await entrarComo(page, 'devolucion');
    await page.goto(`/registros/${id}`);
    await expect(page.getByTestId('cabecera')).toContainText('A051');
    await expect(page.getByTestId('panel-retiro')).toHaveCount(0);
  });
});
