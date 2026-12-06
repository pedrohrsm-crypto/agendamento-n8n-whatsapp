// Tema por área (A3): o cliente abre no claro, o painel no escuro; o botão alterna e a escolha vale após recarregar.
// Cada teste roda num contexto novo do Playwright, então o armazenamento do navegador começa vazio.
import { expect, test, type Page } from '@playwright/test'

const FUNDO_CLARO = 'rgb(244, 236, 221)'
const FUNDO_ESCURO = 'rgb(15, 19, 32)'

const botaoTema = (page: Page) => page.getByRole('button', { name: 'Tema escuro' })
const temaDaPagina = (page: Page) => page.locator('html').getAttribute('data-tema')
const fundoDaPagina = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)

async function semRolagemHorizontal(page: Page): Promise<void> {
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
}

test('a área do cliente abre no tema claro e o painel no escuro', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro')
  await expect(botaoTema(page)).toHaveAttribute('aria-pressed', 'false')
  expect(await fundoDaPagina(page)).toBe(FUNDO_CLARO)

  await page.goto('/painel')
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
  await expect(botaoTema(page)).toHaveAttribute('aria-pressed', 'true')
  expect(await fundoDaPagina(page)).toBe(FUNDO_ESCURO)
})

test('o botão alterna o tema do cliente e a escolha vale após recarregar', async ({ page }) => {
  await page.goto('/')
  await expect(botaoTema(page)).toHaveAttribute('aria-pressed', 'false')

  await botaoTema(page).click()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
  await expect(botaoTema(page)).toHaveAttribute('aria-pressed', 'true')
  expect(await fundoDaPagina(page)).toBe(FUNDO_ESCURO)

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
  await expect(botaoTema(page)).toHaveAttribute('aria-pressed', 'true')

  await botaoTema(page).click()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro')
})

test('cada área guarda a própria escolha, sem mexer na outra', async ({ page }) => {
  await page.goto('/painel')
  await botaoTema(page).click() // painel: escuro → claro
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro')
  await page.reload()
  expect(await temaDaPagina(page)).toBe('claro')

  await page.goto('/')
  expect(await temaDaPagina(page)).toBe('claro') // o cliente segue no padrão dele
  await botaoTema(page).click()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')

  await page.goto('/painel')
  expect(await temaDaPagina(page)).toBe('claro') // o painel mantém a escolha dele
})

test('a navegação entre as áreas por link aplica o tema da área de destino', async ({ page }) => {
  await page.goto('/painel')
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro')
  await page.getByRole('navigation', { name: 'Painel' }).getByRole('link', { name: 'Área do cliente' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Nossos profissionais' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro')
})

test('a navegação marca a página atual com aria-current', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Profissionais' })).toHaveAttribute('aria-current', 'page')

  await page.goto('/painel')
  const navegacao = page.getByRole('navigation', { name: 'Painel' })
  await expect(navegacao.getByRole('link', { name: 'Painel' })).toHaveAttribute('aria-current', 'page')
  await expect(navegacao.getByRole('link', { name: 'Área do cliente' })).not.toHaveAttribute('aria-current', /.+/)
})

test('"Pular para o conteúdo" leva ao conteúdo principal nas duas áreas e na página 404', async ({ page }) => {
  for (const caminho of ['/', '/painel', '/rota-inexistente']) {
    await page.goto(caminho)
    await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toHaveAttribute('href', '#principal')
    await expect(page.locator('main#principal')).toHaveCount(1)
  }
})

test('o painel mostra a régua de horários e o cabeçalho com a data do dia', async ({ page }) => {
  await page.goto('/painel')
  await expect(page.getByTestId('regua-horarios')).toBeVisible()
  await expect(page.locator('header time')).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/)
})

// Um profissional e um dia por projeto (os dois projetos rodam em paralelo no mesmo banco), longe dos outros e2e.
const RESERVA_POR_PROJETO: Record<string, { profissional: string; servico: string; dias: number }> = {
  'celular-360': { profissional: 'diego-alves', servico: 'massagem-esportiva', dias: 53 },
  'desktop-1280': { profissional: 'carla-mendes', servico: 'design-de-sobrancelha', dias: 54 },
}

function dataDaquiA(dias: number): string {
  const d = new Date(Date.now() + dias * 24 * 60 * 60 * 1000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

test('sem rolagem horizontal nos dois temas, no cliente (inclusive a reserva) e no painel', async ({ page, request }, info) => {
  const alvo = RESERVA_POR_PROJETO[info.project.name]
  if (!alvo) throw new Error(`Projeto sem profissional reservado: ${info.project.name}`)
  const h = await request.get('/api/horarios', { params: { profissional: alvo.profissional, servico: alvo.servico, data: dataDaquiA(alvo.dias) } })
  const { horarios } = (await h.json()) as { horarios: string[] }
  const inicio = horarios[0]
  if (!inicio) throw new Error('faltam horários livres no dia de teste')
  const reserva = await request.post('/api/agendamentos', {
    data: { profissionalId: alvo.profissional, servicoId: alvo.servico, inicio, clienteNome: 'Cliente Tema', clienteTelefone: '+55 11 90000-0004' },
  })
  expect(reserva.status()).toBe(201)
  const { token } = (await reserva.json()) as { token: string }

  for (const caminho of ['/', '/agendar/ana-ribeiro', `/reserva/${token}`, '/painel']) {
    await page.goto(caminho)
    for (const tema of ['claro', 'escuro']) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-tema', t), tema)
      await semRolagemHorizontal(page)
    }
  }
})
