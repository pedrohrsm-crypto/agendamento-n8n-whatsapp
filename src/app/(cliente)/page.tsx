import Link from 'next/link'
import { EstadoVazio } from '@/componentes/base/EstadoVazio'
import { Icone } from '@/componentes/base/Icones'
import ui from '@/componentes/ui.module.css'
import { obterBanco } from '@/db/conexao'
import { TOKEN_RESERVA_DEMO } from '@/db/seed-demo'
import { listarProfissionaisComServicos } from '@/db/profissionais'
import { demoSomenteLeitura } from '@/lib/demo'
import styles from './page.module.css'

// Lê o banco a cada requisição: a lista vem dos dados, não do build.
export const dynamic = 'force-dynamic'

/** Duas iniciais do nome, para o avatar (sem foto: nada de imagem de pessoa real). */
function iniciais(nome: string): string {
  const partes = nome.split(/\s+/).filter(Boolean)
  const primeira = partes[0]?.[0] ?? ''
  const ultima = partes.length > 1 ? (partes.at(-1)?.[0] ?? '') : ''
  return `${primeira}${ultima}`.toUpperCase()
}

export default function PaginaInicial() {
  const profissionais = listarProfissionaisComServicos(obterBanco())

  return (
    <>
      <h1 className={styles.titulo}>Nossos profissionais</h1>
      <p className={styles.apoio}>Escolha com quem você quer agendar.</p>
      {demoSomenteLeitura() ? (
        <p className={styles.atalhos} data-testid="atalhos-demo">
          <Icone nome="calendario" />
          <span>
            Na demonstração: <Link href={`/reserva/${TOKEN_RESERVA_DEMO}`}>ver uma reserva de exemplo</Link> ·{' '}
            <Link href="/painel">abrir o painel</Link>
          </span>
        </p>
      ) : null}

      {profissionais.length === 0 ? (
        <div role="status">
          <EstadoVazio frase="Nenhum profissional cadastrado no momento." />
        </div>
      ) : (
        <ul className={styles.lista} aria-label="Profissionais">
          {profissionais.map((p) => (
            <li key={p.id} className={`${ui.folha} ${styles.cartao}`} data-testid="profissional">
              <div className={styles.topo}>
                <span className={styles.avatar} aria-hidden="true">
                  {iniciais(p.nome)}
                </span>
                <div>
                  <h2 className={styles.nome}>{p.nome}</h2>
                  <p className={styles.especialidade}>{p.especialidade}</p>
                </div>
              </div>
              <ul className={styles.servicos} aria-label={`Serviços de ${p.nome}`}>
                {p.servicos.map((s) => (
                  <li key={s.id} className={styles.servico}>
                    <span>{s.nome}</span>
                    <span className={styles.duracao}>{s.duracaoMin} min</span>
                  </li>
                ))}
              </ul>
              <Link className={`${ui.botao} ${styles.agendar}`} href={`/agendar/${p.id}`}>
                Agendar com {p.nome.split(' ')[0]}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
