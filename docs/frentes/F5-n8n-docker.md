# Frente: n8n-docker (`front/n8n-docker`)

**Agente de área:** devops · **Classe:** padrão
**Delegado por:** PM agendamento-n8n-whatsapp em 2026-12-03 · **Estimativa:** 3 h
**Modelo da sessão:** padrão de frente — não toca migration de produção, pagamento nem segurança sensível (D-PM9).

## Objetivo (uma frase)
Escrever os 4 fluxos do n8n em JSON importável (confirmação, lembretes 24 h e 2 h, reagendamento e
cancelamento, registro de falhas) e o `docker-compose.yml` que sobe app e n8n com os fluxos importados.

## Fronteira
- **Toca:** `n8n/fluxos/*.json`, `n8n/importar.sh` (ou serviço de import no compose), `n8n/README.md`,
  `docker-compose.yml`, `scripts/validar-fluxos.ts` (ou teste Vitest em `n8n/fluxos.test.ts`).
- **Não toca:** `src/` (o app é das F1–F4), `.github/`.
- **Costura com:** contrato de `docs/ARQUITETURA.md` §6 e §7 (rotas, cabeçalho `x-chave-n8n`, webhooks).
  Se o app ainda não tiver alguma rota quando você testar, valide os fluxos pela estrutura e diga no PR.

## Critério de aceite (verificável)
- [ ] 4 arquivos em `n8n/fluxos/`, exportados de um n8n real (versão fixada no compose, ex.: `n8nio/n8n:1.x` exata),
      com `settings.errorWorkflow` dos três principais apontando para o `registro-falhas`.
- [ ] URLs do app por expressão de ambiente (`{{$env.APP_URL}}`), chave por `{{$env.N8N_CHAVE_APP}}`; nenhum segredo nos JSON.
- [ ] Teste automatizado (roda no `npm test`) que confere: JSON válido, nós esperados, webhooks nos caminhos
      `agendamento-criado` e `agendamento-alterado`, agenda de 15 min, errorWorkflow ligado, sem credencial embutida.
- [ ] `docker compose up` sobe `app` (Dockerfile da F1, banco em volume, seed na primeira subida) e `n8n`
      (porta 5678, fluxos importados e ativos na subida, variáveis passadas); healthcheck do app.
- [ ] `n8n/README.md`: como importar à mão, como trocar para o WhatsApp real, o que cada fluxo faz.
- [ ] Prova no PR: saída do `docker compose up` (ou, se o ambiente não tiver Docker, diga isso e mostre o teste de estrutura) e uma reserva gerando a mensagem de confirmação no `/painel`.
- [ ] Portões verdes local e no CI; commits `tipo(n8n-docker): texto (#issue)`.

## Leitura obrigatória antes de começar
- `CLAUDE.md`, `docs/ARQUITETURA.md` §1, §6, §7, §8.

## Entrega
PR para a `main` com os portões rodados. Acompanhe o próprio PR até o CI verde. Fim com `=== FIM DE TRABALHO ===`.
