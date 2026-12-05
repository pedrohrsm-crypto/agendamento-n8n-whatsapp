import { contextoDoApp, corpoDaFalha, detalhar } from '@/servicos/agendamentos'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, ctx: { params: Promise<{ token: string }> }): Promise<Response> {
  const { token } = await ctx.params
  const r = detalhar(contextoDoApp(), token)
  return r.ok ? Response.json(r.valor) : Response.json(corpoDaFalha(r), { status: r.status })
}
