// Único lugar do projeto que conhece o fuso de exibição. Datas são guardadas em UTC (ISO 8601);
// qualquer hora local ("09:00 em São Paulo") entra e sai por estas funções.

export const FUSO_EXIBICAO = 'America/Sao_Paulo'

export interface InstanteLocal {
  /** AAAA-MM-DD no fuso de exibição */
  data: string
  /** HH:MM no fuso de exibição */
  hora: string
  /** 0 = domingo */
  diaSemana: number
}

interface Partes {
  ano: number
  mes: number
  dia: number
  hora: number
  minuto: number
  segundo: number
}

const formatadorPartes = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO_EXIBICAO,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function dois(n: number): string {
  return String(n).padStart(2, '0')
}

function paraData(entrada: Date | string): Date {
  const data = entrada instanceof Date ? entrada : new Date(entrada)
  if (Number.isNaN(data.getTime())) {
    throw new Error(`Data inválida: ${String(entrada)}`)
  }
  return data
}

function partesNoFuso(instante: Date): Partes {
  const valores: Record<string, number> = {}
  for (const parte of formatadorPartes.formatToParts(instante)) {
    if (parte.type !== 'literal') valores[parte.type] = Number(parte.value)
  }
  return {
    ano: valores.year ?? NaN,
    mes: valores.month ?? NaN,
    dia: valores.day ?? NaN,
    hora: valores.hour ?? NaN,
    minuto: valores.minute ?? NaN,
    segundo: valores.second ?? NaN,
  }
}

/** Diferença (ms) entre a hora local do fuso e o UTC naquele instante. */
function deslocamentoMs(instante: Date): number {
  const p = partesNoFuso(instante)
  const comoUtc = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo)
  const truncado = Math.floor(instante.getTime() / 1000) * 1000
  return comoUtc - truncado
}

/** Converte data e hora locais (America/Sao_Paulo) para o instante UTC. */
export function localParaUtc(data: string, hora: string): Date {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data)
  const h = /^(\d{2}):(\d{2})$/.exec(hora)
  if (!d || !h) {
    throw new Error(`Data ou hora local inválida: "${data}" "${hora}" (use AAAA-MM-DD e HH:MM)`)
  }
  const [ano, mes, dia] = [Number(d[1]), Number(d[2]), Number(d[3])]
  const [hh, mm] = [Number(h[1]), Number(h[2])]
  const alvo = Date.UTC(ano, mes - 1, dia, hh, mm)
  // Duas passadas resolvem a diferença mesmo perto de uma mudança de horário.
  let instante = new Date(alvo - deslocamentoMs(new Date(alvo)))
  instante = new Date(alvo - deslocamentoMs(instante))
  const volta = utcParaLocal(instante)
  if (volta.data !== data || volta.hora !== hora) {
    throw new Error(`Data ou hora local inexistente: ${data} ${hora}`)
  }
  return instante
}

/** Converte um instante UTC para data, hora e dia da semana no fuso de exibição. */
export function utcParaLocal(entrada: Date | string): InstanteLocal {
  const p = partesNoFuso(paraData(entrada))
  return {
    data: `${String(p.ano).padStart(4, '0')}-${dois(p.mes)}-${dois(p.dia)}`,
    hora: `${dois(p.hora)}:${dois(p.minuto)}`,
    diaSemana: new Date(Date.UTC(p.ano, p.mes - 1, p.dia)).getUTCDay(),
  }
}

/** ISO 8601 em UTC, a forma única de guardar e trafegar datas. */
export function paraIsoUtc(entrada: Date | string): string {
  return paraData(entrada).toISOString()
}

/** "10/12/2026" no fuso de exibição. */
export function formatarData(entrada: Date | string): string {
  const [ano, mes, dia] = utcParaLocal(entrada).data.split('-')
  return `${dia}/${mes}/${ano}`
}

/** "09:00" no fuso de exibição. */
export function formatarHora(entrada: Date | string): string {
  return utcParaLocal(entrada).hora
}

/** "10/12/2026 09:00" no fuso de exibição. */
export function formatarDataHora(entrada: Date | string): string {
  return `${formatarData(entrada)} ${formatarHora(entrada)}`
}

const formatadorExtenso = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO_EXIBICAO,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** "quinta-feira, 10 de dezembro de 2026" no fuso de exibição. */
export function formatarDataExtenso(entrada: Date | string): string {
  return formatadorExtenso.format(paraData(entrada))
}

/**
 * Janela [00:00 local do dia, 00:00 local do dia seguinte) em instantes UTC. O fim vem do início do
 * dia seguinte (e não de "+24 h"), então a janela continua certa se o fuso voltar a ter horário de verão.
 */
export function janelaDoDiaLocal(data: string): { de: Date; ate: Date } {
  const de = localParaUtc(data, '00:00')
  const [ano, mes, dia] = data.split('-').map(Number) as [number, number, number]
  const seguinte = new Date(Date.UTC(ano, mes - 1, dia + 1)).toISOString().slice(0, 10)
  return { de, ate: localParaUtc(seguinte, '00:00') }
}
