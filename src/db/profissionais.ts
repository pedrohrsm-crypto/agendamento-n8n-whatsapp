import type { Banco } from './arquivo'

export interface ServicoResumo {
  id: string
  nome: string
  duracaoMin: number
  intervaloMin: number
  antecedenciaMin: number
}

export interface ProfissionalComServicos {
  id: string
  nome: string
  especialidade: string
  servicos: ServicoResumo[]
}

interface Linha {
  profissional_id: string
  nome: string
  especialidade: string
  servico_id: string | null
  servico_nome: string | null
  duracao_min: number | null
  intervalo_min: number | null
  antecedencia_min: number | null
}

/** Profissionais por ordem de nome, cada um com os serviços que atende. */
export function listarProfissionaisComServicos(banco: Banco): ProfissionalComServicos[] {
  const linhas = banco
    .prepare<[], Linha>(
      `SELECT p.id AS profissional_id, p.nome, p.especialidade,
              s.id AS servico_id, s.nome AS servico_nome, s.duracao_min, s.intervalo_min, s.antecedencia_min
         FROM profissionais p
         LEFT JOIN profissional_servicos ps ON ps.profissional_id = p.id
         LEFT JOIN servicos s ON s.id = ps.servico_id
        ORDER BY p.nome, s.nome`,
    )
    .all()

  const porId = new Map<string, ProfissionalComServicos>()
  for (const l of linhas) {
    let profissional = porId.get(l.profissional_id)
    if (!profissional) {
      profissional = { id: l.profissional_id, nome: l.nome, especialidade: l.especialidade, servicos: [] }
      porId.set(l.profissional_id, profissional)
    }
    if (l.servico_id !== null && l.servico_nome !== null) {
      profissional.servicos.push({
        id: l.servico_id,
        nome: l.servico_nome,
        duracaoMin: l.duracao_min ?? 0,
        intervaloMin: l.intervalo_min ?? 0,
        antecedenciaMin: l.antecedencia_min ?? 0,
      })
    }
  }
  return [...porId.values()]
}
