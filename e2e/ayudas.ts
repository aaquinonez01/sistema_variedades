import { expect, type Page } from '@playwright/test';
import { USUARIOS } from './usuarios';

export async function entrarComo(page: Page, quien: keyof typeof USUARIOS) {
  const u = USUARIOS[quien];
  await page.goto('/login');
  await page.getByLabel('Usuario').fill(u.usuario);
  await page.getByLabel('Contraseña').fill(u.clave);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: '¿Qué vamos a hacer?' })).toBeVisible({
    timeout: 30_000,
  });
}
