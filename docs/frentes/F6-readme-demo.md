# Frente: readme-demo (`front/readme-demo`)

**Agente de área:** dev + marketing · **Classe:** estrutural
**Delegado por:** PM agendamento-n8n-whatsapp em 2026-12-03 · **Estimativa:** 3 h
**Modelo da sessão:** padrão de frente — não toca migration de produção, pagamento nem segurança sensível (D-PM9).

## Objetivo (uma frase)
Transformar o README num estudo de caso em pt-BR, com prints, GIF do fluxo, instruções para rodar,
"Decisões técnicas" e "O que ficaria para a versão completa", e rascunhar o post do MVP no LinkedIn.

## Fronteira
- **Toca:** `README.md`, `docs/img/` (prints e GIF), `scripts/capturas.ts` (Playwright que gera as
  capturas e os quadros do GIF), `docs/divulgacao/linkedin-mvp.md`.
- **Não toca:** `src/` (achou bug? descreva no PR, não conserte), `n8n/`, `.github/`.

## Critério de aceite (verificável)
- [ ] README: o problema, o que o MVP faz, arquitetura (diagrama em texto ou Mermaid), como rodar
      (`npm ci && npm run dev` e `docker compose up`), sem nenhuma chave; testes e CI (badge);
      seção **"Decisões técnicas"** (Next.js + SQLite, adaptadores com modo simulado, n8n decide quando e o app decide o quê,
      outbox, idempotência dos lembretes, fuso) e seção **"O que ficaria para a versão completa"**.
- [ ] Prints (geradas pelo script, reproduzíveis): página inicial, escolha de horário, reserva, painel com mensagens e falha, fluxo no n8n se possível.
- [ ] GIF curto (≤ 5 MB) do fluxo reserva → mensagem no painel → reagendar/cancelar.
- [ ] Todo número no README vem de comando rodado (contagem de testes, tempo do cálculo), com a data.
- [ ] Nenhum nome, marca ou texto de cliente real; nenhum dado pessoal; nenhum identificador de modelo de IA.
- [ ] `docs/divulgacao/linkedin-mvp.md` no modelo de post do framework (rascunho para o Pedro).
- [ ] Portões verdes; commits `tipo(readme-demo): texto (#issue)`.

## Leitura obrigatória antes de começar
- `CLAUDE.md`, `docs/ARQUITETURA.md`, `docs/GESTAO.md` §1, todo o código na `main`.

## Entrega
PR para a `main`. Acompanhe o próprio PR até o CI verde. Fim com `=== FIM DE TRABALHO ===`.
