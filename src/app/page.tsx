import { obterBanco } from '@/db/conexao'
import { listarProfissionaisComServicos } from '@/db/profissionais'
import styles from './page.module.css'

// Lê o banco a cada requisição: a lista vem dos dados, não do build.
export const dynamic = 'force-dynamic'

export default function PaginaInicial() {
  const profissionais = listarProfissionaisComServicos(obterBanco())

  return (
    <>
      <h1 className={styles.titulo}>Nossos profissionais</h1>
      <p className={styles.apoio}>Escolha com quem você quer agendar.</p>

      {profissionais.length === 0 ? (
        <p role="status">Nenhum profissional cadastrado no momento.</p>
      ) : (
        <ul className={styles.lista} aria-label="Profissionais">
          {profissionais.map((p) => (
            <li key={p.id} className={styles.cartao} data-testid="profissional">
              <h2 className={styles.nome}>{p.nome}</h2>
              <p className={styles.especialidade}>{p.especialidade}</p>
              <ul className={styles.servicos} aria-label={`Serviços de ${p.nome}`}>
                {p.servicos.map((s) => (
                  <li key={s.id}>
                    {s.nome} <span className={styles.duracao}>· {s.duracaoMin} min</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
