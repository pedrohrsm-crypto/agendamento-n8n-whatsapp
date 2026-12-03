// Seed de demonstração: só dados fictícios. Idempotente (upsert por chave).
import { pathToFileURL } from 'node:url'
import { abrirArquivo, type Banco } from './arquivo'
import { migrar } from './migrar'
import { obterConfig } from '../lib/config'

interface ProfissionalSeed {
  id: string
  nome: string
  especialidade: string
  servicos: string[]
  /** Expediente por dia da semana (0 = domingo): [início, fim] em hora local. */
  expediente: Partial<Record<number, [string, string]>>
}

interface ServicoSeed {
  id: string
  nome: string
  duracaoMin: number
  intervaloMin: number
  antecedenciaMin: number
}

const SERVICOS: ServicoSeed[] = [
  { id: 'corte-feminino', nome: 'Corte feminino', duracaoMin: 45, intervaloMin: 15, antecedenciaMin: 120 },
  { id: 'coloracao', nome: 'Coloração', duracaoMin: 120, intervaloMin: 15, antecedenciaMin: 1440 },
  { id: 'escova', nome: 'Escova', duracaoMin: 40, intervaloMin: 10, antecedenciaMin: 60 },
  { id: 'corte-masculino', nome: 'Corte masculino', duracaoMin: 40, intervaloMin: 10, antecedenciaMin: 60 },
  { id: 'barba', nome: 'Barba', duracaoMin: 30, intervaloMin: 10, antecedenciaMin: 60 },
  { id: 'limpeza-de-pele', nome: 'Limpeza de pele', duracaoMin: 60, intervaloMin: 15, antecedenciaMin: 240 },
  { id: 'design-de-sobrancelha', nome: 'Design de sobrancelha', duracaoMin: 30, intervaloMin: 10, antecedenciaMin: 120 },
  { id: 'massagem-relaxante', nome: 'Massagem relaxante', duracaoMin: 60, intervaloMin: 15, antecedenciaMin: 240 },
  { id: 'massagem-esportiva', nome: 'Massagem esportiva', duracaoMin: 45, intervaloMin: 15, antecedenciaMin: 240 },
  { id: 'drenagem-linfatica', nome: 'Drenagem linfática', duracaoMin: 60, intervaloMin: 15, antecedenciaMin: 1440 },
]

const SEGUNDA_A_SABADO = [1, 2, 3, 4, 5, 6]

function expedienteSemana(inicio: string, fim: string, sabado: [string, string]): ProfissionalSeed['expediente'] {
  const expediente: ProfissionalSeed['expediente'] = {}
  for (const dia of SEGUNDA_A_SABADO) expediente[dia] = dia === 6 ? sabado : [inicio, fim]
  return expediente
}

const PROFISSIONAIS: ProfissionalSeed[] = [
  {
    id: 'ana-ribeiro',
    nome: 'Ana Ribeiro',
    especialidade: 'Cabelo',
    servicos: ['corte-feminino', 'coloracao', 'escova'],
    expediente: expedienteSemana('09:00', '18:00', ['09:00', '14:00']),
  },
  {
    id: 'bruno-costa',
    nome: 'Bruno Costa',
    especialidade: 'Barba',
    servicos: ['corte-masculino', 'barba'],
    expediente: expedienteSemana('10:00', '19:00', ['10:00', '16:00']),
  },
  {
    id: 'carla-mendes',
    nome: 'Carla Mendes',
    especialidade: 'Estética',
    servicos: ['limpeza-de-pele', 'design-de-sobrancelha'],
    expediente: expedienteSemana('09:00', '17:00', ['09:00', '13:00']),
  },
  {
    id: 'diego-alves',
    nome: 'Diego Alves',
    especialidade: 'Massoterapia',
    servicos: ['massagem-relaxante', 'massagem-esportiva', 'drenagem-linfatica'],
    expediente: expedienteSemana('08:00', '16:00', ['08:00', '12:00']),
  },
]

function conferir(changes: number, o_que: string): void {
  if (changes !== 1) throw new Error(`Seed: ${o_que} afetou ${changes} linhas (esperado 1)`)
}

export interface ResultadoSeed {
  profissionais: number
  servicos: number
  expedientes: number
}

/** Grava os dados de demonstração numa transação. O banco já precisa estar migrado. */
export function semear(banco: Banco): ResultadoSeed {
  const upsertServico = banco.prepare(
    `INSERT INTO servicos (id, nome, duracao_min, intervalo_min, antecedencia_min)
     VALUES (@id, @nome, @duracaoMin, @intervaloMin, @antecedenciaMin)
     ON CONFLICT (id) DO UPDATE SET nome = excluded.nome, duracao_min = excluded.duracao_min,
       intervalo_min = excluded.intervalo_min, antecedencia_min = excluded.antecedencia_min`,
  )
  const upsertProfissional = banco.prepare(
    `INSERT INTO profissionais (id, nome, especialidade, agenda_externa_id)
     VALUES (@id, @nome, @especialidade, @agendaExternaId)
     ON CONFLICT (id) DO UPDATE SET nome = excluded.nome, especialidade = excluded.especialidade,
       agenda_externa_id = excluded.agenda_externa_id`,
  )
  const upsertVinculo = banco.prepare(
    `INSERT INTO profissional_servicos (profissional_id, servico_id) VALUES (?, ?)
     ON CONFLICT (profissional_id, servico_id) DO UPDATE SET servico_id = excluded.servico_id`,
  )
  const upsertExpediente = banco.prepare(
    `INSERT INTO expedientes (profissional_id, dia_semana, inicio, fim) VALUES (?, ?, ?, ?)
     ON CONFLICT (profissional_id, dia_semana) DO UPDATE SET inicio = excluded.inicio, fim = excluded.fim`,
  )

  return banco.transaction((): ResultadoSeed => {
    let expedientes = 0
    for (const servico of SERVICOS) conferir(upsertServico.run(servico).changes, `servico ${servico.id}`)
    for (const p of PROFISSIONAIS) {
      conferir(
        upsertProfissional.run({
          id: p.id,
          nome: p.nome,
          especialidade: p.especialidade,
          agendaExternaId: `agenda-${p.id}`,
        }).changes,
        `profissional ${p.id}`,
      )
      for (const servicoId of p.servicos) {
        conferir(upsertVinculo.run(p.id, servicoId).changes, `vínculo ${p.id}/${servicoId}`)
      }
      for (const [dia, horas] of Object.entries(p.expediente)) {
        if (!horas) continue
        conferir(upsertExpediente.run(p.id, Number(dia), horas[0], horas[1]).changes, `expediente ${p.id}/${dia}`)
        expedientes += 1
      }
    }
    return { profissionais: PROFISSIONAIS.length, servicos: SERVICOS.length, expedientes }
  })()
}

function executadoDiretamente(): boolean {
  const entrada = process.argv[1]
  return entrada !== undefined && import.meta.url === pathToFileURL(entrada).href
}

if (executadoDiretamente()) {
  const caminho = obterConfig().caminhoBanco
  const banco = abrirArquivo(caminho)
  try {
    migrar(banco)
    const r = semear(banco)
    console.log(`Banco ${caminho}: ${r.profissionais} profissionais, ${r.servicos} serviços, ${r.expedientes} expedientes.`)
  } finally {
    banco.close()
  }
}
