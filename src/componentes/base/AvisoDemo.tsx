import { demoSomenteLeitura } from '@/lib/demo'
import { Icone } from './Icones'

/** Aviso da demonstração pública (somente leitura): aparece logo abaixo do cabeçalho, nas duas áreas. */
export function AvisoDemo() {
  if (!demoSomenteLeitura()) return null
  return (
    <div className="aviso-demo" data-testid="aviso-demo">
      <p className="conteudo">
        <Icone nome="alerta" /> Demonstração somente leitura, com dados fictícios: navegue pelas telas; para reservar, rode localmente.
      </p>
    </div>
  )
}
