import { TIPOS_MENSAGEM, type TipoMensagem } from '@/db/mensagens'
import { contextoDeMensagens, enviarMensagem } from '@/servicos/mensagens'
import { bloquearEscritaNaDemo } from '@/lib/demo'
import { exigirChaveN8n, lerJson } from '../autenticacao'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  const demo = bloquearEscritaNaDemo()
  if (demo) return demo
  const negado = exigirChaveN8n(request)
  if (negado) return negado
  const lido = await lerJson(request)
  if (!lido.ok) return lido.resposta

  const corpo = (lido.corpo ?? {}) as { agendamentoId?: unknown; tipo?: unknown }
  const erros: Record<string, string> = {}
  if (typeof corpo.agendamentoId !== 'number' || !Number.isInteger(corpo.agendamentoId) || corpo.agendamentoId < 1) {
    erros.agendamentoId = 'Informe o número do agendamento.'
  }
  if (typeof corpo.tipo !== 'string' || !TIPOS_MENSAGEM.includes(corpo.tipo as TipoMensagem)) {
    erros.tipo = `Use um destes tipos: ${TIPOS_MENSAGEM.join(', ')}.`
  }
  if (Object.keys(erros).length > 0) {
    return Response.json({ erro: 'validacao', mensagem: 'Dados inválidos.', erros }, { status: 422 })
  }

  const r = await enviarMensagem(contextoDeMensagens(), { agendamentoId: corpo.agendamentoId as number, tipo: corpo.tipo as TipoMensagem })
  if (r.ok) return Response.json({ status: r.status, idExterno: r.idExterno })
  if (r.status === 502) return Response.json({ status: 'falhou', erro: r.mensagem }, { status: 502 })
  return Response.json({ erro: r.codigo, mensagem: r.mensagem }, { status: r.status })
}
