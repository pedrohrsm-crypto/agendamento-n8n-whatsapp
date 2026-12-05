import { existsSync, rmSync } from 'node:fs'
import { abrirArquivo, type Banco } from './arquivo'
import { migrar } from './migrar'
import { semear } from './seed'
import { obterConfig } from '../lib/config'

export type { Banco }

/** Abre o banco e aplica as migrations pendentes. */
export function abrirBanco(caminho: string): Banco {
  const banco = abrirArquivo(caminho)
  try {
    migrar(banco)
  } catch (erro) {
    banco.close()
    throw erro
  }
  return banco
}

/** Apaga o arquivo SQLite e os arquivos auxiliares do modo WAL. */
function apagarArquivosDoBanco(caminho: string): void {
  for (const sufixo of ['', '-wal', '-shm', '-journal']) rmSync(`${caminho}${sufixo}`, { force: true })
}

/**
 * Cria um banco novo: abre, migra e semeia. Se qualquer passo falhar, apaga o arquivo e relança o erro,
 * para a próxima abertura recomeçar do zero em vez de achar um banco migrado e vazio para sempre.
 */
export function criarBancoNovo(caminho: string, semente: (banco: Banco) => unknown = semear): Banco {
  let banco: Banco | undefined
  try {
    banco = abrirBanco(caminho)
    semente(banco)
    return banco
  } catch (erro) {
    if (banco?.open) banco.close()
    apagarArquivosDoBanco(caminho)
    throw erro
  }
}

const guarda = globalThis as typeof globalThis & { __bancoApp?: Banco }

/**
 * Banco do processo. Se o arquivo ainda não existe (Docker, primeiro uso, e2e), cria, migra e
 * semeia os dados de demonstração. Se existe, só aplica migrations pendentes.
 */
export function obterBanco(): Banco {
  if (guarda.__bancoApp?.open) return guarda.__bancoApp
  const caminho = obterConfig().caminhoBanco
  const novo = caminho !== ':memory:' && !existsSync(caminho)
  const banco = novo ? criarBancoNovo(caminho) : abrirBanco(caminho)
  guarda.__bancoApp = banco
  return banco
}
