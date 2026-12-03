# Frente: whatsapp-eventos (`front/whatsapp-eventos`)

**Agente de área:** dev (back-end) · **Classe:** padrão
**Delegado por:** PM agendamento-n8n-whatsapp em 2026-12-03 · **Estimativa:** 4 h
**Modelo da sessão:** padrão de frente — não toca migration de produção, pagamento nem segurança sensível (D-PM9).

## Objetivo (uma frase)
Implementar o adaptador do WhatsApp Cloud API (simulado e real), o envio de mensagens por tipo, a
entrega dos eventos ao n8n por webhook, as rotas `/api/n8n/*` e o `/painel` de demonstração.

## Fronteira
- **Toca:** `src/adaptadores/whatsapp/`, `src/servicos/mensagens.ts`, `src/servicos/eventos.ts`
  (despacho de `eventos_saida` para `N8N_WEBHOOK_URL`, chamado logo após a mudança, sem bloquear a resposta),
  `src/app/api/n8n/`, `src/app/painel/`, migration nova se precisar.
- **Não toca:** `src/dominio/`, as páginas da F3, `n8n/`, `.github/`. Em `src/servicos/agendamentos.ts` (F2)
  só o ponto de chamada do despacho — diga no PR.
- **Costura com:** F5 escreve os fluxos contra o contrato de `docs/ARQUITETURA.md` §6 e §7 — não mude o contrato sem dizer.

## Critério de aceite (verificável)
- [ ] Textos das 5 mensagens (`confirmacao`, `lembrete_24h`, `lembrete_2h`, `reagendamento`, `cancelamento`)
      num lugar só, com data e hora em pt-BR e link da reserva (`APP_URL/reserva/[token]`).
- [ ] Simulado: grava em `mensagens` com `modo=simulado`; telefone terminado em `0000` falha de propósito.
      Real: `POST graph.facebook.com/v21.0/{id}/messages` (template), testado com fetch simulado; token nunca em log.
- [ ] `POST /api/n8n/mensagens`: 200 enviada, 200 `ja_enviada` para lembrete repetido (idempotente, marca
      `lembrete_24h_em`/`lembrete_2h_em`), 502 com registro em `mensagens` e `falhas`.
- [ ] `GET /api/n8n/lembretes?janela=24h|2h` e `POST /api/n8n/falhas` conforme o contrato; 401 sem `x-chave-n8n`.
- [ ] Despacho de eventos: 2xx marca `entregue_em`; erro soma `tentativas` e registra falha (origem `app`);
      `N8N_WEBHOOK_URL` vazio deixa pendente sem erro.
- [ ] `/painel`: agendamentos do dia por profissional, mensagens (como uma "caixa do WhatsApp" simulada),
      eventos pendentes e falhas. Sem login (demonstração), sem dado real.
- [ ] Testes de cada item acima; portões verdes local e no CI; commits `tipo(whatsapp-eventos): texto (#issue)`.

## Leitura obrigatória antes de começar
- `CLAUDE.md`, `docs/ARQUITETURA.md` (inteiro), `docs/PLANEJAMENTO.md` §2, §7, §9.

## Entrega
PR para a `main` com os portões rodados e captura do `/painel`. Acompanhe o próprio PR até o CI verde. Fim com `=== FIM DE TRABALHO ===`.
