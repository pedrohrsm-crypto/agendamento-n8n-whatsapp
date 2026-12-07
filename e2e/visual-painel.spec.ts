// Painel redesenhado (V3): abas por âncora (A8), agenda em 4 colunas ou uma profissional por vez (A9),
// linha "agora" (A12) e contador "falhas registradas" (A10). Roda nos dois tamanhos de tela (360 e 1280).
import { expect, test } from '@playwright/test'

test('as abas levam às seções da mesma página e a ativa recebe aria-current', async ({ page }) => {
  await page.goto('/painel')
  const abas = page.getByRole('navigation', { name: 'Seções do painel' })
  await expect(abas.getByRole('link')).toHaveText(['Agenda', 'Mensagens', 'Eventos pendentes', 'Falhas'])
  await expect(abas.getByRole('link', { name: 'Agenda' })).toHaveAttribute('aria-current', 'location')
  await abas.getByRole('link', { name: 'Falhas' }).click()
  await expect(page).toHaveURL(/#falhas$/)
  await expect(abas.getByRole('link', { name: 'Falhas' })).toHaveAttribute('aria-current', 'location')
  await expect(abas.getByRole('link', { name: 'Agenda' })).not.toHaveAttribute('aria-current', /.+/)
  await expect(abas.locator('[aria-current]')).toHaveCount(1)
  for (const id of ['agenda', 'mensagens', 'eventos', 'falhas']) await expect(page.locator(`section#${id}`)).toHaveCount(1)
})

test('o contador "falhas registradas" conta as linhas da tabela de falhas', async ({ page }) => {
  await page.goto('/painel')
  const linhas = await page.getByTestId('falhas').locator('tbody tr').count()
  const contador = page.getByTestId('contador-falhas')
  if (linhas === 0) {
    await expect(contador).toHaveText('0')
  } else {
    await expect(contador).toHaveText(linhas >= 20 ? '20+' : String(linhas)) // a página lê só as 20 últimas
    await expect(page.getByText(/falhas? registradas?$/).first()).toBeVisible()
  }
})

test('a linha "agora" aparece em cada profissional só no dia de hoje', async ({ page }) => {
  await page.goto('/painel')
  await expect(page.getByTestId('linha-agora')).toHaveCount(4)
  await expect(page.getByTestId('linha-agora').first()).toContainText(/^agora \d{2}:\d{2}$/)
  await page.goto('/painel?data=2031-03-04')
  await expect(page.getByTestId('painel-profissional')).toHaveCount(4)
  await expect(page.getByTestId('linha-agora')).toHaveCount(0)
})

test('agenda: quatro colunas lado a lado no desktop; uma profissional por vez, com seletor, no celular', async ({ page }, info) => {
  await page.goto('/painel')
  const cartoes = page.getByTestId('painel-profissional')
  await expect(cartoes).toHaveCount(4) // todas as profissionais ficam no HTML
  const seletor = page.getByTestId('seletor-profissional')
  const caixas = await cartoes.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()))
  if (info.project.name === 'desktop-1280') {
    await expect(seletor).toBeHidden()
    expect(new Set(caixas.map((c) => Math.round(c.top))).size).toBe(1) // mesma linha
  } else {
    await expect(seletor).toBeVisible()
    await expect(seletor.getByRole('button')).toHaveCount(4)
    await expect(seletor.getByRole('button').first()).toHaveAttribute('aria-pressed', 'true')
    await seletor.getByRole('button').nth(2).click()
    await expect(seletor.getByRole('button').nth(2)).toHaveAttribute('aria-pressed', 'true')
    // O terceiro cartão ocupa a largura da tela; os outros ficam fora dela (rolagem interna, não da página).
    await expect(async () => {
      const x = await cartoes.nth(2).evaluate((el) => el.getBoundingClientRect().left)
      expect(Math.abs(x)).toBeLessThan(40)
    }).toPass()
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(sobra).toBeLessThanOrEqual(0)
  }
})

// Profissional e dia próprios por projeto (os dois projetos rodam em paralelo no mesmo banco), longe dos outros e2e.
const RESERVA_POR_PROJETO: Record<string, { profissional: string; servico: string; dias: number }> = {
  'celular-360': { profissional: 'diego-alves', servico: 'massagem-relaxante', dias: 27 },
  'desktop-1280': { profissional: 'diego-alves', servico: 'massagem-relaxante', dias: 28 },
}

function dataDaquiA(dias: number): string {
  const d = new Date(Date.now() + dias * 24 * 60 * 60 * 1000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

test('as tabelas rolam por dentro e são anunciadas como região', async ({ page, request }, info) => {
  const alvo = RESERVA_POR_PROJETO[info.project.name]
  if (!alvo) throw new Error(`Projeto sem profissional reservado: ${info.project.name}`)
  // Sem n8n no e2e, toda reserva deixa um evento pendente: a tabela de eventos aparece.
  const h = await request.get('/api/horarios', { params: { profissional: alvo.profissional, servico: alvo.servico, data: dataDaquiA(alvo.dias) } })
  const { horarios } = (await h.json()) as { horarios: string[] }
  const inicio = horarios[0]
  if (!inicio) throw new Error('faltam horários livres no dia de teste')
  const reserva = await request.post('/api/agendamentos', {
    data: { profissionalId: alvo.profissional, servicoId: alvo.servico, inicio, clienteNome: 'Cliente Tabela', clienteTelefone: '+5511900000005' },
  })
  expect(reserva.status()).toBe(201)

  await page.goto('/painel')
  const regiao = page.getByRole('region', { name: /eventos pendentes.*role para o lado/i })
  await expect(regiao).toHaveCount(1)
  await expect(regiao).toHaveAttribute('tabindex', '0')
  await expect(regiao.getByTestId('eventos-pendentes')).toBeVisible()
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0) // a rolagem é da tabela, não da página
})
