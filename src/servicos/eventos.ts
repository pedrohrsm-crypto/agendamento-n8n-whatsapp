// Despacho do outbox (`eventos_saida`) para o webhook do n8n (docs/ARQUITETURA.md §6).
// O evento já foi gravado na transação da mudança; aqui só se tenta entregar. Sem `N8N_WEBHOOK_URL`
// o evento fica pendente, sem erro. Nunca bloqueia a resposta da API: quem chama usa `dispararDespacho`.
import type { Banco } from '../db/conexao'
import { registrarFalha } from '../db/falhas'
import { obterConfig } from '../lib/config'

/** Depois de tantas tentativas o evento deixa de ser reenviado sozinho e fica visível no painel. */
export const MAX_TENTATIVAS = 5
const TIMEOUT_MS = 5000

export type Buscador = (entrada: string, init: RequestInit) => Promise<Response>

export interface OpcoesDespacho {
  urlWebhook: string | null
  buscar?: Buscador
  agora?: () => Date
}

export interface ResumoDespacho {
  entregues: number
  falhas: number
  /** Eventos que continuam pendentes por falta de `N8N_WEBHOOK_URL`. */
  semDestino: number
}

interface LinhaEvento {
  id: number
  tipo: string
  agendamento_id: number
  payload: string
  tentativas: number
}

/** `agendamento.criado` → `agendamento-criado`; reagendado e cancelado → `agendamento-alterado`. */
export function caminhoDoEvento(tipo: string): string {
  return tipo === 'agendamento.criado' ? 'agendamento-criado' : 'agendamento-alterado'
}

function conferir(changes: number, o_que: string): void {
  if (changes !== 1) throw new Error(`${o_que} afetou ${changes} linhas (esperado 1)`)
}

function pendentes(banco: Banco): LinhaEvento[] {
  return banco
    .prepare<[number], LinhaEvento>(
      `SELECT id, tipo, agendamento_id, payload, tentativas
         FROM eventos_saida
        WHERE entregue_em IS NULL AND tentativas < ?
        ORDER BY id`,
    )
    .all(MAX_TENTATIVAS)
}

/** Tenta entregar cada evento pendente, em ordem. Um evento que falha segura os seguintes do mesmo agendamento. */
export async function despacharPendentes(banco: Banco, opcoes: OpcoesDespacho): Promise<ResumoDespacho> {
  const resumo: ResumoDespacho = { entregues: 0, falhas: 0, semDestino: 0 }
  const fila = pendentes(banco)
  if (!opcoes.urlWebhook) {
    resumo.semDestino = fila.length
    return resumo
  }
  const buscar: Buscador = opcoes.buscar ?? ((u, i) => fetch(u, i))
  const agora = opcoes.agora ?? (() => new Date())
  const comFalha = new Set<number>()

  for (const evento of fila) {
    if (comFalha.has(evento.agendamento_id)) continue
    const url = `${opcoes.urlWebhook}/${caminhoDoEvento(evento.tipo)}`
    let erro: string | null = null
    try {
      const resposta = await buscar(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: evento.payload,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!resposta.ok) erro = `O webhook do n8n respondeu HTTP ${resposta.status}`
    } catch (e) {
      erro = `Não foi possível falar com o webhook do n8n: ${e instanceof Error ? e.message : String(e)}`
    }

    if (erro === null) {
      const escrita = banco
        .prepare('UPDATE eventos_saida SET entregue_em = ?, ultimo_erro = NULL WHERE id = ? AND entregue_em IS NULL')
        .run(agora().toISOString(), evento.id)
      conferir(escrita.changes, `Marcar evento ${evento.id} como entregue`)
      resumo.entregues += 1
      continue
    }

    const tentativas = evento.tentativas + 1
    banco.transaction(() => {
      const escrita = banco
        .prepare('UPDATE eventos_saida SET tentativas = tentativas + 1, ultimo_erro = ? WHERE id = ?')
        .run(erro, evento.id)
      conferir(escrita.changes, `Registrar tentativa do evento ${evento.id}`)
      registrarFalha(
        banco,
        { origem: 'app', fluxo: 'despacho-eventos', mensagem: erro, detalhe: { eventoId: evento.id, tipo: evento.tipo, tentativas } },
        agora(),
      )
    })()
    comFalha.add(evento.agendamento_id)
    resumo.falhas += 1
  }
  return resumo
}

const guarda = globalThis as typeof globalThis & { __despachoEmAndamento?: boolean; __despachoRepetir?: boolean }

/**
 * Dispara o despacho sem esperar (a resposta da API não depende do n8n). Uma execução por vez no
 * processo: um pedido que chega durante o despacho pede uma nova rodada ao final, e o mesmo evento
 * nunca sai duas vezes. Erros inesperados vão para o log, nunca somem.
 */
export function dispararDespacho(banco: Banco): void {
  const { urlWebhook } = obterConfig().n8n
  if (!urlWebhook) return
  if (guarda.__despachoEmAndamento) {
    guarda.__despachoRepetir = true
    return
  }
  guarda.__despachoEmAndamento = true
  void (async () => {
    try {
      do {
        guarda.__despachoRepetir = false
        if (!banco.open) return
        await despacharPendentes(banco, { urlWebhook })
      } while (guarda.__despachoRepetir)
    } catch (erro) {
      console.error('[eventos] despacho falhou:', erro instanceof Error ? erro.message : String(erro))
    } finally {
      guarda.__despachoEmAndamento = false
    }
  })()
}
