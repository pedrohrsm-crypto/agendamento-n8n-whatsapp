# agendamento-n8n-whatsapp — instruções para sessões de IA

Framework: v2.0 (https://github.com/pedrohrsm-crypto/framework-aprendido)

MVP de portfólio: agendamento para 4 profissionais, com bloqueio de horário vindo da agenda externa
(Google Agenda, adaptador simulado), fluxos do n8n exportados em JSON (confirmação, lembretes de 24 h
e 2 h, reagendamento e cancelamento, com registro de falhas) e envio pelo WhatsApp oficial (Cloud API,
adaptador simulado). Versão genérica: **nunca** nome, marca, logo ou texto de cliente real.

## Idioma
- Português do Brasil em código (nomes de domínio), commits, documentos e interface. Nunca variantes
  europeias ("registrado", não "registado"; "arquivo", não "ficheiro").
- Tratar o dono do produto por: Pedro.

## Stack e versões
- **App:** Next.js (App Router) com TypeScript estrito — leia a doc instalada
  (`node_modules/next/dist/docs` ou o `README` do pacote) antes de usar API nova. A memória e o brief não são fonte.
- **Node:** 22 — a mesma versão na bancada, no CI e no Dockerfile.
- **Banco:** SQLite local (arquivo em `data/`, fora do git), com migrations SQL versionadas e seed de
  demonstração. Sem banco online (decisão D4 do Pedro, 03-Dez-2026).
- **Automação:** n8n (imagem oficial) no `docker-compose.yml`, fluxos em `n8n/fluxos/*.json`.
- **Integrações externas:** só por adaptador com interface, com **modo simulado como padrão**, que
  roda sem chave. Modo real só com variável de ambiente; nada de chave no repositório (`.env.example`).
- **Testes:** Vitest (unitário e integração) e Playwright (e2e, Chromium).
- **Hospedagem:** nenhuma obrigatória. Deploy na Vercel só como demonstração das telas (D4), decidido pelo PM.

## Papéis de trabalho (seção 18 do framework)
- **PM** (sessão "PM agendamento-n8n-whatsapp"): abre e fecha a sprint, delega frentes com brief,
  revisa pelo `pm-revisor` e **integra** por merge commit (nunca squash, rebase nem `--force`; D3).
  Só o PM toca a `main`.
- **Frentes** (uma sessão por frente): só na própria branch `front/<nome>`; entrega PR para a `main`
  com os portões rodados; nunca faz merge. A frente acompanha o próprio PR até o CI verde.
- **Subagentes**: tarefa fechada, somente leitura salvo ordem escrita.
- O Pedro valida só o trabalho final (D6). Bloqueio real (acesso, conta paga, decisão legal) vai ao PM,
  que leva ao Maestro.

## Portões (rodar separados, nunca com `| tail`)
1. `npm run lint` → exit 0 **e** saída vazia (`eslint . --max-warnings=0`)
2. `npm run typecheck` → 0 (`tsc --noEmit`)
3. `npm test` → verde; teste novo precisa ter sido visto falhar
4. `npm run e2e` → suíte inteira (Playwright, Chromium)
5. `npm run build` → 0
6. Visual (quando houver interface): 360 px e 1280 px, sem rolagem horizontal

O CI (`.github/workflows/ci.yml`) roda os mesmos portões em todo PR e na `main`.

## Regras inegociáveis
- Nunca descartar erro: toda falha de integração é registrada (tabela de falhas) e devolvida com status.
- Toda escrita no banco confere as linhas afetadas (`changes`).
- Uma regra de negócio mora em um lugar só: cálculo de horários livres só em `src/dominio/`.
- Adaptador externo sem chave **nunca** quebra: cai no modo simulado e diz isso no log.
- Nenhum segredo, token, telefone ou nome real em arquivo, commit, PR ou README. Seed só com dados fictícios.
- Datas guardadas em UTC (ISO 8601); fuso de exibição `America/Sao_Paulo`, num lugar só.
- Na **segunda** ocorrência de um bug, criar guarda (teste ou lint) junto com o conserto.
- `npm ci`, nunca `npm install` no CI. Lockfile versionado.
- Commit no formato `tipo(frente): texto (#issue)`. Commit só por caminho: nunca `git add -A`,
  `git add .` nem `git commit -a`.
- Nada entra na `main` sem PR, sem os checks verdes e sem o veredito `aprovar` do `pm-revisor`.
- Sem identificador de modelo de IA em arquivo, commit, PR ou README. Exceção: as linhas de atribuição que o sistema indica no rodapé do commit e do PR ("Co-Authored-By" e "Claude-Session"), conforme o brief do programa aprovado pelo Pedro (decisão do Maestro dos MVPs, 03-Dez-2026).

## Gestão (detalhe em `docs/GESTAO.md`)
- Fluxo Kanban: Opções → Pronta → Execução (WIP 2, decisão D5) → Integração (WIP 2) → Concluída.
- Sprint = semana ISO. Board e sprint em `docs/sprints/AAAA-Sss.md`; briefs em `docs/frentes/` e nas issues `frente`.
- Riscos e decisões são issues (`risco`, `decisao`).

## Fim de trabalho
Toda sessão termina com "Não medido", "Para o framework" e o bloco `=== FIM DE TRABALHO ===`,
com a linha `Sessão:` do `get_session`.

## Desvios deste framework (motivo obrigatório)
- Board no próprio repositório (`docs/sprints/`), não no GitHub Projects nem no Notion: o GitHub
  Projects exige GraphQL, recusado nas sessões; o Pedro só valida o trabalho final (D6).
- WIP de execução 2 (não 3): limite do programa de MVPs de portfólio (D5).
- Sem migration de Supabase/RLS: banco SQLite local (D4).
- Sem analistas nem relatório no framework durante a construção: MVP de até 2 semanas (D7); o
  relatório de sprint fica em `docs/sprints/`.
