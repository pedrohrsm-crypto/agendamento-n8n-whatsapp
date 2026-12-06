// Gera as imagens do README: prints (docs/img/*.png) e o GIF do fluxo (docs/img/fluxo.gif).
// Uso: npx tsx scripts/capturas.ts            (constrói o app, sobe num banco descartável e captura)
//      npx tsx scripts/capturas.ts --sem-build (reaproveita o .next já construído)
// Precisa de Chromium (Playwright) e, para o GIF, de ffmpeg. Sem ffmpeg, os quadros ficam em
// `.capturas-quadros/` e o script diz como montar o GIF. Tudo roda em modo simulado, com dados fictícios,
// e como o n8n não sobe aqui, o script faz o papel dele: chama POST /api/n8n/mensagens com a chave.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, expect, type APIRequestContext, type Page } from '@playwright/test'
import { CHAVE_N8N_PADRAO } from '../src/lib/config'

const PORTA = 3200
const BASE = `http://localhost:${PORTA}`
const BANCO = 'data/capturas.db'
const SAIDA = 'docs/img'
const QUADROS = '.capturas-quadros'
const LIMITE_GIF_BYTES = 5 * 1024 * 1024
/** Navegador em pt-BR e no fuso de exibição: o campo de data aparece como 15/12/2026, não 12/15/2026. */
const CONTEXTO_BR = { locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' } as const
const CABECALHO_N8N = { 'x-chave-n8n': CHAVE_N8N_PADRAO }

function executar(comando: string, args: string[], env: Record<string, string> = {}): void {
  const r = spawnSync(comando, args, { stdio: 'inherit', env: { ...process.env, ...env } })
  if (r.status !== 0) throw new Error(`Falhou (${r.status}): ${comando} ${args.join(' ')}`)
}

/** AAAA-MM-DD daqui a `dias` dias, pulando domingo (os profissionais do seed não atendem). */
function dataDaquiA(dias: number): string {
  const d = new Date(Date.now() + dias * 24 * 60 * 60 * 1000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

async function esperarServidor(): Promise<void> {
  for (let i = 0; i < 120; i += 1) {
    try {
      if ((await fetch(BASE)).ok) return
    } catch {
      /* ainda subindo */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('O servidor não respondeu em 60 s')
}

/** Faz o papel do n8n: pede ao app o envio da mensagem de um agendamento. */
async function comoON8n(request: APIRequestContext, agendamentoId: number, tipo: string): Promise<number> {
  const r = await request.post(`${BASE}/api/n8n/mensagens`, { headers: CABECALHO_N8N, data: { agendamentoId, tipo } })
  return r.status()
}

async function semRolagemHorizontal(page: Page): Promise<void> {
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  if (sobra > 0) throw new Error(`Rolagem horizontal de ${sobra}px em ${page.url()}`)
}

/** Faixa de legenda só nos quadros do GIF (nos prints a tela fica como o usuário a vê). */
async function legenda(page: Page, texto: string): Promise<void> {
  await page.evaluate((t) => {
    document.getElementById('legenda-gif')?.remove()
    const el = document.createElement('div')
    el.id = 'legenda-gif'
    el.textContent = t
    el.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;z-index:99999;padding:10px 16px;font:600 26px system-ui,sans-serif;background:#1b2a41;color:#fff;text-align:center')
    document.body.appendChild(el)
  }, texto)
}

let numeroQuadro = 0
async function quadro(page: Page, texto: string): Promise<void> {
  await legenda(page, texto)
  numeroQuadro += 1
  await page.screenshot({ path: join(QUADROS, `q${String(numeroQuadro).padStart(2, '0')}.png`) })
  // A legenda é só do GIF: os prints seguintes não podem sair com ela cobrindo a tela.
  await page.evaluate(() => document.getElementById('legenda-gif')?.remove())
}

/** Reduz o PNG para 8 bits com paleta (ffmpeg), sem mudar o tamanho da imagem. */
function comprimirPng(caminho: string): void {
  const tmp = `${caminho}.tmp.png`
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', caminho, '-vf', 'split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none', tmp])
  if (r.status === 0) {
    const antes = statSync(caminho).size
    if (statSync(tmp).size < antes) {
      rmSync(caminho)
      spawnSync('mv', [tmp, caminho])
      return
    }
  }
  rmSync(tmp, { force: true })
}

async function main(): Promise<void> {
  const semBuild = process.argv.includes('--sem-build')
  rmSync(SAIDA, { recursive: true, force: true })
  rmSync(QUADROS, { recursive: true, force: true })
  mkdirSync(SAIDA, { recursive: true })
  mkdirSync(QUADROS, { recursive: true })
  for (const f of [BANCO, `${BANCO}-wal`, `${BANCO}-shm`]) rmSync(f, { force: true })

  const env = { DATABASE_PATH: BANCO, WHATSAPP_MODO: 'simulado', GOOGLE_AGENDA_MODO: 'simulado', N8N_WEBHOOK_URL: '', DEMO_SOMENTE_LEITURA: '' }
  executar('npm', ['run', 'db:migrar'], env)
  executar('npm', ['run', 'db:seed'], env)
  if (!semBuild) executar('npx', ['next', 'build'], env)

  const servidor: ChildProcess = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORTA)], { stdio: 'inherit', env: { ...process.env, ...env } })
  // O idioma da interface do Chromium (o campo de data) vem de `--lang` e do ambiente; `locale` do contexto sozinho não muda.
  const navegador = await chromium.launch({ args: ['--lang=pt-BR'], env: { ...process.env, LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt_BR' } })
  try {
    await esperarServidor()
    const data = dataDaquiA(9)

    // ---------- Prints (1280 px e 360 px) ----------
    for (const [rotulo, largura, altura] of [['1280', 1280, 800], ['360', 360, 740]] as const) {
      const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: rotulo === '360' ? 2 : 1, ...CONTEXTO_BR })
      const page = await contexto.newPage()
      await page.goto(BASE)
      await expect(page.getByTestId('profissional')).toHaveCount(4)
      await semRolagemHorizontal(page)
      await page.screenshot({ path: join(SAIDA, `01-inicio-${rotulo}.png`), fullPage: rotulo === '360' })

      await page.getByRole('link', { name: 'Agendar com Ana' }).click()
      await page.getByRole('button', { name: /^Escova/ }).click()
      await page.getByRole('button', { name: 'Continuar' }).click()
      await page.getByLabel('Data', { exact: true }).fill(data)
      const grade = page.getByTestId('grade-horarios').getByRole('button')
      await expect(grade.first()).toBeVisible()
      await grade.nth(2).click()
      await semRolagemHorizontal(page)
      await page.screenshot({ path: join(SAIDA, `02-horario-${rotulo}.png`) })
      await contexto.close()
    }

    // ---------- Fluxo completo (prints 03 a 06 em 1280 px e quadros do GIF) ----------
    const contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 }, ...CONTEXTO_BR })
    const page = await contexto.newPage()
    const request = contexto.request

    await page.goto(BASE)
    await quadro(page, '1. Cliente escolhe o profissional')
    await page.getByRole('link', { name: 'Agendar com Ana' }).click()
    await page.getByRole('button', { name: /^Escova/ }).click()
    await page.getByRole('button', { name: 'Continuar' }).click()
    await page.getByLabel('Data', { exact: true }).fill(data)
    const grade = page.getByTestId('grade-horarios').getByRole('button')
    await expect(grade.first()).toBeVisible()
    await grade.nth(2).click()
    await quadro(page, '2. Horários livres vêm da regra do app (e da agenda externa)')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await page.getByLabel('Nome').fill('Cliente Exemplo')
    await page.getByLabel('Telefone com DDD e país').fill('+5511900000001')
    await page.screenshot({ path: join(SAIDA, '03-dados-1280.png') })
    await page.getByRole('button', { name: 'Confirmar reserva' }).click()
    await expect(page.getByRole('heading', { name: 'Reserva confirmada' })).toBeVisible()
    await quadro(page, '3. Reserva criada: o evento vai para a fila (outbox)')
    const caminho = (await page.getByTestId('link-reserva').getAttribute('href')) ?? ''

    // Uma segunda reserva, com telefone que falha de propósito, para o painel mostrar o registro de falhas.
    const slots = (await (await request.get(`${BASE}/api/horarios`, { params: { profissional: 'carla-mendes', servico: 'limpeza-de-pele', data } })).json()) as { horarios: string[] }
    const inicioFalha = slots.horarios[0]
    if (!inicioFalha) throw new Error('Faltam horários livres para a reserva de falha')
    const resFalha = await request.post(`${BASE}/api/agendamentos`, {
      data: { profissionalId: 'carla-mendes', servicoId: 'limpeza-de-pele', inicio: inicioFalha, clienteNome: 'Cliente Falha', clienteTelefone: '+5511900000000' },
    })
    if (resFalha.status() !== 201) throw new Error(`Reserva de falha devolveu ${resFalha.status()}`)

    // Ids pelo painel (o painel público não mostra o token, só o id do agendamento).
    await page.goto(`${BASE}/painel?data=${data}`)
    const idDe = async (prefixo: string): Promise<number> => {
      const item = page.getByTestId('painel-agendamento').filter({ hasText: prefixo })
      await expect(item).toHaveCount(1)
      return Number(await item.getAttribute('data-agendamento-id'))
    }
    const idOk = await idDe('Cliente E.')
    const idFalha = await idDe('Cliente F.')

    // O n8n (aqui, o script) pede as confirmações.
    if ((await comoON8n(request, idOk, 'confirmacao')) !== 200) throw new Error('A confirmação deveria devolver 200')
    if ((await comoON8n(request, idFalha, 'confirmacao')) !== 502) throw new Error('A confirmação do telefone ...0000 deveria devolver 502')
    await page.goto(`${BASE}/painel?data=${data}`)
    await expect(page.getByTestId('mensagem').filter({ hasText: 'Falhou' })).toHaveCount(1)
    await page.screenshot({ path: join(SAIDA, '05-painel-1280.png'), fullPage: true })
    await page.evaluate(() => document.getElementById('titulo-mensagens')?.scrollIntoView())
    await quadro(page, '4. O n8n pede a confirmação; a mensagem aparece na caixa do WhatsApp (simulada)')

    // Reagendar.
    await page.goto(`${BASE}${caminho}`)
    await expect(page.getByTestId('reserva-situacao')).toHaveText('Confirmada')
    await page.screenshot({ path: join(SAIDA, '04-reserva-1280.png') })
    await quadro(page, '5. O cliente abre o link da reserva')
    await page.getByRole('button', { name: 'Reagendar' }).click()
    await page.getByLabel('Data', { exact: true }).fill(data)
    const nova = page.getByTestId('grade-horarios').getByRole('button')
    await expect(nova.first()).toBeVisible()
    await nova.last().click()
    await page.getByRole('button', { name: 'Confirmar novo horário' }).click()
    await expect(page.getByTestId('aviso-reserva')).toContainText('Reserva reagendada')
    await quadro(page, '6. Reagendamento: o horário antigo volta a ficar livre')
    await comoON8n(request, idOk, 'reagendamento')

    // Cancelar.
    await page.getByRole('button', { name: 'Cancelar reserva' }).click()
    await page.getByRole('button', { name: 'Sim, cancelar reserva' }).click()
    await expect(page.getByTestId('reserva-cancelada')).toBeVisible()
    await quadro(page, '7. Cancelamento')
    await comoON8n(request, idOk, 'cancelamento')

    await page.goto(`${BASE}/painel?data=${data}`)
    await expect(page.getByTestId('mensagem').filter({ hasText: 'Cancelamento' })).toHaveCount(1)
    await page.screenshot({ path: join(SAIDA, '06-painel-final-1280.png'), fullPage: true })
    await page.evaluate(() => document.getElementById('titulo-mensagens')?.scrollIntoView())
    await quadro(page, '8. Painel: confirmação, reagendamento e cancelamento enviados; uma falha registrada')
    await contexto.close()

    // Painel no celular.
    const celular = await navegador.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, ...CONTEXTO_BR })
    const paginaCelular = await celular.newPage()
    await paginaCelular.goto(`${BASE}/painel?data=${data}`)
    await expect(paginaCelular.getByTestId('caixa-whatsapp')).toBeVisible()
    await semRolagemHorizontal(paginaCelular)
    await paginaCelular.getByRole('heading', { name: /Caixa do WhatsApp/ }).scrollIntoViewIfNeeded()
    await paginaCelular.evaluate(() => window.scrollBy(0, -8))
    await paginaCelular.screenshot({ path: join(SAIDA, '05-painel-360.png'), fullPage: false })
    await celular.close()
  } finally {
    await navegador.close()
    servidor.kill('SIGTERM')
  }

  for (const arquivo of readdirSync(SAIDA)) if (arquivo.endsWith('.png')) comprimirPng(join(SAIDA, arquivo))
  montarGif()
  for (const f of [BANCO, `${BANCO}-wal`, `${BANCO}-shm`]) rmSync(f, { force: true })
}

/** Quadros → GIF (1,6 s por quadro, 800 px de largura, paleta de 64 cores). Falha se passar de 5 MB. */
function montarGif(): void {
  const teste = spawnSync('ffmpeg', ['-version'])
  if (teste.status !== 0) {
    console.warn(`ffmpeg não encontrado. Quadros em ${QUADROS}/. Monte o GIF com qualquer ferramenta (limite: 5 MB).`)
    return
  }
  const saida = join(SAIDA, 'fluxo.gif')
  const filtro = 'scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=bayer:bayer_scale=5'
  executar('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '0.625', '-i', join(QUADROS, 'q%02d.png'), '-vf', filtro, '-loop', '0', saida])
  const bytes = statSync(saida).size
  console.log(`fluxo.gif: ${(bytes / 1024).toFixed(0)} KB`)
  if (bytes > LIMITE_GIF_BYTES) throw new Error('O GIF passou de 5 MB')
  rmSync(QUADROS, { recursive: true, force: true })
}

main().catch((erro: unknown) => {
  console.error(erro)
  process.exit(1)
})
