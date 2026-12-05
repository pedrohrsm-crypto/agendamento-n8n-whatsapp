import { obterBanco } from '@/db/conexao'
import { listarLembretesPendentes, type JanelaLembrete } from '@/db/mensagens'
import { exigirChaveN8n } from '../autenticacao'

export const dynamic = 'force-dynamic'

export function GET(request: Request): Response {
  const negado = exigirChaveN8n(request)
  if (negado) return negado
  const janela = new URL(request.url).searchParams.get('janela')
  if (janela !== '24h' && janela !== '2h') {
    return Response.json({ erro: 'validacao', mensagem: 'Use janela=24h ou janela=2h.' }, { status: 422 })
  }
  return Response.json(listarLembretesPendentes(obterBanco(), janela as JanelaLembrete, new Date()))
}
