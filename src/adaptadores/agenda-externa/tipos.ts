// Contrato do adaptador da agenda externa (docs/ARQUITETURA.md §5).
export interface Bloqueio {
  inicio: Date
  fim: Date
  titulo: string
}

export interface AgendaExterna {
  modo: 'simulado' | 'real'
  listarBloqueios(agendaExternaId: string, de: Date, ate: Date): Promise<Bloqueio[]>
}

/** Falha de integração com a agenda externa. O serviço a registra em `falhas` e devolve status 502. */
export class ErroAgendaExterna extends Error {
  constructor(mensagem: string, readonly detalhe?: unknown) {
    super(mensagem)
    this.name = 'ErroAgendaExterna'
  }
}
