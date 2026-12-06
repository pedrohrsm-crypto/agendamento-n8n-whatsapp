import { obterConfig } from '@/lib/config'
import { formatarData, utcParaLocal } from '@/lib/tempo'
import { BotaoTema } from './BotaoTema'
import estilos from './cabecalho.module.css'
import { Chip } from './Chip'
import { NavegacaoPrincipal, type ItemNavegacao } from './NavegacaoPrincipal'

const ITENS: ItemNavegacao[] = [
  { href: '/painel', rotulo: 'Painel' },
  { href: '/', rotulo: 'Área do cliente' },
]

/** Cabeçalho do painel: faixa tinta com o nome do estúdio e a data do dia (fuso de exibição) em mono. */
export function CabecalhoPainel({ agora }: Readonly<{ agora: Date }>) {
  const simulado = obterConfig().whatsapp.modo === 'simulado'
  return (
    <header className={estilos.painel}>
      <div className={estilos.interno}>
        <span className={estilos.marca}>Estúdio Noturno</span>
        <time className={estilos.data} dateTime={utcParaLocal(agora).data}>
          {formatarData(agora)}
        </time>
        <NavegacaoPrincipal itens={ITENS} rotulo="Painel" />
        <div className={estilos.direita}>
          <Chip variante="neutro" icone="balao">
            {simulado ? 'Mensageiro simulado' : 'Mensageiro real'}
          </Chip>
          <BotaoTema area="painel" />
        </div>
      </div>
    </header>
  )
}
