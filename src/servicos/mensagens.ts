// Envio das 5 mensagens do WhatsApp. Os textos moram só aqui (`montarMensagem`).
// Falha de envio é registrada em `mensagens` e `falhas` e devolvida como 502; nunca é descartada.
import { obterEnviadorWhatsApp, type EnviadorWhatsApp } from '../adaptadores/whatsapp'
import type { Banco } from '../db/conexao'
import { obterBanco } from '../db/conexao'
import { registrarFalha } from '../db/falhas'
import {
  buscarParaMensagem,
  ehLembrete,
  inserirMensagem,
  liberarLembrete,
  reservarLembrete,
  ultimaEnviada,
  type AgendamentoParaMensagem,
  type TipoMensagem,
} from '../db/mensagens'
import { obterConfig } from '../lib/config'
import { formatarDataExtenso, formatarHora } from '../lib/tempo'

export interface ContextoMensagens {
  banco: Banco
  enviador: EnviadorWhatsApp
  /** Base dos links (`APP_URL`), sem barra final. */
  urlApp: string
  agora?: () => Date
}

export function contextoDeMensagens(): ContextoMensagens {
  return { banco: obterBanco(), enviador: obterEnviadorWhatsApp(), urlApp: obterConfig().urlApp }
}

export interface TextoMontado {
  /** Nome do template no WhatsApp Business. */
  template: string
  parametros: string[]
  texto: string
}

export function linkDaReserva(urlApp: string, token: string): string {
  return `${urlApp}/reserva/${token}`
}

/**
 * Único lugar dos textos. Parâmetros do template, nesta ordem:
 * {{1}} nome do cliente, {{2}} serviço, {{3}} profissional, {{4}} data por extenso, {{5}} hora, {{6}} link.
 */
export function montarMensagem(tipo: TipoMensagem, a: AgendamentoParaMensagem, urlApp: string): TextoMontado {
  const data = formatarDataExtenso(a.inicio)
  const hora = formatarHora(a.inicio)
  const link = linkDaReserva(urlApp, a.token)
  const parametros = [a.clienteNome, a.servicoNome, a.profissionalNome, data, hora, link]
  const horario = `${data}, às ${hora}`
  const servico = `${a.servicoNome} com ${a.profissionalNome}`
  const textos: Record<TipoMensagem, string> = {
    confirmacao: `Olá, ${a.clienteNome}! Seu horário de ${servico} está confirmado para ${horario}. Para ver, reagendar ou cancelar: ${link}`,
    lembrete_24h: `Olá, ${a.clienteNome}! Lembrete: nas próximas 24 horas você tem ${servico}, em ${horario}. Detalhes e alterações: ${link}`,
    lembrete_2h: `Olá, ${a.clienteNome}! Seu horário de ${servico} começa em breve: ${horario}. Detalhes: ${link}`,
    reagendamento: `Olá, ${a.clienteNome}! Seu horário de ${servico} foi reagendado para ${horario}. Detalhes e alterações: ${link}`,
    cancelamento: `Olá, ${a.clienteNome}! Seu horário de ${servico}, que era em ${horario}, foi cancelado. Para marcar outro: ${urlApp}`,
  }
  return { template: `agendamento_${tipo}`, parametros, texto: textos[tipo] }
}

export type ResultadoMensagem =
  | { ok: true; status: 'enviada' | 'ja_enviada'; idExterno: string }
  | { ok: false; status: 404 | 409 | 502; codigo: string; mensagem: string }

/** O tipo de mensagem só faz sentido para um estado do agendamento. */
function estadoCompativel(tipo: TipoMensagem, status: AgendamentoParaMensagem['status']): boolean {
  return tipo === 'cancelamento' ? status === 'cancelado' : status === 'confirmado'
}

/** Tipos que nunca saem duas vezes para o mesmo agendamento (confirmação e cancelamento acontecem uma vez). */
function ehUnica(tipo: TipoMensagem): boolean {
  return tipo === 'confirmacao' || tipo === 'cancelamento'
}

export async function enviarMensagem(
  ctx: ContextoMensagens,
  entrada: { agendamentoId: number; tipo: TipoMensagem },
): Promise<ResultadoMensagem> {
  const agora = ctx.agora ?? (() => new Date())
  const { agendamentoId, tipo } = entrada
  const agendamento = buscarParaMensagem(ctx.banco, agendamentoId)
  if (!agendamento) return { ok: false, status: 404, codigo: 'nao_encontrado', mensagem: 'Agendamento não encontrado.' }
  if (!estadoCompativel(tipo, agendamento.status)) {
    const codigo = agendamento.status === 'cancelado' ? 'agendamento_cancelado' : 'agendamento_ativo'
    return { ok: false, status: 409, codigo, mensagem: `A mensagem ${tipo} não se aplica a um agendamento ${agendamento.status}.` }
  }

  // Idempotência. Mensagens únicas: já existe uma enviada. Lembretes: vale a marca na coluna do agendamento
  // (e não o histórico, porque reagendar zera a marca para o lembrete da nova data sair).
  if (ehUnica(tipo)) {
    const anterior = ultimaEnviada(ctx.banco, agendamentoId, tipo)
    if (anterior?.idExterno) return { ok: true, status: 'ja_enviada', idExterno: anterior.idExterno }
  }
  if (ehLembrete(tipo) && !reservarLembrete(ctx.banco, agendamentoId, tipo, agora())) {
    // Outra chamada ganhou a reserva e está enviando agora: o lembrete não sai duas vezes.
    return { ok: true, status: 'ja_enviada', idExterno: ultimaEnviada(ctx.banco, agendamentoId, tipo)?.idExterno ?? '' }
  }

  const montada = montarMensagem(tipo, agendamento, ctx.urlApp)
  let idExterno: string
  try {
    ;({ idExterno } = await ctx.enviador.enviar({
      telefone: agendamento.clienteTelefone,
      template: montada.template,
      parametros: montada.parametros,
      texto: montada.texto,
    }))
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro)
    ctx.banco.transaction(() => {
      if (ehLembrete(tipo)) liberarLembrete(ctx.banco, agendamentoId, tipo)
      inserirMensagem(
        ctx.banco,
        { agendamentoId, tipo, telefone: agendamento.clienteTelefone, texto: montada.texto, modo: ctx.enviador.modo, status: 'falhou', erro: mensagem },
        agora(),
      )
      registrarFalha(
        ctx.banco,
        { origem: 'whatsapp', fluxo: tipo, mensagem, detalhe: { agendamentoId, tipo, modo: ctx.enviador.modo } },
        agora(),
      )
    })()
    return { ok: false, status: 502, codigo: 'whatsapp_falhou', mensagem }
  }

  // Fora do try: a mensagem já saiu. Se gravar falhar, o erro sobe como erro do app (não é falha de WhatsApp)
  // e o lembrete continua reservado, para o n8n não reenviar uma mensagem que o cliente já recebeu.
  inserirMensagem(
    ctx.banco,
    { agendamentoId, tipo, telefone: agendamento.clienteTelefone, texto: montada.texto, modo: ctx.enviador.modo, status: 'enviada', idExterno },
    agora(),
  )
  return { ok: true, status: 'enviada', idExterno }
}
