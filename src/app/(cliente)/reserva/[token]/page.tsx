import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AcoesReserva } from '@/componentes/AcoesReserva'
import styles from '@/componentes/reserva.module.css'
import ui from '@/componentes/ui.module.css'
import { obterBanco } from '@/db/conexao'
import { listarProfissionaisComServicos } from '@/db/profissionais'
import { formatarDataExtenso, formatarHora, utcParaLocal } from '@/lib/tempo'
import { contextoDoApp, detalhar } from '@/servicos/agendamentos'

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
    <>
      <Link className={ui.voltar} href="/">
        ← Página inicial
      </Link>
      <h1 className={ui.titulo}>Minha reserva</h1>
      <p className={ui.apoio}>Olá, {reserva.clienteNome}. Aqui você vê, reagenda ou cancela o seu horário.</p>

      {cancelada ? (
        <p className={ui.alerta} role="status" data-testid="reserva-cancelada">
          Esta reserva foi cancelada.
        </p>
      ) : null}

      <section className={ui.cartao} aria-labelledby="titulo-reserva">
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
            <dd data-testid="reserva-hora">
              {formatarHora(reserva.inicio)} às {formatarHora(reserva.fim)}
            </dd>
          </div>
          <div>
            <dt>Situação</dt>
            <dd>
              <span className={`${styles.etiqueta} ${cancelada ? styles['etiqueta--cancelada'] : styles['etiqueta--confirmada']}`} data-testid="reserva-situacao">
                {cancelada ? 'Cancelada' : 'Confirmada'}
              </span>
            </dd>
          </div>
        </dl>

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
    </>
  )
}
