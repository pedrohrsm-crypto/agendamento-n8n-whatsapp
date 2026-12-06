// Tema por área (A3): o cliente abre no claro, o painel no escuro; cada área guarda a escolha da pessoa.
// Este módulo é puro (sem DOM): o BotaoTema e o script que roda antes da pintura leem as mesmas constantes.

export type Area = 'cliente' | 'painel'
export type Tema = 'claro' | 'escuro'

export const TEMA_PADRAO: Readonly<Record<Area, Tema>> = { cliente: 'claro', painel: 'escuro' }

/** Prefixo das rotas do painel: tudo que não começa com ele é a área do cliente. */
export const PREFIXO_PAINEL = '/painel'

const PREFIXO_CHAVE = 'tema:'

export function chaveTema(area: Area): string {
  return `${PREFIXO_CHAVE}${area}`
}

export function temaValido(valor: unknown): valor is Tema {
  return valor === 'claro' || valor === 'escuro'
}

/** Escolha guardada se for válida; senão, o padrão da área. */
export function resolverTema(area: Area, guardado: string | null | undefined): Tema {
  return temaValido(guardado) ? guardado : TEMA_PADRAO[area]
}

/**
 * Script em linha, executado antes da primeira pintura (sem piscar): aplica `data-tema` e `data-area` no <html>.
 * Falha de leitura do armazenamento (navegação privativa, bloqueio) cai no padrão da área.
 */
export const SCRIPT_TEMA_INICIAL = `(function(){var d=document.documentElement;var a=/^\\${PREFIXO_PAINEL}(\\/|$)/.test(location.pathname)?'painel':'cliente';var p=${JSON.stringify(TEMA_PADRAO)};var t=null;try{t=localStorage.getItem(${JSON.stringify(PREFIXO_CHAVE)}+a)}catch(e){}if(t!=='claro'&&t!=='escuro')t=p[a];d.dataset.tema=t;d.dataset.area=a})()`
