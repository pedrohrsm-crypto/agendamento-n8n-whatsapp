// Máscaras para telas públicas (demonstração): nenhum nome digitado nem token de reserva aparece inteiro.
// Só o texto exibido muda; o que é gravado e enviado não é alterado.

/** "Cliente Demonstração" → "Cliente D."; nome único → "M***". */
export function mascararNome(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  const primeiro = partes[0]
  if (!primeiro) return '***'
  const ultimo = partes.length > 1 ? partes.at(-1) : undefined
  if (!ultimo) return `${primeiro[0] ?? ''}***`
  return `${primeiro} ${(ultimo[0] ?? '').toUpperCase()}.`
}

const LINK_DA_RESERVA = /\/reserva\/[A-Za-z0-9_-]+/g

function escaparParaRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Troca o nome do cliente pelo nome mascarado e o token do link por "/reserva/••••".
 * O nome só é trocado como palavra inteira e fora de outro nome próprio: "Ana" não altera "Mariana" nem o
 * profissional "Ana Ribeiro" (palavra capitalizada colada antes ou depois). O texto gravado não muda.
 */
export function ocultarDadosNoTexto(texto: string, nomeDoCliente: string): string {
  const nome = nomeDoCliente.trim()
  if (!nome) return texto.replace(LINK_DA_RESERVA, '/reserva/••••')
  const mascarado = mascararNome(nome)
  const isolado = new RegExp(
    `(?<![\\p{L}\\p{N}_])(?<!\\p{Lu}[\\p{L}]*\\s+)${escaparParaRegex(nome)}(?![\\p{L}\\p{N}_])(?!\\s+\\p{Lu})`,
    'gu',
  )
  return texto.replace(isolado, () => mascarado).replace(LINK_DA_RESERVA, '/reserva/••••')
}
