import { expect, test } from '@playwright/test';
import { entrarComo } from './ayudas';
import { borrarRegistros, sembrarRegistro } from './datos';

test.beforeEach(() => borrarRegistros());

test.describe('Auditoría', () => {
  test('el administrador ve quién hizo qué y el antes y después de un cambio', async ({ page }) => {
    const id = await sembrarRegistro({
      ticketAlquiler: 'A045',
      nombreCliente: 'Jean Vivanco',
      descripcionAlquiler: 'Traje de galleta',
      numeroPrendas: 3,
      valorTotal: 20,
      valorRecibido: 10,
    });
    await entrarComo(page, 'admin');
    await page.goto(`/registros/${id}/modificar`);
    await page.getByLabel('Nombre del cliente').fill('Jean P. Vivanco');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page).toHaveURL(new RegExp(`/registros/${id}$`));

    await page.keyboard.press('a');
    await expect(page).toHaveURL(/\/auditoria/);
    await page.getByRole('link', { name: 'Stickers', exact: true }).click();
    const cambio = page.getByTestId('movimiento-auditoria').first();
    await expect(cambio).toContainText('Modificó el sticker');
    await expect(cambio).toContainText('A045');
    await cambio.locator('summary').click();
    await expect(cambio.getByRole('table')).toContainText('Jean Vivanco');
    await expect(cambio.getByRole('table')).toContainText('Jean P. Vivanco');

    await page.getByRole('link', { name: 'Accesos', exact: true }).click();
    await expect(page.getByTestId('movimiento-auditoria').first()).toContainText('Inició sesión');
  });

  test('un empleado no ve la auditoría', async ({ page }) => {
    await entrarComo(page, 'alquiler');
    await expect(page.getByRole('link', { name: /Auditoría/ })).toHaveCount(0);
    await page.goto('/auditoria');
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Solo el administrador puede ver la auditoría',
    );
  });
});
