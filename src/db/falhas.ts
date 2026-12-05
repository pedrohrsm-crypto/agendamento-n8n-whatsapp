import type { Banco } from './arquivo'

export type OrigemFalha = 'app' | 'n8n' | 'whatsapp' | 'agenda'

export interface NovaFalha {
  origem: OrigemFalha
  fluxo: string | null
  mensagem: string
  detalhe?: unknown
}

/** Registra uma falha de integração na tabela `falhas`. Confere a linha gravada. */
export function registrarFalha(banco: Banco, falha: NovaFalha, agora: Date): number {
  const escrita = banco
    .prepare('INSERT INTO falhas (origem, fluxo, mensagem, detalhe, criado_em) VALUES (?, ?, ?, ?, ?)')
    .run(
      falha.origem,
      falha.fluxo,
      falha.mensagem,
      falha.detalhe === undefined ? null : JSON.stringify(falha.detalhe),
      agora.toISOString(),
    )
  if (escrita.changes !== 1) throw new Error(`Registro de falha afetou ${escrita.changes} linhas (esperado 1)`)
  return Number(escrita.lastInsertRowid)
}
