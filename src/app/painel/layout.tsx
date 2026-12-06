import { AvisoDemo } from '@/componentes/base/AvisoDemo'
import { CabecalhoPainel } from '@/componentes/base/CabecalhoPainel'
import { ReguaHorarios } from '@/componentes/base/ReguaHorarios'
import { utcParaLocal } from '@/lib/tempo'

// A hora do "agora" na régua é calculada no servidor a cada requisição.
export const dynamic = 'force-dynamic'

/** Faixa de horas mostrada na régua do painel (só apresentação; a regra de horário livre fica em src/dominio/). */
const HORA_INICIAL_REGUA = 8
const HORA_FINAL_REGUA = 20

/** Painel: tema escuro por padrão. */
export default function LayoutPainel({ children }: Readonly<{ children: React.ReactNode }>) {
  const agora = new Date()
  return (
    <>
      <CabecalhoPainel agora={agora} />
      <AvisoDemo />
      <ReguaHorarios inicioHora={HORA_INICIAL_REGUA} fimHora={HORA_FINAL_REGUA} agora={utcParaLocal(agora).hora} />
      <main id="principal" className="conteudo">
        {children}
      </main>
    </>
  )
}
