import { expect, test } from '@playwright/test'

const PROFISSIONAIS = [
  { nome: 'Ana Ribeiro', especialidade: 'Cabelo', servico: 'Corte feminino' },
  { nome: 'Bruno Costa', especialidade: 'Barba', servico: 'Corte masculino' },
  { nome: 'Carla Mendes', especialidade: 'Estética', servico: 'Limpeza de pele' },
  { nome: 'Diego Alves', especialidade: 'Massoterapia', servico: 'Massagem relaxante' },
]

test('a página inicial lista os 4 profissionais com especialidade e serviços', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { level: 1, name: 'Nossos profissionais' })).toBeVisible()
  const cartoes = page.getByTestId('profissional')
  await expect(cartoes).toHaveCount(4)

  for (const [i, p] of PROFISSIONAIS.entries()) {
    const cartao = cartoes.nth(i)
    await expect(cartao.getByRole('heading', { level: 2, name: p.nome })).toBeVisible()
    await expect(cartao).toContainText(p.especialidade)
    await expect(cartao).toContainText(p.servico)
  }
})

test('a página não tem rolagem horizontal', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('profissional')).toHaveCount(4)
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
})

test('o idioma da página é pt-BR', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
})
