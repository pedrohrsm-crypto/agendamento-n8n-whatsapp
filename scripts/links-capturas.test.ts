import { describe, expect, it } from 'vitest'
import { gerarBloco, linhaDeLink, linhasInvalidas } from './links-capturas'

const SHA = '26aa42f40f5b1ae82cfab1af2a6eff262facee0f'

describe('links das capturas', () => {
  it('gera link limpo com o SHA fixo, sem crases', () => {
    const linha = linhaDeLink(SHA, 'capturas/painel/painel-cheio-claro-360-topo.png')
    expect(linha).toBe(
      `- painel-cheio-claro-360-topo: <https://github.com/pedrohrsm-crypto/agendamento-n8n-whatsapp/blob/${SHA}/capturas/painel/painel-cheio-claro-360-topo.png>`,
    )
    expect(linhasInvalidas([linha])).toEqual([])
  })

  it('reprova linha com crase (o defeito do #32 e do #33), com espaço ou sem https', () => {
    const entreCrases = '- a: <`https://github.com/x/y/blob/abc/a.png`>'
    const comEspaco = '- a: <https://github.com/x/y/blob/abc/a b.png>'
    const crasePorDentro = '- a: <https://github.com/x/y/blob/abc/a`.png>'
    const formaAntiga = '- [a](https://github.com/x/y/a.png)'
    const semHttps = '- a: <http://github.com/x/y/a.png>'
    expect(linhasInvalidas([entreCrases, crasePorDentro, comEspaco, semHttps, formaAntiga])).toEqual([entreCrases, crasePorDentro, comEspaco, semHttps, formaAntiga])
  })

  it('gerarBloco recusa SHA que não é de 40 hex e caminho que gera crase', () => {
    expect(() => gerarBloco('main', ['a.png'])).toThrow(/SHA inválido/)
    expect(() => gerarBloco(SHA, ['pasta/com`crase.png'])).toThrow(/fora do formato/)
    expect(gerarBloco(SHA, ['a/b.png', 'a/c.png']).split('\n')).toHaveLength(2)
  })
})
