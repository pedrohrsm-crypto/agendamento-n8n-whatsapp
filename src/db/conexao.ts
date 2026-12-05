import { existsSync } from 'node:fs'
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

const guarda = globalThis as typeof globalThis & { __bancoApp?: Banco }

/**
 * Banco do processo. Se o arquivo ainda não existe (Docker, primeiro uso, e2e), cria, migra e
 * semeia os dados de demonstração. Se existe, só aplica migrations pendentes.
 */
export function obterBanco(): Banco {
  if (guarda.__bancoApp?.open) return guarda.__bancoApp
  const caminho = obterConfig().caminhoBanco
  const novo = caminho !== ':memory:' && !existsSync(caminho)
  const banco = abrirBanco(caminho)
  if (novo) semear(banco)
  guarda.__bancoApp = banco
  return banco
}
