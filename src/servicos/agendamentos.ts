// Casos de uso da API pública: consultar horários, reservar, reagendar, cancelar.
// Nenhuma regra de horário mora aqui: o cálculo é de `src/dominio/horarios.ts`.
import { randomBytes } from 'node:crypto'
import { ErroAgendaExterna, obterAgendaExterna, type AgendaExterna, type Bloqueio } from '../adaptadores/agenda-externa'
import type { Banco } from '../db/arquivo'
import { obterBanco } from '../db/conexao'
import {
  atualizarHorario,
  buscarPorToken,
  gravarEvento,
  inserirAgendamento,
  marcarCancelado,
  ocupacoesConfirmadas,
  type Agendamento,
} from '../db/agendamentos'
import { buscarProfissional, buscarServicoDoProfissional, expedienteDoDia, type ServicoCompleto } from '../db/catalogo'
import { registrarFalha } from '../db/falhas'
import {
  avaliarInicio,
  calcularHorariosLivres,
  ocupacaoDeBloqueio,
  type MotivoIndisponivel,
  type Ocupacao,
} from '../dominio/horarios'
import type { Erros, NovoAgendamento } from '../dominio/validacao'
import { janelaDoDiaLocal, utcParaLocal } from '../lib/tempo'
import { dispararDespacho } from './eventos'

export interface Contexto {
  banco: Banco
  agenda: AgendaExterna
  /** Relógio injetável (testes). */
  agora?: () => Date
}

export type Falha = {
  ok: false
  status: 404 | 409 | 422 | 502
  codigo: string
  mensagem: string
  erros?: Erros
}
export type Resultado<T> = { ok: true; valor: T } | Falha

/** Contexto do processo: banco do app e agenda externa configurada (simulada por padrão). */
export function contextoDoApp(): Contexto {
  return { banco: obterBanco(), agenda: obterAgendaExterna() }
}

/** Corpo JSON de uma falha. A 502 leva `status: "falhou"`, como nas demais integrações. */
export function corpoDaFalha(f: Falha): Record<string, unknown> {
  return {
    ...(f.status === 502 ? { status: 'falhou' } : {}),
    erro: f.codigo,
    mensagem: f.mensagem,
    ...(f.erros ? { erros: f.erros } : {}),
  }
}

function agoraDe(ctx: Contexto): Date {
  return (ctx.agora ?? (() => new Date()))()
}

function falha(status: Falha['status'], codigo: string, mensagem: string, erros?: Erros): Falha {
  return erros ? { ok: false, status, codigo, mensagem, erros } : { ok: false, status, codigo, mensagem }
}

const MENSAGEM_MOTIVO: Record<MotivoIndisponivel, string> = {
  sem_expediente: 'O profissional não atende nesse dia.',
  fora_da_grade: 'O horário não está na grade de 15 minutos do expediente.',
  fora_do_expediente: 'O atendimento não cabe no expediente.',
  antecedencia: 'O horário não respeita a antecedência mínima do serviço.',
  conflito: 'Esse horário acabou de ser ocupado. Escolha outro.',
}

function falhaDoMotivo(motivo: MotivoIndisponivel): Falha {
  return falha(motivo === 'conflito' ? 409 : 422, motivo === 'conflito' ? 'conflito' : motivo, MENSAGEM_MOTIVO[motivo])
}

/** Busca os bloqueios na agenda externa. Falha de integração é registrada em `falhas` e devolvida como 502. */
async function bloqueiosDoDia(ctx: Contexto, agendaExternaId: string, data: string): Promise<Resultado<Bloqueio[]>> {
  const { de, ate } = janelaDoDiaLocal(data)
  try {
    return { ok: true, valor: await ctx.agenda.listarBloqueios(agendaExternaId, de, ate) }
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro)
    registrarFalha(
      ctx.banco,
      {
        origem: 'agenda',
        fluxo: 'bloqueios',
        mensagem,
        detalhe: {
          agendaExternaId,
          data,
          modo: ctx.agenda.modo,
          detalhe: erro instanceof ErroAgendaExterna ? erro.detalhe : undefined,
        },
      },
      agoraDe(ctx),
    )
    return falha(502, 'agenda_externa_indisponivel', `Não foi possível consultar a agenda externa: ${mensagem}`)
  }
}

function paraOcupacoes(bloqueios: Bloqueio[]): Ocupacao[] {
  return bloqueios.map((b) => ocupacaoDeBloqueio(b.inicio, b.fim))
}

function servicoOuFalha(ctx: Contexto, profissionalId: string, servicoId: string): Resultado<ServicoCompleto> {
  if (!buscarProfissional(ctx.banco, profissionalId)) {
    return falha(422, 'profissional_desconhecido', 'Profissional não encontrado.', { profissionalId: 'Profissional não encontrado.' })
  }
  const servico = buscarServicoDoProfissional(ctx.banco, profissionalId, servicoId)
  if (!servico) {
    return falha(422, 'servico_indisponivel', 'O profissional não atende esse serviço.', { servicoId: 'O profissional não atende esse serviço.' })
  }
  return { ok: true, valor: servico }
}

export interface ConsultaHorarios {
  profissionalId: string
  servicoId: string
  /** AAAA-MM-DD local, já validada. */
  data: string
}

export async function consultarHorarios(ctx: Contexto, consulta: ConsultaHorarios): Promise<Resultado<{ data: string; horarios: string[] }>> {
  const servico = servicoOuFalha(ctx, consulta.profissionalId, consulta.servicoId)
  if (!servico.ok) return servico
  const profissional = buscarProfissional(ctx.banco, consulta.profissionalId)
  if (!profissional) return falha(422, 'profissional_desconhecido', 'Profissional não encontrado.')

  const { de, ate } = janelaDoDiaLocal(consulta.data)
  const expediente = expedienteDoDia(ctx.banco, profissional.id, utcParaLocal(de).diaSemana)
  if (!expediente) return { ok: true, valor: { data: consulta.data, horarios: [] } }

  const bloqueios = await bloqueiosDoDia(ctx, profissional.agendaExternaId, consulta.data)
  if (!bloqueios.ok) return bloqueios

  const ocupacoes = [...ocupacoesConfirmadas(ctx.banco, profissional.id, de, ate), ...paraOcupacoes(bloqueios.valor)]
  const livres = calcularHorariosLivres({ data: consulta.data, expediente, servico: servico.valor, ocupacoes, agora: agoraDe(ctx) })
  return { ok: true, valor: { data: consulta.data, horarios: livres.map((d) => d.toISOString()) } }
}

function novoToken(): string {
  return randomBytes(32).toString('base64url')
}

function ehConflitoDeUnicidade(erro: unknown): boolean {
  return typeof erro === 'object' && erro !== null && 'code' in erro && String((erro as { code: unknown }).code) === 'SQLITE_CONSTRAINT_UNIQUE'
}

export async function reservar(ctx: Contexto, entrada: NovoAgendamento): Promise<Resultado<{ token: string }>> {
  const servico = servicoOuFalha(ctx, entrada.profissionalId, entrada.servicoId)
  if (!servico.ok) return servico
  const profissional = buscarProfissional(ctx.banco, entrada.profissionalId)
  if (!profissional) return falha(422, 'profissional_desconhecido', 'Profissional não encontrado.')

  const dia = utcParaLocal(entrada.inicio)
  const bloqueios = await bloqueiosDoDia(ctx, profissional.agendaExternaId, dia.data)
  if (!bloqueios.ok) return bloqueios

  const { de, ate } = janelaDoDiaLocal(dia.data)
  const expediente = expedienteDoDia(ctx.banco, profissional.id, dia.diaSemana)
  const fim = new Date(entrada.inicio.getTime() + servico.valor.duracaoMin * 60_000)
  const token = novoToken()

  // IMMEDIATE: a leitura de conflito e a escrita acontecem sob o mesmo bloqueio de escrita do SQLite.
  try {
    const resultado = ctx.banco
      .transaction((): Resultado<{ token: string }> => {
        const agora = agoraDe(ctx)
        const ocupacoes = [...ocupacoesConfirmadas(ctx.banco, profissional.id, de, ate), ...paraOcupacoes(bloqueios.valor)]
        const veredito = avaliarInicio(entrada.inicio, { expediente, servico: servico.valor, ocupacoes, agora })
        if (!veredito.livre) return falhaDoMotivo(veredito.motivo)

        const id = inserirAgendamento(
          ctx.banco,
          {
            token,
            profissionalId: profissional.id,
            servicoId: servico.valor.id,
            clienteNome: entrada.clienteNome,
            clienteTelefone: entrada.clienteTelefone,
            inicio: entrada.inicio,
            fim,
          },
          agora,
        )
        gravarEvento(ctx.banco, 'agendamento.criado', id, agora)
        return { ok: true, valor: { token } }
      })
      .immediate()
    if (resultado.ok) dispararDespacho(ctx.banco)
    return resultado
  } catch (erro) {
    // O índice único (profissional, início) é a última barreira contra reserva dupla.
    if (ehConflitoDeUnicidade(erro)) return falhaDoMotivo('conflito')
    throw erro
  }
}

export interface DetalheAgendamento {
  token: string
  profissionalId: string
  servicoId: string
  clienteNome: string
  inicio: string
  fim: string
  status: Agendamento['status']
}

function paraDetalhe(a: Agendamento): DetalheAgendamento {
  return {
    token: a.token,
    profissionalId: a.profissionalId,
    servicoId: a.servicoId,
    clienteNome: a.clienteNome,
    inicio: a.inicio,
    fim: a.fim,
    status: a.status,
  }
}

const NAO_ENCONTRADO = (): Falha => falha(404, 'nao_encontrado', 'Agendamento não encontrado.')

export function detalhar(ctx: Contexto, token: string): Resultado<DetalheAgendamento> {
  const a = buscarPorToken(ctx.banco, token)
  return a ? { ok: true, valor: paraDetalhe(a) } : NAO_ENCONTRADO()
}

export async function reagendar(ctx: Contexto, token: string, inicio: Date): Promise<Resultado<DetalheAgendamento>> {
  const atual = buscarPorToken(ctx.banco, token)
  if (!atual) return NAO_ENCONTRADO()
  if (atual.status === 'cancelado') {
    return falha(409, 'agendamento_cancelado', 'Esse agendamento foi cancelado e não pode ser reagendado.')
  }
  const profissional = buscarProfissional(ctx.banco, atual.profissionalId)
  const servico = buscarServicoDoProfissional(ctx.banco, atual.profissionalId, atual.servicoId)
  if (!profissional || !servico) {
    return falha(422, 'servico_indisponivel', 'O profissional não atende mais esse serviço.')
  }

  const dia = utcParaLocal(inicio)
  const bloqueios = await bloqueiosDoDia(ctx, profissional.agendaExternaId, dia.data)
  if (!bloqueios.ok) return bloqueios

  const { de, ate } = janelaDoDiaLocal(dia.data)
  const expediente = expedienteDoDia(ctx.banco, profissional.id, dia.diaSemana)
  const fim = new Date(inicio.getTime() + servico.duracaoMin * 60_000)

  try {
    const resultado = ctx.banco
      .transaction((): Resultado<DetalheAgendamento> => {
        // Relê dentro da transação: um cancelamento que ganhou a corrida vira 409, não 500.
        const corrente = buscarPorToken(ctx.banco, token)
        if (!corrente) return NAO_ENCONTRADO()
        if (corrente.status === 'cancelado') {
          return falha(409, 'agendamento_cancelado', 'Esse agendamento foi cancelado e não pode ser reagendado.')
        }
        const agora = agoraDe(ctx)
        // O próprio agendamento não conta como ocupação: dá para mover 15 min dentro da própria janela.
        const ocupacoes = [...ocupacoesConfirmadas(ctx.banco, profissional.id, de, ate, atual.id), ...paraOcupacoes(bloqueios.valor)]
        const veredito = avaliarInicio(inicio, { expediente, servico, ocupacoes, agora })
        if (!veredito.livre) return falhaDoMotivo(veredito.motivo)

        atualizarHorario(ctx.banco, atual.id, inicio, fim, agora)
        gravarEvento(ctx.banco, 'agendamento.reagendado', atual.id, agora)
        const depois = buscarPorToken(ctx.banco, token)
        if (!depois) throw new Error(`Agendamento ${atual.id} sumiu durante o reagendamento`)
        return { ok: true, valor: paraDetalhe(depois) }
      })
      .immediate()
    if (resultado.ok) dispararDespacho(ctx.banco)
    return resultado
  } catch (erro) {
    if (ehConflitoDeUnicidade(erro)) return falhaDoMotivo('conflito')
    throw erro
  }
}

/** Idempotente: cancelar de novo devolve ok sem gravar nada nem emitir evento. */
export function cancelar(ctx: Contexto, token: string): Resultado<DetalheAgendamento & { jaCancelado: boolean }> {
  const atual = buscarPorToken(ctx.banco, token)
  if (!atual) return NAO_ENCONTRADO()
  if (atual.status === 'cancelado') return { ok: true, valor: { ...paraDetalhe(atual), jaCancelado: true } }

  const resultado = ctx.banco
    .transaction((): Resultado<DetalheAgendamento & { jaCancelado: boolean }> => {
      const dentro = buscarPorToken(ctx.banco, token)
      if (!dentro) return NAO_ENCONTRADO()
      if (dentro.status === 'cancelado') return { ok: true, valor: { ...paraDetalhe(dentro), jaCancelado: true } }
      const agora = agoraDe(ctx)
      marcarCancelado(ctx.banco, dentro.id, agora)
      gravarEvento(ctx.banco, 'agendamento.cancelado', dentro.id, agora)
      const depois = buscarPorToken(ctx.banco, token)
      if (!depois) throw new Error(`Agendamento ${dentro.id} sumiu durante o cancelamento`)
      return { ok: true, valor: { ...paraDetalhe(depois), jaCancelado: false } }
    })
    .immediate()
  if (resultado.ok && !resultado.valor.jaCancelado) dispararDespacho(ctx.banco)
  return resultado
}
