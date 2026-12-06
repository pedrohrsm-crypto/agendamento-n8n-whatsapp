// Guarda do mensageiro (A6): nenhum nome de plataforma de mensagens no texto visível das telas do cliente.
// O texto visível é o `innerText` do corpo; `data-testid`, nomes de código, rotas e README não contam.
// A frente do painel (V3) estende esta guarda ao /painel.
import { expect, test } from '@playwright/test'

const POR_PROJETO: Record<string, { profissional: string; servico: string; dias: number }> = {
  'celular-360': { profissional: 'diego-alves', servico: 'massagem-relaxante', dias: 50 },
  'desktop-1280': { profissional: 'carla-mendes', servico: 'limpeza-de-pele', dias: 51 },
}

function dataDaquiA(dias: number): string {
  const d = new Date(Date.now() + dias * 24 * 60 * 60 * 1000)
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

test('nenhuma tela do cliente cita "WhatsApp" no texto visível', async ({ page, request }, info) => {
  const alvo = POR_PROJETO[info.project.name]
  if (!alvo) throw new Error(`Projeto sem profissional reservado: ${info.project.name}`)

  // Uma reserva de verdade, para abrir /reserva/<token>.
  const h = await request.get('/api/horarios', { params: { profissional: alvo.profissional, servico: alvo.servico, data: dataDaquiA(alvo.dias) } })
  const { horarios } = (await h.json()) as { horarios: string[] }
  const inicio = horarios[0]
  if (!inicio) throw new Error('faltam horários livres no dia de teste')
  const reserva = await request.post('/api/agendamentos', {
    data: { profissionalId: alvo.profissional, servicoId: alvo.servico, inicio, clienteNome: 'Cliente Visual', clienteTelefone: '+55 11 90000-0003' },
  })
  expect(reserva.status()).toBe(201)
  const { token } = (await reserva.json()) as { token: string }

  // Inclui as páginas de "não encontrado" do cliente, também voltadas ao público.
  const telas = ['/', `/agendar/${alvo.profissional}`, `/reserva/${token}`, '/agendar/inexistente', '/reserva/token-inexistente', '/rota-inexistente']
  for (const caminho of telas) {
    await page.goto(caminho)
    await expect(page.locator('main#principal')).toBeVisible()
    const textoVisivel = await page.evaluate(() => document.body.innerText)
    expect(textoVisivel.length, `${caminho} sem texto visível`).toBeGreaterThan(20)
    expect(textoVisivel.toLowerCase(), caminho).not.toContain('whatsapp')
  }
})
