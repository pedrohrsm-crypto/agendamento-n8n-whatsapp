import Link from 'next/link'
import { AvisoDemo } from '@/componentes/base/AvisoDemo'
import { CabecalhoCliente } from '@/componentes/base/CabecalhoCliente'
import { EstadoVazio } from '@/componentes/base/EstadoVazio'

export const dynamic = 'force-dynamic'

/** Rota que não existe: o layout raiz não traz cabeçalho, então a página de erro monta o da área do cliente. */
export default function NaoEncontrada() {
  return (
    <>
      <CabecalhoCliente />
      <AvisoDemo />
      <main id="principal" className="conteudo">
        <h1>Página não encontrada</h1>
        <EstadoVazio frase="Não achamos esta página." acao={<Link href="/">Ver os profissionais</Link>} />
      </main>
    </>
  )
}
