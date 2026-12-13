import { expect, test, type Page } from '@playwright/test';
import { entrarComo } from './ayudas';
import { borrarRegistros } from './datos';

/** Llena un sticker usando solo el teclado, en el orden del formulario. */
async function llenarSticker(
  page: Page,
  datos: { nombre: string; total: string; recibido: string },
) {
  await page.getByLabel('N.º de documento').fill('0912345678');
  await page.keyboard.press('Tab');
  await page.keyboard.type(datos.nombre);
  await page.keyboard.press('Tab');
  await page.keyboard.type('0994166458');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Traje de galleta');
  await page.keyboard.press('Tab');
  await page.keyboard.type('3');
  await page.keyboard.press('Tab');
  await page.keyboard.type(datos.total);
  await page.keyboard.press('Tab');
  await page.keyboard.type(datos.recibido);
}

// Las pruebas comparten la secuencia de tickets (A001, A002…): base vacía y en orden.
test.describe.configure({ mode: 'serial' });
test.beforeAll(() => borrarRegistros());

test.describe('Cargar stickers', () => {
  test('guarda un sticker solo con el teclado y deja listo el siguiente', async ({ page }) => {
    await entrarComo(page, 'alquiler');
    await page.goto('/registros/nuevo');

    const ticket = page.getByLabel('Ticket');
    await expect(ticket).toHaveValue('A001');

    await llenarSticker(page, { nombre: 'Jean Vivanco', total: '20', recibido: '10' });
    await expect(page.getByTestId('saldo-en-vivo')).toHaveText('$10.00');
    await expect(page.getByTestId('saldo-en-vivo')).toHaveClass(/text-saldo/);

    await page.keyboard.press('Enter');
    await expect(page.getByRole('main').getByRole('status')).toContainText('A001 guardado');
    await expect(ticket).toHaveValue('A002');
    await expect(page.getByLabel('Nombre del cliente')).toHaveValue('');
    await expect(page.getByTestId('ultimos-cargados')).toContainText('Jean Vivanco');
  });

  test('avisa si el ticket ya está guardado y conserva lo escrito', async ({ page }) => {
    await entrarComo(page, 'alquiler');
    await page.goto('/registros/nuevo');
    // Espera a que el formulario esté listo (sugiere el siguiente ticket) antes de escribir.
    await expect(page.getByLabel('Ticket')).toHaveValue('A002');

    await page.getByLabel('Ticket').fill('A001');
    await llenarSticker(page, { nombre: 'Otra Persona', total: '15', recibido: '15' });
    await page.keyboard.press('Enter');

    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Ya hay un documento guardado con el ticket A001',
    );
    await expect(page.getByLabel('Nombre del cliente')).toHaveValue('Otra Persona');
  });

  test('Limpiar vacía el formulario y vuelve a sugerir el ticket', async ({ page }) => {
    await entrarComo(page, 'alquiler');
    await page.goto('/registros/nuevo');
    await page.getByLabel('Nombre del cliente').fill('Alguien');
    await page.getByRole('button', { name: 'Limpiar' }).click();
    await expect(page.getByLabel('Nombre del cliente')).toHaveValue('');
    await expect(page.getByLabel('Ticket')).toHaveValue('A002');
  });

  test('muestra los errores de los campos obligatorios', async ({ page }) => {
    await entrarComo(page, 'alquiler');
    await page.goto('/registros/nuevo');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('El nombre es obligatorio')).toBeVisible();
    await expect(page.getByText('El celular es obligatorio')).toBeVisible();
  });

  test('el empleado de devolución no puede cargar stickers', async ({ page }) => {
    await entrarComo(page, 'devolucion');
    await page.goto('/registros/nuevo');
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'No tienes permiso para cargar stickers',
    );
  });
});
