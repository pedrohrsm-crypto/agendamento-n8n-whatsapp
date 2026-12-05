import { listarProfissionaisComServicos } from '@/db/profissionais'
import { contextoDoApp } from '@/servicos/agendamentos'

export const dynamic = 'force-dynamic'

export function GET(): Response {
  return Response.json(listarProfissionaisComServicos(contextoDoApp().banco))
}
