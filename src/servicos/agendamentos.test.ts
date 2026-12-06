import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { AgendaExterna, Bloqueio } from '../adaptadores/agenda-externa'
import { ErroAgendaExterna } from '../adaptadores/agenda-externa'
import { abrirBanco, type Banco } from '../db/conexao'
import { semear } from '../db/seed'
import { localParaUtc } from '../lib/tempo'
import { cancelar, consultarHorarios, corpoDaFalha, detalhar, reagendar, reservar, type Contexto } from './agendamentos'

// 2026-12-10 é quinta. Ana (agenda-ana-ribeiro): expediente 09:00–18:00, "escova" = 40 min + 10 de folga, 60 min de antecedência.
const DATA = '2026-12-10'
const AGORA = localParaUtc('2026-12-01', '08:00')
const PROF = 'ana-ribeiro'
const SERVICO = 'escova'

const abertos: Banco[] = []
const pastas: string[] = []
afterEach(() => {
  while (abertos.length) abertos.pop()?.close()
  while (pastas.length) rmSync(pastas.pop() ?? '', { recursive: true, force: true })
})

function agendaFixa(bloqueios: Bloqueio[] = []): AgendaExterna {
  return { modo: 'simulado', listarBloqueios: () => Promise.resolve(bloqueios) }
}
function novoCtx(agenda: AgendaExterna = agendaFixa()): Contexto {
  const banco = abrirBanco(':memory:')
  abertos.push(banco)
  semear(banco)
  return { banco, agenda, agora: () => AGORA }
}
function entrada(hora: string, extra: Partial<{ clienteNome: string; clienteTelefone: string }> = {}) {
  return {
    profissionalId: PROF,
    servicoId: SERVICO,
    inicio: localParaUtc(DATA, hora),
    clienteNome: 'Cliente Teste',
    clienteTelefone: '+5511900000001',
    ...extra,
  }
}
function contar(ctx: Contexto, tabela: string, onde = '1=1'): number {
  return ctx.banco.prepare<[], { n: number }>(`SELECT count(*) AS n FROM ${tabela} WHERE ${onde}`).get()?.n ?? -1
}
function horariosLocais(r: Awaited<ReturnType<typeof consultarHorarios>>): string[] {
  if (!r.ok) throw new Error(`consulta falhou: ${r.codigo}`)
  return r.valor.horarios
}

describe('consultarHorarios', () => {
  it('lista a grade do dia como instantes UTC (09:00 local = 12:00Z)', async () => {
    const ctx = novoCtx()
    const horarios = horariosLocais(await consultarHorarios(ctx, { profissionalId: PROF, servicoId: SERVICO, data: DATA }))
    expect(horarios[0]).toBe('2026-12-10T12:00:00.000Z')
    expect(horarios).toContain('2026-12-10T20:15:00.000Z') // 17:15 + 40 = 17:55 cabe até 18:00
    expect(horarios).not.toContain('2026-12-10T20:30:00.000Z')
  })

  it('domingo não tem expediente', async () => {
    const ctx = novoCtx()
    const r = await consultarHorarios(ctx, { profissionalId: PROF, servicoId: SERVICO, data: '2026-12-13' })
    expect(horariosLocais(r)).toEqual([])
  })

  it('profissional ou serviço inexistente é 422; serviço de outro profissional também', async () => {
    const ctx = novoCtx()
    const a = await consultarHorarios(ctx, { profissionalId: 'ninguem', servicoId: SERVICO, data: DATA })
    const b = await consultarHorarios(ctx, { profissionalId: PROF, servicoId: 'barba', data: DATA })
    expect(a).toMatchObject({ ok: false, status: 422, codigo: 'profissional_desconhecido' })
    expect(b).toMatchObject({ ok: false, status: 422, codigo: 'servico_indisponivel' })
  })

  it('bloqueio da agenda externa remove os horários que ele cruza', async () => {
    const bloqueio: Bloqueio = { inicio: localParaUtc(DATA, '10:00'), fim: localParaUtc(DATA, '11:00'), titulo: 'x' }
    const ctx = novoCtx(agendaFixa([bloqueio]))
    const horarios = horariosLocais(await consultarHorarios(ctx, { profissionalId: PROF, servicoId: SERVICO, data: DATA }))
    expect(horarios).toContain('2026-12-10T12:00:00.000Z') // 09:00–09:40 (+10) termina antes de 10:00
    expect(horarios).not.toContain('2026-12-10T13:00:00.000Z') // 10:00 está bloqueado
    expect(horarios).not.toContain('2026-12-10T13:45:00.000Z') // 10:45 ainda cruza o bloqueio até 11:00
    expect(horarios).toContain('2026-12-10T14:00:00.000Z') // 11:00
  })

  it('falha da agenda externa vira 502, fica registrada em falhas e não derruba o app', async () => {
    const agenda: AgendaExterna = {
      modo: 'real',
      listarBloqueios: () => Promise.reject(new ErroAgendaExterna('A freeBusy respondeu HTTP 500', { status: 500 })),
    }
    const ctx = novoCtx(agenda)
    const r = await consultarHorarios(ctx, { profissionalId: PROF, servicoId: SERVICO, data: DATA })
    expect(r).toMatchObject({ ok: false, status: 502, codigo: 'agenda_externa_indisponivel' })
    if (!r.ok) expect(corpoDaFalha(r)).toMatchObject({ status: 'falhou' })
    expect(contar(ctx, 'falhas', "origem = 'agenda'")).toBe(1)
    const linha = ctx.banco.prepare<[], { mensagem: string; detalhe: string }>('SELECT mensagem, detalhe FROM falhas').get()
    expect(linha?.mensagem).toContain('HTTP 500')
    expect(JSON.parse(linha?.detalhe ?? '{}')).toMatchObject({ agendaExternaId: 'agenda-ana-ribeiro', modo: 'real' })
  })
})

describe('reservar', () => {
  it('cria o agendamento com token aleatório e grava o evento criado na mesma transação', async () => {
    const ctx = novoCtx()
    const r = await reservar(ctx, entrada('09:00'))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valor.token.length).toBeGreaterThanOrEqual(32)
    const linha = ctx.banco.prepare<[], { fim: string; status: string }>('SELECT fim, status FROM agendamentos').get()
    expect(linha).toEqual({ fim: '2026-12-10T12:40:00.000Z', status: 'confirmado' })
    const evento = ctx.banco.prepare<[], { tipo: string; agendamento_id: number; payload: string; entregue_em: string | null }>('SELECT * FROM eventos_saida').get()
    expect(evento?.tipo).toBe('agendamento.criado')
    expect(evento?.entregue_em).toBeNull()
    expect(JSON.parse(evento?.payload ?? '{}')).toMatchObject({ tipo: 'agendamento.criado', agendamentoId: evento?.agendamento_id })
  })

  it('tokens de duas reservas são diferentes', async () => {
    const ctx = novoCtx()
    const a = await reservar(ctx, entrada('09:00'))
    const b = await reservar(ctx, entrada('10:00'))
    expect(a.ok && b.ok && a.valor.token !== b.valor.token).toBe(true)
  })

  it('mesmo horário duas vezes: a primeira é 201 e a segunda 409, sem evento da segunda', async () => {
    const ctx = novoCtx()
    expect((await reservar(ctx, entrada('09:00'))).ok).toBe(true)
    const segunda = await reservar(ctx, entrada('09:00', { clienteTelefone: '+5511900000002' }))
    expect(segunda).toMatchObject({ ok: false, status: 409, codigo: 'conflito' })
    expect(contar(ctx, 'agendamentos')).toBe(1)
    expect(contar(ctx, 'eventos_saida')).toBe(1)
  })

  it('reserva concorrente (duas chamadas ao mesmo tempo, mesmo horário): uma 201 e uma 409', async () => {
    const ctx = novoCtx()
    const resultados = await Promise.all([reservar(ctx, entrada('11:00')), reservar(ctx, entrada('11:00', { clienteTelefone: '+5511900000002' }))])
    const status = resultados.map((r) => (r.ok ? 201 : r.status)).sort()
    expect(status).toEqual([201, 409])
    expect(contar(ctx, 'agendamentos', "status = 'confirmado'")).toBe(1)
  })

  it('reserva concorrente com sobreposição parcial (11:00 e 11:15 do mesmo profissional): uma 201 e uma 409', async () => {
    const ctx = novoCtx()
    const resultados = await Promise.all([reservar(ctx, entrada('11:00')), reservar(ctx, entrada('11:15', { clienteTelefone: '+5511900000002' }))])
    expect(resultados.map((r) => (r.ok ? 201 : r.status)).sort()).toEqual([201, 409])
    expect(contar(ctx, 'agendamentos', "status = 'confirmado'")).toBe(1)
    expect(contar(ctx, 'eventos_saida')).toBe(1)
  })

  it('o evento é gravado na mesma transação: se gravar o evento falha, nenhum agendamento fica gravado (e o erro não vira 409)', async () => {
    const ctx = novoCtx()
    ctx.banco.exec(`CREATE TRIGGER evento_quebrado BEFORE INSERT ON eventos_saida BEGIN SELECT RAISE(ABORT, 'falha de teste no evento'); END`)
    await expect(reservar(ctx, entrada('09:00'))).rejects.toThrow(/falha de teste no evento/)
    expect(contar(ctx, 'agendamentos')).toBe(0)
    expect(contar(ctx, 'eventos_saida')).toBe(0)
  })

  it('reserva concorrente por duas conexões ao mesmo arquivo (dois processos): uma 201 e uma 409', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'reserva-'))
    pastas.push(pasta)
    const caminho = join(pasta, 'app.db')
    const a = abrirBanco(caminho)
    const b = abrirBanco(caminho)
    abertos.push(a, b)
    semear(a)
    const ctxA: Contexto = { banco: a, agenda: agendaFixa(), agora: () => AGORA }
    const ctxB: Contexto = { banco: b, agenda: agendaFixa(), agora: () => AGORA }
    const resultados = await Promise.all([reservar(ctxA, entrada('14:00')), reservar(ctxB, entrada('14:00'))])
    expect(resultados.map((r) => (r.ok ? 201 : r.status)).sort()).toEqual([201, 409])
    expect(contar(ctxA, 'agendamentos', "status = 'confirmado'")).toBe(1)
  })

  it('o intervalo do agendamento existente bloqueia um início colado nele (409)', async () => {
    const ctx = novoCtx()
    await reservar(ctx, entrada('09:00')) // 09:00–09:40, folga até 09:50
    expect(await reservar(ctx, entrada('09:30'))).toMatchObject({ ok: false, status: 409 })
    expect(await reservar(ctx, entrada('09:45'))).toMatchObject({ ok: false, status: 409 })
    expect((await reservar(ctx, entrada('10:00'))).ok).toBe(true)
  })

  it('horário bloqueado pela agenda externa é 409', async () => {
    const bloqueio: Bloqueio = { inicio: localParaUtc(DATA, '09:00'), fim: localParaUtc(DATA, '10:00'), titulo: 'x' }
    const ctx = novoCtx(agendaFixa([bloqueio]))
    expect(await reservar(ctx, entrada('09:15'))).toMatchObject({ ok: false, status: 409, codigo: 'conflito' })
  })

  it('fora do expediente, fora da grade, antecedência e dia sem expediente são 422', async () => {
    const ctx = novoCtx()
    expect(await reservar(ctx, entrada('17:30'))).toMatchObject({ ok: false, status: 422, codigo: 'fora_do_expediente' })
    expect(await reservar(ctx, entrada('09:10'))).toMatchObject({ ok: false, status: 422, codigo: 'fora_da_grade' })
    expect(await reservar({ ...ctx, agora: () => localParaUtc(DATA, '08:30') }, entrada('09:00'))).toMatchObject({
      ok: false,
      status: 422,
      codigo: 'antecedencia',
    })
    const domingo = { ...entrada('09:00'), inicio: localParaUtc('2026-12-13', '09:00') }
    expect(await reservar(ctx, domingo)).toMatchObject({ ok: false, status: 422, codigo: 'sem_expediente' })
    expect(contar(ctx, 'agendamentos')).toBe(0)
    expect(contar(ctx, 'eventos_saida')).toBe(0)
  })

  it('serviço que o profissional não atende é 422', async () => {
    const ctx = novoCtx()
    expect(await reservar(ctx, { ...entrada('09:00'), servicoId: 'barba' })).toMatchObject({ ok: false, status: 422 })
  })

  it('falha da agenda externa: 502, nada reservado e falha registrada', async () => {
    const agenda: AgendaExterna = { modo: 'real', listarBloqueios: () => Promise.reject(new Error('sem rede')) }
    const ctx = novoCtx(agenda)
    expect(await reservar(ctx, entrada('09:00'))).toMatchObject({ ok: false, status: 502 })
    expect(contar(ctx, 'agendamentos')).toBe(0)
    expect(contar(ctx, 'falhas', "origem = 'agenda'")).toBe(1)
  })

  it('a barreira do índice único também vira 409 se a checagem for contornada', async () => {
    // Simula uma corrida que passou pela checagem: insere direto o mesmo início e reserva em seguida.
    const ctx = novoCtx()
    ctx.banco
      .prepare(
        `INSERT INTO agendamentos (token, profissional_id, servico_id, cliente_nome, cliente_telefone, inicio, fim, status, criado_em, atualizado_em)
         VALUES (?, ?, ?, 'X', '+5511900000009', ?, ?, 'confirmado', ?, ?)`,
      )
      .run('t'.repeat(32), PROF, SERVICO, '2026-12-10T12:00:00.000Z', '2026-12-10T12:40:00.000Z', AGORA.toISOString(), AGORA.toISOString())
    expect(await reservar(ctx, entrada('09:00'))).toMatchObject({ ok: false, status: 409 })
  })
})

describe('reagendar', () => {
  async function reservado(ctx: Contexto, hora = '09:00'): Promise<string> {
    const r = await reservar(ctx, entrada(hora))
    if (!r.ok) throw new Error(`reserva falhou: ${r.codigo}`)
    return r.valor.token
  }

  it('move o agendamento, zera os lembretes e grava agendamento.reagendado', async () => {
    const ctx = novoCtx()
    const token = await reservado(ctx)
    ctx.banco.prepare("UPDATE agendamentos SET lembrete_24h_em = '2026-12-09T12:00:00.000Z'").run()
    const r = await reagendar(ctx, token, localParaUtc(DATA, '15:00'))
    expect(r).toMatchObject({ ok: true, valor: { inicio: '2026-12-10T18:00:00.000Z', fim: '2026-12-10T18:40:00.000Z', status: 'confirmado' } })
    expect(ctx.banco.prepare<[], { l: string | null }>('SELECT lembrete_24h_em AS l FROM agendamentos').get()?.l).toBeNull()
    expect(contar(ctx, 'eventos_saida', "tipo = 'agendamento.reagendado'")).toBe(1)
    expect(contar(ctx, 'eventos_saida')).toBe(2)
  })

  it('ignora o próprio agendamento: dá para mover 15 min para dentro da própria janela', async () => {
    const ctx = novoCtx()
    const token = await reservado(ctx, '09:00')
    const r = await reagendar(ctx, token, localParaUtc(DATA, '09:15'))
    expect(r.ok).toBe(true)
  })

  it('conflito com outro agendamento é 409 e nada muda', async () => {
    const ctx = novoCtx()
    const token = await reservado(ctx, '09:00')
    await reservado(ctx, '11:00')
    const r = await reagendar(ctx, token, localParaUtc(DATA, '11:00'))
    expect(r).toMatchObject({ ok: false, status: 409 })
    const original = detalhar(ctx, token)
    expect(original.ok && original.valor.inicio).toBe('2026-12-10T12:00:00.000Z')
    expect(contar(ctx, 'eventos_saida', "tipo = 'agendamento.reagendado'")).toBe(0)
  })

  it('horário inválido é 422; token desconhecido é 404; cancelado é 409', async () => {
    const ctx = novoCtx()
    const token = await reservado(ctx)
    expect(await reagendar(ctx, token, localParaUtc(DATA, '20:00'))).toMatchObject({ ok: false, status: 422 })
    expect(await reagendar(ctx, 'nao-existe', localParaUtc(DATA, '10:00'))).toMatchObject({ ok: false, status: 404 })
    cancelar(ctx, token)
    expect(await reagendar(ctx, token, localParaUtc(DATA, '10:00'))).toMatchObject({ ok: false, status: 409, codigo: 'agendamento_cancelado' })
  })
})

describe('reagendar em corrida com cancelar', () => {
  it('o cancelamento que ganha a corrida vira 409 agendamento_cancelado (não 500) e nenhum evento reagendado é gravado', async () => {
    let token = ''
    // A agenda externa cancela o agendamento enquanto o reagendamento espera os bloqueios.
    const agenda: AgendaExterna = {
      modo: 'simulado',
      listarBloqueios: () => {
        cancelar(ctx, token)
        return Promise.resolve([])
      },
    }
    const ctx = novoCtx(agenda)
    const r = await reservar(ctx, entrada('09:00'))
    if (!r.ok) throw new Error('reserva falhou')
    token = r.valor.token
    const resultado = await reagendar(ctx, token, localParaUtc(DATA, '10:00'))
    expect(resultado).toMatchObject({ ok: false, status: 409, codigo: 'agendamento_cancelado' })
    expect(contar(ctx, 'eventos_saida', "tipo = 'agendamento.reagendado'")).toBe(0)
    expect(contar(ctx, 'eventos_saida', "tipo = 'agendamento.cancelado'")).toBe(1)
  })

  it('o evento do reagendamento também é gravado na mesma transação (falha no evento: horário não muda)', async () => {
    const ctx = novoCtx()
    const r = await reservar(ctx, entrada('09:00'))
    if (!r.ok) throw new Error('reserva falhou')
    ctx.banco.exec(`CREATE TRIGGER evento_quebrado BEFORE INSERT ON eventos_saida BEGIN SELECT RAISE(ABORT, 'falha de teste no evento'); END`)
    await expect(reagendar(ctx, r.valor.token, localParaUtc(DATA, '10:00'))).rejects.toThrow(/falha de teste no evento/)
    const depois = detalhar(ctx, r.valor.token)
    expect(depois.ok && depois.valor.inicio).toBe('2026-12-10T12:00:00.000Z')
  })
})

describe('cancelar', () => {
  it('cancela, libera o horário e grava agendamento.cancelado uma única vez (idempotente)', async () => {
    const ctx = novoCtx()
    const r = await reservar(ctx, entrada('09:00'))
    if (!r.ok) throw new Error('reserva falhou')
    const primeira = cancelar(ctx, r.valor.token)
    expect(primeira).toMatchObject({ ok: true, valor: { status: 'cancelado', jaCancelado: false } })
    const segunda = cancelar(ctx, r.valor.token)
    expect(segunda).toMatchObject({ ok: true, valor: { status: 'cancelado', jaCancelado: true } })
    expect(contar(ctx, 'eventos_saida', "tipo = 'agendamento.cancelado'")).toBe(1)
    expect((await reservar(ctx, entrada('09:00'))).ok).toBe(true)
  })

  it('token desconhecido é 404', () => {
    expect(cancelar(novoCtx(), 'nao-existe')).toMatchObject({ ok: false, status: 404 })
  })
})
