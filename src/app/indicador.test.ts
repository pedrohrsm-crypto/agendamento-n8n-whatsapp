// Guarda de uso do indicador de estado (achado da revisão do #31): todo seletor de "página atual" ou "aba ativa"
// nos .module.css precisa pintar com `var(--cor-indicador)`, o único token medido a 3:1 contra o fundo nos dois
// temas (tokens.test.ts). O açafrão (`--cor-agora`) sobre areia dá ~1,8:1 e não serve de indicador no claro.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const RAIZ_SRC = fileURLToPath(new URL('..', import.meta.url))

/** Seletor de estado atual: aria-current, aria-selected ou classe de aba/item ativo (`--ativa`, `.ativo`, `_ativa`). */
const SELETOR_DE_INDICADOR = /\[aria-current|\[aria-selected|[.\-_]ativ[ao]\b/

const PINTA = /(^|[;\s])(color|background(-color)?|border(-[a-z]+)*|outline(-color)?|box-shadow|text-decoration(-color)?)\s*:/

/** Regras de um CSS (sem comentários) cujo seletor marca um estado atual e que não usam o token do indicador. */
export function regrasSemIndicador(css: string): string[] {
  const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const reprovadas: string[] = []
  for (const [, seletor, corpo] of semComentarios.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const alvo = (seletor ?? '').trim()
    if (!SELETOR_DE_INDICADOR.test(alvo)) continue
    // Só vale para regra que pinta (cor, fundo, borda, contorno, sombra): peso, margem etc. não escolhem cor.
    if (!PINTA.test(corpo ?? '')) continue
    const usaIndicador = /var\(--cor-indicador(-faixa)?\)/.test(corpo ?? '')
    const usaAgora = /var\(--cor-agora\)/.test(corpo ?? '')
    if (!usaIndicador || usaAgora) reprovadas.push(alvo)
  }
  return reprovadas
}

function modulosCss(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) return modulosCss(caminho)
    return caminho.endsWith('.module.css') ? [caminho] : []
  })
}

describe('guarda do indicador de estado', () => {
  it('aprova aria-current e aba ativa que pintam com o token do indicador', () => {
    expect(regrasSemIndicador(".item[aria-current='page'] { border-bottom-color: var(--cor-indicador); }")).toEqual([])
    expect(regrasSemIndicador('.aba--ativa { border-top: 0.1875rem solid var(--cor-indicador); }')).toEqual([])
    expect(regrasSemIndicador('.aba[aria-selected="true"] { border-top-color: var(--cor-indicador-faixa); }')).toEqual([])
  })

  it('reprova aria-current ou aba ativa pintados com o açafrão ou sem o token', () => {
    expect(regrasSemIndicador(".passo[aria-current='step'] { border-top-color: var(--cor-agora); }")).toEqual([".passo[aria-current='step']"])
    expect(regrasSemIndicador('.aba--ativa { border-top: 0.1875rem solid var(--cor-foco); }')).toEqual(['.aba--ativa'])
    expect(regrasSemIndicador(".aba[aria-selected='true'] { background: var(--cor-superficie); }")).toEqual([".aba[aria-selected='true']"])
    // O açafrão junto do token também reprova: a pintura do indicador não pode cair no açafrão.
    expect(regrasSemIndicador('.aba.ativa { color: var(--cor-indicador); background: var(--cor-agora); }')).toEqual(['.aba.ativa'])
  })

  it('não exige o token em regra que não pinta, e olha dentro de @media', () => {
    expect(regrasSemIndicador(".aba[aria-selected='true'] { font-weight: 600; margin: 0; }")).toEqual([])
    expect(regrasSemIndicador("@media (min-width: 40rem) { .passo[aria-current='step'] .x { color: var(--cor-agora); } }")).toEqual([
      ".passo[aria-current='step'] .x",
    ])
  })

  it('ignora seletores que não marcam estado atual e comentários', () => {
    expect(regrasSemIndicador('.chip--agora { background: var(--cor-agora); }')).toEqual([])
    expect(regrasSemIndicador("/* .x[aria-current] { color: red; } */ .y { color: var(--cor-texto); }")).toEqual([])
  })

  it('todo .module.css do app usa o token do indicador nos seletores de estado atual', () => {
    const reprovadas = modulosCss(RAIZ_SRC).flatMap((arquivo) =>
      regrasSemIndicador(readFileSync(arquivo, 'utf8')).map((seletor) => `${relative(RAIZ_SRC, arquivo)}: ${seletor}`),
    )
    expect(reprovadas).toEqual([])
  })
})
