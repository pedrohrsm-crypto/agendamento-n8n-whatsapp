// Guardas do sistema visual: contraste dos pares de token nos dois temas (WCAG 2.x), nenhum valor fixo
// (hex ou px) fora de globals.css e nenhuma variável usada sem estar definida.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const RAIZ_SRC = fileURLToPath(new URL('..', import.meta.url))
const CAMINHO_GLOBALS = join(RAIZ_SRC, 'app', 'globals.css')
const CSS = readFileSync(CAMINHO_GLOBALS, 'utf8')

type Tokens = Record<string, string>
const TEMAS = ['claro', 'escuro'] as const

/** Corpo (`--nome: valor`) de cada bloco cujo seletor contém `data-tema='<tema>'`. */
function tokensDoTema(css: string, tema: (typeof TEMAS)[number]): Tokens {
  const tokens: Tokens = {}
  for (const [, seletor, corpo] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!seletor?.includes(`data-tema='${tema}'`)) continue
    for (const [, nome, valor] of (corpo ?? '').matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
      if (nome && valor) tokens[nome] = valor.trim()
    }
  }
  return tokens
}

/** Cor (#rrggbb) de um token, seguindo `var(--outro)` até o hex. */
function cor(tokens: Tokens, nome: string): string {
  let valor = tokens[nome]
  for (let passo = 0; passo < 5 && valor?.startsWith('var('); passo++) valor = tokens[valor.slice(4, -1).trim()]
  if (!valor || !/^#[0-9a-f]{6}$/i.test(valor)) throw new Error(`O token ${nome} não resolve para uma cor #rrggbb (valor: ${valor ?? 'ausente'})`)
  return valor
}

function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contraste(a: string, b: string): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number]
  return (claro + 0.05) / (escuro + 0.05)
}

// [texto, fundo]: mínimo 4,5:1 (texto normal, WCAG 1.4.3).
const PARES_TEXTO: ReadonlyArray<readonly [string, string]> = [
  ['--cor-texto', '--cor-fundo'],
  ['--cor-texto', '--cor-superficie'],
  ['--cor-texto', '--cor-primaria-suave'],
  ['--cor-texto', '--cor-aviso-fundo'],
  ['--cor-texto', '--cor-neutro-fundo'],
  ['--cor-texto-suave', '--cor-fundo'],
  ['--cor-texto-suave', '--cor-superficie'],
  ['--cor-acao', '--cor-fundo'],
  ['--cor-acao', '--cor-superficie'],
  ['--cor-primaria', '--cor-primaria-suave'],
  ['--cor-primaria-texto', '--cor-primaria'],
  ['--cor-agora-texto', '--cor-agora'],
  ['--cor-sucesso', '--cor-fundo'],
  ['--cor-sucesso', '--cor-superficie'],
  ['--cor-sucesso', '--cor-sucesso-fundo'],
  ['--cor-erro', '--cor-fundo'],
  ['--cor-erro', '--cor-superficie'],
  ['--cor-erro', '--cor-erro-fundo'],
  ['--cor-erro-contraste', '--cor-erro'],
  ['--cor-atencao', '--cor-fundo'],
  ['--cor-atencao', '--cor-superficie'],
  ['--cor-atencao', '--cor-aviso-fundo'],
  ['--cor-faixa-texto', '--cor-faixa'],
  ['--cor-faixa-apoio', '--cor-faixa'],
]

// Contornos de campo e anel de foco: mínimo 3:1 (componentes de interface, WCAG 1.4.11).
const PARES_NAO_TEXTO: ReadonlyArray<readonly [string, string]> = [
  ['--cor-contorno', '--cor-fundo'],
  ['--cor-contorno', '--cor-superficie'],
  // Indicador de página atual (aria-current) e de aba ativa: WCAG 1.4.11, 3:1 contra o fundo em que aparece.
  ['--cor-indicador', '--cor-fundo'],
  ['--cor-indicador', '--cor-superficie'],
  ['--cor-indicador-faixa', '--cor-faixa'],
  // Linha "agora" da agenda do painel (o açafrão sobre a superfície clara dava 2,09:1).
  ['--cor-linha-agora', '--cor-fundo'],
  ['--cor-linha-agora', '--cor-superficie'],
]

// O anel de foco é duplo (A4). O contorno que separa o foco do fundo é o açafrão no escuro e a tinta no claro:
// no claro o açafrão sozinho dá ~1,8:1 sobre areia, e é a tinta por dentro que garante os 3:1.
const PARES_FOCO: Record<(typeof TEMAS)[number], ReadonlyArray<readonly [string, string]>> = {
  claro: [
    ['--cor-foco-interno', '--cor-fundo'],
    ['--cor-foco-interno', '--cor-superficie'],
    ['--cor-foco', '--cor-faixa'],
  ],
  escuro: [
    ['--cor-foco', '--cor-fundo'],
    ['--cor-foco', '--cor-superficie'],
    ['--cor-foco', '--cor-faixa'],
  ],
}

describe('contraste dos tokens de cor', () => {
  it('mede a razão de contraste como a WCAG (preto sobre branco = 21:1)', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contraste('#777777', '#777777')).toBeCloseTo(1, 5)
  })

  for (const tema of TEMAS) {
    describe(`tema ${tema}`, () => {
      const tokens = tokensDoTema(CSS, tema)

      it('define todos os tokens dos pares medidos', () => {
        const nomes = new Set([...PARES_TEXTO, ...PARES_NAO_TEXTO, ...PARES_FOCO[tema]].flat())
        for (const nome of nomes) expect(() => cor(tokens, nome), nome).not.toThrow()
      })

      it.each(PARES_TEXTO)('texto %s sobre %s: pelo menos 4,5:1', (frente, fundo) => {
        expect(contraste(cor(tokens, frente), cor(tokens, fundo)), `${frente} / ${fundo}`).toBeGreaterThanOrEqual(4.5)
      })

      it.each(PARES_NAO_TEXTO)('contorno %s sobre %s: pelo menos 3:1', (frente, fundo) => {
        expect(contraste(cor(tokens, frente), cor(tokens, fundo)), `${frente} / ${fundo}`).toBeGreaterThanOrEqual(3)
      })

      it.each(PARES_FOCO[tema])('foco %s sobre %s: pelo menos 3:1', (frente, fundo) => {
        expect(contraste(cor(tokens, frente), cor(tokens, fundo)), `${frente} / ${fundo}`).toBeGreaterThanOrEqual(3)
      })
    })
  }
})

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome)
    return statSync(caminho).isDirectory() ? arquivos(caminho) : [caminho]
  })
}

const FONTES = arquivos(RAIZ_SRC).filter((f) => /\.(css|tsx)$/.test(f) && f !== CAMINHO_GLOBALS)

function linhasCom(padrao: RegExp): string[] {
  return FONTES.flatMap((f) =>
    readFileSync(f, 'utf8')
      .split('\n')
      .flatMap((linha, i) => (padrao.test(linha) ? [`${relative(RAIZ_SRC, f)}:${i + 1}: ${linha.trim()}`] : [])),
  )
}

describe('valores fixos só em globals.css', () => {
  it('nenhum hex literal fora de globals.css', () => {
    expect(linhasCom(/#[0-9a-fA-F]{3,8}\b/)).toEqual([])
  })

  it('nenhum tamanho em px fora de globals.css (tamanhos em rem)', () => {
    expect(linhasCom(/\b\d+(\.\d+)?px\b/)).toEqual([])
  })

  it('toda variável CSS usada está definida em globals.css', () => {
    const definidas = new Set([...CSS.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]))
    // --posicao é definida em linha pela régua de horários (style), não em globals.css.
    const faltando = FONTES.flatMap((f) =>
      [...readFileSync(f, 'utf8').matchAll(/var\((--[a-z0-9-]+)/g)]
        .map((m) => m[1] as string)
        .filter((nome) => !definidas.has(nome) && nome !== '--posicao')
        .map((nome) => `${relative(RAIZ_SRC, f)}: ${nome}`),
    )
    expect(faltando).toEqual([])
  })
})
