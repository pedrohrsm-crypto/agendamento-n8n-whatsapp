'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import estilos from './navegacao.module.css'

export interface ItemNavegacao {
  href: string
  rotulo: string
}

/** Página atual: o próprio endereço ou, fora da raiz, qualquer subrota dele. */
function naPagina(caminho: string, href: string): boolean {
  return caminho === href || (href !== '/' && caminho.startsWith(`${href}/`))
}

/** Navegação do cabeçalho: `aria-current="page"` no item da página atual. */
export function NavegacaoPrincipal({ itens, rotulo }: Readonly<{ itens: ItemNavegacao[]; rotulo: string }>) {
  const caminho = usePathname()
  return (
    <nav aria-label={rotulo}>
      <ul className={estilos.lista}>
        {itens.map((item) => (
          <li key={item.href}>
            <Link className={estilos.item} href={item.href} aria-current={naPagina(caminho, item.href) ? 'page' : undefined}>
              {item.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
