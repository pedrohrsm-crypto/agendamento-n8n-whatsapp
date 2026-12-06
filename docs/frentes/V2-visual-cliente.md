# Frente: visual-cliente (`front/visual-cliente`)

**Agente de área:** dev (frontend) · **Classe:** padrão · **demo: sim**
**Delegado por:** PM agendamento-n8n-whatsapp · **Estimativa:** 3 h
**Modelo da sessão:** padrão de frente — não toca migration, auth, pagamento nem segredo (D-PM9).
**Situação:** rascunho; a seção "Do guia" é preenchida pelo PM quando o guia visual do Estúdio chegar.

## Objetivo (uma frase)
Redesenhar as telas do cliente (início, agendamento em 3 passos e minha reserva) com a base da V1.

## Fronteira
- **Toca:** `src/app/page.tsx` e `page.module.css`, `src/app/agendar/`, `src/app/reserva/`, `src/componentes/FluxoAgendamento.tsx`, `SeletorHorario.tsx`, `AcoesReserva.tsx` e seus `.module.css`, `e2e/agendamento.spec.ts` e `e2e/demo.spec.ts` só em seletor/texto.
- **Não toca:** `globals.css` e `ui.module.css` (pedir token novo ao PM, que leva à V1 ou autoriza no brief), painel, `src/componentes/api-cliente.ts` e tudo fora da interface.

## Critério de aceite (verificável)
- [ ] Início: cartões de profissional no estilo do guia (avatar por iniciais, sem foto de pessoa), atalhos da demo.
- [ ] Agendamento: indicador de passos, grade de horários, formulário, estados vazio/erro/aviso de demo/sucesso no estilo do guia; foco vai ao título de cada passo como hoje.
- [ ] Minha reserva: confirmada, reagendar, cancelar (alertdialog), cancelada e não encontrada no estilo do guia.
- [ ] Capturas claro/escuro × 360/1280 de cada tela e estado principal no PR.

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
