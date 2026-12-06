# Frente: visual-readme (`front/visual-readme`)

**Agente de área:** dev + marketing · **Classe:** estrutural · **demo: sim**
**Delegado por:** PM agendamento-n8n-whatsapp · **Estimativa:** 1,5 h
**Modelo da sessão:** padrão de frente — não toca migration, auth, pagamento nem segredo (D-PM9).
**Situação:** rascunho; a seção "Do guia" é preenchida pelo PM quando o guia visual do Estúdio chegar.

## Objetivo (uma frase)
Regravar prints e GIF com o visual novo e atualizar o README, mantendo as seções da D7.

## Fronteira
- **Toca:** `docs/img/` (prints e `fluxo.gif`), `scripts/capturas.ts` (só se um seletor mudou), `README.md` (legendas, data de conferência e números medidos).
- **Não toca:** `src/`, `e2e/`, `n8n/`, `.github/`.

## Critério de aceite (verificável)
- [ ] Prints novos gerados por `npx tsx scripts/capturas.ts` (reproduzíveis), incluindo pelo menos um no tema escuro.
- [ ] GIF novo ≤ 5 MB, mesmo roteiro (reserva → confirmação no painel → reagendamento → cancelamento).
- [ ] README com as mesmas seções da D7; todo número vem de comando rodado, com a data.
- [ ] `git grep -nEi '\b(sonnet|opus|haiku|anthropic)\b' -- . ':!CLAUDE.md' ':!.claude/'` vazio.
- [ ] O deploy da demo é feito pelo PM depois do merge; a frente não mexe na Vercel.

## Do guia (preenchido pelo PM)
_Aguardando o guia visual do Estúdio: paleta claro/escuro, fontes, escala tipográfica, espaçamento, raios, componentes, tom das imagens._

## Regras comuns (ordem do Maestro de 2026-12-06)
- Mesmos fluxos, regras e dados; nada em `src/dominio/`, `src/servicos/`, `src/db/`, `src/adaptadores/`, `src/app/api/`.
- Nenhum teste removido, pulado ou enfraquecido; e2e mudam só seletores e textos que mudaram, cada troca explicada no PR.
- Contraste AA nos temas claro e escuro, foco visível, 360 px e 1280 px sem rolagem horizontal (captura no PR).
- Nenhuma imagem ou marca de terceiros; nenhum nome de cliente, plataforma de freelance ou modelo de IA.
- Cores só como tokens em `globals.css`; nenhum hex literal ou `px` novo fora dele.
- Portões 1–6 do `CLAUDE.md`; commits `tipo(<frente>): texto (#issue)`, só por caminho.

## Entrega
PR para a `main` no template do projeto, com portões medidos e capturas (claro/escuro × 360/1280).
Acompanhe o próprio PR até o CI verde. Nunca faça merge. Fim com `=== FIM DE TRABALHO ===`.
