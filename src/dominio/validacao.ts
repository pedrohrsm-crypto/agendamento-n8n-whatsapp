// Validação de entrada da API pública. Pura: devolve os valores limpos ou a lista de erros por campo.

export type Erros = Record<string, string>

export type Validado<T> = { ok: true; valor: T } | { ok: false; erros: Erros }

const TELEFONE_E164 = /^\+[1-9]\d{9,14}$/
const DATA_LOCAL = /^(\d{4})-(\d{2})-(\d{2})$/
const INSTANTE_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor.trim() : null
}

export function validarTelefone(valor: unknown): string | null {
  const t = typeof valor === 'string' ? valor.replace(/[\s()-]/g, '') : ''
  return TELEFONE_E164.test(t) ? t : null
}

/** AAAA-MM-DD que existe no calendário. */
export function validarDataLocal(valor: unknown): string | null {
  const t = texto(valor)
  const m = t ? DATA_LOCAL.exec(t) : null
  if (!t || !m) return null
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const d = new Date(Date.UTC(ano, mes - 1, dia))
  const confere = d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
  return confere ? t : null
}

/** Instante ISO 8601 com fuso explícito (Z ou deslocamento), devolvido como Date. */
export function validarInstante(valor: unknown): Date | null {
  const t = texto(valor)
  if (!t || !INSTANTE_ISO.test(t)) return null
  const d = new Date(t)
  return Number.isNaN(d.getTime()) ? null : d
}

export interface NovoAgendamento {
  profissionalId: string
  servicoId: string
  inicio: Date
  clienteNome: string
  clienteTelefone: string
}

function objeto(corpo: unknown): Record<string, unknown> | null {
  return typeof corpo === 'object' && corpo !== null && !Array.isArray(corpo) ? (corpo as Record<string, unknown>) : null
}

export function validarNovoAgendamento(corpo: unknown): Validado<NovoAgendamento> {
  const c = objeto(corpo)
  if (!c) return { ok: false, erros: { corpo: 'Envie um objeto JSON.' } }
  const erros: Erros = {}

  const profissionalId = texto(c.profissionalId)
  if (!profissionalId) erros.profissionalId = 'Informe o profissional.'
  const servicoId = texto(c.servicoId)
  if (!servicoId) erros.servicoId = 'Informe o serviço.'
  const inicio = validarInstante(c.inicio)
  if (!inicio) erros.inicio = 'Informe o início em ISO 8601 com fuso (ex.: 2026-12-10T12:00:00.000Z).'
  const clienteNome = texto(c.clienteNome)
  if (!clienteNome || clienteNome.length < 2 || clienteNome.length > 100) {
    erros.clienteNome = 'Informe o nome (de 2 a 100 caracteres).'
  }
  const clienteTelefone = validarTelefone(c.clienteTelefone)
  if (!clienteTelefone) erros.clienteTelefone = 'Informe o telefone no formato internacional (ex.: +5511900000001).'

  if (Object.keys(erros).length > 0 || !profissionalId || !servicoId || !inicio || !clienteNome || !clienteTelefone) {
    return { ok: false, erros }
  }
  return { ok: true, valor: { profissionalId, servicoId, inicio, clienteNome, clienteTelefone } }
}

export function validarReagendamento(corpo: unknown): Validado<{ inicio: Date }> {
  const c = objeto(corpo)
  if (!c) return { ok: false, erros: { corpo: 'Envie um objeto JSON.' } }
  const inicio = validarInstante(c.inicio)
  if (!inicio) return { ok: false, erros: { inicio: 'Informe o novo início em ISO 8601 com fuso.' } }
  return { ok: true, valor: { inicio } }
}
