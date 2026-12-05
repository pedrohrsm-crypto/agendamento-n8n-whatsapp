// Máscara de telefone para qualquer tela pública: nenhum número digitado aparece inteiro.

/**
 * "+5511900000001" → "+55 11 9****-0001". Fixo brasileiro: "+55 11 ****-1234".
 * Outros países: prefixo + 4 últimos dígitos. Entrada fora do padrão vira "****".
 */
export function mascararTelefone(telefone: string): string {
  const digitos = telefone.replace(/\D/g, '')
  if (digitos.length < 8) return '****'
  const finais = digitos.slice(-4)

  if (digitos.startsWith('55') && (digitos.length === 13 || digitos.length === 12)) {
    const ddd = digitos.slice(2, 4)
    const nacional = digitos.slice(4)
    const inicio = nacional.length === 9 ? `${nacional[0]}` : ''
    return `+55 ${ddd} ${inicio}****-${finais}`
  }
  const pais = digitos.slice(0, digitos.length - 10)
  return `+${pais || digitos.slice(0, 1)} ****-${finais}`
}
