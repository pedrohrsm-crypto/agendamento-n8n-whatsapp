import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AgendaExterna } from '../adaptadores/agenda-externa'
import type { EnviadorWhatsApp, MensagemTemplate } from '../adaptadores/whatsapp'
import { criarWhatsAppSimulado } from '../adaptadores/whatsapp/simulado'
import { abrirBanco, type Banco } from '../db/conexao'
import { listarLembretesPendentes, TIPOS_MENSAGEM } from '../db/mensagens'
import { semear } from '../db/seed'
import { localParaUtc } from '../lib/tempo'
import { cancelar, reagendar, reservar, type Contexto } from './agendamentos'
import { enviarMensagem, montarMensagem, type ContextoMensagens } from './mensagens'

const AGORA = localParaUtc('2026-12-09', '08:00')
const URL_APP = 'http://app.teste'
const abertos: Banco[] = []
afterEach(() => {
  while (abertos.length) abertos.pop()?.close()
})

const agenda: AgendaExterna = { modo: 'simulado', listarBloqueios: () => Promise.resolve([]) }
function novo(enviador: EnviadorWhatsApp = criarWhatsAppSimulado()): { ctx: Contexto; msg: ContextoMensagens } {
  const banco = abrirBanco(':memory:')
  abertos.push(banco)
  semear(banco)
  return { ctx: { banco, agenda, agora: () => AGORA }, msg: { banco, enviador, urlApp: URL_APP, agora: () => AGORA } }
}
async function reservarEm(ctx: Contexto, hora: string, telefone = '+5511900000001'): Promise<string> {
  const r = await reservar(ctx, {
    profissionalId: 'ana-ribeiro',
    servicoId: 'escova',
    inicio: localParaUtc('2026-12-10', hora),
    clienteNome: 'Cliente Teste',
    clienteTelefone: telefone,
  })
  if (!r.ok) throw new Error(`reserva falhou: ${r.codigo}`)
  return r.valor.token
}
function contar(ctx: Contexto, tabela: string, onde = '1=1'): number {
  return ctx.banco.prepare<[], { n: number }>(`SELECT count(*) AS n FROM ${tabela} WHERE ${onde}`).get()?.n ?? -1
}
function enviadorContado(): EnviadorWhatsApp & { chamadas: MensagemTemplate[] } {
  const chamadas: MensagemTemplate[] = []
  return {
    modo: 'simulado',
    chamadas,
    enviar(m) {
      chamadas.push(m)
      return Promise.resolve({ idExterno: `id-${chamadas.length}` })
    },
  }
}

describe('textos das 5 mensagens', () => {
  const base = {
    id: 1,
    token: 'T'.repeat(43),
    clienteNome: 'Cliente Teste',
    clienteTelefone: '+5511900000001',
    inicio: '2026-12-10T12:00:00.000Z',
    status: 'confirmado' as const,
    profissionalNome: 'Ana Ribeiro',
    servicoNome: 'Escova',
  }

  it('todas trazem a data por extenso e a hora em pt-BR (fuso de São Paulo) e o serviço com o profissional', () => {
    for (const tipo of TIPOS_MENSAGEM) {
      const { texto } = montarMensagem(tipo, base, URL_APP)
      expect(texto, tipo).toContain('quinta-feira, 10 de dezembro de 2026')
      expect(texto, tipo).toContain('09:00')
      expect(texto, tipo).toContain('Escova com Ana Ribeiro')
      expect(texto, tipo).toContain('Cliente Teste')
    }
  })

  it('o link da reserva é APP_URL/reserva/[token] em todas, menos o cancelamento (que aponta para o site)', () => {
    for (const tipo of TIPOS_MENSAGEM.filter((t) => t !== 'cancelamento')) {
      expect(montarMensagem(tipo, base, URL_APP).texto, tipo).toContain(`${URL_APP}/reserva/${base.token}`)
    }
    expect(montarMensagem('cancelamento', base, URL_APP).texto).toContain('foi cancelado')
  })

  it('cada tipo tem um template próprio e os 6 parâmetros na ordem; os textos são todos diferentes', () => {
    const montadas = TIPOS_MENSAGEM.map((t) => montarMensagem(t, base, URL_APP))
    expect(new Set(montadas.map((m) => m.template)).size).toBe(5)
    expect(new Set(montadas.map((m) => m.texto)).size).toBe(5)
    expect(montadas[0]?.parametros).toEqual(['Cliente Teste', 'Escova', 'Ana Ribeiro', 'quinta-feira, 10 de dezembro de 2026', '09:00', `${URL_APP}/reserva/${base.token}`])
  })
})

describe('enviarMensagem (simulado)', () => {
  it('grava em mensagens com modo simulado e status enviada, com o texto montado e o telefone', async () => {
    const { ctx, msg } = novo()
    await reservarEm(ctx, '09:00')
    const r = await enviarMensagem(msg, { agendamentoId: 1, tipo: 'confirmacao' })
    expect(r).toMatchObject({ ok: true, status: 'enviada' })
    const linha = ctx.banco.prepare<[], Record<string, string | null>>('SELECT * FROM mensagens').get()
    expect(linha).toMatchObject({ tipo: 'confirmacao', telefone: '+5511900000001', modo: 'simulado', status: 'enviada', erro: null, criado_em: AGORA.toISOString() })
    expect(linha?.texto).toContain('está confirmado')
    expect(linha?.id_externo).toMatch(/^simulado-/)
  })

  it('confirmação repetida devolve ja_enviada com o mesmo id e não envia nem grava de novo', async () => {
    const enviador = enviadorContado()
    const { ctx, msg } = novo(enviador)
    await reservarEm(ctx, '09:00')
    const a = await enviarMensagem(msg, { agendamentoId: 1, tipo: 'confirmacao' })
    const b = await enviarMensagem(msg, { agendamentoId: 1, tipo: 'confirmacao' })
    expect(a).toMatchObject({ ok: true, status: 'enviada', idExterno: 'id-1' })
    expect(b).toMatchObject({ ok: true, status: 'ja_enviada', idExterno: 'id-1' })
    expect(enviador.chamadas).toHaveLength(1)
    expect(contar(ctx, 'mensagens')).toBe(1)
  })

  it('lembrete: marca lembrete_24h_em; repetido é ja_enviada e não envia de novo; o de 2 h é independente', async () => {
    const enviador = enviadorContado()
    const { ctx, msg } = novo(enviador)
    await reservarEm(ctx, '09:00')
    expect(await enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_24h' })).toMatchObject({ status: 'enviada' })
    expect(ctx.banco.prepare<[], { l: string | null }>('SELECT lembrete_24h_em AS l FROM agendamentos').get()?.l).toBe(AGORA.toISOString())
    expect(await enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_24h' })).toMatchObject({ status: 'ja_enviada', idExterno: 'id-1' })
    expect(enviador.chamadas).toHaveLength(1)
    expect(await enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_2h' })).toMatchObject({ status: 'enviada' })
    expect(ctx.banco.prepare<[], { l: string | null }>('SELECT lembrete_2h_em AS l FROM agendamentos').get()?.l).toBe(AGORA.toISOString())
    expect(enviador.chamadas).toHaveLength(2)
  })

  it('dois lembretes iguais ao mesmo tempo: só um é enviado', async () => {
    const enviador = enviadorContado()
    const { ctx, msg } = novo(enviador)
    await reservarEm(ctx, '09:00')
    const r = await Promise.all([enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_2h' }), enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_2h' })])
    expect(r.map((x) => (x.ok ? x.status : x.status)).sort()).toEqual(['enviada', 'ja_enviada'])
    expect(enviador.chamadas).toHaveLength(1)
  })

  it('reagendar zera a marca: o lembrete da nova data sai, mesmo havendo um enviado antes', async () => {
    const enviador = enviadorContado()
    const { ctx, msg } = novo(enviador)
    const token = await reservarEm(ctx, '09:00')
    await enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_24h' })
    await reagendar(ctx, token, localParaUtc('2026-12-10', '10:00'))
    const r = await enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_24h' })
    expect(r).toMatchObject({ ok: true, status: 'enviada', idExterno: 'id-2' })
    expect(enviador.chamadas).toHaveLength(2)
  })

  it('reagendamento pode ser enviado mais de uma vez (cada mudança é uma mensagem)', async () => {
    const enviador = enviadorContado()
    const { ctx, msg } = novo(enviador)
    await reservarEm(ctx, '09:00')
    await enviarMensagem(msg, { agendamentoId: 1, tipo: 'reagendamento' })
    await enviarMensagem(msg, { agendamentoId: 1, tipo: 'reagendamento' })
    expect(enviador.chamadas).toHaveLength(2)
  })

  it('telefone terminado em 0000 falha: 502, mensagem falhou, falha registrada (origem whatsapp) e lembrete liberado', async () => {
    const { ctx, msg } = novo()
    await reservarEm(ctx, '09:00', '+5511900000000')
    const r = await enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_24h' })
    expect(r).toMatchObject({ ok: false, status: 502, codigo: 'whatsapp_falhou' })
    expect(ctx.banco.prepare<[], Record<string, string | null>>('SELECT * FROM mensagens').get()).toMatchObject({ status: 'falhou', modo: 'simulado', id_externo: null })
    expect(contar(ctx, 'mensagens', "erro LIKE '%0000%'")).toBe(1)
    const falha = ctx.banco.prepare<[], { origem: string; fluxo: string; detalhe: string }>('SELECT origem, fluxo, detalhe FROM falhas').get()
    expect(falha).toMatchObject({ origem: 'whatsapp', fluxo: 'lembrete_24h' })
    expect(falha?.detalhe).not.toContain('+55')
    expect(ctx.banco.prepare<[], { l: string | null }>('SELECT lembrete_24h_em AS l FROM agendamentos').get()?.l).toBeNull()
    // a tentativa seguinte tenta de novo (não vira ja_enviada)
    expect(await enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_24h' })).toMatchObject({ ok: false, status: 502 })
    expect(contar(ctx, 'mensagens', "status = 'falhou'")).toBe(2)
  })

  it('agendamento inexistente é 404; tipo incompatível com o estado é 409', async () => {
    const { ctx, msg } = novo()
    const token = await reservarEm(ctx, '09:00')
    expect(await enviarMensagem(msg, { agendamentoId: 99, tipo: 'confirmacao' })).toMatchObject({ ok: false, status: 404 })
    expect(await enviarMensagem(msg, { agendamentoId: 1, tipo: 'cancelamento' })).toMatchObject({ ok: false, status: 409, codigo: 'agendamento_ativo' })
    cancelar(ctx, token)
    expect(await enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_2h' })).toMatchObject({ ok: false, status: 409, codigo: 'agendamento_cancelado' })
    expect(await enviarMensagem(msg, { agendamentoId: 1, tipo: 'cancelamento' })).toMatchObject({ ok: true, status: 'enviada' })
    expect(contar(ctx, 'mensagens', "status = 'enviada'")).toBe(1)
  })

  it('erro inesperado do adaptador (não ErroWhatsApp) também é 502 com registro, nunca descartado', async () => {
    const quebrado: EnviadorWhatsApp = { modo: 'real', enviar: () => Promise.reject(new TypeError('falha bruta')) }
    const { ctx, msg } = novo(quebrado)
    await reservarEm(ctx, '09:00')
    expect(await enviarMensagem(msg, { agendamentoId: 1, tipo: 'confirmacao' })).toMatchObject({ ok: false, status: 502 })
    expect(contar(ctx, 'mensagens', "status = 'falhou' AND modo = 'real'")).toBe(1)
    expect(contar(ctx, 'falhas', "origem = 'whatsapp'")).toBe(1)
    vi.restoreAllMocks()
  })
})

describe('listarLembretesPendentes', () => {
  it('traz confirmados que começam entre agora e agora + janela e ainda sem o lembrete daquela janela', async () => {
    const { ctx, msg } = novo()
    // AGORA = 09/12 08:00 local. 09:00 do dia 10 = daqui a 25 h; 08:30 e 09:15 do dia 10 mais 24 h e 25 h15.
    await reservarEm(ctx, '09:00') // 1: 25 h → fora das duas janelas
    const ids = { dentro24: 0, dentro2: 0 }
    // reservas próximas de agora, direto no banco (a regra de antecedência impede reservar tão perto)
    const inserir = ctx.banco.prepare(
      `INSERT INTO agendamentos (token, profissional_id, servico_id, cliente_nome, cliente_telefone, inicio, fim, status, criado_em, atualizado_em)
       VALUES (?, 'bruno-costa', 'barba', 'Cliente', '+5511900000002', ?, ?, ?, ?, ?)`,
    )
    const iso = (h: number) => new Date(AGORA.getTime() + h * 3600_000).toISOString()
    ids.dentro24 = Number(inserir.run('a'.repeat(32), iso(20), iso(20.5), 'confirmado', iso(0), iso(0)).lastInsertRowid)
    ids.dentro2 = Number(inserir.run('b'.repeat(32), iso(1), iso(1.5), 'confirmado', iso(0), iso(0)).lastInsertRowid)
    inserir.run('c'.repeat(32), iso(1.2), iso(1.7), 'cancelado', iso(0), iso(0))
    inserir.run('d'.repeat(32), iso(-1), iso(-0.5), 'confirmado', iso(0), iso(0))

    expect(listarLembretesPendentes(ctx.banco, '24h', AGORA)).toEqual([{ agendamentoId: ids.dentro2 }, { agendamentoId: ids.dentro24 }]) // por horário de início
    expect(listarLembretesPendentes(ctx.banco, '2h', AGORA)).toEqual([{ agendamentoId: ids.dentro2 }])

    // depois de enviado, some da lista daquela janela, mas continua na outra
    await enviarMensagem(msg, { agendamentoId: ids.dentro2, tipo: 'lembrete_2h' })
    expect(listarLembretesPendentes(ctx.banco, '2h', AGORA)).toEqual([])
    expect(listarLembretesPendentes(ctx.banco, '24h', AGORA)).toContainEqual({ agendamentoId: ids.dentro2 })
  })
})

describe('erro ao gravar depois de um envio bem-sucedido', () => {
  function quebrarGravacaoDeMensagens(banco: Banco): void {
    banco.exec(`CREATE TRIGGER falha_de_gravacao BEFORE INSERT ON mensagens WHEN NEW.status = 'enviada' BEGIN SELECT RAISE(ABORT, 'disco cheio'); END`)
  }

  it('sobe como erro do app: não vira 502 de WhatsApp, não registra falha de whatsapp e não libera o lembrete', async () => {
    const enviador = enviadorContado()
    const { ctx, msg } = novo(enviador)
    await reservarEm(ctx, '09:00')
    quebrarGravacaoDeMensagens(msg.banco)

    await expect(enviarMensagem(msg, { agendamentoId: 1, tipo: 'lembrete_24h' })).rejects.toThrow('disco cheio')

    expect(enviador.chamadas).toHaveLength(1) // a mensagem saiu de verdade
    expect(contar(ctx, 'falhas', "origem = 'whatsapp'")).toBe(0)
    // lembrete continua reservado: liberar faria o n8n reenviar uma mensagem que já saiu
    expect(ctx.banco.prepare<[], { l: string | null }>('SELECT lembrete_24h_em AS l FROM agendamentos').get()?.l).not.toBeNull()
  })

  it('mensagem única (confirmação) também sobe como erro, sem 502', async () => {
    const { ctx, msg } = novo(enviadorContado())
    await reservarEm(ctx, '09:00')
    quebrarGravacaoDeMensagens(msg.banco)
    await expect(enviarMensagem(msg, { agendamentoId: 1, tipo: 'confirmacao' })).rejects.toThrow('disco cheio')
    expect(contar(ctx, 'falhas', "origem = 'whatsapp'")).toBe(0)
  })
})
