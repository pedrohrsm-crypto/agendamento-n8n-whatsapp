// Mede o cálculo de horários livres de um dia cheio (mesmo cenário do teste de 50 ms em src/dominio/):
// 12 h de expediente, grade de 15 min, 60 ocupações. Uso: npm run medir:horarios
import { calcularHorariosLivres, ocupacaoDeAgendamento, type EntradaHorarios, type Ocupacao } from '../src/dominio/horarios'
import { localParaUtc } from '../src/lib/tempo'

const REPETICOES = 200
const DATA = '2026-12-10'

const inicioDoExpediente = localParaUtc(DATA, '08:00')
const ocupacoes: Ocupacao[] = []
for (let i = 0; i < 60; i += 1) {
  const inicio = new Date(inicioDoExpediente.getTime() + i * 12 * 60_000)
  ocupacoes.push(ocupacaoDeAgendamento(inicio, new Date(inicio.getTime() + 10 * 60_000), 2))
}
const entrada: EntradaHorarios = {
  data: DATA,
  expediente: { inicio: '08:00', fim: '20:00' },
  servico: { duracaoMin: 30, intervaloMin: 10, antecedenciaMin: 0 },
  ocupacoes,
  agora: new Date('2026-12-01T00:00:00Z'),
}

calcularHorariosLivres(entrada) // aquece o formatador de datas
const tempos: number[] = []
for (let i = 0; i < REPETICOES; i += 1) {
  const t0 = performance.now()
  calcularHorariosLivres(entrada)
  tempos.push(performance.now() - t0)
}
tempos.sort((a, b) => a - b)
const mediana = tempos[Math.floor(REPETICOES / 2)] ?? NaN
const maximo = tempos[REPETICOES - 1] ?? NaN
console.log(`Node ${process.version} · ${REPETICOES} repetições · mediana ${mediana.toFixed(2)} ms · máximo ${maximo.toFixed(2)} ms`)
