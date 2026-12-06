// Contrato do adaptador do WhatsApp (docs/ARQUITETURA.md §5).
export interface MensagemTemplate {
  /** E.164, ex.: +5511900000001 */
  telefone: string
  /** Nome do template aprovado na conta do WhatsApp Business. */
  template: string
  /** Valores das variáveis do template, na ordem. */
  parametros: string[]
  /** Texto completo, que o simulado guarda na "caixa do WhatsApp" e o real usa só para registro. */
  texto: string
}

export interface EnviadorWhatsApp {
  modo: 'simulado' | 'real'
  /** Lança `ErroWhatsApp` em falha. */
  enviar(m: MensagemTemplate): Promise<{ idExterno: string }>
}

/** Falha ao enviar. A mensagem nunca contém o token. */
export class ErroWhatsApp extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ErroWhatsApp'
  }
}
