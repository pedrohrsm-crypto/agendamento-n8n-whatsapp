// Leituras do catálogo (profissionais, serviços, expedientes) usadas pelo serviço de agendamentos.
import type { ExpedienteDia, ServicoRegra } from '../dominio/horarios'
import type { Banco } from './arquivo'

export interface ProfissionalAgenda {
  id: string
  agendaExternaId: string
}

export interface ServicoCompleto extends ServicoRegra {
  id: string
  nome: string
}

export function buscarProfissional(banco: Banco, id: string): ProfissionalAgenda | undefined {
  const l = banco
    .prepare<[string], { id: string; agenda_externa_id: string }>('SELECT id, agenda_externa_id FROM profissionais WHERE id = ?')
    .get(id)
  return l ? { id: l.id, agendaExternaId: l.agenda_externa_id } : undefined
}

interface LinhaServico {
  id: string
  nome: string
  duracao_min: number
  intervalo_min: number
  antecedencia_min: number
}

function paraServico(l: LinhaServico): ServicoCompleto {
  return {
    id: l.id,
    nome: l.nome,
    duracaoMin: l.duracao_min,
    intervaloMin: l.intervalo_min,
    antecedenciaMin: l.antecedencia_min,
  }
}

/** Serviço que o profissional atende (vínculo em `profissional_servicos`). */
export function buscarServicoDoProfissional(banco: Banco, profissionalId: string, servicoId: string): ServicoCompleto | undefined {
  const l = banco
    .prepare<[string, string], LinhaServico>(
      `SELECT s.id, s.nome, s.duracao_min, s.intervalo_min, s.antecedencia_min
         FROM servicos s
         JOIN profissional_servicos ps ON ps.servico_id = s.id
        WHERE ps.profissional_id = ? AND s.id = ?`,
    )
    .get(profissionalId, servicoId)
  return l ? paraServico(l) : undefined
}

/** Expediente do profissional num dia da semana (0 = domingo); `null` se não trabalha nesse dia. */
export function expedienteDoDia(banco: Banco, profissionalId: string, diaSemana: number): ExpedienteDia | null {
  const l = banco
    .prepare<[string, number], { inicio: string; fim: string }>(
      'SELECT inicio, fim FROM expedientes WHERE profissional_id = ? AND dia_semana = ?',
    )
    .get(profissionalId, diaSemana)
  return l ? { inicio: l.inicio, fim: l.fim } : null
}
