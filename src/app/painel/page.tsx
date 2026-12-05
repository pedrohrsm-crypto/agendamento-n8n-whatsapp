import type { Metadata } from 'next'
import { obterBanco } from '@/db/conexao'
import {
  agendamentosNoIntervalo,
  buscarParaMensagem,
  eventosPendentes,
  ultimasFalhas,
  ultimasMensagens,
  type AgendamentoDoDia,
} from '@/db/mensagens'
import { listarProfissionaisComServicos } from '@/db/profissionais'
import { mascararNome, ocultarDadosNoTexto } from '@/lib/privacidade'
import { mascararTelefone } from '@/lib/telefone'
import { janelaDoDiaLocal, formatarDataHora, formatarHora, utcParaLocal } from '@/lib/tempo'
import styles from './painel.module.css'

// Painel de demonstração: sem login e só com dados fictícios. Lê o banco a cada requisição.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Painel — agendamento' }

const ROTULO_TIPO: Record<string, string> = {
  confirmacao: 'Confirmação',
  lembrete_24h: 'Lembrete de 24 h',
  lembrete_2h: 'Lembrete de 2 h',
  reagendamento: 'Reagendamento',
  cancelamento: 'Cancelamento',
}

function dataValida(texto: string | undefined): string | null {
  if (!texto || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null
  try {
    janelaDoDiaLocal(texto)
    return texto
  } catch {
    return null
  }
}

function porProfissional(itens: AgendamentoDoDia[]): { id: string; nome: string; itens: AgendamentoDoDia[] }[] {
  const grupos = new Map<string, { id: string; nome: string; itens: AgendamentoDoDia[] }>()
  for (const a of itens) {
    const g = grupos.get(a.profissionalId) ?? { id: a.profissionalId, nome: a.profissionalNome, itens: [] }
    g.itens.push(a)
    grupos.set(a.profissionalId, g)
  }
  return [...grupos.values()]
}

export default async function PaginaPainel({ searchParams }: Readonly<{ searchParams: Promise<{ data?: string }> }>) {
  const { data: pedida } = await searchParams
  const data = dataValida(pedida) ?? utcParaLocal(new Date()).data
  const banco = obterBanco()
  const { de, ate } = janelaDoDiaLocal(data)

  const doDia = agendamentosNoIntervalo(banco, de, ate)
  const profissionais = listarProfissionaisComServicos(banco)
  const grupos = porProfissional(doDia)
  // Telas públicas: o texto exibido troca o nome e o token da reserva (o texto gravado não muda).
  const mensagens = ultimasMensagens(banco, 20).map((m) => ({
    ...m,
    texto: ocultarDadosNoTexto(m.texto, buscarParaMensagem(banco, m.agendamentoId)?.clienteNome ?? ''),
  }))
  const pendentes = eventosPendentes(banco, 20)
  const falhas = ultimasFalhas(banco, 20)

  return (
    <>
      <h1 className={styles.titulo}>Painel de demonstração</h1>
      <p className={styles.apoio}>Sem login e com dados fictícios. O WhatsApp aqui é simulado: as mensagens aparecem na caixa abaixo.</p>

      <form className={styles.filtro} method="get" action="/painel">
        <label>
          Dia
          <input type="date" name="data" defaultValue={data} required />
        </label>
        <button type="submit">Ver dia</button>
      </form>

      <section className={styles.secao} aria-labelledby="titulo-agenda">
        <h2 id="titulo-agenda">Agendamentos do dia {data.split('-').reverse().join('/')}</h2>
        <div className={styles.grade}>
          {profissionais.map((p) => {
            const itens = grupos.find((g) => g.id === p.id)?.itens ?? []
            return (
              <article key={p.id} className={styles.cartao} data-testid="painel-profissional">
                <h3>{p.nome}</h3>
                {itens.length === 0 ? (
                  <p className={styles.vazio}>Nenhum agendamento.</p>
                ) : (
                  <ul className={styles.lista}>
                    {itens.map((a) => (
                      <li key={a.id} className={a.status === 'cancelado' ? styles.cancelado : undefined} data-testid="painel-agendamento" data-agendamento-id={a.id}>
                        <strong>{formatarHora(a.inicio)}</strong> · {a.servicoNome} · {mascararNome(a.clienteNome)}
                        {a.status === 'cancelado' ? ' (cancelado)' : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            )
          })}
        </div>
      </section>

      <section className={styles.secao} aria-labelledby="titulo-mensagens">
        <h2 id="titulo-mensagens">Caixa do WhatsApp (simulada)</h2>
        {mensagens.length === 0 ? (
          <p className={styles.vazio}>Nenhuma mensagem ainda. Faça uma reserva para ver a confirmação chegar.</p>
        ) : (
          <div className={styles.caixa} data-testid="caixa-whatsapp">
            {mensagens.map((m) => (
              <p key={m.id} className={`${styles.balao} ${m.status === 'falhou' ? styles['balao--falhou'] : ''}`} data-testid="mensagem">
                <span className={styles.balao__meta}>
                  <span>{ROTULO_TIPO[m.tipo] ?? m.tipo}</span>
                  <span>para {mascararTelefone(m.telefone)}</span>
                  <span>{formatarDataHora(m.criadoEm)}</span>
                  <span>modo {m.modo}</span>
                  <span className={`${styles.etiqueta} ${styles[`etiqueta--${m.status}`]}`}>{m.status === 'enviada' ? 'Enviada' : 'Falhou'}</span>
                </span>
                {m.texto}
                {m.erro ? <span className={styles.balao__meta}> Erro: {m.erro}</span> : null}
              </p>
            ))}
          </div>
        )}
      </section>

      <section className={styles.secao} aria-labelledby="titulo-eventos">
        <h2 id="titulo-eventos">Eventos pendentes de entrega ao n8n</h2>
        {pendentes.length === 0 ? (
          <p className={styles.vazio}>Nenhum evento pendente.</p>
        ) : (
          <div className={styles['tabela-rolagem']}>
            <table className={styles.tabela} data-testid="eventos-pendentes">
              <thead>
                <tr>
                  <th scope="col">Evento</th>
                  <th scope="col">Agendamento</th>
                  <th scope="col">Criado em</th>
                  <th scope="col">Tentativas</th>
                  <th scope="col">Último erro</th>
                </tr>
              </thead>
              <tbody>
                {pendentes.map((e) => (
                  <tr key={e.id}>
                    <td>{e.tipo}</td>
                    <td>#{e.agendamentoId}</td>
                    <td>{formatarDataHora(e.criadoEm)}</td>
                    <td>{e.tentativas}</td>
                    <td>{e.ultimoErro ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={styles.secao} aria-labelledby="titulo-falhas">
        <h2 id="titulo-falhas">Falhas registradas</h2>
        {falhas.length === 0 ? (
          <p className={styles.vazio}>Nenhuma falha registrada.</p>
        ) : (
          <div className={styles['tabela-rolagem']}>
            <table className={styles.tabela} data-testid="falhas">
              <thead>
                <tr>
                  <th scope="col">Quando</th>
                  <th scope="col">Origem</th>
                  <th scope="col">Fluxo</th>
                  <th scope="col">Mensagem</th>
                </tr>
              </thead>
              <tbody>
                {falhas.map((f) => (
                  <tr key={f.id}>
                    <td>{formatarDataHora(f.criadoEm)}</td>
                    <td>{f.origem}</td>
                    <td>{f.fluxo ?? '—'}</td>
                    <td>{f.mensagem}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
