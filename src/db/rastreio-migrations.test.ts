import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

/**
 * Guarda da demo na Vercel (#20): as migrations são lidas do disco em tempo de execução, e na Vercel só
 * entra na função o que o rastreio de arquivos (`.nft.json`) lista. Este teste faz um build de produção
 * em um diretório temporário e exige que TODA rota que carrega o driver do banco liste também TODOS os
 * `.sql` de `src/db/migrations`. Pega a rota nova e a migration nova (variante da mesma classe de erro).
 */
const raiz = process.cwd()
// O Next exige que o distDir fique dentro do projeto.
const distNome = '.next-rastreio'
const distDir = join(raiz, distNome)
afterAll(() => rmSync(distDir, { recursive: true, force: true }))

function listarNft(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const caminho = join(dir, e.name)
    if (e.isDirectory()) return listarNft(caminho)
    return e.name.endsWith('.nft.json') ? [caminho] : []
  })
}

rmSync(distDir, { recursive: true, force: true })

describe('rastreio de arquivos da Vercel', () => {
  it('toda rota que abre o banco leva as migrations junto', () => {
    // O `next build` com outro distDir reescreve o `tsconfig.json` versionado: guarda o original e o devolve.
    const tsconfig = join(raiz, 'tsconfig.json')
    const tsconfigOriginal = readFileSync(tsconfig)
    try {
      execFileSync('npx', ['next', 'build'], {
        cwd: raiz,
        env: { ...process.env, VERCEL: '1', NEXT_DIST_DIR: distNome, NODE_ENV: 'production' },
        stdio: 'pipe',
      })
    } finally {
      writeFileSync(tsconfig, tsconfigOriginal)
    }
    const migrations = readdirSync(join(raiz, 'src', 'db', 'migrations')).filter((n) => n.endsWith('.sql'))
    expect(migrations.length).toBeGreaterThan(0)

    const rotas = listarNft(join(distDir, 'server', 'app'))
    const usamBanco = rotas.filter((arquivo) => readFileSync(arquivo, 'utf8').includes('better-sqlite3'))
    expect(usamBanco.length).toBeGreaterThan(0) // se isto zerar, a guarda deixou de enxergar o banco

    const faltando: string[] = []
    for (const arquivo of usamBanco) {
      const lista: string[] = (JSON.parse(readFileSync(arquivo, 'utf8')) as { files: string[] }).files
      const dirNft = join(arquivo, '..')
      const resolvidos = lista.map((f) => relative(raiz, join(dirNft, f)))
      for (const sql of migrations) {
        if (!resolvidos.includes(join('src', 'db', 'migrations', sql))) {
          faltando.push(`${relative(distDir, arquivo)} sem ${sql}`)
        }
      }
    }
    expect(faltando).toEqual([])
  }, 180_000)
})
