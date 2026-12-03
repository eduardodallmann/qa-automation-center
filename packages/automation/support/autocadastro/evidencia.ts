import type { Page, TestInfo } from '@playwright/test';

/** Captura de tela inteira por ação e validação. */
export function criarEvidencia(page: Page, testInfo: TestInfo) {
  let sequence = 0;
  return async (label: string) => {
    if (process.env.QA_EVIDENCE === 'economic') return;
    const name = `${String(++sequence).padStart(2, '0')}-${label}`;
    const path = testInfo.outputPath(`${name}.png`);
    await page.screenshot({ path, fullPage: true, animations: 'disabled' });
    await testInfo.attach(name, { path, contentType: 'image/png' });
  };
}
export type Evidencia = ReturnType<typeof criarEvidencia>;
