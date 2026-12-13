import { expect, test } from '@playwright/test';
import { entrarComo } from './ayudas';
import { borrarRegistros, sembrarRegistro } from './datos';

let id: number;
test.beforeEach(async () => {
  await borrarRegistros();
  id = await sembrarRegistro({
    ticketAlquiler: 'A045',
    nombreCliente: 'Jean Vivanco',
    descripcionAlquiler: 'Traje de galleta',
    numeroPrendas: 3,
    valorTotal: 20,
    valorRecibido: 10,
  });
});

test.describe('Ficha y devolución', () => {
  test('cobra el saldo y entrega el documento dejando constancia', async ({ page }) => {
    await entrarComo(page, 'devolucion');
    await page.goto('/buscar?q=A045');
    await page.getByTestId('resultado').first().click();
    await expect(page).toHaveURL(new RegExp(`/registros/${id}$`));

    const panel = page.getByTestId('panel-devolucion');
    await expect(panel).toContainText('Traje de galleta');
    await expect(panel).toContainText('3 piezas');
    await expect(panel.getByTestId('saldo')).toHaveText('$10.00');
    await expect(panel.getByRole('button', { name: 'Recibir y entregar documento' })).toHaveCount(
      0,
    );

    await panel.getByLabel('Monto a cobrar').fill('10');
    await panel.getByRole('button', { name: 'Cobrar' }).click();
    await expect(panel.getByTestId('saldo')).toHaveText('$0.00');

    await panel.getByRole('button', { name: 'Recibir y entregar documento' }).click();
    await expect(page.getByTestId('documento-entregado')).toContainText('Garantía entregada');
    await expect(page.getByTestId('cabecera')).toContainText('Retirado');
    await expect(page.getByTestId('historial')).toContainText('Entregó Cédula 0912345678');
    await expect(page.getByTestId('historial')).toContainText('Luis Peña');
  });

  test('devolución cambia el documento que dejó el cliente y queda en el historial', async ({
    page,
  }) => {
    await entrarComo(page, 'devolucion');
    await page.goto(`/registros/${id}`);
    await page.getByRole('link', { name: 'Modificar' }).click();
    await page.getByLabel('N.º de documento').fill('1712345678');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page).toHaveURL(new RegExp(`/registros/${id}$`));
    await expect(page.getByTestId('devolver-al-cliente')).toContainText('1712345678');
    await expect(page.getByTestId('historial')).toContainText('Modificó n.º de documento');
  });

  test('el administrador modifica un dato y queda en el historial', async ({ page }) => {
    await entrarComo(page, 'admin');
    await page.goto(`/registros/${id}`);
    await page.getByRole('link', { name: 'Modificar' }).click();
    await page.getByLabel('Nombre del cliente').fill('Jean P. Vivanco');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page).toHaveURL(new RegExp(`/registros/${id}$`));
    await expect(page.getByTestId('cabecera')).toContainText('Jean P. Vivanco');
    await expect(page.getByTestId('historial')).toContainText('Modificó nombre del cliente');
  });

  test('el empleado de alquiler ve la ficha pero no puede entregar ni cobrar', async ({ page }) => {
    await entrarComo(page, 'alquiler');
    await page.goto(`/registros/${id}`);
    await expect(page.getByTestId('cabecera')).toContainText('A045');
    await expect(page.getByRole('button', { name: /entregar documento/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cobrar' })).toHaveCount(0);
  });
});
