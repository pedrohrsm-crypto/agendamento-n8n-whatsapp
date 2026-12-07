<!-- Rascunho para o Pedro colar no LinkedIn. Segue docs/frentes/modelo-post-linkedin.md. -->
# Post no LinkedIn — agendamento-n8n-whatsapp — MVP — 2026-12-06

> Autor do rascunho: agente da frente readme-demo (dev + marketing) · Onde fica: `docs/divulgacao/linkedin-mvp.md` do projeto
> Projeto: pessoal · Repositório: público · Pode publicar? **Sim**, depois de o PM integrar o PR da frente e de o Pedro ver a demonstração no ar (o link do post depende dela)

## Conferência antes de entregar
- [x] Todo número do texto tem fonte, na tabela "Fontes dos números" abaixo.
- [x] Nada de dado pessoal, dado de usuário ou cliente, segredo, URL interna ou captura com dado real: nomes, telefones e profissionais do seed são fictícios; o painel mostra nome e telefone mascarados.
- [x] Projeto pessoal: não precisa de autorização de cliente.
- [x] Repositório público: o texto pode citar o link do código.
- [x] Sem exagero: o texto diz "MVP" e "demonstração somente leitura"; WhatsApp e Google Agenda aparecem como simulados. O que não foi medido não entra.
- [x] Corpo em português com 1283 caracteres (limite de 1.300; o limite vale para o texto em português, que é o que será publicado; a versão em inglês é opcional e fica fora da conta); o gancho vem antes do corte de "ver mais" (cerca de 210).

## Texto (português)
Estúdio que agenda por mensagem perde horário: ninguém confirma, ninguém lembra, e a falta vira prejuízo.

Construí um MVP de agendamento para um estúdio com 4 profissionais: o cliente reserva em 3 passos, recebe confirmação e lembretes no WhatsApp e reagenda ou cancela pelo link da reserva.

O que tem dentro:
• 4 fluxos no n8n (JSON): confirmação, lembretes de 24 h e 2 h, reagendamento/cancelamento e registro de falhas
• Bloqueio de horário vindo da agenda externa; a regra de horários livres mora num lugar só (um dia cheio calcula em cerca de 0,3 ms)
• WhatsApp e Google Agenda por adaptador, com modo simulado: roda sem chave
• 291 testes, 72 execuções de e2e (360 px e 1280 px) e CI em todo PR

Decisões de que mais gosto: o app decide o quê e o n8n decide quando; os eventos saem por um outbox gravado na mesma transação da reserva; e os lembretes são idempotentes: repetir a chamada não manda mensagem duas vezes.

Feito com agentes de IA coordenados pelo Framework Aprendido, com CI e revisão antes de cada merge. Ainda é MVP: sem login e sem WhatsApp real.

Demo só das telas (somente leitura, dados fictícios): https://agendamento-n8n-whatsapp.vercel.app
Código: https://github.com/pedrohrsm-crypto/agendamento-n8n-whatsapp

#n8n #WhatsApp #NextJS #Automação #Portfólio

## Texto (inglês, opcional)
A studio that books by chat loses slots: nobody confirms, nobody reminds, and no-shows become lost revenue.

I built a booking MVP for a studio with 4 professionals: clients book in 3 steps, get confirmations and reminders on WhatsApp, and can reschedule or cancel from the booking link.

What's inside:
• 4 n8n workflows exported as JSON: confirmation, 24 h and 2 h reminders, reschedule/cancel, and failure logging
• Slot blocking from an external calendar, with the free-slot rule in a single place (a full day computes in about 0.3 ms)
• WhatsApp and Google Calendar behind adapters with a simulated mode: it runs with no keys at all
• 291 automated tests, 72 e2e runs at 360 px and 1280 px, and CI on every PR

Decisions I like most: the app decides what and n8n decides when; events leave through an outbox written in the same transaction as the booking; reminders are idempotent, so a repeated call never sends twice.

Built with AI agents coordinated by the Framework Aprendido, with tests, CI and review before every merge. Still an MVP: no login, no real WhatsApp. The README lists what a full version would add.

Read-only demo of the screens (fictional data): https://agendamento-n8n-whatsapp.vercel.app
Code: https://github.com/pedrohrsm-crypto/agendamento-n8n-whatsapp

#n8n #WhatsApp #NextJS #Automation #Portfolio

## Imagem sugerida
`docs/img/fluxo.gif` (reserva → mensagem no painel → reagendamento → cancelamento) ou, se o GIF não rodar no feed, `docs/img/06-painel-final-escuro-1280.png`. As duas saem de `scripts/capturas.ts` e só mostram dados fictícios (nomes e telefones mascarados).

## Fontes dos números
| Número no texto | Fonte (comando, PR, relatório) | Data |
|---|---|---|
| 4 profissionais | `npm run db:seed` imprime "4 profissionais, 10 serviços, 24 expedientes" | 2026-12-06 |
| 3 passos da reserva | `src/componentes/FluxoAgendamento.tsx` e `e2e/agendamento.spec.ts` (Serviço, Data e horário, Seus dados) | 2026-12-06 |
| 4 fluxos no n8n | `ls n8n/fluxos/*.json` (4 arquivos) | 2026-12-06 |
| cerca de 0,3 ms por dia cheio | `npm run medir:horarios` (Node 22.23.5): mediana 0,27 ms nas duas rodadas; máximo 1,53 ms e 0,89 ms em 200 repetições (12 h de expediente, 60 ocupações) | 2026-12-07 |
| 193 testes | `npm test` → "Tests 291 passed (291)", 24 arquivos, Node 22.23.5 | 2026-12-07 |
| 34 execuções de e2e | `npx playwright test --list` → "Total: 72 tests in 9 files" (cada cenário roda nos projetos de 360 px e de 1280 px); suíte inteira verde (72 passed, `npm run e2e`): ver o PR | 2026-12-07 |
| CI em todo PR | `.github/workflows/ci.yml` (`pull_request` e `push` na `main`); últimas execuções `success` em `gh api repos/.../actions/runs` | 2026-12-06 |
| demonstração no ar, somente leitura | `curl`: `/` e `/painel` respondem 200; `POST /api/agendamentos` responde 403 `demo_somente_leitura` | 2026-12-06 |
