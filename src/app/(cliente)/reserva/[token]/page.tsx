import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AcoesReserva } from '@/componentes/AcoesReserva'
import { Chip } from '@/componentes/base/Chip'
import { Icone } from '@/componentes/base/Icones'
import comuns from '@/componentes/cliente.module.css'
import styles from '@/componentes/reserva.module.css'
import ui from '@/componentes/ui.module.css'
import { obterBanco } from '@/db/conexao'
import { listarProfissionaisComServicos } from '@/db/profissionais'
import { formatarData, formatarDataExtenso, formatarHora, utcParaLocal } from '@/lib/tempo'
import { contextoDoApp, detalhar } from '@/servicos/agendamentos'
import coluna from '../../coluna.module.css'

export const dynamic = 'force-dynamic'
// O link da reserva é pessoal: fica fora de buscadores.
export const metadata: Metadata = { title: 'Minha reserva — estúdio', robots: { index: false, follow: false } }

export default async function PaginaReserva({ params }: Readonly<{ params: Promise<{ token: string }> }>) {
  const { token } = await params
  const r = detalhar(contextoDoApp(), token)
  if (!r.ok) {
    if (r.status === 404) notFound()
    throw new Error(`Falha ao carregar a reserva: ${r.codigo}`) // vira a tela de erro do Next; nunca é descartada
  }
  const reserva = r.valor

  const profissional = listarProfissionaisComServicos(obterBanco()).find((p) => p.id === reserva.profissionalId)
  const servico = profissional?.servicos.find((s) => s.id === reserva.servicoId)
  const cancelada = reserva.status === 'cancelado'

  return (
    <div className={coluna.coluna}>
      <Link className={ui.voltar} href="/">
        ← Página inicial
      </Link>
      <h1 className={ui.titulo}>Minha reserva</h1>
      <p className={ui.apoio}>Olá, {reserva.clienteNome}. Aqui você vê, reagenda ou cancela o seu horário.</p>

      {cancelada ? (
        <p className={`${ui.alerta} ${comuns.com_icone}`} role="status" data-testid="reserva-cancelada">
          <Icone nome="alerta" />
          Esta reserva foi cancelada.
        </p>
      ) : null}

      <section className={ui.folha} aria-labelledby="titulo-reserva">
        <h2 id="titulo-reserva" className={styles.titulo}>
          {servico?.nome ?? 'Serviço'} com {profissional?.nome ?? 'profissional'}
        </h2>
        <dl className={styles.detalhes}>
          <div>
            <dt>Data</dt>
            <dd data-testid="reserva-data">{formatarDataExtenso(reserva.inicio)}</dd>
          </div>
          <div>
            <dt>Horário</dt>
            <dd data-testid="reserva-hora" className={`${comuns.mono} ${styles.hora}`}>
              {formatarHora(reserva.inicio)} às {formatarHora(reserva.fim)}
            </dd>
          </div>
          <div>
            <dt>Situação</dt>
            <dd>
              <span data-testid="reserva-situacao">
                {cancelada ? (
                  <Chip variante="erro" icone="alerta">
                    Cancelado
                  </Chip>
                ) : (
                  <Chip variante="sucesso" icone="check">
                    Agendado
                  </Chip>
                )}
              </span>
            </dd>
          </div>
        </dl>

        {/* Linha do tempo só com o que a reserva guarda: ela existe, o atendimento tem hora e o status pode ser cancelado. */}
        <ol className={styles.tempo} aria-label="Andamento da reserva">
          <li className={styles.tempo__marco} data-estado="feito">
            <Icone nome="check" />
            <span>Reserva registrada</span>
          </li>
          {cancelada ? (
            <li className={styles.tempo__marco} data-estado="cancelado">
              <Icone nome="alerta" />
              <span>Reserva cancelada</span>
            </li>
          ) : (
            <li className={styles.tempo__marco} data-estado="marcado">
              <Icone nome="relogio" />
              <span>
                Atendimento em <span className={comuns.mono}>{formatarData(reserva.inicio)}</span> às{' '}
                <span className={comuns.mono}>{formatarHora(reserva.inicio)}</span>
              </span>
            </li>
          )}
        </ol>

        {cancelada ? (
          <div className={ui.botoes}>
            <Link className={ui.botao} href={`/agendar/${reserva.profissionalId}`}>
              Agendar outro horário
            </Link>
          </div>
        ) : (
          <AcoesReserva
            token={token}
            profissionalId={reserva.profissionalId}
            servicoId={reserva.servicoId}
            hoje={utcParaLocal(new Date()).data}
            inicioAtual={reserva.inicio}
          />
        )}
      </section>
    </div>
  )
}
