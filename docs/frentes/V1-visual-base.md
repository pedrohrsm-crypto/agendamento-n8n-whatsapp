# Frente: visual-base (`front/visual-base`)

**Agente de área:** dev (frontend) + design · **Classe:** estrutural · **demo: sim**
**Delegado por:** PM agendamento-n8n-whatsapp · **Estimativa:** 3 h
**Modelo da sessão:** padrão de frente — não toca migration, auth, pagamento nem segredo (D-PM9).
**Situação:** rascunho; a seção "Do guia" é preenchida pelo PM quando o guia visual do Estúdio chegar.

## Objetivo (uma frase)
Trazer a identidade do carrossel para a base do app: tokens claro/escuro, fontes locais, cabeçalho com
navegação, aviso de demo e os primitivos de interface que as outras frentes vão usar.

## Fronteira
- **Toca:** `src/app/globals.css`, `src/app/layout.tsx`, `src/componentes/ui.module.css`, fontes em `src/app/fontes/` (com a licença), componente novo de cabeçalho/navegação e de tema se o guia pedir, testes novos dessa base.
- **Não toca:** páginas e componentes de fluxo (V2), painel (V3), README e `docs/img/` (V4), `e2e/` salvo seletor do cabeçalho.

## Critério de aceite (verificável)
- [ ] Tokens do guia em `globals.css`, par claro e escuro; tema escuro por `prefers-color-scheme` continua funcionando; se o guia pedir alternância manual, ela persiste e respeita o sistema por padrão.
- [ ] Fontes por `next/font/local` (arquivo `.woff2` e licença no repositório, `display: swap`); nenhuma requisição a CDN de fonte no build nem em tempo de execução (provar pela aba de rede ou `grep` no `.next`).
- [ ] Cabeçalho com marca genérica e navegação (Início, Painel), estado atual com `aria-current`; link "Pular para o conteúdo" e aviso de demo mantidos.
- [ ] Primitivos em `ui.module.css` (título, cartão, botão primário e secundário, alerta, aviso, sucesso, vazio) no estilo do guia, com as mesmas classes que as telas já usam (as telas não quebram).
- [ ] **Guarda:** teste Vitest que lê os pares de token de `globals.css` e reprova contraste abaixo de AA nos dois temas (visto falhar com um par plantado).
- [ ] Todas as telas continuam passando nos e2e sem mudança além do cabeçalho.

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
