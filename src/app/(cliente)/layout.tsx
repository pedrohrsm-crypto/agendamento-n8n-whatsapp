import { AvisoDemo } from '@/componentes/base/AvisoDemo'
import { CabecalhoCliente } from '@/componentes/base/CabecalhoCliente'

// O cabeçalho e o aviso leem a configuração do ambiente a cada requisição (modo demonstração).
export const dynamic = 'force-dynamic'

/** Área do cliente (início, reserva em 3 passos, minha reserva): tema claro por padrão. */
export default function LayoutCliente({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <CabecalhoCliente />
      <AvisoDemo />
      <main id="principal" className="conteudo">
        {children}
      </main>
    </>
  )
}
