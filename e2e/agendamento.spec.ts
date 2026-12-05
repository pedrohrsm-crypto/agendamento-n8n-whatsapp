import { expect, test, type Page } from '@playwright/test'
import { CHAVE_N8N_PADRAO } from '../src/lib/config'

// Os dois projetos (360 px e 1280 px) e os testes deste arquivo rodam em paralelo no mesmo banco. Cada
// projeto usa um profissional próprio e cada teste um dia próprio (a cada 7 dias, mesmo dia da semana),
// para ninguém disputar horário. As outras suítes usam outros profissionais ou outros dias.
const POR_PROJETO: Record<string, { id: string; primeiroNome: string; servico: string; servicoId: string; base: number }> = {
  'celular-360': { id: 'ana-ribeiro', primeiroNome: 'Ana', servico: 'Escova', servicoId: 'escova', base: 35 },
  'desktop-1280': { id: 'bruno-costa', primeiroNome: 'Bruno', servico: 'Barba', servicoId: 'barba', base: 36 },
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

/** O alerta da tela (o anunciador de rota do Next também tem role="alert" e fica vazio). */
function alerta(page: Page) {
  return page.locator('[role="alert"]:not(#__next-route-announcer__)')
}

async function semRolagemHorizontal(page: Page): Promise<void> {
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
}

/** Percorre os passos 1 e 2 e deixa a tela no passo "Seus dados" com o horário escolhido. */
async function ateDados(page: Page, servico: string, data: string, posicao: 'primeiro' | 'ultimo' = 'primeiro'): Promise<string> {
  await page.getByRole('button', { name: new RegExp(`^${servico}`) }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Data', { exact: true }).fill(data)
  const grade = page.getByTestId('grade-horarios').getByRole('button')
  await expect(grade.first()).toBeVisible()
  const botao = posicao === 'primeiro' ? grade.first() : grade.last()
  const hora = (await botao.textContent())?.trim() ?? ''
  await botao.click()
  await expect(botao).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('heading', { name: 'Seus dados' })).toBeVisible()
  return hora
}

async function preencherDados(page: Page, nome: string, telefone = '+55 11 90000-0001'): Promise<void> {
  await page.getByLabel('Nome').fill(nome)
  await page.getByLabel('Telefone com DDD e país').fill(telefone)
}

test('reservar, ver o horário sumir da grade, reagendar e cancelar', async ({ page }, info) => {
  const alvo = alvoDo(info.project.name)
  const data = dataDaquiA(alvo.base)

  await page.goto('/')
  await page.getByRole('link', { name: `Agendar com ${alvo.primeiroNome}` }).click()
  await expect(page).toHaveURL(new RegExp(`/agendar/${alvo.id}$`))
  await expect(page.getByRole('heading', { level: 1, name: 'Agendar horário' })).toBeVisible()

  // Passo 1: o serviço mostra a duração; "Continuar" só habilita depois de escolher.
  await expect(page.getByRole('button', { name: new RegExp(`^${alvo.servico}.*\\d+ min`) })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeDisabled()
  await semRolagemHorizontal(page)

  const hora = await ateDados(page, alvo.servico, data)
  await semRolagemHorizontal(page)

  // Passo 3: aviso de demonstração, rótulos e validação do telefone.
  await expect(page.getByText('Demonstração: não use dados reais. Nenhuma mensagem é enviada de verdade.')).toBeVisible()
  // "Voltar" mantém a data e o horário escolhidos.
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page.getByLabel('Data', { exact: true })).toHaveValue(data)
  await expect(page.getByTestId('grade-horarios').getByRole('button', { name: hora, exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Continuar' }).click()

  await preencherDados(page, 'Cliente da demonstração', '123')
  await page.getByRole('button', { name: 'Confirmar reserva' }).click()
  await expect(alerta(page)).toBeVisible()
  await expect(page.getByLabel('Telefone com DDD e país')).toHaveAttribute('aria-invalid', 'true')

  await preencherDados(page, 'Cliente da demonstração')
  await page.getByRole('button', { name: 'Confirmar reserva' }).click()

  // Sucesso: link /reserva/[token].
  await expect(page.getByRole('heading', { name: 'Reserva confirmada' })).toBeVisible()
  const link = page.getByTestId('link-reserva')
  await expect(link).toHaveText(/^\/reserva\/[\w-]{32,}$/)
  const caminho = (await link.getAttribute('href')) ?? ''
  await semRolagemHorizontal(page)

  // O horário reservado some da grade.
  await page.goto(`/agendar/${alvo.id}`)
  await page.getByRole('button', { name: new RegExp(`^${alvo.servico}`) }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Data', { exact: true }).fill(data)
  const grade = page.getByTestId('grade-horarios')
  await expect(grade).toBeVisible()
  await expect(grade.getByRole('button', { name: hora, exact: true })).toHaveCount(0)

  // Página da reserva.
  await page.goto(caminho)
  await expect(page.getByRole('heading', { level: 1, name: 'Minha reserva' })).toBeVisible()
  await expect(page.getByTestId('reserva-situacao')).toHaveText('Confirmada')
  await expect(page.getByTestId('reserva-hora')).toContainText(hora)
  await semRolagemHorizontal(page)

  // Reagendar para o último horário livre do dia.
  await page.getByRole('button', { name: 'Reagendar' }).click()
  await page.getByLabel('Data', { exact: true }).fill(data)
  const novaGrade = page.getByTestId('grade-horarios').getByRole('button')
  await expect(novaGrade.first()).toBeVisible()
  const novaHora = (await novaGrade.last().textContent())?.trim() ?? ''
  expect(novaHora).not.toBe(hora)
  await novaGrade.last().click()
  await page.getByRole('button', { name: 'Confirmar novo horário' }).click()
  await expect(page.getByTestId('aviso-reserva')).toContainText('Reserva reagendada')
  await expect(page.getByTestId('reserva-hora')).toContainText(novaHora)

  // O horário antigo voltou a ficar livre.
  await page.goto(`/agendar/${alvo.id}`)
  await page.getByRole('button', { name: new RegExp(`^${alvo.servico}`) }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByLabel('Data', { exact: true }).fill(data)
  await expect(page.getByTestId('grade-horarios').getByRole('button', { name: hora, exact: true })).toBeVisible()
  await expect(page.getByTestId('grade-horarios').getByRole('button', { name: novaHora, exact: true })).toHaveCount(0)

  // Cancelar, com confirmação.
  await page.goto(caminho)
  await page.getByRole('button', { name: 'Cancelar reserva' }).click()
  await expect(page.getByRole('heading', { name: 'Cancelar esta reserva?' })).toBeVisible()
  await page.getByRole('button', { name: 'Manter reserva' }).click()
  await expect(page.getByTestId('reserva-situacao')).toHaveText('Confirmada')
  await page.getByRole('button', { name: 'Cancelar reserva' }).click()
  await page.getByRole('button', { name: 'Sim, cancelar reserva' }).click()
  await expect(page.getByTestId('reserva-cancelada')).toBeVisible()
  await expect(page.getByTestId('reserva-situacao')).toHaveText('Cancelada')
  await expect(page.getByRole('button', { name: 'Reagendar' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Agendar outro horário' })).toBeVisible()
})

test('horário ocupado no meio do caminho: 409 volta para a grade com o aviso', async ({ page, request }, info) => {
  const alvo = alvoDo(info.project.name)
  const data = dataDaquiA(alvo.base + 7)

  await page.goto(`/agendar/${alvo.id}`)
  const hora = await ateDados(page, alvo.servico, data)

  // Outra pessoa reserva o mesmo horário antes de a tela confirmar.
  const horarios = await request.get('/api/horarios', { params: { profissional: alvo.id, servico: alvo.servicoId, data } })
  const { horarios: livres } = (await horarios.json()) as { horarios: string[] }
  const iso = livres[0]
  if (!iso) throw new Error('faltam horários livres no dia de teste')
  const concorrente = await request.post('/api/agendamentos', {
    data: { profissionalId: alvo.id, servicoId: alvo.servicoId, inicio: iso, clienteNome: 'Outro Cliente', clienteTelefone: '+5511900000002' },
  })
  expect(concorrente.status()).toBe(201)

  await preencherDados(page, 'Cliente da demonstração')
  await page.getByRole('button', { name: 'Confirmar reserva' }).click()

  await expect(alerta(page)).toHaveText('Esse horário acabou de ser ocupado. Escolha outro.')
  await expect(page.getByRole('heading', { name: 'Escolha a data e o horário' })).toBeVisible()
  const grade = page.getByTestId('grade-horarios')
  await expect(grade).toBeVisible()
  await expect(grade.getByRole('button', { name: hora, exact: true })).toHaveCount(0)
  await semRolagemHorizontal(page)
})

test('estados da grade: carregando, erro com nova tentativa e dia sem horário', async ({ page }, info) => {
  const alvo = alvoDo(info.project.name)
  await page.goto(`/agendar/${alvo.id}`)
  await page.getByRole('button', { name: new RegExp(`^${alvo.servico}`) }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()

  // Erro: o servidor responde 500; a tela explica e deixa tentar de novo.
  let falhar = true
  await page.route('**/api/horarios*', async (rota) => {
    if (falhar) {
      await rota.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ erro: 'interno', mensagem: 'Falha de teste ao buscar horários.' }) })
    } else {
      await new Promise((resolver) => setTimeout(resolver, 600)) // deixa o estado "carregando" visível
      await rota.continue()
    }
  })
  await page.getByLabel('Data', { exact: true }).fill(dataDaquiA(alvo.base + 21))
  await expect(alerta(page)).toContainText('Falha de teste ao buscar horários.')

  // Carregando e depois a grade.
  falhar = false
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(page.getByText('Carregando horários…')).toBeVisible()
  await expect(page.getByTestId('grade-horarios')).toBeVisible()
  await page.unroute('**/api/horarios*')

  // Vazio: domingo, sem expediente.
  const domingo = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000)
  domingo.setUTCDate(domingo.getUTCDate() + ((7 - domingo.getUTCDay()) % 7))
  await page.getByLabel('Data', { exact: true }).fill(domingo.toISOString().slice(0, 10))
  await expect(page.getByTestId('sem-horarios')).toHaveText('Nenhum horário livre neste dia. Tente outra data.')
  await semRolagemHorizontal(page)
})

test('endereços desconhecidos mostram uma página própria, sem expor erro técnico', async ({ page }) => {
  await page.goto('/reserva/token-que-nao-existe')
  await expect(page.getByRole('heading', { name: 'Reserva não encontrada' })).toBeVisible()
  await page.goto('/agendar/ninguem')
  await expect(page.getByRole('heading', { name: 'Profissional não encontrado' })).toBeVisible()
  await semRolagemHorizontal(page)
})

test('o painel público não mostra o telefone, o nome nem o token da reserva inteiros', async ({ page, request }, info) => {
  const alvo = alvoDo(info.project.name)
  const data = dataDaquiA(alvo.base + 28)
  // Nome e telefone próprios de cada projeto: o painel lista as mensagens de todos.
  const celular = info.project.name === 'celular-360'
  const nome = celular ? 'Celular Máscara' : 'Desktop Máscara'
  const nomeMascarado = celular ? 'Celular M.' : 'Desktop M.'
  const telefone = celular ? '+5511900000077' : '+5511900000088'
  const telefoneMascarado = celular ? '+55 11 9****-0077' : '+55 11 9****-0088'

  const h = await request.get('/api/horarios', { params: { profissional: alvo.id, servico: alvo.servicoId, data } })
  const { horarios } = (await h.json()) as { horarios: string[] }
  const inicio = horarios[0]
  if (!inicio) throw new Error('faltam horários livres no dia de teste')
  const reserva = await request.post('/api/agendamentos', {
    data: { profissionalId: alvo.id, servicoId: alvo.servicoId, inicio, clienteNome: nome, clienteTelefone: telefone },
  })
  expect(reserva.status()).toBe(201)
  const { token } = (await reserva.json()) as { token: string }

  // O id do agendamento vem do painel (pelo nome mascarado); sem n8n no e2e, o app é chamado como o n8n o chamaria.
  await page.goto(`/painel?data=${data}`)
  const item = page.getByTestId('painel-agendamento').filter({ hasText: nomeMascarado })
  await expect(item).toHaveCount(1)
  const id = Number(await item.getAttribute('data-agendamento-id'))
  const enviada = await request.post('/api/n8n/mensagens', {
    headers: { 'x-chave-n8n': CHAVE_N8N_PADRAO },
    data: { agendamentoId: id, tipo: 'confirmacao' },
  })
  expect(enviada.status()).toBe(200)

  await page.goto(`/painel?data=${data}`)
  const balao = page.getByTestId('caixa-whatsapp').getByTestId('mensagem').filter({ hasText: `Olá, ${nomeMascarado}!` })
  await expect(balao).toContainText(`para ${telefoneMascarado}`)
  await expect(balao).toContainText('/reserva/••••')

  const html = await page.content()
  for (const proibido of [telefone, telefone.slice(1), nome, token]) expect(html).not.toContain(proibido)
  await semRolagemHorizontal(page)

  // A reserva continua acessível pelo token de verdade: a máscara vale só para a exibição do painel.
  const detalhe = await request.get(`/api/agendamentos/${token}`)
  expect(detalhe.status()).toBe(200)
})
