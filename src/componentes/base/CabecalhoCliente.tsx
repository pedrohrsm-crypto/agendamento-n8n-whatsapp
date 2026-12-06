import Link from 'next/link'
import { demoSomenteLeitura } from '@/lib/demo'
import { BotaoTema } from './BotaoTema'
import estilos from './cabecalho.module.css'
import { NavegacaoPrincipal, type ItemNavegacao } from './NavegacaoPrincipal'

/** Cabeçalho da área do cliente: areia, logotipo tipográfico e navegação. */
export function CabecalhoCliente() {
  const itens: ItemNavegacao[] = [{ href: '/', rotulo: 'Profissionais' }]
  if (demoSomenteLeitura()) itens.push({ href: '/painel', rotulo: 'Painel' })
  return (
    <header className={estilos.cliente}>
      <div className={estilos.interno}>
        <Link className={estilos.marca} href="/">
          Estúdio Noturno
        </Link>
        <NavegacaoPrincipal itens={itens} rotulo="Principal" />
        <div className={estilos.direita}>
          <BotaoTema area="cliente" />
        </div>
      </div>
    </header>
  )
}
