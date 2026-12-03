import { defineConfig } from '@playwright/test'

const porta = 3100
const banco = 'data/e2e.db'

// O e2e roda contra o servidor de produção (next build && next start) com um banco
// de teste recriado a cada execução pelas migrations e pelo seed.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${porta}` },
  projects: [
    { name: 'celular-360', use: { browserName: 'chromium', viewport: { width: 360, height: 740 } } },
    { name: 'desktop-1280', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `rm -f ${banco} ${banco}-wal ${banco}-shm && npm run db:migrar && npm run db:seed && next build && next start -p ${porta}`,
    url: `http://localhost:${porta}`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { DATABASE_PATH: banco },
  },
})
