'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { formatarDataExtenso, formatarHora } from '@/lib/tempo'
import { Icone } from './base/Icones'
import { MENSAGEM_HORARIO_OCUPADO, postarJson, type ErroApi } from './api-cliente'
import comuns from './cliente.module.css'
import styles from './fluxo.module.css'
import { SeletorHorario } from './SeletorHorario'
import ui from './ui.module.css'

export interface ServicoDaTela {
  id: string
  nome: string
  duracaoMin: number
}

interface Props {
  profissionalId: string
  profissionalNome: string
  especialidade: string
  servicos: ServicoDaTela[]
  hoje: string
}

type Passo = 'servico' | 'horario' | 'dados' | 'sucesso'
const PASSOS: { id: Exclude<Passo, 'sucesso'>; rotulo: string }[] = [
  { id: 'servico', rotulo: 'Serviço' },
  { id: 'horario', rotulo: 'Data e horário' },
  { id: 'dados', rotulo: 'Seus dados' },
]
const TITULOS: Record<Passo, string> = {
  servico: 'Escolha o serviço',
  horario: 'Escolha a data e o horário',
  dados: 'Seus dados',
  sucesso: 'Reserva confirmada',
}

export function FluxoAgendamento({ profissionalId, profissionalNome, especialidade, servicos, hoje }: Readonly<Props>) {
  const [passo, setPasso] = useState<Passo>('servico')
  const [servicoId, setServicoId] = useState<string | null>(null)
  const [data, setData] = useState(hoje)
  const [inicio, setInicio] = useState<string | null>(null)
  const [versaoGrade, setVersaoGrade] = useState(0)
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<ErroApi | null>(null)
  const [token, setToken] = useState<string | null>(null)

  const titulo = useRef<HTMLHeadingElement>(null)
  const primeiraRenderizacao = useRef(true)
  useEffect(() => {
    // Leva o foco ao título do passo novo (leitor de tela e teclado seguem o fluxo).
    if (primeiraRenderizacao.current) {
      primeiraRenderizacao.current = false
      return
    }
    titulo.current?.focus()
  }, [passo])

  const servico = servicos.find((s) => s.id === servicoId) ?? null
  const indice = PASSOS.findIndex((p) => p.id === passo)

  async function reservar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!servico || !inicio || enviando) return
    setEnviando(true)
    setErro(null)
    const r = await postarJson<{ token: string }>('/api/agendamentos', {
      profissionalId,
      servicoId: servico.id,
      inicio,
      clienteNome: nome,
      clienteTelefone: telefone,
    })
    setEnviando(false)
    if (r.ok) {
      setToken(r.dados.token)
      setPasso('sucesso')
      return
    }
    if (r.erro.status === 409 && r.erro.codigo === 'conflito') {
      // Alguém reservou antes: volta para a grade já recarregada.
      setInicio(null)
      setVersaoGrade((v) => v + 1)
      setErro({ ...r.erro, mensagem: MENSAGEM_HORARIO_OCUPADO })
      setPasso('horario')
      return
    }
    setErro(r.erro)
  }

  return (
    <div className={styles.fluxo} data-testid="fluxo-agendamento">
      <p className={styles.quem}>
        <strong>{profissionalNome}</strong> · {especialidade}
      </p>

      {passo !== 'sucesso' ? (
        <div className={styles.barra}>
          <ol className={styles.passos} aria-label="Passos do agendamento">
            {PASSOS.map((p, i) => {
              const atual = p.id === passo
              const feito = i < indice
              return (
                <li key={p.id} className={styles.passo} aria-current={atual ? 'step' : undefined} data-feito={feito}>
                  <span className={`${styles.numero} ${atual ? styles['numero--atual'] : ''}`} aria-hidden="true">
                    {feito ? <Icone nome="check" /> : i + 1}
                  </span>
                  <span className={styles.rotulo}>
                    {p.rotulo}
                    {feito ? <span className={styles.so_leitor}> (concluído)</span> : null}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      ) : null}

      <section className={`${ui.folha} ${passo === 'sucesso' ? ui['folha--confirmacao'] : ''}`} aria-labelledby="titulo-passo">
        <h2 id="titulo-passo" ref={titulo} tabIndex={-1} className={styles.titulo_passo}>
          {TITULOS[passo]}
        </h2>

        {passo === 'servico' ? (
          <>
            <ul className={styles.servicos}>
              {servicos.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className={styles.servico}
                    aria-pressed={servicoId === s.id}
                    onClick={() => {
                      setServicoId(s.id)
                      setInicio(null)
                    }}
                  >
                    <span className={styles.servico__nome}>{s.nome}</span>
                    <span className={styles.servico__duracao}>{s.duracaoMin} min</span>
                    {servicoId === s.id ? <Icone nome="check" className={styles.servico__marca} /> : null}
                  </button>
                </li>
              ))}
            </ul>
            <div className={ui.botoes}>
              <button type="button" className={ui.botao} disabled={!servico} onClick={() => setPasso('horario')}>
                Continuar
              </button>
            </div>
          </>
        ) : null}

        {passo === 'horario' && servico ? (
          <>
            <p className={ui.dica}>
              {servico.nome} · <span className={comuns.mono}>{servico.duracaoMin} min</span> · horários no fuso de São Paulo
            </p>
            {erro ? (
              <p className={`${ui.alerta} ${comuns.com_icone}`} role="alert">
                <Icone nome="alerta" />
                {erro.mensagem}
              </p>
            ) : null}
            <SeletorHorario
              profissionalId={profissionalId}
              servicoId={servico.id}
              hoje={hoje}
              data={data}
              onData={setData}
              valor={inicio}
              versao={versaoGrade}
              onEscolher={(valor) => {
                setInicio(valor)
                setErro(null)
              }}
            />
            <div className={ui.botoes}>
              <button type="button" className={`${ui.botao} ${ui['botao--secundario']}`} onClick={() => setPasso('servico')}>
                Voltar
              </button>
              <button type="button" className={ui.botao} disabled={!inicio} onClick={() => setPasso('dados')}>
                Continuar
              </button>
            </div>
          </>
        ) : null}

        {passo === 'dados' && servico && inicio ? (
          <form onSubmit={(e) => void reservar(e)} noValidate>
            <p className={styles.resumo}>
              {servico.nome} com {profissionalNome}
              <br />
              <strong>
                {formatarDataExtenso(inicio)}, às <span className={comuns.mono}>{formatarHora(inicio)}</span>
              </strong>
            </p>
            <p className={`${ui.aviso} ${comuns.com_icone}`} role="note">
              <Icone nome="alerta" />
              Demonstração: não use dados reais. Nenhuma mensagem é enviada de verdade.
            </p>
            {erro ? (
              <p className={`${ui.alerta} ${comuns.com_icone}`} role="alert">
                <Icone nome="alerta" />
                {erro.mensagem}
              </p>
            ) : null}
            <div className={ui.campo}>
              <label htmlFor="cliente-nome">Nome</label>
              <input
                id="cliente-nome"
                name="nome"
                type="text"
                autoComplete="off"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                aria-invalid={erro?.erros?.clienteNome ? true : undefined}
                aria-describedby={erro?.erros?.clienteNome ? 'erro-nome' : undefined}
              />
              {erro?.erros?.clienteNome ? (
                <p id="erro-nome" className={`${ui.erro} ${styles.erro_campo}`}>
                  <Icone nome="alerta" />
                  {erro.erros.clienteNome}
                </p>
              ) : null}
            </div>
            <div className={ui.campo}>
              <label htmlFor="cliente-telefone">Telefone com DDD e país</label>
              <input
                id="cliente-telefone"
                name="telefone"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="+55 11 90000-0001"
                required
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                aria-invalid={erro?.erros?.clienteTelefone ? true : undefined}
                aria-describedby={erro?.erros?.clienteTelefone ? 'erro-telefone dica-telefone' : 'dica-telefone'}
              />
              <p id="dica-telefone" className={ui.dica}>
                Formato internacional, por exemplo +55 11 90000-0001 (número fictício).
              </p>
              {erro?.erros?.clienteTelefone ? (
                <p id="erro-telefone" className={`${ui.erro} ${styles.erro_campo}`}>
                  <Icone nome="alerta" />
                  {erro.erros.clienteTelefone}
                </p>
              ) : null}
            </div>
            <div className={ui.botoes}>
              <button type="button" className={`${ui.botao} ${ui['botao--secundario']}`} onClick={() => setPasso('horario')}>
                Voltar
              </button>
              <button type="submit" className={ui.botao} disabled={enviando}>
                {enviando ? 'Reservando…' : 'Confirmar reserva'}
              </button>
            </div>
          </form>
        ) : null}

        {passo === 'sucesso' && token && servico && inicio ? (
          <div>
            <p className={styles.confirmado} role="status">
              <span className={styles.display} data-testid="hora-confirmada">
                {formatarHora(inicio)}
              </span>
              <span className={styles.confirmado__data}>{formatarDataExtenso(inicio)}</span>
              <span className={styles.confirmado__servico}>
                {servico.nome} com {profissionalNome}
              </span>
            </p>
            <p>Guarde o link da sua reserva. É por ele que você vê, reagenda ou cancela:</p>
            <p className={styles.link_reserva}>
              <Link href={`/reserva/${token}`} data-testid="link-reserva">
                /reserva/{token}
              </Link>
            </p>
            <div className={ui.botoes}>
              <Link className={ui.botao} href={`/reserva/${token}`}>
                Abrir minha reserva
              </Link>
              <Link className={`${ui.botao} ${ui['botao--secundario']}`} href="/painel">
                Ver a mensagem simulada no painel
              </Link>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  )
}
