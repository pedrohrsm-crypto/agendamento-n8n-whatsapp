import { obterBanco } from '@/db/conexao'
import { registrarFalha, type OrigemFalha } from '@/db/falhas'
import { bloquearEscritaNaDemo } from '@/lib/demo'
import { exigirChaveN8n, lerJson } from '../autenticacao'

export const dynamic = 'force-dynamic'

const ORIGENS: readonly OrigemFalha[] = ['app', 'n8n', 'whatsapp', 'agenda']

export async function POST(request: Request): Promise<Response> {
  const demo = bloquearEscritaNaDemo()
  if (demo) return demo
  const negado = exigirChaveN8n(request)
  if (negado) return negado
  const lido = await lerJson(request)
  if (!lido.ok) return lido.resposta

  const corpo = (lido.corpo ?? {}) as { origem?: unknown; fluxo?: unknown; mensagem?: unknown; detalhe?: unknown }
  const erros: Record<string, string> = {}
  if (typeof corpo.origem !== 'string' || !ORIGENS.includes(corpo.origem as OrigemFalha)) {
    erros.origem = `Use uma destas origens: ${ORIGENS.join(', ')}.`
  }
  if (typeof corpo.mensagem !== 'string' || corpo.mensagem.trim() === '') erros.mensagem = 'Informe a mensagem do erro.'
  if (corpo.fluxo !== undefined && corpo.fluxo !== null && typeof corpo.fluxo !== 'string') erros.fluxo = 'O fluxo precisa ser um texto.'
  if (Object.keys(erros).length > 0) {
    return Response.json({ erro: 'validacao', mensagem: 'Dados inválidos.', erros }, { status: 422 })
  }

  const id = registrarFalha(
    obterBanco(),
    {
      origem: corpo.origem as OrigemFalha,
      fluxo: typeof corpo.fluxo === 'string' ? corpo.fluxo : null,
      mensagem: (corpo.mensagem as string).trim(),
      detalhe: corpo.detalhe,
    },
    new Date(),
  )
  return Response.json({ id }, { status: 201 })
}
