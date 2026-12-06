import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { FluxoAgendamento } from '@/componentes/FluxoAgendamento'
import { EstadoVazio } from '@/componentes/base/EstadoVazio'
import ui from '@/componentes/ui.module.css'
import { obterBanco } from '@/db/conexao'
import { listarProfissionaisComServicos } from '@/db/profissionais'
import { utcParaLocal } from '@/lib/tempo'
import coluna from '../../coluna.module.css'

// Lê o banco a cada requisição, como a lista da página inicial.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Agendar — estúdio' }

export default async function PaginaAgendar({ params }: Readonly<{ params: Promise<{ profissional: string }> }>) {
  const { profissional: id } = await params
  const profissional = listarProfissionaisComServicos(obterBanco()).find((p) => p.id === id)
  if (!profissional) notFound()

  return (
    <div className={coluna.coluna}>
      <Link className={ui.voltar} href="/">
        ← Trocar de profissional
      </Link>
      <h1 className={ui.titulo}>Agendar horário</h1>
      <p className={ui.apoio}>Em poucos passos você garante o seu horário.</p>
      {profissional.servicos.length === 0 ? (
        <div role="status">
          <EstadoVazio frase={`${profissional.nome} ainda não tem serviços cadastrados.`} />
        </div>
      ) : (
        <FluxoAgendamento
          profissionalId={profissional.id}
          profissionalNome={profissional.nome}
          especialidade={profissional.especialidade}
          servicos={profissional.servicos.map((s) => ({ id: s.id, nome: s.nome, duracaoMin: s.duracaoMin }))}
          hoje={utcParaLocal(new Date()).data}
        />
      )}
    </div>
  )
}
