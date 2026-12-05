import { defineConfig } from '@playwright/test'

const porta = 3100
const banco = 'data/e2e.db'
// Demonstração pública (somente leitura): outro servidor, mesmo build, subido depois do primeiro.
const portaDemo = 3101
const bancoDemo = 'data/e2e-demo.db'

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
    { name: 'celular-360', testIgnore: /demo\.spec\.ts/, use: { browserName: 'chromium', viewport: { width: 360, height: 740 } } },
    { name: 'desktop-1280', testIgnore: /demo\.spec\.ts/, use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
    {
      name: 'demo-360',
      testMatch: /demo\.spec\.ts/,
      use: { browserName: 'chromium', baseURL: `http://localhost:${portaDemo}`, viewport: { width: 360, height: 740 } },
    },
    {
      name: 'demo-1280',
      testMatch: /demo\.spec\.ts/,
      use: { browserName: 'chromium', baseURL: `http://localhost:${portaDemo}`, viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      command: `rm -f ${banco} ${banco}-wal ${banco}-shm && npm run db:migrar && npm run db:seed && next build && next start -p ${porta}`,
      url: `http://localhost:${porta}`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: { DATABASE_PATH: banco },
    },
    {
      // Espera o primeiro servidor (e o build dele) e sobe o modo demonstração: o banco é recriado e semeado na partida.
      command: `node -e "const t=setInterval(()=>fetch('http://localhost:${porta}').then(()=>{clearInterval(t);process.exit(0)}).catch(()=>{}),500)" && next start -p ${portaDemo}`,
      url: `http://localhost:${portaDemo}`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: { DATABASE_PATH: bancoDemo, DEMO_SOMENTE_LEITURA: '1', APP_URL: `http://localhost:${portaDemo}` },
    },
  ],
})
