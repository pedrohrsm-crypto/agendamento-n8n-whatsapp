// WhatsApp simulado: não sai da máquina. Telefone terminado em 0000 falha de propósito.
import { randomUUID } from 'node:crypto'
import { ErroWhatsApp, type EnviadorWhatsApp } from './tipos'

export const FINAL_QUE_FALHA = '0000'

export function criarWhatsAppSimulado(): EnviadorWhatsApp {
  return {
    modo: 'simulado',
    enviar(m) {
      if (m.telefone.endsWith(FINAL_QUE_FALHA)) {
        return Promise.reject(new ErroWhatsApp(`Falha simulada: telefones terminados em ${FINAL_QUE_FALHA} são recusados de propósito.`))
      }
      return Promise.resolve({ idExterno: `simulado-${randomUUID()}` })
    },
  }
}
