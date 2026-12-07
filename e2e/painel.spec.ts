import { expect, test } from '@playwright/test'
import { CHAVE_N8N_PADRAO } from '../src/lib/config'
import { mascararNome } from '../src/lib/privacidade'

// Os dois projetos (360 px e 1280 px) rodam em paralelo no mesmo banco: cada um usa profissional, dia e
// nome de cliente próprios. Sem n8n no e2e, o app é chamado como o n8n o chamaria (POST /api/n8n/mensagens).
const POR_PROJETO: Record<string, { profissional: string; nomeProfissional: string; servico: string; dias: number }> = {
  'celular-360': { profissional: 'ana-ribeiro', nomeProfissional: 'Ana Ribeiro', servico: 'escova', dias: 21 },
  'desktop-1280': { profissional: 'carla-mendes', nomeProfissional: 'Carla Mendes', servico: 'limpeza-de-pele', dias: 22 },
}

function dataDaquiA(dias: number): string {
  const d = new Date(Date.now() + dias * 24 * 60 * 60 * 1000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

test('painel: reserva, confirmação na caixa do WhatsApp simulada, falha de propósito e eventos pendentes', async ({ page, request }, info) => {
  const alvo = POR_PROJETO[info.project.name]
  if (!alvo) throw new Error(`Projeto sem profissional reservado: ${info.project.name}`)
  const data = dataDaquiA(alvo.dias)
  const rotulo = info.project.name === 'celular-360' ? 'Celular' : 'Desktop' // o painel mostra só "Primeiro S.": nomes distintos por projeto
  const nome = `${rotulo} Painel`
  const nomeFalha = `${rotulo} Falha`

  const h = await request.get('/api/horarios', { params: { profissional: alvo.profissional, servico: alvo.servico, data } })
  const { horarios } = (await h.json()) as { horarios: string[] }
  // O primeiro e o último horário do dia nunca se sobrepõem.
  const primeiro = horarios[0]
  const segundo = horarios.at(-1)
  if (!primeiro || !segundo || primeiro === segundo) throw new Error('faltam horários livres no dia de teste')

  const reservar = async (inicio: string, clienteNome: string, clienteTelefone: string) => {
    const r = await request.post('/api/agendamentos', { data: { profissionalId: alvo.profissional, servicoId: alvo.servico, inicio, clienteNome, clienteTelefone } })
    expect(r.status()).toBe(201)
  }
  await reservar(primeiro, nome, '+5511900000001')
  await reservar(segundo, nomeFalha, '+5511900000000') // termina em 0000: o WhatsApp simulado recusa

  // O painel lista o agendamento no profissional certo; o id vem do próprio painel.
  await page.goto(`/painel?data=${data}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Painel de demonstração' })).toBeVisible()
  await expect(page.getByTestId('painel-profissional')).toHaveCount(4)
  const cartao = page.getByTestId('painel-profissional').filter({ has: page.getByRole('heading', { name: alvo.nomeProfissional }) })
  const itemOk = cartao.getByTestId('painel-agendamento').filter({ hasText: mascararNome(nome) })
  const itemFalha = cartao.getByTestId('painel-agendamento').filter({ hasText: mascararNome(nomeFalha) })
  await expect(itemOk).toHaveCount(1)
  const idOk = Number(await itemOk.getAttribute('data-agendamento-id'))
  const idFalha = Number(await itemFalha.getAttribute('data-agendamento-id'))

  // Sem a chave: 401. Com a chave, o n8n pede a confirmação.
  const cabecalho = { 'x-chave-n8n': CHAVE_N8N_PADRAO }
  expect((await request.post('/api/n8n/mensagens', { data: { agendamentoId: idOk, tipo: 'confirmacao' } })).status()).toBe(401)
  const enviada = await request.post('/api/n8n/mensagens', { headers: cabecalho, data: { agendamentoId: idOk, tipo: 'confirmacao' } })
  expect(enviada.status()).toBe(200)
  expect(await enviada.json()).toMatchObject({ status: 'enviada' })
  const repetida = await request.post('/api/n8n/mensagens', { headers: cabecalho, data: { agendamentoId: idOk, tipo: 'confirmacao' } })
  expect(await repetida.json()).toMatchObject({ status: 'ja_enviada' })
  const recusada = await request.post('/api/n8n/mensagens', { headers: cabecalho, data: { agendamentoId: idFalha, tipo: 'confirmacao' } })
  expect(recusada.status()).toBe(502)
  expect(await recusada.json()).toMatchObject({ status: 'falhou' })

  await page.goto(`/painel?data=${data}`)
  const caixa = page.getByTestId('caixa-whatsapp')
  const balaoOk = caixa.getByTestId('mensagem').filter({ hasText: `Olá, ${mascararNome(nome)}!` })
  await expect(balaoOk).toHaveCount(1)
  await expect(balaoOk).toContainText('Confirmação')
  await expect(balaoOk).toContainText('modo simulado')
  await expect(balaoOk).toContainText('Enviada')
  await expect(balaoOk).toContainText('/reserva/')
  const balaoFalha = caixa.getByTestId('mensagem').filter({ hasText: `Olá, ${mascararNome(nomeFalha)}!` })
  await expect(balaoFalha).toContainText('Falhou')

  // Sem n8n no e2e, os eventos ficam pendentes e as falhas aparecem no painel.
  await expect(page.getByTestId('eventos-pendentes')).toContainText('agendamento.criado')
  await expect(page.getByTestId('falhas')).toContainText('Mensageiro')

  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
})

test('painel: data inválida cai em hoje e a página não tem rolagem horizontal', async ({ page }) => {
  await page.goto('/painel?data=lixo')
  await expect(page.getByRole('heading', { level: 2, name: /Agendamentos do dia/ })).toBeVisible()
  await expect(page.getByTestId('painel-profissional')).toHaveCount(4)
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
})
