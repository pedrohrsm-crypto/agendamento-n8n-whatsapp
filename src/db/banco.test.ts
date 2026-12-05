import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { abrirArquivo, type Banco } from './arquivo'
import { abrirBanco, criarBancoNovo } from './conexao'
import { migrar } from './migrar'
import { listarProfissionaisComServicos } from './profissionais'
import { semear } from './seed'

const abertos: Banco[] = []
function novoBanco(): Banco {
  const banco = abrirBanco(':memory:')
  abertos.push(banco)
  return banco
}
afterEach(() => {
  while (abertos.length) abertos.pop()?.close()
})

const TABELAS = [
  'agendamentos',
  'eventos_saida',
  'expedientes',
  'falhas',
  'mensagens',
  'profissionais',
  'profissional_servicos',
  'servicos',
]

describe('migrations', () => {
  it('criam todas as tabelas do modelo de dados', () => {
    const banco = novoBanco()
    const nomes = banco
      .prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '%sqlite%' AND name != '_migracoes'")
      .all()
      .map((l) => l.name)
      .sort()
    expect(nomes).toEqual(TABELAS)
  })

  it('migrar duas vezes não quebra nem reaplica', () => {
    const banco = novoBanco()
    const segunda = migrar(banco)
    expect(segunda.aplicadas).toEqual([])
    expect(segunda.jaAplicadas).toEqual(['001_inicial.sql'])
    const total = banco.prepare<[], { n: number }>('SELECT count(*) AS n FROM _migracoes').get()
    expect(total?.n).toBe(1)
  })

  it('a primeira execução aplica a 001', () => {
    const banco = abrirArquivo(':memory:')
    abertos.push(banco)
    expect(migrar(banco).aplicadas).toEqual(['001_inicial.sql'])
  })

  it('o índice impede dois agendamentos confirmados no mesmo início do profissional', () => {
    const banco = novoBanco()
    semear(banco)
    const inserir = banco.prepare(
      `INSERT INTO agendamentos (token, profissional_id, servico_id, cliente_nome, cliente_telefone, inicio, fim, status, criado_em, atualizado_em)
       VALUES (?, 'ana-ribeiro', 'escova', 'Cliente Fictício', '+5511900000001', '2026-12-10T12:00:00.000Z', '2026-12-10T12:40:00.000Z', ?, 'x', 'x')`,
    )
    expect(inserir.run('a'.repeat(32), 'confirmado').changes).toBe(1)
    expect(() => inserir.run('b'.repeat(32), 'confirmado')).toThrow(/UNIQUE/)
    // Cancelado não ocupa o horário.
    expect(inserir.run('c'.repeat(32), 'cancelado').changes).toBe(1)
  })

  it('as chaves estrangeiras são verificadas', () => {
    const banco = novoBanco()
    expect(() =>
      banco.prepare("INSERT INTO profissional_servicos (profissional_id, servico_id) VALUES ('nao-existe', 'nada')").run(),
    ).toThrow(/FOREIGN KEY/)
  })
})

describe('seed', () => {
  it('cria 4 profissionais, serviços e expedientes de segunda a sábado', () => {
    const banco = novoBanco()
    const r = semear(banco)
    expect(r.profissionais).toBe(4)
    const profissionais = listarProfissionaisComServicos(banco)
    expect(profissionais.map((p) => p.nome)).toEqual(['Ana Ribeiro', 'Bruno Costa', 'Carla Mendes', 'Diego Alves'])
    for (const p of profissionais) {
      expect(p.servicos.length).toBeGreaterThanOrEqual(2)
      expect(p.servicos.length).toBeLessThanOrEqual(3)
    }
    const dias = banco
      .prepare<[], { n: number }>('SELECT count(DISTINCT dia_semana) AS n FROM expedientes')
      .get()
    expect(dias?.n).toBe(6)
    const domingo = banco.prepare<[], { n: number }>('SELECT count(*) AS n FROM expedientes WHERE dia_semana = 0').get()
    expect(domingo?.n).toBe(0)
  })

  it('rodar duas vezes não duplica nada', () => {
    const banco = novoBanco()
    semear(banco)
    semear(banco)
    const contar = (tabela: string) =>
      banco.prepare<[], { n: number }>(`SELECT count(*) AS n FROM ${tabela}`).get()?.n
    expect(contar('profissionais')).toBe(4)
    expect(contar('expedientes')).toBe(24)
    expect(contar('profissional_servicos')).toBe(10)
  })
})

describe('banco em arquivo', () => {
  it('cria a pasta e o arquivo, e reabrir não reaplica', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'agendamento-'))
    try {
      const caminho = join(pasta, 'sub', 'app.db')
      const a = abrirBanco(caminho)
      semear(a)
      a.close()
      const b = abrirBanco(caminho)
      abertos.push(b)
      expect(listarProfissionaisComServicos(b)).toHaveLength(4)
    } finally {
      rmSync(pasta, { recursive: true, force: true })
    }
  })
})

describe('criarBancoNovo (seed que falha na primeira abertura)', () => {
  it('apaga o arquivo e relança o erro; a abertura seguinte migra e semeia do zero', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'banco-seed-'))
    const caminho = join(pasta, 'app.db')
    try {
      expect(() =>
        criarBancoNovo(caminho, () => {
          throw new Error('seed quebrou')
        }),
      ).toThrow('seed quebrou')
      expect(existsSync(caminho)).toBe(false)
      expect(existsSync(`${caminho}-wal`)).toBe(false)

      const banco = criarBancoNovo(caminho)
      abertos.push(banco)
      expect(listarProfissionaisComServicos(banco)).toHaveLength(4)
    } finally {
      rmSync(pasta, { recursive: true, force: true })
    }
  })

  it('erro de SQL durante a criação também não deixa arquivo para trás', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'banco-mig-'))
    const caminho = join(pasta, 'app.db')
    try {
      expect(() =>
        criarBancoNovo(caminho, (b) => {
          b.exec('INSERT INTO tabela_que_nao_existe VALUES (1)')
        }),
      ).toThrow(/tabela_que_nao_existe/)
      expect(existsSync(caminho)).toBe(false)
    } finally {
      rmSync(pasta, { recursive: true, force: true })
    }
  })
})
