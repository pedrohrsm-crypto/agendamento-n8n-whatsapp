// Dados de demonstração da vitrine pública (DEMO_SOMENTE_LEITURA): agendamentos, mensagens (com uma falha),
// um evento pendente e uma falha de exemplo, tudo fictício e com datas relativas a "hoje", para as telas não
// ficarem vazias. Roda depois de `semear` (catálogo) e só em banco novo. Toda escrita confere `changes`.
import { montarMensagem } from '../servicos/mensagens'
import { localParaUtc, utcParaLocal } from '../lib/tempo'
import type { Banco } from './arquivo'
import { inserirAgendamento, marcarCancelado } from './agendamentos'
import { registrarFalha } from './falhas'
import { buscarParaMensagem, inserirMensagem, type TipoMensagem } from './mensagens'

/** Token fixo da reserva de demonstração (fictício; 32+ caracteres): `/reserva/<token>`. */
export const TOKEN_RESERVA_DEMO = 'demo-reserva-ficticia-ana-0000000001'

/** Telefone terminado em 0000: o WhatsApp simulado recusa de propósito (demonstra o registro de falhas). */
const TELEFONE_QUE_FALHA = '+5511900000000'

interface ReservaDemo {
  token: string
  profissionalId: string
  servicoId: string
  clienteNome: string
  clienteTelefone: string
  /** Dias depois de hoje (domingo pulado, exceto hoje) e hora local de início. */
  dia: number
  hora: string
  duracaoMin: number
}

const RESERVAS: ReservaDemo[] = [
  { token: 'demo-reserva-ficticia-bruno-000000002', profissionalId: 'bruno-costa', servicoId: 'corte-masculino', clienteNome: 'Cliente Exemplo Alfa', clienteTelefone: '+5511900000002', dia: 0, hora: '14:00', duracaoMin: 40 },
  { token: 'demo-reserva-ficticia-carla-000000003', profissionalId: 'carla-mendes', servicoId: 'limpeza-de-pele', clienteNome: 'Cliente Exemplo Beta', clienteTelefone: '+5511900000003', dia: 0, hora: '15:30', duracaoMin: 60 },
  { token: TOKEN_RESERVA_DEMO, profissionalId: 'ana-ribeiro', servicoId: 'corte-feminino', clienteNome: 'Cliente Demonstração', clienteTelefone: '+5511900000001', dia: 1, hora: '10:00', duracaoMin: 45 },
  { token: 'demo-reserva-ficticia-diego-000000004', profissionalId: 'diego-alves', servicoId: 'massagem-relaxante', clienteNome: 'Cliente Exemplo Gama', clienteTelefone: TELEFONE_QUE_FALHA, dia: 1, hora: '09:00', duracaoMin: 60 },
  { token: 'demo-reserva-ficticia-ana-00000000005', profissionalId: 'ana-ribeiro', servicoId: 'coloracao', clienteNome: 'Cliente Exemplo Delta', clienteTelefone: '+5511900000005', dia: 2, hora: '11:00', duracaoMin: 120 },
]

function conferir(changes: number, o_que: string): void {
  if (changes !== 1) throw new Error(`Seed de demonstração: ${o_que} afetou ${changes} linhas (esperado 1)`)
}

/** Data local (AAAA-MM-DD) `dias` depois de `base`, pulando domingos (o catálogo só atende de segunda a sábado). */
function dataDaReserva(base: string, dias: number): string {
  const [ano, mes, dia] = base.split('-').map(Number) as [number, number, number]
  const cursor = new Date(Date.UTC(ano, mes - 1, dia))
  for (let andados = 0; andados < dias; ) {
    cursor.setUTCDate(cursor.getUTCDate() + 1)
    if (cursor.getUTCDay() !== 0) andados += 1
  }
  return cursor.toISOString().slice(0, 10)
}

export interface ResultadoSeedDemo {
  agendamentos: number
  mensagens: number
  falhas: number
  eventosPendentes: number
}

/**
 * Grava os dados de demonstração numa transação. O catálogo (`semear`) já precisa existir.
 * `urlApp` é a base dos links dos textos das mensagens (`APP_URL`).
 */
export function semearDemonstracao(banco: Banco, agora: Date, urlApp: string): ResultadoSeedDemo {
  const hoje = utcParaLocal(agora).data
  const minutosAtras = (min: number): Date => new Date(agora.getTime() - min * 60_000)

  return banco.transaction((): ResultadoSeedDemo => {
    const ids = new Map<string, number>()
    for (const r of RESERVAS) {
      const inicio = localParaUtc(dataDaReserva(hoje, r.dia), r.hora)
      const fim = new Date(inicio.getTime() + r.duracaoMin * 60_000)
      ids.set(r.token, inserirAgendamento(banco, { ...r, inicio, fim }, minutosAtras(180)))
    }
    const idDe = (token: string): number => {
      const id = ids.get(token)
      if (id === undefined) throw new Error(`Seed de demonstração: reserva ${token} não criada`)
      return id
    }

    // Uma reserva já cancelada, para o painel mostrar os dois estados.
    const cancelada = RESERVAS[1]
    if (!cancelada) throw new Error('Seed de demonstração: lista de reservas vazia')
    marcarCancelado(banco, idDe(cancelada.token), minutosAtras(60))

    let mensagens = 0
    let falhas = 0
    const registrar = (token: string, tipo: TipoMensagem, minutos: number, falhou: boolean): void => {
      const id = idDe(token)
      const agendamento = buscarParaMensagem(banco, id)
      if (!agendamento) throw new Error(`Seed de demonstração: agendamento ${id} não encontrado`)
      const quando = minutosAtras(minutos)
      const { texto } = montarMensagem(tipo, agendamento, urlApp)
      const erro = 'Falha simulada: telefones terminados em 0000 são recusados de propósito.'
      inserirMensagem(
        banco,
        {
          agendamentoId: id,
          tipo,
          telefone: agendamento.clienteTelefone,
          texto,
          modo: 'simulado',
          status: falhou ? 'falhou' : 'enviada',
          idExterno: falhou ? undefined : `simulado-demo-${id}-${tipo}`,
          erro: falhou ? erro : undefined,
        },
        quando,
      )
      mensagens += 1
      if (falhou) {
        registrarFalha(banco, { origem: 'whatsapp', fluxo: tipo, mensagem: erro, detalhe: { agendamentoId: id, tipo } }, quando)
        falhas += 1
      }
    }
    const [bruno, , ana, diego, delta] = RESERVAS
    if (!bruno || !ana || !diego || !delta || !cancelada) throw new Error('Seed de demonstração: lista de reservas incompleta')
    registrar(bruno.token, 'confirmacao', 150, false)
    registrar(cancelada.token, 'confirmacao', 140, false)
    registrar(cancelada.token, 'cancelamento', 60, false)
    registrar(ana.token, 'confirmacao', 120, false)
    registrar(diego.token, 'confirmacao', 90, true)
    registrar(delta.token, 'confirmacao', 30, false)

    // Outbox: um evento entregue e um pendente (n8n fora do ar, como na vitrine).
    const evento = banco.prepare(
      `INSERT INTO eventos_saida (tipo, agendamento_id, payload, criado_em, entregue_em, tentativas, ultimo_erro)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    const gravarEvento = (tipo: string, token: string, minutos: number, entregue: boolean): void => {
      const agendamentoId = idDe(token)
      const criadoEm = minutosAtras(minutos).toISOString()
      const payload = JSON.stringify({ tipo, agendamentoId, ocorridoEm: criadoEm })
      const r = entregue
        ? evento.run(tipo, agendamentoId, payload, criadoEm, criadoEm, 1, null)
        : evento.run(tipo, agendamentoId, payload, criadoEm, null, 2, 'n8n indisponível: webhook não configurado na demonstração')
      conferir(r.changes, `evento ${tipo}`)
    }
    gravarEvento('agendamento.criado', bruno.token, 150, true)
    gravarEvento('agendamento.criado', delta.token, 30, false)

    return { agendamentos: RESERVAS.length, mensagens, falhas, eventosPendentes: 1 }
  })()
}
