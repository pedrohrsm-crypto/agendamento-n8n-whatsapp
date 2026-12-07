import { describe, expect, it } from 'vitest'
import { gerarBloco, linhaDeLink, linhasInvalidas, validarCorpo } from './links-capturas'

const SHA = '26aa42f40f5b1ae82cfab1af2a6eff262facee0f'

describe('links das capturas', () => {
  it('gera link limpo com o SHA abreviado de 12 caracteres, sem crases', () => {
    const linha = linhaDeLink(SHA, 'capturas/painel/painel-cheio-claro-360-topo.png')
    expect(linha).toBe(
      `- [painel-cheio-claro-360-topo](https://github.com/pedrohrsm-crypto/agendamento-n8n-whatsapp/blob/${SHA.slice(0, 12)}/capturas/painel/painel-cheio-claro-360-topo.png)`,
    )
    expect(linhasInvalidas([linha])).toEqual([])
  })

  it('reprova linha com crase (o defeito do #32 e do #33), com espaço ou sem https', () => {
    const entreCrases = '- [a](`https://github.com/x/y/blob/abc/a.png`)'
    const comEspaco = '- [a](https://github.com/x/y/blob/abc/a b.png)'
    const crasePorDentro = '- [a](https://github.com/x/y/blob/abc/a`.png)'
    const semHttps = '- [a](http://github.com/x/y/a.png)'
    expect(linhasInvalidas([entreCrases, crasePorDentro, comEspaco, semHttps])).toEqual([entreCrases, crasePorDentro, comEspaco, semHttps])
  })

  it('gerarBloco recusa SHA que não é de 40 hex e caminho que gera crase', () => {
    expect(() => gerarBloco('main', ['a.png'])).toThrow(/SHA inválido/)
    expect(() => gerarBloco(SHA, ['pasta/com`crase.png'])).toThrow(/fora do formato/)
    expect(gerarBloco(SHA, ['a/b.png', 'a/c.png']).split('\n')).toHaveLength(2)
  })

  it('--validar: aprova um corpo de PR só com linhas limpas e reprova a linha plantada com crase', () => {
    const limpa = linhaDeLink(SHA, 'docs/img/01-inicio-claro-1280.png')
    const corpo = `## O que muda\nTexto livre sem imagem.\n\n${limpa}\n${limpa.replace('01-inicio', '02-horario')}\n`
    expect(validarCorpo(corpo)).toEqual([])
    const plantada = '- [03-dados](`https://github.com/pedrohrsm-crypto/agendamento-n8n-whatsapp/blob/26aa42f40f5b/docs/img/03-dados-claro-1280.png`)'
    expect(validarCorpo(`${corpo}${plantada}\n`)).toEqual([plantada])
    // Variante da mesma classe: o endereço solto entre crases, sem o formato de lista.
    const solta = '`https://github.com/pedrohrsm-crypto/agendamento-n8n-whatsapp/blob/26aa42f40f5b/docs/img/a.png`'
    expect(validarCorpo(solta)).toEqual([solta])
    // Caixa de seleção do template do PR também não é link.
    expect(validarCorpo('- [x] `lint`: exit 0\n- [ ] e2e: suíte inteira')).toEqual([])
    // Texto livre que só cita um arquivo não é link de captura: sem falso alarme.
    expect(validarCorpo('Regravei os .png em docs/img/ e a imagem ![x](docs/img/a.png).')).toEqual([])
  })
})
