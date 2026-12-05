// Repositório das mensagens do WhatsApp e dos lembretes. Toda escrita confere `changes`.
import type { Banco } from './arquivo'

export type TipoMensagem = 'confirmacao' | 'lembrete_24h' | 'lembrete_2h' | 'reagendamento' | 'cancelamento'
export const TIPOS_MENSAGEM: readonly TipoMensagem[] = ['confirmacao', 'lembrete_24h', 'lembrete_2h', 'reagendamento', 'cancelamento']

export type JanelaLembrete = '24h' | '2h'
export const MINUTOS_DA_JANELA: Record<JanelaLembrete, number> = { '24h': 24 * 60, '2h': 2 * 60 }

export interface AgendamentoParaMensagem {
  id: number
  token: string
  clienteNome: string
  clienteTelefone: string
  inicio: string
  status: 'confirmado' | 'cancelado'
  profissionalNome: string
  servicoNome: string
}

export interface MensagemRegistrada {
  id: number
  agendamentoId: number
  tipo: TipoMensagem
  telefone: string
  texto: string
  modo: 'simulado' | 'real'
  status: 'enviada' | 'falhou'
  idExterno: string | null
  erro: string | null
  criadoEm: string
}

interface LinhaMensagem {
  id: number
  agendamento_id: number
  tipo: TipoMensagem
  telefone: string
  texto: string
  modo: 'simulado' | 'real'
  status: 'enviada' | 'falhou'
  id_externo: string | null
  erro: string | null
  criado_em: string
}

function paraMensagem(l: LinhaMensagem): MensagemRegistrada {
  return {
    id: l.id,
    agendamentoId: l.agendamento_id,
    tipo: l.tipo,
    telefone: l.telefone,
    texto: l.texto,
    modo: l.modo,
    status: l.status,
    idExterno: l.id_externo,
    erro: l.erro,
    criadoEm: l.criado_em,
  }
}

function conferir(changes: number, o_que: string): void {
  if (changes !== 1) throw new Error(`${o_que} afetou ${changes} linhas (esperado 1)`)
}

export function buscarParaMensagem(banco: Banco, id: number): AgendamentoParaMensagem | undefined {
  const l = banco
    .prepare<
      [number],
      {
        id: number
        token: string
        cliente_nome: string
        cliente_telefone: string
        inicio: string
        status: 'confirmado' | 'cancelado'
        profissional_nome: string
        servico_nome: string
      }
    >(
      `SELECT a.id, a.token, a.cliente_nome, a.cliente_telefone, a.inicio, a.status,
              p.nome AS profissional_nome, s.nome AS servico_nome
         FROM agendamentos a
         JOIN profissionais p ON p.id = a.profissional_id
         JOIN servicos s ON s.id = a.servico_id
        WHERE a.id = ?`,
    )
    .get(id)
  return l
    ? {
        id: l.id,
        token: l.token,
        clienteNome: l.cliente_nome,
        clienteTelefone: l.cliente_telefone,
        inicio: l.inicio,
        status: l.status,
        profissionalNome: l.profissional_nome,
        servicoNome: l.servico_nome,
      }
    : undefined
}

/** Última mensagem enviada com sucesso daquele tipo (para a resposta `ja_enviada`). */
export function ultimaEnviada(banco: Banco, agendamentoId: number, tipo: TipoMensagem): MensagemRegistrada | undefined {
  const l = banco
    .prepare<[number, string], LinhaMensagem>(
      `SELECT * FROM mensagens WHERE agendamento_id = ? AND tipo = ? AND status = 'enviada' ORDER BY id DESC LIMIT 1`,
    )
    .get(agendamentoId, tipo)
  return l ? paraMensagem(l) : undefined
}

export interface NovaMensagem {
  agendamentoId: number
  tipo: TipoMensagem
  telefone: string
  texto: string
  modo: 'simulado' | 'real'
  status: 'enviada' | 'falhou'
  idExterno?: string
  erro?: string
}

export function inserirMensagem(banco: Banco, m: NovaMensagem, agora: Date): number {
  const escrita = banco
    .prepare(
      `INSERT INTO mensagens (agendamento_id, tipo, telefone, texto, modo, status, id_externo, erro, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(m.agendamentoId, m.tipo, m.telefone, m.texto, m.modo, m.status, m.idExterno ?? null, m.erro ?? null, agora.toISOString())
  conferir(escrita.changes, 'Inserir mensagem')
  return Number(escrita.lastInsertRowid)
}

const COLUNA_DO_LEMBRETE = { lembrete_24h: 'lembrete_24h_em', lembrete_2h: 'lembrete_2h_em' } as const

export function ehLembrete(tipo: TipoMensagem): tipo is 'lembrete_24h' | 'lembrete_2h' {
  return tipo === 'lembrete_24h' || tipo === 'lembrete_2h'
}

/**
 * Reserva o lembrete antes de enviar: só uma chamada ganha (UPDATE condicional), então o mesmo
 * lembrete nunca sai duas vezes, nem com duas requisições ao mesmo tempo. Devolve false se já estava marcado.
 */
export function reservarLembrete(banco: Banco, agendamentoId: number, tipo: 'lembrete_24h' | 'lembrete_2h', agora: Date): boolean {
  const coluna = COLUNA_DO_LEMBRETE[tipo]
  const escrita = banco.prepare(`UPDATE agendamentos SET ${coluna} = ? WHERE id = ? AND ${coluna} IS NULL`).run(agora.toISOString(), agendamentoId)
  return escrita.changes === 1
}

/** Desfaz a reserva quando o envio falha, para o lembrete ser tentado de novo. */
export function liberarLembrete(banco: Banco, agendamentoId: number, tipo: 'lembrete_24h' | 'lembrete_2h'): void {
  const coluna = COLUNA_DO_LEMBRETE[tipo]
  const escrita = banco.prepare(`UPDATE agendamentos SET ${coluna} = NULL WHERE id = ?`).run(agendamentoId)
  conferir(escrita.changes, `Liberar ${tipo} do agendamento ${agendamentoId}`)
}

/** Confirmados que começam entre `agora` e `agora + janela` e ainda sem o lembrete daquela janela. */
export function listarLembretesPendentes(banco: Banco, janela: JanelaLembrete, agora: Date): { agendamentoId: number }[] {
  const coluna = janela === '24h' ? COLUNA_DO_LEMBRETE.lembrete_24h : COLUNA_DO_LEMBRETE.lembrete_2h
  const ate = new Date(agora.getTime() + MINUTOS_DA_JANELA[janela] * 60_000)
  return banco
    .prepare<[string, string], { id: number }>(
      `SELECT id FROM agendamentos
        WHERE status = 'confirmado' AND ${coluna} IS NULL AND inicio > ? AND inicio <= ?
        ORDER BY inicio, id`,
    )
    .all(agora.toISOString(), ate.toISOString())
    .map((l) => ({ agendamentoId: l.id }))
}

// ---- Leituras do painel ----

export interface AgendamentoDoDia {
  id: number
  profissionalId: string
  profissionalNome: string
  servicoNome: string
  clienteNome: string
  inicio: string
  status: 'confirmado' | 'cancelado'
}

/** Agendamentos que começam em [de, ate), de todos os profissionais, por horário. */
export function agendamentosNoIntervalo(banco: Banco, de: Date, ate: Date): AgendamentoDoDia[] {
  return banco
    .prepare<
      [string, string],
      {
        id: number
        profissional_id: string
        profissional_nome: string
        servico_nome: string
        cliente_nome: string
        inicio: string
        status: 'confirmado' | 'cancelado'
      }
    >(
      `SELECT a.id, a.profissional_id, p.nome AS profissional_nome, s.nome AS servico_nome,
              a.cliente_nome, a.inicio, a.status
         FROM agendamentos a
         JOIN profissionais p ON p.id = a.profissional_id
         JOIN servicos s ON s.id = a.servico_id
        WHERE a.inicio >= ? AND a.inicio < ?
        ORDER BY p.nome, a.inicio`,
    )
    .all(de.toISOString(), ate.toISOString())
    .map((l) => ({
      id: l.id,
      profissionalId: l.profissional_id,
      profissionalNome: l.profissional_nome,
      servicoNome: l.servico_nome,
      clienteNome: l.cliente_nome,
      inicio: l.inicio,
      status: l.status,
    }))
}

export function ultimasMensagens(banco: Banco, limite: number): MensagemRegistrada[] {
  return banco
    .prepare<[number], LinhaMensagem>('SELECT * FROM mensagens ORDER BY id DESC LIMIT ?')
    .all(limite)
    .map(paraMensagem)
}

export interface EventoPendente {
  id: number
  tipo: string
  agendamentoId: number
  criadoEm: string
  tentativas: number
  ultimoErro: string | null
}

export function eventosPendentes(banco: Banco, limite: number): EventoPendente[] {
  return banco
    .prepare<
      [number],
      { id: number; tipo: string; agendamento_id: number; criado_em: string; tentativas: number; ultimo_erro: string | null }
    >(
      `SELECT id, tipo, agendamento_id, criado_em, tentativas, ultimo_erro
         FROM eventos_saida WHERE entregue_em IS NULL ORDER BY id DESC LIMIT ?`,
    )
    .all(limite)
    .map((l) => ({
      id: l.id,
      tipo: l.tipo,
      agendamentoId: l.agendamento_id,
      criadoEm: l.criado_em,
      tentativas: l.tentativas,
      ultimoErro: l.ultimo_erro,
    }))
}

export interface FalhaRegistrada {
  id: number
  origem: string
  fluxo: string | null
  mensagem: string
  criadoEm: string
}

export function ultimasFalhas(banco: Banco, limite: number): FalhaRegistrada[] {
  return banco
    .prepare<[number], { id: number; origem: string; fluxo: string | null; mensagem: string; criado_em: string }>(
      'SELECT id, origem, fluxo, mensagem, criado_em FROM falhas ORDER BY id DESC LIMIT ?',
    )
    .all(limite)
    .map((l) => ({ id: l.id, origem: l.origem, fluxo: l.fluxo, mensagem: l.mensagem, criadoEm: l.criado_em }))
}
