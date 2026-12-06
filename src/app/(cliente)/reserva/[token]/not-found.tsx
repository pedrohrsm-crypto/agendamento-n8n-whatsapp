import Link from 'next/link'
import ui from '@/componentes/ui.module.css'

export default function ReservaNaoEncontrada() {
  return (
    <>
      <h1 className={ui.titulo}>Reserva não encontrada</h1>
      <p className={ui.apoio}>Confira o link que você recebeu. Se ele estiver certo, a reserva pode não existir mais.</p>
      <Link className={ui.botao} href="/">
        Fazer um novo agendamento
      </Link>
    </>
  )
}
