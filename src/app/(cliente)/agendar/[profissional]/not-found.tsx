import Link from 'next/link'
import ui from '@/componentes/ui.module.css'

export default function ProfissionalNaoEncontrado() {
  return (
    <>
      <h1 className={ui.titulo}>Profissional não encontrado</h1>
      <p className={ui.apoio}>Esse endereço não leva a nenhum profissional do estúdio.</p>
      <Link className={ui.botao} href="/">
        Ver os profissionais
      </Link>
    </>
  )
}
