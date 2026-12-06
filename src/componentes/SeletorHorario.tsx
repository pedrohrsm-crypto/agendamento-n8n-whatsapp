'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { formatarDataExtenso, formatarHora, localParaUtc } from '@/lib/tempo'
import { chamarApi } from './api-cliente'
import { EstadoVazio } from './base/EstadoVazio'
import { Icone } from './base/Icones'
import { diaSeguinte } from './dia-seguinte'
import styles from './seletor-horario.module.css'
import ui from './ui.module.css'

interface Props {
  profissionalId: string
  servicoId: string
  /** Hoje no fuso de exibição (AAAA-MM-DD), calculado no servidor para não divergir na hidratação. */
  hoje: string
  /** Data escolhida (AAAA-MM-DD). Fica no componente pai para não se perder ao voltar de passo. */
  data: string
  onData: (data: string) => void
  /** Instante UTC (ISO) do horário escolhido, ou null. */
  valor: string | null
  onEscolher: (inicio: string | null) => void
  /** Muda para recarregar a grade de fora (ex.: depois de um 409). */
  versao?: number
}

/** Data por extenso, ou texto vazio se a data não existir no calendário (nunca quebra a tela). */
function dataPorExtenso(data: string): string {
  try {
    return formatarDataExtenso(localParaUtc(data, '12:00'))
  } catch {
    return ''
  }
}

type Resultado = { chave: string; ok: true; horarios: string[] } | { chave: string; ok: false; mensagem: string }

export function SeletorHorario({ profissionalId, servicoId, hoje, data, onData, valor, onEscolher, versao = 0 }: Readonly<Props>) {
  const id = useId()
  const campoData = useRef<HTMLInputElement>(null)
  const [tentativa, setTentativa] = useState(0)
  const [resultado, setResultado] = useState<Resultado | null>(null)

  const chave = `${profissionalId}|${servicoId}|${data}|${versao}|${tentativa}`
  const carregando = resultado?.chave !== chave

  useEffect(() => {
    let ativo = true
    const params = new URLSearchParams({ profissional: profissionalId, servico: servicoId, data })
    void chamarApi<{ horarios: string[] }>(`/api/horarios?${params.toString()}`).then((r) => {
      if (!ativo) return // resposta de uma consulta que já foi trocada por outra
      setResultado(r.ok ? { chave, ok: true, horarios: r.dados.horarios } : { chave, ok: false, mensagem: r.erro.mensagem })
    })
    return () => {
      ativo = false
    }
  }, [chave, profissionalId, servicoId, data])

  const dataValida = /^\d{4}-\d{2}-\d{2}$/.test(data)
  const extenso = dataValida ? dataPorExtenso(data) : ''
  const proximoDia = dataValida ? diaSeguinte(data) : null

  function verDiaSeguinte() {
    if (!proximoDia) return
    onData(proximoDia)
    onEscolher(null)
    campoData.current?.focus() // o botão some quando a grade nova chega: o foco fica no campo de data
  }

  return (
    <div>
      <div className={ui.campo}>
        <label htmlFor={`${id}-data`}>Data</label>
        <input
          ref={campoData}
          id={`${id}-data`}
          type="date"
          value={data}
          min={hoje}
          onChange={(e) => {
            onData(e.target.value)
            onEscolher(null)
          }}
        />
        {extenso ? <p className={ui.dica}>{extenso}</p> : null}
      </div>

      <div role="group" aria-labelledby={`${id}-legenda`}>
        <p id={`${id}-legenda`} className={styles.legenda}>
          Horários livres
        </p>
        {!dataValida ? (
          <p className={ui.vazio}>Escolha uma data para ver os horários.</p>
        ) : carregando ? (
          <div role="status">
            <EstadoVazio frase="Carregando horários…" />
          </div>
        ) : !resultado?.ok ? (
          <div className={`${ui.alerta} ${styles.alerta}`} role="alert">
            <p className={styles.alerta__texto}>
              <Icone nome="alerta" />
              {resultado?.mensagem}
            </p>
            <button type="button" className={`${ui.botao} ${ui['botao--secundario']}`} onClick={() => setTentativa((t) => t + 1)}>
              Tentar de novo
            </button>
          </div>
        ) : resultado.horarios.length === 0 ? (
          <div className={styles.dia_vazio}>
            <div role="status" data-testid="sem-horarios">
              <EstadoVazio frase="Nenhum horário livre neste dia. Tente outra data." />
            </div>
            {proximoDia ? (
              <button type="button" className={`${ui.botao} ${ui['botao--secundario']}`} onClick={verDiaSeguinte}>
                Ver o dia seguinte
              </button>
            ) : null}
          </div>
        ) : (
          <ul className={styles.grade} data-testid="grade-horarios">
            {resultado.horarios.map((iso) => (
              <li key={iso}>
                <button
                  type="button"
                  className={styles.horario}
                  aria-pressed={valor === iso}
                  onClick={() => onEscolher(valor === iso ? null : iso)}
                >
                  {formatarHora(iso)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
