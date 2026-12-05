// Demonstração pública (DEMO_SOMENTE_LEITURA=1, servidor na porta 3101): só leitura, com o seed de demonstração.
// Estes testes nunca escrevem: toda tentativa de escrita precisa voltar 403 e o aviso amigável na tela.
import { expect, test, type Page } from '@playwright/test'

const TOKEN_DEMO = 'demo-reserva-ficticia-ana-0000000001'
const AVISO = 'Demonstração somente leitura: rode localmente para reservar.'

async function semRolagemHorizontal(page: Page): Promise<void> {
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
}

/** AAAA-MM-DD daqui a `dias` dias, pulando domingo (os profissionais do seed não atendem). */
function dataDaquiA(dias: number): string {
  const d = new Date(Date.now() + dias * 24 * 60 * 60 * 1000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** O alerta da tela (o anunciador de rota do Next também tem role="alert" e fica vazio). */
function alerta(page: Page) {
  return page.locator('[role="alert"]:not(#__next-route-announcer__)')
}

test('a página inicial avisa que é demonstração e lista os 4 profissionais', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('aviso-demo')).toContainText('Demonstração somente leitura')
  await expect(page.getByTestId('profissional')).toHaveCount(4)
  await expect(page.getByTestId('atalhos-demo').getByRole('link', { name: 'ver uma reserva de exemplo' })).toHaveAttribute('href', `/reserva/${TOKEN_DEMO}`)
  await semRolagemHorizontal(page)
})

test('horários livres aparecem e a tentativa de reservar mostra o aviso amigável', async ({ page }) => {
  await page.goto('/agendar/ana-ribeiro')
  await page.getByRole('button', { name: /^Escova/ }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Data', { exact: true }).fill(dataDaquiA(10))
  const grade = page.getByTestId('grade-horarios').getByRole('button')
  await expect(grade.first()).toBeVisible()
  await grade.first().click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Nome').fill('Cliente da demonstração')
  await page.getByLabel('Telefone com DDD e país').fill('+55 11 90000-0001')
  await page.getByRole('button', { name: 'Confirmar reserva' }).click()

  await expect(alerta(page)).toHaveText(AVISO)
  await expect(page.getByRole('heading', { name: 'Reserva confirmada' })).toHaveCount(0)
  await semRolagemHorizontal(page)
})

test('a reserva de exemplo abre, e cancelar mostra o aviso em vez de quebrar', async ({ page }) => {
  await page.goto(`/reserva/${TOKEN_DEMO}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Minha reserva' })).toBeVisible()
  await expect(page.getByTestId('reserva-situacao')).toHaveText('Confirmada')
  await expect(page.getByText('Corte feminino com Ana Ribeiro')).toBeVisible()
  await semRolagemHorizontal(page)

  await page.getByRole('button', { name: 'Cancelar reserva' }).click()
  await page.getByRole('button', { name: 'Sim, cancelar reserva' }).click()
  await expect(alerta(page)).toHaveText(AVISO)
  await expect(page.getByTestId('reserva-situacao')).toHaveText('Confirmada')
})

test('o painel traz agendamentos, mensagens com uma falha, um evento pendente e a falha de exemplo', async ({ page }) => {
  await page.goto('/painel')
  await expect(page.getByRole('heading', { level: 1, name: 'Painel de demonstração' })).toBeVisible()
  await expect(page.getByTestId('painel-agendamento').first()).toBeVisible()
  await expect(page.getByTestId('mensagem')).toHaveCount(6)
  await expect(page.getByTestId('mensagem').filter({ hasText: 'Falhou' })).toHaveCount(1)
  await expect(page.getByTestId('eventos-pendentes').getByRole('row')).toHaveCount(2) // cabeçalho + 1 evento
  await expect(page.getByTestId('falhas')).toContainText('Falha simulada')

  // Nenhum nome digitado nem token inteiro na página pública.
  const html = await page.content()
  for (const proibido of ['Cliente Demonstração', 'Cliente Exemplo', TOKEN_DEMO]) expect(html).not.toContain(proibido)
  await semRolagemHorizontal(page)
})

test('toda escrita pela API devolve 403 demo_somente_leitura; leitura segue 200', async ({ request }) => {
  const escritas = [
    '/api/agendamentos',
    `/api/agendamentos/${TOKEN_DEMO}/cancelar`,
    `/api/agendamentos/${TOKEN_DEMO}/reagendar`,
    '/api/n8n/mensagens',
    '/api/n8n/falhas',
  ]
  for (const caminho of escritas) {
    const r = await request.post(caminho, { data: {}, headers: { 'x-chave-n8n': 'troque-esta-chave-de-demonstracao' } })
    expect(r.status(), caminho).toBe(403)
    expect(await r.json(), caminho).toMatchObject({ erro: { codigo: 'demo_somente_leitura' } })
  }
  expect((await request.get('/api/profissionais')).status()).toBe(200)
  expect((await request.get(`/api/agendamentos/${TOKEN_DEMO}`)).status()).toBe(200)
})
