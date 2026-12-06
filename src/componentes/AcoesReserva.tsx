'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { formatarDataExtenso, formatarHora } from '@/lib/tempo'
import { MENSAGEM_HORARIO_OCUPADO, postarJson } from './api-cliente'
import { Icone } from './base/Icones'
import comuns from './cliente.module.css'
import styles from './reserva.module.css'
import { SeletorHorario } from './SeletorHorario'
import ui from './ui.module.css'

interface Props {
  token: string
  profissionalId: string
  servicoId: string
  hoje: string
  inicioAtual: string
}

type Modo = 'inicial' | 'reagendando' | 'cancelando'

export function AcoesReserva({ token, profissionalId, servicoId, hoje, inicioAtual }: Readonly<Props>) {
  const router = useRouter()
  const [modo, setModo] = useState<Modo>('inicial')
  const [data, setData] = useState(hoje)
  const [novoInicio, setNovoInicio] = useState<string | null>(null)
  const [versaoGrade, setVersaoGrade] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (modo !== 'inicial') titulo.current?.focus()
  }, [modo])

  function abrir(proximo: Modo) {
    setModo(proximo)
    setErro(null)
    setAviso(null)
    setNovoInicio(null)
  }

  async function reagendar() {
    if (!novoInicio || enviando) return
    setEnviando(true)
    setErro(null)
    const r = await postarJson(`/api/agendamentos/${encodeURIComponent(token)}/reagendar`, { inicio: novoInicio })
    setEnviando(false)
    if (r.ok) {
      setAviso(`Reserva reagendada para ${formatarDataExtenso(novoInicio)}, às ${formatarHora(novoInicio)}.`)
      setModo('inicial')
      setNovoInicio(null)
      router.refresh()
      return
    }
    if (r.erro.status === 409 && r.erro.codigo === 'conflito') {
      setNovoInicio(null)
      setVersaoGrade((v) => v + 1)
      setErro(MENSAGEM_HORARIO_OCUPADO)
      return
    }
    setErro(r.erro.mensagem)
  }

  async function cancelar() {
    if (enviando) return
    setEnviando(true)
    setErro(null)
    const r = await postarJson(`/api/agendamentos/${encodeURIComponent(token)}/cancelar`)
    setEnviando(false)
    if (r.ok) {
      router.refresh() // a página passa a mostrar a reserva como cancelada
      return
    }
    setErro(r.erro.mensagem)
  }

  return (
    <div>
      {aviso ? (
        <p className={`${ui.sucesso} ${comuns.com_icone}`} role="status" data-testid="aviso-reserva">
          <Icone nome="check" />
          {aviso}
        </p>
      ) : null}

      {modo === 'inicial' ? (
        <div className={ui.botoes}>
          <button type="button" className={ui.botao} onClick={() => abrir('reagendando')}>
            Reagendar
          </button>
          <button type="button" className={`${ui.botao} ${styles.cancelar}`} onClick={() => abrir('cancelando')}>
            Cancelar reserva
          </button>
        </div>
      ) : null}

      {modo === 'reagendando' ? (
        <section className={styles.painel} aria-labelledby="titulo-reagendar">
          <h3 id="titulo-reagendar" ref={titulo} tabIndex={-1}>
            Escolha o novo horário
          </h3>
          {erro ? (
            <p className={`${ui.alerta} ${comuns.com_icone}`} role="alert">
              <Icone nome="alerta" />
              {erro}
            </p>
          ) : null}
          <SeletorHorario
            profissionalId={profissionalId}
            servicoId={servicoId}
            hoje={hoje}
            data={data}
            onData={setData}
            valor={novoInicio}
            versao={versaoGrade}
            onEscolher={(valor) => {
              setNovoInicio(valor)
              setErro(null)
            }}
          />
          <p className={ui.dica}>
            Horário atual: {formatarDataExtenso(inicioAtual)}, às <span className={comuns.mono}>{formatarHora(inicioAtual)}</span>.
          </p>
          <div className={ui.botoes}>
            <button type="button" className={`${ui.botao} ${ui['botao--secundario']}`} onClick={() => abrir('inicial')}>
              Voltar
            </button>
            <button type="button" className={ui.botao} disabled={!novoInicio || enviando} onClick={() => void reagendar()}>
              {enviando ? 'Reagendando…' : 'Confirmar novo horário'}
            </button>
          </div>
        </section>
      ) : null}

      {modo === 'cancelando' ? (
        <section
          className={`${styles.painel} ${styles['painel--perigo']}`}
          role="alertdialog"
          aria-labelledby="titulo-cancelar"
          aria-describedby="texto-cancelar"
        >
          <h3 id="titulo-cancelar" ref={titulo} tabIndex={-1} className={styles.titulo_perigo}>
            <Icone nome="alerta" />
            Cancelar esta reserva?
          </h3>
          <p id="texto-cancelar">O horário será liberado para outras pessoas. Para voltar a agendar, será preciso fazer uma nova reserva.</p>
          {erro ? (
            <p className={`${ui.alerta} ${comuns.com_icone}`} role="alert">
              <Icone nome="alerta" />
              {erro}
            </p>
          ) : null}
          <div className={ui.botoes}>
            <button type="button" className={`${ui.botao} ${ui['botao--secundario']}`} onClick={() => abrir('inicial')}>
              Manter reserva
            </button>
            <button type="button" className={`${ui.botao} ${ui['botao--perigo']}`} disabled={enviando} onClick={() => void cancelar()}>
              {enviando ? 'Cancelando…' : 'Sim, cancelar reserva'}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  )
}
