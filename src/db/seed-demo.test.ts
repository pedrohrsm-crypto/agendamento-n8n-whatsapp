import { afterEach, describe, expect, it } from 'vitest'
import type { Banco } from './arquivo'
import { buscarPorToken } from './agendamentos'
import { abrirBanco } from './conexao'
import { ultimasFalhas, ultimasMensagens, eventosPendentes } from './mensagens'
import { semear } from './seed'
import { semearDemonstracao, TOKEN_RESERVA_DEMO } from './seed-demo'
import { utcParaLocal } from '../lib/tempo'

const abertos: Banco[] = []
afterEach(() => {
  while (abertos.length) abertos.pop()?.close()
})

function comDemo(agora: Date): Banco {
  const banco = abrirBanco(':memory:')
  abertos.push(banco)
  semear(banco)
  semearDemonstracao(banco, agora, 'http://app.teste')
  return banco
}

const SEGUNDA = new Date('2026-12-07T15:00:00Z')

describe('semearDemonstracao', () => {
  it('cria agendamentos, mensagens com uma falha, um evento pendente e a falha de exemplo', () => {
    const banco = comDemo(SEGUNDA)
    expect(banco.prepare<[], { n: number }>('SELECT count(*) AS n FROM agendamentos').get()?.n).toBe(5)
    const mensagens = ultimasMensagens(banco, 50)
    expect(mensagens).toHaveLength(6)
    expect(mensagens.filter((m) => m.status === 'falhou')).toHaveLength(1)
    expect(eventosPendentes(banco, 50)).toHaveLength(1)
    const falhas = ultimasFalhas(banco, 50)
    expect(falhas).toHaveLength(1)
    expect(falhas[0]).toMatchObject({ origem: 'whatsapp', fluxo: 'confirmacao' })
  })

  it('a reserva de demonstração existe, confirmada e no futuro, com token de 32+ caracteres', () => {
    expect(TOKEN_RESERVA_DEMO.length).toBeGreaterThanOrEqual(32)
    const banco = comDemo(SEGUNDA)
    const r = buscarPorToken(banco, TOKEN_RESERVA_DEMO)
    expect(r).toMatchObject({ status: 'confirmado', profissionalId: 'ana-ribeiro', servicoId: 'corte-feminino' })
    expect(new Date(r?.inicio ?? 0).getTime()).toBeGreaterThan(SEGUNDA.getTime())
  })

  it('as datas seguem "hoje": mudar o dia muda os agendamentos, e nenhum cai no domingo (exceto hoje)', () => {
    const a = comDemo(SEGUNDA)
    const sexta = new Date('2026-12-11T15:00:00Z')
    const b = comDemo(sexta)
    const inicios = (banco: Banco) => banco.prepare<[], { inicio: string }>('SELECT inicio FROM agendamentos ORDER BY id').all().map((l) => l.inicio)
    expect(inicios(a)).not.toEqual(inicios(b))
    // De sexta, "amanhã" pula o domingo e cai na segunda.
    const demoDaSexta = buscarPorToken(b, TOKEN_RESERVA_DEMO)
    expect(utcParaLocal(demoDaSexta?.inicio ?? '').data).toBe('2026-12-12')
    for (const banco of [a, b]) {
      for (const inicio of inicios(banco)) {
        const dia = utcParaLocal(inicio)
        const hoje = utcParaLocal(banco === a ? SEGUNDA : sexta).data
        if (dia.data !== hoje) expect(dia.diaSemana).not.toBe(0)
      }
    }
  })

  it('só dados fictícios: telefones fictícios e nenhum nome de cliente real', () => {
    const banco = comDemo(SEGUNDA)
    const linhas = banco.prepare<[], { cliente_nome: string; cliente_telefone: string }>('SELECT cliente_nome, cliente_telefone FROM agendamentos').all()
    for (const l of linhas) {
      expect(l.cliente_telefone).toMatch(/^\+551190000000\d$/)
      expect(l.cliente_nome).toMatch(/^Cliente /)
    }
  })

  it('a mensagem com falha é do telefone que o WhatsApp simulado recusa (final 0000)', () => {
    const banco = comDemo(SEGUNDA)
    const falhou = ultimasMensagens(banco, 50).find((m) => m.status === 'falhou')
    expect(falhou?.telefone.endsWith('0000')).toBe(true)
    expect(falhou?.erro).toContain('0000')
  })
})
