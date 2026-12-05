import { cancelar, contextoDoApp, corpoDaFalha } from '@/servicos/agendamentos'

export const dynamic = 'force-dynamic'

export async function POST(_request: Request, ctx: { params: Promise<{ token: string }> }): Promise<Response> {
  const { token } = await ctx.params
  const r = cancelar(contextoDoApp(), token)
  return r.ok ? Response.json(r.valor) : Response.json(corpoDaFalha(r), { status: r.status })
}
