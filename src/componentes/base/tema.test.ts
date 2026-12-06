import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { chaveTema, resolverTema, SCRIPT_TEMA_INICIAL, TEMA_PADRAO } from './tema'

/** Executa o script em linha num "navegador" mínimo e devolve o que ele gravou no <html>. */
function rodarScript(caminho: string, guardado: Record<string, string>, armazenamentoQuebrado = false) {
  const dataset: Record<string, string> = {}
  runInNewContext(SCRIPT_TEMA_INICIAL, {
    document: { documentElement: { dataset } },
    location: { pathname: caminho },
    localStorage: {
      getItem: (chave: string) => {
        if (armazenamentoQuebrado) throw new Error('bloqueado')
        return guardado[chave] ?? null
      },
    },
  })
  return dataset
}

describe('tema por área', () => {
  it('o cliente abre no claro e o painel no escuro', () => {
    expect(TEMA_PADRAO).toEqual({ cliente: 'claro', painel: 'escuro' })
  })

  it('a escolha guardada vale; valor inválido cai no padrão da área', () => {
    expect(resolverTema('cliente', 'escuro')).toBe('escuro')
    expect(resolverTema('painel', 'claro')).toBe('claro')
    expect(resolverTema('painel', 'roxo')).toBe('escuro')
    expect(resolverTema('cliente', null)).toBe('claro')
  })

  it('o script antes da pintura aplica o padrão de cada área', () => {
    expect(rodarScript('/', {})).toEqual({ tema: 'claro', area: 'cliente' })
    expect(rodarScript('/agendar/ana-ribeiro', {})).toEqual({ tema: 'claro', area: 'cliente' })
    expect(rodarScript('/reserva/abc', {})).toEqual({ tema: 'claro', area: 'cliente' })
    expect(rodarScript('/painel', {})).toEqual({ tema: 'escuro', area: 'painel' })
    expect(rodarScript('/painel/outra', {})).toEqual({ tema: 'escuro', area: 'painel' })
  })

  it('"/painelxyz" não é o painel', () => {
    expect(rodarScript('/painelxyz', {})).toEqual({ tema: 'claro', area: 'cliente' })
  })

  it('o script respeita a escolha guardada da própria área e ignora a da outra', () => {
    expect(rodarScript('/', { [chaveTema('cliente')]: 'escuro' }).tema).toBe('escuro')
    expect(rodarScript('/painel', { [chaveTema('painel')]: 'claro' }).tema).toBe('claro')
    expect(rodarScript('/painel', { [chaveTema('cliente')]: 'claro' }).tema).toBe('escuro')
  })

  it('armazenamento bloqueado ou valor estranho caem no padrão, sem quebrar', () => {
    expect(rodarScript('/painel', {}, true).tema).toBe('escuro')
    expect(rodarScript('/', { [chaveTema('cliente')]: 'verde' }).tema).toBe('claro')
  })
})
