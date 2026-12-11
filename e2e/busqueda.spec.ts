import { expect, test } from '@playwright/test';
import { entrarComo } from './ayudas';
import { borrarRegistros, sembrarRegistro } from './datos';

test.beforeEach(async () => {
  await borrarRegistros();
  await sembrarRegistro({ ticketAlquiler: 'A045', nombreCliente: 'José Pérez' });
  await sembrarRegistro({
    ticketAlquiler: 'A046',
    nombreCliente: 'Ana Ruiz',
    numeroDocumento: '1312345678',
    valorRecibido: 25,
  });
});

test.describe('Buscar', () => {
  test('sin escribir nada muestra los últimos registros, el más reciente primero', async ({
    page,
  }) => {
    await entrarComo(page, 'devolucion');
    await page.goto('/buscar');
    const resultados = page.getByTestId('ultimos-registros').getByTestId('resultado');
    await expect(resultados).toHaveCount(2);
    await expect(resultados.first()).toContainText('Ana Ruiz');
    await expect(resultados.nth(1)).toContainText('José Pérez');
  });

  test('encuentra por nombre sin tilde y muestra estado, saldo y grupo', async ({ page }) => {
    await entrarComo(page, 'devolucion');
    await page.keyboard.press('/');
    await expect(page).toHaveURL(/\/buscar/);
    const caja = page.getByRole('searchbox', { name: 'Buscar registro' });
    await expect(caja).toBeFocused();
    await caja.fill('jose');
    await caja.press('Enter');

    const resultados = page.getByTestId('resultado');
    await expect(resultados).toHaveCount(1);
    await expect(resultados.first()).toContainText('José Pérez');
    await expect(resultados.first()).toContainText('A045');
    await expect(resultados.first()).toContainText('Guardado');
    await expect(resultados.first()).toContainText('$10.00');
    await expect(resultados.first()).toContainText('1–50');
  });

  test('encuentra por ticket escrito en minúscula y por cédula', async ({ page }) => {
    await entrarComo(page, 'devolucion');
    await page.goto('/buscar?q=a46');
    await expect(page.getByTestId('resultado')).toHaveCount(1);
    await expect(page.getByTestId('resultado').first()).toContainText('Ana Ruiz');

    await page.goto('/buscar?q=1312345678');
    await expect(page.getByTestId('resultado').first()).toContainText('Ana Ruiz');
  });

  test('dice claramente cuando no hay resultados', async ({ page }) => {
    await entrarComo(page, 'devolucion');
    await page.goto('/buscar?q=zzz');
    await expect(page.getByText('No hay registros para “zzz”')).toBeVisible();
  });

  test('pagina de 15 en 15', async ({ page }) => {
    for (let n = 47; n <= 60; n++) {
      await sembrarRegistro({ ticketAlquiler: `A0${n}`, nombreCliente: `Cliente ${n}` });
    }
    await entrarComo(page, 'devolucion');
    await page.goto('/buscar');
    const filas = page.getByTestId('ultimos-registros').getByTestId('resultado');
    await expect(filas).toHaveCount(15);
    await expect(page.getByRole('navigation', { name: 'Paginación' })).toContainText(
      'Mostrando 1–15 de 16',
    );
    await page.getByRole('link', { name: 'Página siguiente' }).click();
    await expect(page).toHaveURL(/pagina=2/);
    await expect(filas).toHaveCount(1);
    await expect(filas.first()).toContainText('José Pérez');
  });
});
