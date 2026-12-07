// Gera o bloco de links das capturas para o corpo do PR, a partir do SHA da ponta da branch de capturas.
// Uso: npx tsx scripts/links-capturas.ts <branch-de-capturas> <pasta>
//      ex.: npx tsx scripts/links-capturas.ts front/visual-painel-capturas capturas/painel
// Cada linha precisa ser um link limpo, sem crases (guarda da segunda ocorrência, #32 e #33).
import { spawnSync } from 'node:child_process'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'

export const REPOSITORIO = 'pedrohrsm-crypto/agendamento-n8n-whatsapp'

/**
 * Linha válida: `- nome: <https://...>` (autolink), sem espaço nem crase dentro do endereço.
 * Motivo do formato: ao gravar o corpo do PR por `gh api`, o ambiente reescreve o endereço de `[nome](url)` e de `[1]: url`
 * com crases (o defeito do #32 e do #33); o autolink entre ângulos chega inteiro e vira link no GitHub.
 */
export const LINHA_VALIDA = /^- [^\s`<>[\]]+: <https:\/\/[^\s`<>]+>$/

export function linhaDeLink(sha: string, caminho: string): string {
  const nome = basename(caminho).replace(/\.[^.]+$/, '')
  return `- ${nome}: <https://github.com/${REPOSITORIO}/blob/${sha}/${caminho}>`
}

/** Devolve as linhas que não passam na validação (vazio = tudo certo). */
export function linhasInvalidas(linhas: string[]): string[] {
  return linhas.filter((l) => !LINHA_VALIDA.test(l))
}

export function gerarBloco(sha: string, caminhos: string[]): string {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`SHA inválido: ${sha}`)
  const linhas = caminhos.map((c) => linhaDeLink(sha, c))
  const ruins = linhasInvalidas(linhas)
  if (ruins.length > 0) throw new Error(`Linhas fora do formato:\n${ruins.join('\n')}`)
  return linhas.join('\n')
}

function git(args: string[]): string {
  const r = spawnSync('git', args, { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} falhou: ${r.stderr}`)
  return r.stdout.trim()
}

function principal(): void {
  const [branch, pasta] = process.argv.slice(2)
  if (!branch || !pasta) throw new Error('Uso: links-capturas.ts <branch-de-capturas> <pasta>')
  const sha = git(['rev-parse', branch])
  const caminhos = git(['ls-tree', '-r', '--name-only', sha, '--', pasta])
    .split('\n')
    .filter((c) => c.endsWith('.png'))
  if (caminhos.length === 0) throw new Error(`Nenhuma imagem em ${pasta} no commit ${sha}`)
  console.log(gerarBloco(sha, caminhos))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    principal()
  } catch (erro) {
    console.error(erro instanceof Error ? erro.message : String(erro))
    process.exit(1)
  }
}
