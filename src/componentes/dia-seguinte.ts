/**
 * "Ver o dia seguinte" (A5): só avança a data do calendário, sem calcular vaga. Quem diz se há horário livre
 * continua sendo `src/dominio/`. A conta é de data pura (AAAA-MM-DD), sem fuso: sempre fecha no mesmo dia civil.
 */
export function diaSeguinte(data: string): string | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data)
  if (!partes) return null
  const [ano, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])]
  const base = new Date(Date.UTC(ano, mes - 1, dia))
  // Datas que não existem no calendário (31/02) viram outro dia em Date.UTC: não adianta avançar a partir delas.
  if (base.getUTCFullYear() !== ano || base.getUTCMonth() !== mes - 1 || base.getUTCDate() !== dia) return null
  base.setUTCDate(base.getUTCDate() + 1)
  return base.toISOString().slice(0, 10)
}
