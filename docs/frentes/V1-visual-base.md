# Frente: visual-base (`front/visual-base`)

**Agente de área:** dev (frontend) + design · **Classe:** estrutural · **demo: sim**
**Delegado por:** PM agendamento-n8n-whatsapp · **Estimativa:** 3 h
**Modelo da sessão:** padrão de frente — não toca migration, auth, pagamento nem segredo (D-PM9).
**Situação:** pronta (guia recebido em 2026-12-06 21:34 UTC).

## Objetivo (uma frase)
Trazer a identidade do carrossel para a base do app: tokens claro/escuro, fontes locais, cabeçalho com
navegação, aviso de demo e os primitivos de interface que as outras frentes vão usar.

## Fronteira
- **Toca:** `src/app/globals.css`, `src/app/layout.tsx`, layouts por área (grupo de rotas `src/app/(cliente)/` com `git mv` de `page.tsx`, `page.module.css`, `agendar/` e `reserva/` **sem mudar o visual delas**, e `src/app/painel/layout.tsx`), `src/componentes/ui.module.css`, componentes novos de base em `src/componentes/base/` (cabeçalhos, alternância de tema, ícones, régua de horários), fontes em `src/app/fontes/` com a licença, testes novos desta base, `e2e/` só para seletor do cabeçalho e o e2e novo de tema.
- **Não toca:** o miolo das telas (V2 e V3), `src/dominio/`, `src/servicos/`, `src/db/`, `src/adaptadores/`, `src/app/api/`, README e `docs/img/` (V4).

## Critério de aceite (verificável)
- [ ] Tokens do guia em `globals.css` (cores dos dois temas, tipografia, espaço, raios, sombras), tamanhos em rem; os tokens antigos que as telas usam continuam existindo (apontando para os novos) até V2 e V3 trocarem.
- [ ] Fontes por `next/font/local` (A1): `.woff2` e `OFL.txt` no repositório, `display: swap`; `grep -r "fonts.googleapis\|fonts.gstatic" .next/` vazio depois do build.
- [ ] Tema (A3): área do cliente clara e painel escuro por padrão; botão de alternância com nome acessível e estado (`aria-pressed` ou rótulo que muda); escolha guardada e aplicada antes da pintura; e2e novo cobre padrão por área, alternância e persistência após recarregar.
- [ ] Cabeçalhos do cliente e do painel (A7), "Pular para o conteúdo" e aviso de demo mantidos; navegação com `aria-current` na página atual.
- [ ] Primitivos e `ReguaHorarios` prontos e usados em pelo menos uma tela, sem quebrar as demais.
- [ ] **Guarda de contraste:** teste Vitest que lê os pares de token de `globals.css` e reprova texto < 4,5:1, contorno e foco < 3:1, nos dois temas (visto falhar com um par plantado). Registre no PR cada par medido.
- [ ] **Guarda do mensageiro (A6):** e2e que abre `/`, `/agendar/<id>` e `/reserva/<token>` e reprova "whatsapp" no texto visível (`innerText`), visto falhar com o texto plantado; a V3 estende a guarda ao `/painel`.
- [ ] Todas as telas continuam passando nos e2e; 360 e 1280 sem rolagem horizontal nos dois temas.

## Do guia (preenchido pelo PM em 2026-12-06)
Leia [`guia-visual.md`](guia-visual.md) inteiro, inclusive as **Adaptações do PM** (A1–A13), que prevalecem sobre o guia.
- Paleta claro/escuro como tokens; escala tipográfica, espaçamento (4…72 em rem), raios (12/8/pílula), sombras (claro com sombra de folha; escuro sem sombra e com borda; açafrão deslocada só como token para a confirmação final).
- Fontes Fraunces 700, Inter 400/500/600, JetBrains Mono 500 por `next/font/local` (A1), expostas como variáveis CSS.
- Tema por área com alternância (A3); foco (A4); ícones SVG próprios (A2): relógio, calendário, balão, sino, ✓, alerta, lua/sol do botão de tema.
- Cabeçalho do cliente: areia, logotipo tipográfico "Estúdio Noturno" (A7). Cabeçalho do painel: faixa tinta com o nome e a data do dia em mono (o contador de falhas e as abas são da V3).
- Primitivos: botão primário/secundário/destrutivo (44 de altura), chip (pílula; variantes açafrão, sucesso, erro, neutro), cartão-folha, aba de seção, alerta/aviso/sucesso/vazio, campo de formulário.
- Componente `ReguaHorarios` (assinatura) com a marca "agora" em açafrão, pronto para V2 e V3 usarem (A12).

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
