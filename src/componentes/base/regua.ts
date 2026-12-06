// Cálculo da régua de horários (só apresentação: não decide horário livre; isso mora em src/dominio/).

/** "14:35" → minutos desde 00:00; `null` se o texto não for HH:MM válido. */
export function minutosDoDia(hora: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hora)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h <= 23 && min <= 59 ? h * 60 + min : null
}

/**
 * Posição (0 a 100, em %) da marca "agora" numa régua de `inicioHora` a `fimHora`; `null` quando a hora
 * está fora da faixa (a marca não aparece em vez de grudar na ponta) ou não é válida.
 */
export function posicaoAgora(inicioHora: number, fimHora: number, agora: string | null | undefined): number | null {
  if (!agora || fimHora <= inicioHora) return null
  const minutos = minutosDoDia(agora)
  if (minutos === null) return null
  const de = inicioHora * 60
  const ate = fimHora * 60
  if (minutos < de || minutos > ate) return null
  return ((minutos - de) / (ate - de)) * 100
}

/** Horas inteiras de `inicioHora` a `fimHora`, inclusive, de `passo` em `passo`. */
export function horasDaRegua(inicioHora: number, fimHora: number, passo = 1): number[] {
  const horas: number[] = []
  for (let h = inicioHora; h <= fimHora; h += passo) horas.push(h)
  return horas
}

/**
 * De que lado da marca "agora" o rótulo se estende. Na metade final da régua ele vai para a esquerda e na
 * inicial para a direita: o rótulo nunca passa da borda da página (centralizado, estourava perto das pontas).
 */
export function ladoDoRotulo(posicao: number): 'direita' | 'esquerda' {
  return posicao > 50 ? 'esquerda' : 'direita'
}
