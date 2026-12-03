# Frente: paginas-agendamento (`front/paginas-agendamento`)

**Agente de área:** dev (front-end) · **Classe:** padrão
**Delegado por:** PM agendamento-n8n-whatsapp em 2026-12-03 · **Estimativa:** 4 h
**Modelo da sessão:** padrão de frente — não toca migration de produção, pagamento nem segurança sensível (D-PM9).

## Objetivo (uma frase)
Construir as páginas de agendamento — profissional, serviço (com duração), data, horários livres e dados
do cliente — e a página da reserva com reagendar e cancelar, sobre a API da F2.

## Fronteira
- **Toca:** `src/app/page.tsx` (refinar a lista), `src/app/agendar/[profissional]/`, `src/app/reserva/[token]/`,
  `src/componentes/`, `src/app/globals.css` (só acrescentar tokens/estilos), `e2e/agendamento.spec.ts`.
- **Não toca:** `src/dominio/`, `src/servicos/`, `src/app/api/`, `src/adaptadores/`, `n8n/`, `.github/`, `/painel` (é da F4).
- **Costura com:** F4 cria `/painel` em paralelo; não mexa no layout raiz além do necessário (diga no PR se mexer).

## Critério de aceite (verificável)
- [ ] Fluxo em até 4 passos: profissional → serviço (mostra duração) → data e horários livres → nome e
      telefone → tela de sucesso com o link `/reserva/[token]`.
- [ ] Horários exibidos no fuso `America/Sao_Paulo` via `src/lib/tempo.ts` (nunca formatação solta).
- [ ] `/reserva/[token]`: mostra a reserva; reagendar (escolhe novo horário livre) e cancelar (com confirmação); estados de erro (409 → "horário acabou de ser ocupado").
- [ ] Estados vazio (dia sem horário), carregando e erro; foco visível; rótulos em todos os campos.
- [ ] 360 px e 1280 px sem rolagem horizontal; cores só por variáveis CSS; tamanhos em `rem`.
- [ ] e2e: reservar, ver o horário sumir da grade, reagendar, cancelar; roda em 360 px e 1280 px.
- [ ] Textos em pt-BR, genéricos (sem marca real).
- [ ] Portões verdes local e no CI; template de PR com capturas; commits `tipo(paginas-agendamento): texto (#issue)`.

## Leitura obrigatória antes de começar
- `CLAUDE.md`, `docs/ARQUITETURA.md` §1, §2, §6, `docs/PLANEJAMENTO.md` §1.

## Entrega
PR para a `main` com os portões rodados e capturas no corpo. Acompanhe o próprio PR até o CI verde. Fim com `=== FIM DE TRABALHO ===`.
