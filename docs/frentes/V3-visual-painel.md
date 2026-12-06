# Frente: visual-painel (`front/visual-painel`)

**Agente de área:** dev (frontend) · **Classe:** padrão · **demo: sim**
**Delegado por:** PM agendamento-n8n-whatsapp · **Estimativa:** 2 h
**Modelo da sessão:** padrão de frente — não toca migration, auth, pagamento nem segredo (D-PM9).
**Situação:** pronta (guia recebido em 2026-12-06 21:34 UTC).

## Objetivo (uma frase)
Redesenhar o painel de demonstração (agenda do dia, caixa do WhatsApp, eventos pendentes, falhas) com a base da V1.

## Fronteira
- **Toca:** `src/app/painel/page.tsx` (marcação, classes e rótulos), `painel.module.css`, `src/app/painel/layout.tsx` (cabeçalho com contador e abas), `e2e/painel.spec.ts` e `e2e/demo.spec.ts` só em seletor/texto.
- **Não toca:** consultas e máscaras de privacidade (`src/db/`, `src/lib/privacidade.ts`, `src/lib/telefone.ts`), `globals.css`, `ui.module.css`.

## Critério de aceite (verificável)
- [ ] Agenda por profissional, balões do WhatsApp (o de falha distinguível sem depender só de cor), tabelas de eventos e falhas legíveis em 360 px (sem rolagem horizontal da página; rolagem interna da tabela permitida e anunciada).
- [ ] Nome e telefone continuam mascarados; nenhum token de reserva visível.
- [ ] Guarda do mensageiro (A6) estendida ao `/painel`: nenhum "whatsapp" no texto visível; o e2e que esperava o canal `whatsapp` na tabela de falhas passa a esperar "Mensageiro" (troca de texto explicada no PR).
- [ ] Capturas claro/escuro × 360/1280 no PR.

## Do guia (preenchido pelo PM em 2026-12-06)
Leia [`guia-visual.md`](guia-visual.md) inteiro, inclusive as **Adaptações do PM** (A1–A13), que prevalecem sobre o guia.
- Tema escuro por padrão (a alternância da V1 continua valendo).
- Cabeçalho: contador "falhas registradas" com ícone (A10). Abas de pasta Agenda · Mensagens · Eventos pendentes · Falhas (A8), ativa com borda açafrão de 3 no topo; no celular, menu inferior com alvo de 44.
- Agenda: 4 colunas (uma por profissional) no desktop, régua de horários com linha "agora" em açafrão (A12); em 360, uma profissional por vez com seletor (A9).
- Mensagens: "Caixa de mensagens (simulada)" (A6), balões com ícone de balão genérico, chips Enviado/Falhou/Simulado com ícone e palavra (A11).
- Tabelas de eventos e falhas: cabeçalho Inter 600 0,875rem na cor de apoio, linhas de 48, horários e IDs em mono, telefone mascarado; canal exibido como "Mensageiro" (A6).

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
PR para a `main` no template do projeto, com portões medidos e capturas (claro/escuro × 360/1280) num commit da branch auxiliar `front/<nome>-capturas`, com um link por imagem no corpo do PR (nunca na branch da frente nem em `docs/img/`). Gere a lista de links por script a partir de `git ls-tree` da branch de capturas, com o **SHA fixo** do commit (`/blob/<sha>/…`), sem crases (lição do #32).
Acompanhe o próprio PR até o CI verde. Nunca faça merge. Fim com `=== FIM DE TRABALHO ===`.
