import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'

export type Banco = Database.Database

/** Abre o arquivo SQLite (criando a pasta) com as opções de segurança. Não aplica migrations. */
export function abrirArquivo(caminho: string): Banco {
  if (caminho !== ':memory:') mkdirSync(dirname(caminho), { recursive: true })
  const banco = new Database(caminho)
  banco.pragma('journal_mode = WAL')
  banco.pragma('foreign_keys = ON')
  banco.pragma('busy_timeout = 5000')
  return banco
}
