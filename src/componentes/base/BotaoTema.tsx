'use client'

import { useLayoutEffect, useSyncExternalStore } from 'react'
import { Icone } from './Icones'
import estilos from './botao-tema.module.css'
import { chaveTema, resolverTema, TEMA_PADRAO, type Area, type Tema } from './tema'

function assinar(aviso: () => void): () => void {
  const observador = new MutationObserver(aviso)
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] })
  return () => observador.disconnect()
}

function temaAtual(): Tema {
  return document.documentElement.dataset.tema === 'escuro' ? 'escuro' : 'claro'
}

function lerGuardado(area: Area): string | null {
  try {
    return localStorage.getItem(chaveTema(area))
  } catch {
    return null // armazenamento bloqueado: vale o padrão da área
  }
}

/**
 * Alterna claro/escuro da área. O script em linha do layout raiz já aplicou o tema antes da pintura; o efeito de layout
 * só refaz isso quando a navegação entre áreas troca de layout sem recarregar a página.
 */
export function BotaoTema({ area }: Readonly<{ area: Area }>) {
  const tema = useSyncExternalStore(assinar, temaAtual, () => TEMA_PADRAO[area])

  // Antes da pintura: ao navegar de uma área para outra sem recarregar, a página já abre no tema certo.
  useLayoutEffect(() => {
    document.documentElement.dataset.tema = resolverTema(area, lerGuardado(area))
    document.documentElement.dataset.area = area
  }, [area])

  const escuro = tema === 'escuro'

  function alternar() {
    const proximo: Tema = escuro ? 'claro' : 'escuro'
    document.documentElement.dataset.tema = proximo
    try {
      localStorage.setItem(chaveTema(area), proximo)
    } catch {
      // Sem armazenamento a escolha vale só nesta página; não é erro de integração.
    }
  }

  return (
    <button type="button" className={estilos.botao} aria-pressed={escuro} aria-label="Tema escuro" onClick={alternar}>
      <Icone nome={escuro ? 'lua' : 'sol'} />
    </button>
  )
}
