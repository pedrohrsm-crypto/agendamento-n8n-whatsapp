import Link from 'next/link'
import { EstadoVazio } from '@/componentes/base/EstadoVazio'
import ui from '@/componentes/ui.module.css'
import coluna from '../../coluna.module.css'

export default function ReservaNaoEncontrada() {
  return (
    <div className={coluna.coluna}>
      <h1 className={ui.titulo}>Reserva não encontrada</h1>
      <EstadoVazio
        frase="Confira o link que você recebeu. Se ele estiver certo, a reserva pode não existir mais."
        acao={
          <Link className={ui.botao} href="/">
            Fazer um novo agendamento
          </Link>
        }
      />
    </div>
  )
}
