import { bloquearEscritaNaDemo } from '@/lib/demo'
import { validarNovoAgendamento } from '@/dominio/validacao'
import { contextoDoApp, corpoDaFalha, reservar } from '@/servicos/agendamentos'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  const demo = bloquearEscritaNaDemo()
  if (demo) return demo
  let corpo: unknown
  try {
    corpo = await request.json()
  } catch {
    return Response.json({ erro: 'validacao', mensagem: 'O corpo precisa ser um JSON válido.' }, { status: 422 })
  }
  const v = validarNovoAgendamento(corpo)
  if (!v.ok) return Response.json({ erro: 'validacao', mensagem: 'Dados inválidos.', erros: v.erros }, { status: 422 })

  const r = await reservar(contextoDoApp(), v.valor)
  return r.ok ? Response.json({ token: r.valor.token }, { status: 201 }) : Response.json(corpoDaFalha(r), { status: r.status })
}
