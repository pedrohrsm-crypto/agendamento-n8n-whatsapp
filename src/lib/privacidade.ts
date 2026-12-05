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

/** Troca o nome do cliente pelo nome mascarado e o token do link por "/reserva/••••". */
export function ocultarDadosNoTexto(texto: string, nomeDoCliente: string): string {
  const nome = nomeDoCliente.trim()
  const semNome = nome ? texto.split(nome).join(mascararNome(nome)) : texto
  return semNome.replace(LINK_DA_RESERVA, '/reserva/••••')
}
