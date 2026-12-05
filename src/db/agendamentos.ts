// Repositório de agendamentos e do outbox (`eventos_saida`). Toda escrita confere `changes`.
import { ocupacaoDeAgendamento, type Ocupacao } from '../dominio/horarios'
import type { Banco } from './arquivo'

export type StatusAgendamento = 'confirmado' | 'cancelado'
export type TipoEvento = 'agendamento.criado' | 'agendamento.reagendado' | 'agendamento.cancelado'

export interface Agendamento {
  id: number
  token: string
  profissionalId: string
  servicoId: string
  clienteNome: string
  clienteTelefone: string
  inicio: string
  fim: string
  status: StatusAgendamento
  criadoEm: string
  atualizadoEm: string
}

interface Linha {
  id: number
  token: string
  profissional_id: string
  servico_id: string
  cliente_nome: string
  cliente_telefone: string
  inicio: string
  fim: string
  status: StatusAgendamento
  criado_em: string
  atualizado_em: string
}

const COLUNAS = `id, token, profissional_id, servico_id, cliente_nome, cliente_telefone, inicio, fim, status, criado_em, atualizado_em`

function paraAgendamento(l: Linha): Agendamento {
  return {
    id: l.id,
    token: l.token,
    profissionalId: l.profissional_id,
    servicoId: l.servico_id,
    clienteNome: l.cliente_nome,
    clienteTelefone: l.cliente_telefone,
    inicio: l.inicio,
    fim: l.fim,
    status: l.status,
    criadoEm: l.criado_em,
    atualizadoEm: l.atualizado_em,
  }
}

function conferir(changes: number, o_que: string): void {
  if (changes !== 1) throw new Error(`${o_que} afetou ${changes} linhas (esperado 1)`)
}

export function buscarPorToken(banco: Banco, token: string): Agendamento | undefined {
  const l = banco.prepare<[string], Linha>(`SELECT ${COLUNAS} FROM agendamentos WHERE token = ?`).get(token)
  return l ? paraAgendamento(l) : undefined
}

/**
 * Ocupações de agendamentos confirmados do profissional que tocam [de, ate), com a folga do serviço
 * de cada um somada ao fim. `ignorarId` tira o próprio agendamento ao reagendar.
 */
export function ocupacoesConfirmadas(banco: Banco, profissionalId: string, de: Date, ate: Date, ignorarId?: number): Ocupacao[] {
  const linhas = banco
    .prepare<[string, string, string, number], { inicio: string; fim: string; intervalo_min: number }>(
      `SELECT a.inicio, a.fim, s.intervalo_min
         FROM agendamentos a
         JOIN servicos s ON s.id = a.servico_id
        WHERE a.profissional_id = ? AND a.status = 'confirmado'
          AND a.inicio < ?
          AND julianday(a.fim) + s.intervalo_min / 1440.0 > julianday(?)
          AND a.id != ?`,
    )
    .all(profissionalId, ate.toISOString(), de.toISOString(), ignorarId ?? -1)
  return linhas.map((l) => ocupacaoDeAgendamento(new Date(l.inicio), new Date(l.fim), l.intervalo_min))
}

export interface NovoRegistro {
  token: string
  profissionalId: string
  servicoId: string
  clienteNome: string
  clienteTelefone: string
  inicio: Date
  fim: Date
}

export function inserirAgendamento(banco: Banco, novo: NovoRegistro, agora: Date): number {
  const iso = agora.toISOString()
  const escrita = banco
    .prepare(
      `INSERT INTO agendamentos (token, profissional_id, servico_id, cliente_nome, cliente_telefone, inicio, fim, status, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmado', ?, ?)`,
    )
    .run(
      novo.token,
      novo.profissionalId,
      novo.servicoId,
      novo.clienteNome,
      novo.clienteTelefone,
      novo.inicio.toISOString(),
      novo.fim.toISOString(),
      iso,
      iso,
    )
  conferir(escrita.changes, 'Inserir agendamento')
  return Number(escrita.lastInsertRowid)
}

/** Muda o horário e zera os lembretes, para que os da nova data sejam enviados. */
export function atualizarHorario(banco: Banco, id: number, inicio: Date, fim: Date, agora: Date): void {
  const escrita = banco
    .prepare(
      `UPDATE agendamentos
          SET inicio = ?, fim = ?, atualizado_em = ?, lembrete_24h_em = NULL, lembrete_2h_em = NULL
        WHERE id = ? AND status = 'confirmado'`,
    )
    .run(inicio.toISOString(), fim.toISOString(), agora.toISOString(), id)
  conferir(escrita.changes, `Reagendar agendamento ${id}`)
}

export function marcarCancelado(banco: Banco, id: number, agora: Date): void {
  const escrita = banco
    .prepare(`UPDATE agendamentos SET status = 'cancelado', atualizado_em = ? WHERE id = ? AND status = 'confirmado'`)
    .run(agora.toISOString(), id)
  conferir(escrita.changes, `Cancelar agendamento ${id}`)
}

/** Grava o evento no outbox. Chamar dentro da transação da mudança que ele descreve. */
export function gravarEvento(banco: Banco, tipo: TipoEvento, agendamentoId: number, agora: Date): void {
  const ocorridoEm = agora.toISOString()
  const payload = JSON.stringify({ tipo, agendamentoId, ocorridoEm })
  const escrita = banco
    .prepare('INSERT INTO eventos_saida (tipo, agendamento_id, payload, criado_em) VALUES (?, ?, ?, ?)')
    .run(tipo, agendamentoId, payload, ocorridoEm)
  conferir(escrita.changes, `Gravar evento ${tipo}`)
}
