// Regra de horários livres (docs/ARQUITETURA.md §4). Função pura: sem I/O, sem relógio próprio.
// É o ÚNICO lugar do projeto que decide se um horário está livre; API, serviço e testes usam daqui.
import { localParaUtc, utcParaLocal } from '../lib/tempo'

/** Passo da grade de horários, em minutos, contado a partir do início do expediente. */
export const PASSO_GRADE_MIN = 15

const MS_MINUTO = 60_000

export interface ServicoRegra {
  duracaoMin: number
  /** Folga depois do atendimento. */
  intervaloMin: number
  /** Minutos de antecedência mínima para reservar. */
  antecedenciaMin: number
}

/** Expediente do dia da semana, em hora local (HH:MM). `null` = dia sem expediente. */
export interface ExpedienteDia {
  inicio: string
  fim: string
}

/** Período já ocupado (agendamento confirmado ou bloqueio externo), com a folga já somada ao fim. */
export interface Ocupacao {
  inicio: Date
  fim: Date
}

export interface EntradaHorarios {
  /** AAAA-MM-DD no fuso de exibição. */
  data: string
  expediente: ExpedienteDia | null
  servico: ServicoRegra
  ocupacoes: Ocupacao[]
  agora: Date
}

export type MotivoIndisponivel = 'sem_expediente' | 'fora_da_grade' | 'antecedencia' | 'fora_do_expediente' | 'conflito'

export type Avaliacao = { livre: true } | { livre: false; motivo: MotivoIndisponivel }

/** Ocupação de um agendamento confirmado: vai até o fim do atendimento mais a folga do serviço dele. */
export function ocupacaoDeAgendamento(inicio: Date, fim: Date, intervaloMin: number): Ocupacao {
  return { inicio, fim: new Date(fim.getTime() + intervaloMin * MS_MINUTO) }
}

/** Ocupação de um bloqueio da agenda externa: exatamente o período informado. */
export function ocupacaoDeBloqueio(inicio: Date, fim: Date): Ocupacao {
  return { inicio, fim }
}

function limitesDoExpediente(data: string, expediente: ExpedienteDia): { abre: Date; fecha: Date } {
  return { abre: localParaUtc(data, expediente.inicio), fecha: localParaUtc(data, expediente.fim) }
}

function cruza(a: Ocupacao, inicio: Date, fim: Date): boolean {
  return a.inicio < fim && a.fim > inicio
}

interface ContextoAvaliacao {
  abre: Date
  fecha: Date
  servico: ServicoRegra
  ocupacoes: Ocupacao[]
  agora: Date
}

function avaliarNoContexto(inicio: Date, ctx: ContextoAvaliacao): Avaliacao {
  const { abre, fecha, servico, ocupacoes, agora } = ctx
  const deslocamentoMin = (inicio.getTime() - abre.getTime()) / MS_MINUTO
  if (deslocamentoMin < 0 || !Number.isInteger(deslocamentoMin) || deslocamentoMin % PASSO_GRADE_MIN !== 0) {
    return { livre: false, motivo: 'fora_da_grade' }
  }

  const fimAtendimento = new Date(inicio.getTime() + servico.duracaoMin * MS_MINUTO)
  if (fimAtendimento > fecha) return { livre: false, motivo: 'fora_do_expediente' }

  if (inicio.getTime() < agora.getTime() + servico.antecedenciaMin * MS_MINUTO) {
    return { livre: false, motivo: 'antecedencia' }
  }

  const fimComFolga = new Date(fimAtendimento.getTime() + servico.intervaloMin * MS_MINUTO)
  if (ocupacoes.some((o) => cruza(o, inicio, fimComFolga))) return { livre: false, motivo: 'conflito' }

  return { livre: true }
}

/**
 * Diz se `inicio` é um horário reservável. A data do expediente é a do próprio `inicio` no fuso local.
 * Devolve o motivo da recusa na ordem em que ele é mais útil para quem chamou.
 */
export function avaliarInicio(
  inicio: Date,
  entrada: Pick<EntradaHorarios, 'expediente' | 'servico' | 'ocupacoes' | 'agora'>,
): Avaliacao {
  const { expediente, servico, ocupacoes, agora } = entrada
  if (!expediente) return { livre: false, motivo: 'sem_expediente' }
  const { abre, fecha } = limitesDoExpediente(utcParaLocal(inicio).data, expediente)
  return avaliarNoContexto(inicio, { abre, fecha, servico, ocupacoes, agora })
}

/** Horários livres de um dia, em ordem, como instantes UTC. Dia sem expediente → lista vazia. */
export function calcularHorariosLivres(entrada: EntradaHorarios): Date[] {
  const { data, expediente, servico, ocupacoes, agora } = entrada
  if (!expediente) return []

  const { abre, fecha } = limitesDoExpediente(data, expediente)
  const ctx: ContextoAvaliacao = { abre, fecha, servico, ocupacoes, agora }
  const livres: Date[] = []
  const duracaoMs = servico.duracaoMin * MS_MINUTO
  const passoMs = PASSO_GRADE_MIN * MS_MINUTO

  for (let t = abre.getTime(); t + duracaoMs <= fecha.getTime(); t += passoMs) {
    const inicio = new Date(t)
    if (avaliarNoContexto(inicio, ctx).livre) livres.push(inicio)
  }
  return livres
}
