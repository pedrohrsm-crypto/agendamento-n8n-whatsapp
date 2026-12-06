# Frente: visual-painel (`front/visual-painel`)

**Agente de área:** dev (frontend) · **Classe:** padrão · **demo: sim**
**Delegado por:** PM agendamento-n8n-whatsapp · **Estimativa:** 2 h
**Modelo da sessão:** padrão de frente — não toca migration, auth, pagamento nem segredo (D-PM9).
**Situação:** rascunho; a seção "Do guia" é preenchida pelo PM quando o guia visual do Estúdio chegar.

## Objetivo (uma frase)
Redesenhar o painel de demonstração (agenda do dia, caixa do WhatsApp, eventos pendentes, falhas) com a base da V1.

## Fronteira
- **Toca:** `src/app/painel/page.tsx` (só marcação e classes), `painel.module.css`, `e2e/painel.spec.ts` e `e2e/demo.spec.ts` só em seletor/texto.
- **Não toca:** consultas e máscaras de privacidade (`src/db/`, `src/lib/privacidade.ts`, `src/lib/telefone.ts`), `globals.css`, `ui.module.css`.

## Critério de aceite (verificável)
- [ ] Agenda por profissional, balões do WhatsApp (o de falha distinguível sem depender só de cor), tabelas de eventos e falhas legíveis em 360 px (sem rolagem horizontal da página; rolagem interna da tabela permitida e anunciada).
- [ ] Nome e telefone continuam mascarados; nenhum token de reserva visível.
- [ ] Capturas claro/escuro × 360/1280 no PR.

## Do guia (preenchido pelo PM)
_Aguardando o guia visual do Estúdio: paleta claro/escuro, fontes, escala tipográfica, espaçamento, raios, componentes, tom das imagens._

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
