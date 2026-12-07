// Gera o bloco de links das capturas para o corpo do PR, a partir do SHA da ponta da branch de capturas.
// Uso: npx tsx scripts/links-capturas.ts <branch-de-capturas> <pasta>
//      ex.: npx tsx scripts/links-capturas.ts front/visual-painel-capturas capturas/painel
//      npx tsx scripts/links-capturas.ts --validar   (lê um corpo de PR na entrada padrão e reprova linha de link fora do regex)
//      ex.: gh api repos/<dono>/<repo>/pulls/<n> --jq .body | npx tsx scripts/links-capturas.ts --validar
// Cada linha precisa ser um link Markdown limpo, sem crases (guarda da segunda ocorrência, #32 e #33).
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * O endereço usa o SHA abreviado (12 caracteres), que o GitHub resolve para o mesmo commit. Motivo: ao gravar o corpo do
 * PR por `gh api`, o ambiente reescreve com crases os endereços que carregam o SHA inteiro (40 hex) em parte das linhas
 * (4 de 20 no #33, sempre as mesmas); com 12 caracteres as 20 chegaram limpas.
 */
export const TAMANHO_SHA_NO_LINK = 12

export const REPOSITORIO = 'pedrohrsm-crypto/agendamento-n8n-whatsapp'

/** Linha válida: `- [nome](https://...)`, sem espaço nem crase dentro do endereço. */
export const LINHA_VALIDA = /^- \[[^\]]+\]\(https:\/\/[^ `)]+\)$/

/** Linha que se apresenta como link de captura: item de lista com link Markdown (`- [nome](...)`, não a caixa de seleção `- [x] texto`), ou endereço `https://` entre crases. Texto livre que só cita um `.png` não conta. */
export function ehLinhaDeCaptura(linha: string): boolean {
  return /^\s*[-*]\s*\[[^\]]*\]\(/.test(linha) || /`https?:\/\//.test(linha)
}

/** Linhas de captura de um corpo de PR que não passam no regex (vazio = tudo certo). */
export function validarCorpo(corpo: string): string[] {
  return linhasInvalidas(corpo.split(/\r?\n/).filter(ehLinhaDeCaptura))
}

export function linhaDeLink(sha: string, caminho: string): string {
  const curto = sha.slice(0, TAMANHO_SHA_NO_LINK)
  const nome = basename(caminho).replace(/\.[^.]+$/, '')
  return `- [${nome}](https://github.com/${REPOSITORIO}/blob/${curto}/${caminho})`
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

function validar(): void {
  const corpo = readFileSync(0, 'utf8')
  const ruins = validarCorpo(corpo)
  if (ruins.length > 0) throw new Error(`Linhas de captura fora do formato (${ruins.length}):\n${ruins.join('\n')}`)
  const total = corpo.split(/\r?\n/).filter(ehLinhaDeCaptura).length
  if (total === 0) throw new Error('Nenhuma linha de captura no corpo: entrada vazia ou fora do formato esperado (nada foi conferido)')
  console.log(`OK: ${total} linhas de captura dentro do formato`)
}

function principal(): void {
  if (process.argv[2] === '--validar') return validar()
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
