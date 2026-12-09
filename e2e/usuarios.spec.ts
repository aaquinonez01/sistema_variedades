import { expect, test } from '@playwright/test';
import { entrarComo } from './ayudas';
import { borrarUsuario } from './datos';

test.beforeEach(() => borrarUsuario('pedro'));

test.describe('Usuarios', () => {
  test('el administrador crea un usuario, este entra con su rol y al desactivarlo pierde el acceso', async ({
    page,
    browser,
  }) => {
    await entrarComo(page, 'admin');
    await page.keyboard.press('u');
    await expect(page).toHaveURL(/\/usuarios/);

    const formulario = page.getByTestId('nuevo-usuario');
    await formulario.getByLabel('Nombre').fill('Pedro Salas');
    await formulario.getByLabel('Usuario').fill('pedro');
    await formulario.getByLabel('Contraseña').fill('clave-pedro-1');
    await formulario.getByLabel('Rol').click();
    await page.getByRole('option', { name: /Empleado de devolución/ }).click();
    await formulario.getByRole('button', { name: 'Crear usuario' }).click();
    const fila = page.getByTestId('usuario-pedro');
    await expect(fila).toContainText('Pedro Salas');
    await expect(fila).toContainText('Empleado de devolución');

    // Pedro entra en otra ventana y ve solo lo que le corresponde
    const otra = await browser.newContext();
    const pedro = await otra.newPage();
    await pedro.goto('/login');
    await pedro.getByLabel('Usuario').fill('pedro');
    await pedro.getByLabel('Contraseña').fill('clave-pedro-1');
    await pedro.getByRole('button', { name: 'Entrar' }).click();
    const menu = pedro.getByRole('navigation', { name: 'Principal' });
    await expect(menu).toBeVisible({ timeout: 30_000 });
    await expect(menu.getByRole('link', { name: /Buscar/ })).toBeVisible();
    await expect(menu.getByRole('link', { name: /Cargar stickers/ })).toHaveCount(0);

    // El administrador lo desactiva y la sesión abierta de Pedro cae al recargar
    await fila.getByRole('button', { name: 'Desactivar' }).click();
    await expect(fila).toContainText('Desactivado');
    await pedro.reload();
    await expect(pedro).toHaveURL(/\/login/);
    await otra.close();
  });

  test('avisa si el nombre de usuario no es válido', async ({ page }) => {
    await entrarComo(page, 'admin');
    await page.goto('/usuarios');
    const formulario = page.getByTestId('nuevo-usuario');
    await formulario.getByLabel('Nombre').fill('Juan Pérez');
    await formulario.getByLabel('Usuario').fill('juan pérez');
    await formulario.getByLabel('Contraseña').fill('clave-juan-1');
    await formulario.getByRole('button', { name: 'Crear usuario' }).click();
    await expect(formulario.getByRole('alert')).toContainText('letras sin tilde');
  });

  test('un empleado no puede entrar a usuarios', async ({ page }) => {
    await entrarComo(page, 'alquiler');
    await page.goto('/usuarios');
    await expect(page.getByRole('main').getByRole('alert')).toContainText(
      'Solo el administrador puede gestionar usuarios',
    );
  });
});
