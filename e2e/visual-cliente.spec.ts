// Telas do cliente no redesign (frente visual-cliente): indicador de passos, dia sem horário com "ver o dia
// seguinte", coluna de até 35 rem, cartão de confirmação e reserva com cancelamento em alertdialog.
// Os dois projetos (360 px e 1280 px) rodam em paralelo no mesmo banco: cada um tem profissional e dia próprios.
import { expect, test, type Page } from '@playwright/test'

const POR_PROJETO: Record<string, { id: string; servico: string; dias: number }> = {
  'celular-360': { id: 'diego-alves', servico: 'Massagem relaxante', dias: 70 },
  'desktop-1280': { id: 'carla-mendes', servico: 'Limpeza de pele', dias: 71 },
}

/** AAAA-MM-DD daqui a `dias` dias, pulando domingo (os profissionais do seed não atendem). */
function dataDaquiA(dias: number): string {
  const d = new Date(Date.now() + dias * 24 * 60 * 60 * 1000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

function alvoDo(nomeProjeto: string) {
  const alvo = POR_PROJETO[nomeProjeto]
  if (!alvo) throw new Error(`Projeto sem profissional reservado: ${nomeProjeto}`)
  return alvo
}

async function semRolagemHorizontal(page: Page): Promise<void> {
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
}

const passos = (page: Page) => page.getByRole('list', { name: 'Passos do agendamento' }).getByRole('listitem')

test('o indicador de passos marca o atual, ✓ nos feitos, e o foco vai ao título de cada passo', async ({ page }, info) => {
  const alvo = alvoDo(info.project.name)
  await page.goto(`/agendar/${alvo.id}`)

  await expect(passos(page)).toHaveCount(3)
  await expect(passos(page).nth(0)).toHaveAttribute('aria-current', 'step')
  await expect(passos(page).nth(1)).not.toHaveAttribute('aria-current', 'step')

  await page.getByRole('button', { name: new RegExp(`^${alvo.servico}`) }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()

  await expect(passos(page).nth(1)).toHaveAttribute('aria-current', 'step')
  await expect(passos(page).nth(0)).toHaveAttribute('data-feito', 'true')
  await expect(passos(page).nth(0)).toContainText('concluído') // o ✓ também chega a quem usa leitor de tela
  await expect(page.getByRole('heading', { name: 'Escolha a data e o horário' })).toBeFocused()
  await semRolagemHorizontal(page)
})

test('dia sem horário: frase, folha em branco e "ver o dia seguinte" só avança a data', async ({ page }, info) => {
  const alvo = alvoDo(info.project.name)
  await page.goto(`/agendar/${alvo.id}`)
  await page.getByRole('button', { name: new RegExp(`^${alvo.servico}`) }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()

  // Domingo daqui a ~90 dias: sem expediente. O dia seguinte é segunda.
  const domingo = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
  domingo.setUTCDate(domingo.getUTCDate() + ((7 - domingo.getUTCDay()) % 7))
  const segunda = new Date(domingo.getTime() + 24 * 60 * 60 * 1000)

  await page.getByLabel('Data', { exact: true }).fill(domingo.toISOString().slice(0, 10))
  await expect(page.getByTestId('sem-horarios')).toHaveText('Nenhum horário livre neste dia. Tente outra data.')
  await expect(page.getByTestId('sem-horarios').getByTestId('estado-vazio')).toBeVisible()
  await semRolagemHorizontal(page)

  await page.getByRole('button', { name: 'Ver o dia seguinte' }).click()
  await expect(page.getByLabel('Data', { exact: true })).toHaveValue(segunda.toISOString().slice(0, 10))
  await expect(page.getByLabel('Data', { exact: true })).toBeFocused()
  await expect(page.getByTestId('grade-horarios')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ver o dia seguinte' })).toHaveCount(0)
})

test('a coluna da reserva tem no máximo 35 rem, também no desktop', async ({ page }, info) => {
  const alvo = alvoDo(info.project.name)
  await page.goto(`/agendar/${alvo.id}`)
  const largura = await page.getByTestId('fluxo-agendamento').evaluate((el) => el.getBoundingClientRect().width)
  const limite = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize) * 35)
  expect(largura).toBeLessThanOrEqual(limite + 0.5)
  await semRolagemHorizontal(page)
})

test('confirmação em display mono com a sombra açafrão; a reserva abre com chip, linha do tempo e cancelamento em alertdialog', async ({ page }, info) => {
  const alvo = alvoDo(info.project.name)
  const data = dataDaquiA(alvo.dias)

  await page.goto(`/agendar/${alvo.id}`)
  await page.getByRole('button', { name: new RegExp(`^${alvo.servico}`) }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Data', { exact: true }).fill(data)
  const primeiro = page.getByTestId('grade-horarios').getByRole('button').first()
  await expect(primeiro).toBeVisible()
  const hora = (await primeiro.textContent())?.trim() ?? ''
  await primeiro.click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Nome').fill('Cliente da demonstração')
  await page.getByLabel('Telefone com DDD e país').fill('+55 11 90000-0001')
  await page.getByRole('button', { name: 'Confirmar reserva' }).click()

  await expect(page.getByRole('heading', { name: 'Reserva confirmada' })).toBeFocused()
  const horaGrande = page.getByTestId('hora-confirmada')
  await expect(horaGrande).toHaveText(hora)
  const tamanho = await horaGrande.evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / parseFloat(getComputedStyle(document.documentElement).fontSize))
  expect(tamanho).toBe(2.75) // display: 2,75 rem
  const sombra = await page.getByRole('region', { name: 'Reserva confirmada' }).evaluate((el) => getComputedStyle(el).boxShadow)
  const agora = await page.evaluate(() => {
    const sonda = document.createElement('span')
    sonda.style.color = 'var(--cor-agora)'
    document.body.append(sonda)
    const valor = getComputedStyle(sonda).color
    sonda.remove()
    return valor
  })
  expect(sombra).toContain(agora) // só o cartão de confirmação leva a sombra deslocada, na cor do token
  await semRolagemHorizontal(page)

  await page.goto((await page.getByTestId('link-reserva').getAttribute('href')) ?? '')
  await expect(page.getByTestId('reserva-situacao')).toHaveText('Agendado')
  await expect(page.getByRole('list', { name: 'Andamento da reserva' })).toContainText('Reserva registrada')
  await expect(page.getByRole('list', { name: 'Andamento da reserva' })).toContainText(`às ${hora}`)

  // O botão de cancelar é vazado, na cor de erro (não o preenchido do primário).
  const cancelar = page.getByRole('button', { name: 'Cancelar reserva' })
  expect(await cancelar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
  expect(await cancelar.evaluate((el) => getComputedStyle(el).color)).not.toBe(await page.getByRole('button', { name: 'Reagendar' }).evaluate((el) => getComputedStyle(el).color))
  await cancelar.click()
  const dialogo = page.getByRole('alertdialog', { name: 'Cancelar esta reserva?' })
  await expect(dialogo).toBeVisible()
  await expect(dialogo.getByRole('button', { name: 'Sim, cancelar reserva' })).toBeVisible()
  await semRolagemHorizontal(page)
})
