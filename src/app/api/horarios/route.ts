import type { NextRequest } from 'next/server'
import { validarDataLocal } from '@/dominio/validacao'
import { consultarHorarios, contextoDoApp, corpoDaFalha } from '@/servicos/agendamentos'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest): Promise<Response> {
  const p = request.nextUrl.searchParams
  const profissionalId = p.get('profissional')?.trim() ?? ''
  const servicoId = p.get('servico')?.trim() ?? ''
  const data = validarDataLocal(p.get('data'))

  const erros: Record<string, string> = {}
  if (!profissionalId) erros.profissional = 'Informe o profissional.'
  if (!servicoId) erros.servico = 'Informe o serviço.'
  if (!data) erros.data = 'Informe a data no formato AAAA-MM-DD.'
  if (Object.keys(erros).length > 0 || !data) {
    return Response.json({ erro: 'validacao', mensagem: 'Parâmetros inválidos.', erros }, { status: 422 })
  }

  const r = await consultarHorarios(contextoDoApp(), { profissionalId, servicoId, data })
  return r.ok ? Response.json(r.valor) : Response.json(corpoDaFalha(r), { status: r.status })
}
