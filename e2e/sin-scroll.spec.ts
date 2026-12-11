import { expect, test } from '@playwright/test';
import { entrarComo } from './ayudas';

// Requisito del usuario: el formulario de carga entra completo en pantalla, sin scroll,
// en su monitor (1920×910 útiles) y en una laptop común (1366×768).
for (const [ancho, alto] of [
  [1920, 910],
  [1366, 768],
] as const) {
  test(`cargar stickers no necesita scroll en ${ancho}×${alto}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await entrarComo(page, 'alquiler');
    await page.goto('/registros/nuevo');
    const guardar = page.getByRole('button', { name: /Guardar/ });
    await expect(guardar).toBeInViewport({ ratio: 1 });
    const altoPagina = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(altoPagina).toBeLessThanOrEqual(alto);
  });
}
