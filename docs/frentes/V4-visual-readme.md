# Frente: visual-readme (`front/visual-readme`)

**Agente de área:** dev + marketing · **Classe:** estrutural · **demo: sim**
**Delegado por:** PM agendamento-n8n-whatsapp · **Estimativa:** 1,5 h
**Modelo da sessão:** padrão de frente — não toca migration, auth, pagamento nem segredo (D-PM9).
**Situação:** pronta (guia recebido em 2026-12-06 21:34 UTC).

## Objetivo (uma frase)
Regravar prints e GIF com o visual novo e atualizar o README, mantendo as seções da D7.

## Fronteira
- **Toca:** `docs/img/` (prints e `fluxo.gif`), `scripts/capturas.ts` (seletores e textos que mudaram: o título do painel agora é "Caixa de mensagens (simulada)", e os temas por área), `scripts/links-capturas.ts` (modo `--validar`), `README.md` (legendas, data de conferência e números medidos).
- **Não toca:** `src/`, `e2e/`, `n8n/`, `.github/`.

## Critério de aceite (verificável)
- [ ] Prints novos gerados por `npx tsx scripts/capturas.ts` (reproduzíveis), incluindo pelo menos um no tema escuro.
- [ ] GIF novo ≤ 5 MB, mesmo roteiro (reserva → confirmação no painel → reagendamento → cancelamento); a legenda não cobre botão em nenhum quadro (no GIF atual, o quadro 2 cobre metade de dois).
- [ ] Capturas em pt-BR: `locale` e `timezoneId` no contexto **e** `--lang`/`LANG`/`LANGUAGE` no launch; overlays retirados antes de cada print.
- [ ] README com as mesmas seções da D7; todo número vem de comando rodado, com a data.
- [ ] `git grep -nEi '\b(sonne[t]|opu[s]|haik[u]|anthropi[c])\b' -- . ':!CLAUDE.md' ':!.claude/'` vazio.
- [ ] `scripts/capturas.ts` volta a rodar de ponta a ponta com as telas novas (hoje procura "Caixa do WhatsApp", que saiu na V3).
- [ ] **Guarda dos links publicada** (achado da revisão do #33): `scripts/links-capturas.ts --validar` lê um corpo de PR pela entrada padrão e reprova qualquer linha de link fora do regex; teste visto falhar; use-o no próprio PR depois do PATCH (`gh api .../pulls/<n> --jq .body | npx tsx scripts/links-capturas.ts --validar`).
- [ ] Números do README (testes, e2e) medidos de novo nesta árvore, com a data.
- [ ] O deploy da demo é feito pelo PM depois do merge; a frente não mexe na Vercel.

## Do guia (preenchido pelo PM em 2026-12-06)
Leia [`guia-visual.md`](guia-visual.md) inteiro, inclusive as **Adaptações do PM** (A1–A13), que prevalecem sobre o guia.
- Prints mostram a área do cliente no tema claro e o painel no tema escuro (padrões do guia), mais ao menos um print de cada área no tema oposto.
- Legendas do GIF com as cores do guia, sem cobrir botões.
- O README pode manter o nome do mensageiro (A6 vale só para as telas).

## Regras comuns (ordem do Maestro de 2026-12-06)
- Mesmos fluxos, regras e dados; nada em `src/dominio/`, `src/servicos/`, `src/db/`, `src/adaptadores/`, `src/app/api/`.
- Nenhum teste removido, pulado ou enfraquecido; e2e mudam só seletores e textos que mudaram, cada troca explicada no PR.
- Contraste AA nos temas claro e escuro, foco visível, 360 px e 1280 px sem rolagem horizontal (captura no PR).
- Nenhuma imagem ou marca de terceiros; nenhum nome de cliente, plataforma de freelance ou modelo de IA.
- Cores só como tokens em `globals.css`; nenhum hex literal ou `px` novo fora dele.
- Preservar: `data-testid` usados nos e2e, máscaras de `src/lib/privacidade.ts` e o e2e que confere o HTML público, aviso de demonstração, estados vazio/carregando/erro.
- Portões 1–6 do `CLAUDE.md` com Node 22 real (`/opt/node22-stock/bin`), terminando com `git status --porcelain` vazio; commits `tipo(<frente>): texto (#issue)`, só por caminho.
- Antes de tirar o PR do rascunho: `/code-review high <número do PR>`, linha `Revisão local: N achados · N corrigidos · N justificados` no PR.

## Entrega
PR para a `main` no template do projeto, com portões medidos e capturas (claro/escuro × 360/1280).
Acompanhe o próprio PR até o CI verde. Nunca faça merge. Fim com `=== FIM DE TRABALHO ===`.
