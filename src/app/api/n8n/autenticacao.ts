// Chave do n8n no cabeçalho `x-chave-n8n`. Comparação em tempo constante; a chave nunca vai para log.
import { createHash, timingSafeEqual } from 'node:crypto'
import { obterConfig } from '@/lib/config'

function resumo(valor: string): Buffer {
  return createHash('sha256').update(valor).digest()
}

export function chaveValida(recebida: string | null, esperada: string): boolean {
  if (!recebida) return false
  return timingSafeEqual(resumo(recebida), resumo(esperada))
}

/** `null` se autorizado; senão a resposta 401 pronta. */
export function exigirChaveN8n(request: Request): Response | null {
  if (chaveValida(request.headers.get('x-chave-n8n'), obterConfig().n8n.chaveApp)) return null
  return Response.json({ erro: 'nao_autorizado', mensagem: 'Cabeçalho x-chave-n8n ausente ou inválido.' }, { status: 401 })
}

export async function lerJson(request: Request): Promise<{ ok: true; corpo: unknown } | { ok: false; resposta: Response }> {
  try {
    return { ok: true, corpo: await request.json() }
  } catch {
    return { ok: false, resposta: Response.json({ erro: 'validacao', mensagem: 'O corpo precisa ser um JSON válido.' }, { status: 422 }) }
  }
}
