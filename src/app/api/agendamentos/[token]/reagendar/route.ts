import { bloquearEscritaNaDemo } from '@/lib/demo'
import { validarReagendamento } from '@/dominio/validacao'
import { contextoDoApp, corpoDaFalha, reagendar } from '@/servicos/agendamentos'

export const dynamic = 'force-dynamic'

export async function POST(request: Request, ctx: { params: Promise<{ token: string }> }): Promise<Response> {
  const demo = bloquearEscritaNaDemo()
  if (demo) return demo
  const { token } = await ctx.params
  let corpo: unknown
  try {
    corpo = await request.json()
  } catch {
    return Response.json({ erro: 'validacao', mensagem: 'O corpo precisa ser um JSON válido.' }, { status: 422 })
  }
  const v = validarReagendamento(corpo)
  if (!v.ok) return Response.json({ erro: 'validacao', mensagem: 'Dados inválidos.', erros: v.erros }, { status: 422 })

  const r = await reagendar(contextoDoApp(), token, v.valor.inicio)
  return r.ok ? Response.json(r.valor) : Response.json(corpoDaFalha(r), { status: r.status })
}
