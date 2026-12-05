// Leitura das variáveis de ambiente (ver .env.example). Sem nenhuma variável, tudo cai no modo simulado.
// "real" sem as chaves exigidas nunca quebra: volta para "simulado" e deixa um aviso em `avisos`.

export type Modo = 'simulado' | 'real'

export interface Config {
  caminhoBanco: string
  urlApp: string
  agendaExterna: { modo: Modo; token: string | null }
  whatsapp: { modo: Modo; token: string | null; idNumeroTelefone: string | null }
  n8n: { urlWebhook: string | null; chaveApp: string }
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

export function lerConfig(env: Ambiente = process.env): Config {
  const avisos: string[] = []

  const tokenAgenda = ler(env, 'GOOGLE_AGENDA_TOKEN')
  const tokenWhatsapp = ler(env, 'WHATSAPP_TOKEN')
  const idNumero = ler(env, 'WHATSAPP_PHONE_NUMBER_ID')

  const modoAgenda = resolverModo(env, 'GOOGLE_AGENDA_MODO', { GOOGLE_AGENDA_TOKEN: tokenAgenda }, avisos)
  const modoWhatsapp = resolverModo(
    env,
    'WHATSAPP_MODO',
    { WHATSAPP_TOKEN: tokenWhatsapp, WHATSAPP_PHONE_NUMBER_ID: idNumero },
    avisos,
  )

  const chaveApp = ler(env, 'N8N_CHAVE_APP')
  if (chaveApp === null || chaveApp === CHAVE_N8N_PADRAO) {
    avisos.push('N8N_CHAVE_APP usa a chave padrão de demonstração; defina uma chave própria fora da demonstração.')
  }

  return {
    caminhoBanco: ler(env, 'DATABASE_PATH') ?? 'data/app.db',
    urlApp: (ler(env, 'APP_URL') ?? 'http://localhost:3000').replace(/\/+$/, ''),
    agendaExterna: { modo: modoAgenda, token: modoAgenda === 'real' ? tokenAgenda : null },
    whatsapp: {
      modo: modoWhatsapp,
      token: modoWhatsapp === 'real' ? tokenWhatsapp : null,
      idNumeroTelefone: modoWhatsapp === 'real' ? idNumero : null,
    },
    n8n: {
      urlWebhook: ler(env, 'N8N_WEBHOOK_URL')?.replace(/\/+$/, '') ?? null,
      chaveApp: chaveApp ?? CHAVE_N8N_PADRAO,
    },
    avisos,
  }
}

let memoizada: Config | undefined

/** Config do processo, lida uma vez. */
export function obterConfig(): Config {
  memoizada ??= lerConfig()
  return memoizada
}
