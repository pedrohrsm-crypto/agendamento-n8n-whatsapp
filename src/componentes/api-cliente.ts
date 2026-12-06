// Chamadas à API pública a partir do navegador. Nenhuma falha é descartada: toda resposta ruim
// (inclusive falha de rede e corpo que não é JSON) volta como `{ ok: false, erro }` com status e mensagem.

export interface ErroApi {
  /** 0 quando a rede falhou antes de haver resposta. */
  status: number
  codigo: string
  mensagem: string
  erros?: Record<string, string>
}

export type RespostaApi<T> = { ok: true; dados: T } | { ok: false; erro: ErroApi }

const MENSAGEM_REDE = 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.'
const MENSAGEM_GENERICA = 'Algo deu errado. Tente de novo em instantes.'

export async function chamarApi<T>(url: string, init?: RequestInit): Promise<RespostaApi<T>> {
  let resposta: Response
  try {
    resposta = await fetch(url, { cache: 'no-store', ...init })
  } catch {
    return { ok: false, erro: { status: 0, codigo: 'rede', mensagem: MENSAGEM_REDE } }
  }

  let corpo: unknown = null
  let corpoLegivel = true
  try {
    corpo = await resposta.json()
  } catch {
    corpoLegivel = false // corpo vazio ou não JSON
  }
  const objeto = typeof corpo === 'object' && corpo !== null ? (corpo as Record<string, unknown>) : {}

  if (resposta.ok) {
    // 2xx sem JSON não é sucesso: a tela não pode seguir com `dados` vazio.
    if (!corpoLegivel) return { ok: false, erro: { status: resposta.status, codigo: 'resposta_invalida', mensagem: MENSAGEM_GENERICA } }
    return { ok: true, dados: corpo as T }
  }
  // Dois formatos: `{ erro: 'codigo', mensagem }` (API pública) e `{ erro: { codigo, mensagem } }` (modo demonstração).
  const aninhado = typeof objeto.erro === 'object' && objeto.erro !== null ? (objeto.erro as Record<string, unknown>) : {}
  const codigo = typeof objeto.erro === 'string' ? objeto.erro : aninhado.codigo
  const mensagem = typeof objeto.mensagem === 'string' ? objeto.mensagem : aninhado.mensagem
  return {
    ok: false,
    erro: {
      status: resposta.status,
      codigo: typeof codigo === 'string' ? codigo : 'desconhecido',
      mensagem: typeof mensagem === 'string' ? mensagem : MENSAGEM_GENERICA,
      erros: typeof objeto.erros === 'object' && objeto.erros !== null ? (objeto.erros as Record<string, string>) : undefined,
    },
  }
}

export function postarJson<T>(url: string, corpo?: unknown): Promise<RespostaApi<T>> {
  return chamarApi<T>(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo ?? {}),
  })
}

/** Texto único para o 409 de horário ocupado (reservar e reagendar). */
export const MENSAGEM_HORARIO_OCUPADO = 'Esse horário acabou de ser ocupado. Escolha outro.'
