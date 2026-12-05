import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { abrirArquivo, type Banco } from './arquivo'
import { obterConfig } from '../lib/config'

export const DIRETORIO_MIGRATIONS = join(/*turbopackIgnore: true*/ process.cwd(), 'src', 'db', 'migrations')

export interface ResultadoMigracao {
  aplicadas: string[]
  jaAplicadas: string[]
}

/** Aplica, em ordem, as migrations `NNN_nome.sql` ainda não aplicadas. Idempotente. */
export function migrar(banco: Banco, diretorio: string = DIRETORIO_MIGRATIONS): ResultadoMigracao {
  banco.exec(
    'CREATE TABLE IF NOT EXISTS _migracoes (nome TEXT PRIMARY KEY, aplicada_em TEXT NOT NULL)',
  )
  const arquivos = readdirSync(/*turbopackIgnore: true*/ diretorio)
    .filter((nome) => /^\d{3}_.+\.sql$/.test(nome))
    .sort()

  const jaExiste = banco.prepare('SELECT 1 FROM _migracoes WHERE nome = ?')
  const registrar = banco.prepare('INSERT INTO _migracoes (nome, aplicada_em) VALUES (?, ?)')
  const resultado: ResultadoMigracao = { aplicadas: [], jaAplicadas: [] }

  for (const nome of arquivos) {
    const sql = readFileSync(join(/*turbopackIgnore: true*/ diretorio, nome), 'utf8')
    // IMMEDIATE: dois processos subindo juntos não aplicam a mesma migration duas vezes.
    const aplicou = banco
      .transaction((): boolean => {
        if (jaExiste.get(nome)) return false
        banco.exec(sql)
        const escrita = registrar.run(nome, new Date().toISOString())
        if (escrita.changes !== 1) {
          throw new Error(`Migration ${nome}: o registro afetou ${escrita.changes} linhas (esperado 1)`)
        }
        return true
      })
      .immediate()
    ;(aplicou ? resultado.aplicadas : resultado.jaAplicadas).push(nome)
  }
  return resultado
}

function executadoDiretamente(): boolean {
  const entrada = process.argv[1]
  return entrada !== undefined && import.meta.url === pathToFileURL(entrada).href
}

if (executadoDiretamente()) {
  const caminho = obterConfig().caminhoBanco
  const banco = abrirArquivo(caminho)
  try {
    const { aplicadas, jaAplicadas } = migrar(banco)
    console.log(`Banco ${caminho}: ${aplicadas.length} migration(s) aplicada(s), ${jaAplicadas.length} já estavam aplicadas.`)
  } finally {
    banco.close()
  }
}
