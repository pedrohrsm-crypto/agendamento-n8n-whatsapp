import { existsSync, rmSync } from 'node:fs'
import { abrirArquivo, type Banco } from './arquivo'
import { migrar } from './migrar'
import { semear } from './seed'
import { semearDemonstracao } from './seed-demo'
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
 *
 * Na demonstração pública (DEMO_SOMENTE_LEITURA) o arquivo é recriado a cada partida a frio da instância:
 * catálogo + dados de demonstração com datas relativas a "hoje". Os dados nunca persistem entre instâncias.
 */
export function obterBanco(): Banco {
  if (guarda.__bancoApp?.open) return guarda.__bancoApp
  const config = obterConfig()
  const caminho = config.caminhoBanco
  let banco: Banco
  if (config.demo.somenteLeitura) {
    if (caminho !== ':memory:') apagarArquivosDoBanco(caminho)
    banco = criarBancoNovo(caminho, (b) => {
      semear(b)
      semearDemonstracao(b, new Date(), config.urlApp)
    })
  } else {
    const novo = caminho !== ':memory:' && !existsSync(caminho)
    banco = novo ? criarBancoNovo(caminho) : abrirBanco(caminho)
  }
  guarda.__bancoApp = banco
  return banco
}
