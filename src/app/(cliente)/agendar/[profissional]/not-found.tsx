import Link from 'next/link'
import { EstadoVazio } from '@/componentes/base/EstadoVazio'
import ui from '@/componentes/ui.module.css'
import coluna from '../../coluna.module.css'

export default function ProfissionalNaoEncontrado() {
  return (
    <div className={coluna.coluna}>
      <h1 className={ui.titulo}>Profissional não encontrado</h1>
      <EstadoVazio
        frase="Esse endereço não leva a nenhum profissional do estúdio."
        acao={
          <Link className={ui.botao} href="/">
            Ver os profissionais
          </Link>
        }
      />
    </div>
  )
}
