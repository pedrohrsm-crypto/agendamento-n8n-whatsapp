// Leitura das variáveis de ambiente (ver .env.example). Sem nenhuma variável, tudo cai no modo simulado.
// "real" sem as chaves exigidas nunca quebra: volta para "simulado" e deixa um aviso em `avisos`.

export type Modo = 'simulado' | 'real'

export interface Config {
  caminhoBanco: string
  urlApp: string
  agendaExterna: { modo: Modo; token: string | null }
  whatsapp: { modo: Modo; token: string | null; idNumeroTelefone: string | null }
  n8n: { urlWebhook: string | null; chaveApp: string }
  /** Demonstração pública (Vercel): somente leitura, banco em /tmp semeado a cada partida a frio. */
  demo: { somenteLeitura: boolean }
  /** Avisos de configuração para o log de quem usa a config (nunca contêm valores de chave). */
  avisos: string[]
}

export type Ambiente = Record<string, string | undefined>

export const CHAVE_N8N_PADRAO = 'troque-esta-chave-de-demonstracao'

function ler(env: Ambiente, nome: string): string | null {
  const valor = env[nome]?.trim()
  return valor ? valor : null
}

function resolverModo(
  env: Ambiente,
  variavel: string,
  exigidas: Record<string, string | null>,
  avisos: string[],
): Modo {
  const pedido = (ler(env, variavel) ?? 'simulado').toLowerCase()
  if (pedido === 'simulado') return 'simulado'
  if (pedido !== 'real') {
    avisos.push(`${variavel} tem valor desconhecido; usando o modo simulado.`)
    return 'simulado'
  }
  const faltando = Object.entries(exigidas)
    .filter(([, valor]) => valor === null)
    .map(([nome]) => nome)
  if (faltando.length > 0) {
    avisos.push(`${variavel}=real sem ${faltando.join(' e ')}; usando o modo simulado.`)
    return 'simulado'
  }
  return 'real'
}

/** Banco da demonstração: o sistema de arquivos da Vercel só aceita escrita em /tmp. */
export const CAMINHO_BANCO_DEMO = '/tmp/app.db'

function ligado(env: Ambiente, nome: string): boolean {
  return ['1', 'true', 'sim'].includes((ler(env, nome) ?? '').toLowerCase())
}

export function lerConfig(env: Ambiente = process.env): Config {
  const avisos: string[] = []
  const naVercel = ligado(env, 'VERCEL')
  // Na Vercel o app é a vitrine pública: esquecer a variável no painel não pode abrir escrita para a internet.
  const somenteLeitura = naVercel || ligado(env, 'DEMO_SOMENTE_LEITURA')

  const tokenAgenda = ler(env, 'GOOGLE_AGENDA_TOKEN')
  const tokenWhatsapp = ler(env, 'WHATSAPP_TOKEN')
  const idNumero = ler(env, 'WHATSAPP_PHONE_NUMBER_ID')

  let modoAgenda = resolverModo(env, 'GOOGLE_AGENDA_MODO', { GOOGLE_AGENDA_TOKEN: tokenAgenda }, avisos)
  let modoWhatsapp = resolverModo(
    env,
    'WHATSAPP_MODO',
    { WHATSAPP_TOKEN: tokenWhatsapp, WHATSAPP_PHONE_NUMBER_ID: idNumero },
    avisos,
  )
  // Demonstração pública nunca fala com serviço real nem com o n8n, mesmo que a variável peça.
  let urlWebhook = ler(env, 'N8N_WEBHOOK_URL')?.replace(/\/+$/, '') ?? null
  if (somenteLeitura) {
    if (modoAgenda === 'real' || modoWhatsapp === 'real' || urlWebhook !== null) {
      avisos.push('Modo demonstração ligado (DEMO_SOMENTE_LEITURA ou VERCEL): Google Agenda e WhatsApp ficam simulados e o n8n fica desligado.')
    }
    modoAgenda = 'simulado'
    modoWhatsapp = 'simulado'
    urlWebhook = null
  }

  const chaveApp = ler(env, 'N8N_CHAVE_APP')
  if (chaveApp === null || chaveApp === CHAVE_N8N_PADRAO) {
    avisos.push('N8N_CHAVE_APP usa a chave padrão de demonstração; defina uma chave própria fora da demonstração.')
  }

  return {
    caminhoBanco: ler(env, 'DATABASE_PATH') ?? (somenteLeitura ? CAMINHO_BANCO_DEMO : 'data/app.db'),
    urlApp: (ler(env, 'APP_URL') ?? 'http://localhost:3000').replace(/\/+$/, ''),
    agendaExterna: { modo: modoAgenda, token: modoAgenda === 'real' ? tokenAgenda : null },
    whatsapp: {
      modo: modoWhatsapp,
      token: modoWhatsapp === 'real' ? tokenWhatsapp : null,
      idNumeroTelefone: modoWhatsapp === 'real' ? idNumero : null,
    },
    n8n: {
      urlWebhook,
      chaveApp: chaveApp ?? CHAVE_N8N_PADRAO,
    },
    demo: { somenteLeitura },
    avisos,
  }
}

let memoizada: Config | undefined

/** Config do processo, lida uma vez. */
export function obterConfig(): Config {
  memoizada ??= lerConfig()
  return memoizada
}
