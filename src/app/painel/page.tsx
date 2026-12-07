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
import type { OrigemFalha } from '@/db/falhas'
import { listarProfissionaisComServicos } from '@/db/profissionais'
import { mascararNome, ocultarDadosNoTexto } from '@/lib/privacidade'
import { mascararTelefone } from '@/lib/telefone'
import { janelaDoDiaLocal, formatarDataHora, formatarHora, utcParaLocal } from '@/lib/tempo'
import { Chip } from '@/componentes/base/Chip'
import { EstadoVazio } from '@/componentes/base/EstadoVazio'
import { Icone } from '@/componentes/base/Icones'
import ui from '@/componentes/ui.module.css'
import { AbasPainel, type AbaPainel } from './AbasPainel'
import { AgendaColunas } from './AgendaColunas'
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

/** Canal da falha como aparece na tela: nenhum nome de plataforma de mensagens (A6); o valor gravado não muda. */
const ROTULO_ORIGEM: Record<OrigemFalha, string> = { whatsapp: 'Mensageiro', n8n: 'n8n', app: 'Aplicativo', agenda: 'Agenda externa' }

/** A página lê as últimas 20 falhas (A10, sem consulta nova): com 20, o contador diz "20+" em vez de afirmar um total que não mediu. */
const LIMITE_FALHAS = 20

const ABAS: AbaPainel[] = [
  { id: 'agenda', rotulo: 'Agenda' },
  { id: 'mensagens', rotulo: 'Mensagens' },
  { id: 'eventos', rotulo: 'Eventos pendentes' },
  { id: 'falhas', rotulo: 'Falhas' },
]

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
  const falhas = ultimasFalhas(banco, LIMITE_FALHAS)

  const agora = utcParaLocal(new Date())
  const marcarAgora = data === agora.data
  // A linha "agora" entra antes do primeiro horário do dia que ainda não passou (hora no fuso de exibição).
  const indiceAgora = (itens: AgendamentoDoDia[]): number => {
    const i = itens.findIndex((a) => formatarHora(a.inicio) > agora.hora)
    return i === -1 ? itens.length : i
  }

  return (
    <div className={styles.pagina}>
      <div className={styles.topo}>
        <div>
          <h1 className={styles.titulo}>Painel de demonstração</h1>
          <p className={styles.apoio}>Sem login e com dados fictícios. O envio de mensagens aqui é simulado: elas aparecem na caixa abaixo.</p>
        </div>
        <Chip variante={falhas.length > 0 ? 'erro' : 'neutro'} icone="alerta">
          <span className={styles.numero} data-testid="contador-falhas">{falhas.length >= LIMITE_FALHAS ? `${LIMITE_FALHAS}+` : falhas.length}</span> {falhas.length === 1 ? 'falha registrada' : 'falhas registradas'}
        </Chip>
      </div>

      <AbasPainel abas={ABAS} />

      <form className={styles.filtro} method="get" action="/painel">
        <div className={`${ui.campo} ${styles.campoFiltro}`}>
          <label htmlFor="filtro-data">Dia</label>
          <input id="filtro-data" type="date" name="data" defaultValue={data} required />
        </div>
        <button type="submit" className={ui.botao}>
          Ver dia
        </button>
      </form>

      <section id="agenda" className={styles.secao} aria-labelledby="titulo-agenda">
        <h2 id="titulo-agenda">Agendamentos do dia {data.split('-').reverse().join('/')}</h2>
        <AgendaColunas profissionais={profissionais.map((p) => ({ id: p.id, nome: p.nome }))}>
          {profissionais.map((p) => {
            const itens = grupos.find((g) => g.id === p.id)?.itens ?? []
            const aqui = marcarAgora ? indiceAgora(itens) : -1
            const marca = (
              <li key="agora" className={styles.agora} data-testid="linha-agora">
                <span>agora {agora.hora}</span>
              </li>
            )
            return (
              <article key={p.id} className={`${ui.folha} ${styles.cartao}`} data-testid="painel-profissional">
                <h3>{p.nome}</h3>
                {itens.length === 0 ? (
                  <>
                    <p className={styles.vazio}>Nenhum agendamento.</p>
                    {marcarAgora ? <ul className={styles.lista}>{marca}</ul> : null}
                  </>
                ) : (
                  <ul className={styles.lista}>
                    {itens.flatMap((a, i) => [
                      ...(i === aqui ? [marca] : []),
                      <li key={a.id} className={a.status === 'cancelado' ? styles.cancelado : undefined} data-testid="painel-agendamento" data-agendamento-id={a.id}>
                        <strong className={styles.hora}>{formatarHora(a.inicio)}</strong> · {a.servicoNome} · {mascararNome(a.clienteNome)}
                        {a.status === 'cancelado' ? ' (cancelado)' : ''}
                      </li>,
                    ])}
                    {aqui === itens.length ? marca : null}
                  </ul>
                )}
              </article>
            )
          })}
        </AgendaColunas>
      </section>

      <section id="mensagens" className={styles.secao} aria-labelledby="titulo-mensagens">
        <h2 id="titulo-mensagens">Caixa de mensagens (simulada)</h2>
        {mensagens.length === 0 ? (
          <EstadoVazio frase="Nenhuma mensagem ainda. Faça uma reserva para ver a confirmação chegar." />
        ) : (
          <div className={styles.caixa} data-testid="caixa-whatsapp">
            {mensagens.map((m) => (
              <p key={m.id} className={`${styles.balao} ${m.status === 'falhou' ? styles['balao--falhou'] : ''}`} data-testid="mensagem">
                <span className={styles.balao__meta}>
                  <Icone nome="balao" />
                  <span className={styles.balao__tipo}>{ROTULO_TIPO[m.tipo] ?? m.tipo}</span>
                  <span>
                    para <span className={styles.mono}>{mascararTelefone(m.telefone)}</span>
                  </span>
                  <span className={styles.mono}>{formatarDataHora(m.criadoEm)}</span>
                  <Chip variante="neutro" icone="relogio">modo {m.modo}</Chip>
                  {m.status === 'enviada' ? (
                    <Chip variante="sucesso" icone="check">
                      Enviada
                    </Chip>
                  ) : (
                    <Chip variante="erro" icone="alerta">
                      Falhou
                    </Chip>
                  )}
                </span>
                {m.texto}
                {m.erro ? <span className={styles.balao__erro}>Erro: {m.erro}</span> : null}
              </p>
            ))}
          </div>
        )}
      </section>

      <section id="eventos" className={styles.secao} aria-labelledby="titulo-eventos">
        <h2 id="titulo-eventos">Eventos pendentes de entrega ao n8n</h2>
        {pendentes.length === 0 ? (
          <EstadoVazio frase="Nenhum evento pendente." />
        ) : (
          <>
            <p className={`${ui.dica} ${styles.dicaRolagem}`}>Role a tabela para o lado para ver todas as colunas.</p>
            <div className={styles['tabela-rolagem']} role="region" aria-label="Tabela de eventos pendentes (role para o lado)" tabIndex={0}>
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
                      <td className={styles.mono}>{e.tipo}</td>
                      <td className={styles.mono}>#{e.agendamentoId}</td>
                      <td className={styles.mono}>{formatarDataHora(e.criadoEm)}</td>
                      <td className={styles.mono}>{e.tentativas}</td>
                      <td>{e.ultimoErro ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section id="falhas" className={styles.secao} aria-labelledby="titulo-falhas">
        <h2 id="titulo-falhas">Falhas registradas</h2>
        {falhas.length === 0 ? (
          <EstadoVazio frase="Nenhuma falha registrada." />
        ) : (
          <>
            <p className={`${ui.dica} ${styles.dicaRolagem}`}>Role a tabela para o lado para ver todas as colunas.</p>
            <div className={styles['tabela-rolagem']} role="region" aria-label="Tabela de falhas registradas (role para o lado)" tabIndex={0}>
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
                      <td className={styles.mono}>{formatarDataHora(f.criadoEm)}</td>
                      <td>{ROTULO_ORIGEM[f.origem as OrigemFalha] ?? f.origem}</td>
                      <td>{f.fluxo ? (ROTULO_TIPO[f.fluxo] ?? f.fluxo) : '—'}</td>
                      <td>{f.mensagem}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
