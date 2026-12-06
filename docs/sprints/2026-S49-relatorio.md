# Sprint 2026-S49 — agendamento-n8n-whatsapp (relatório de fechamento)

> PM: sessão "PM · agendamento-n8n-whatsapp" · Data: 2026-12-06 · Framework declarado: v2.0
> **Linha de base** (primeira sprint do projeto). Skill `gerencia`, modo `sprint fechar`; sem apresentação ao Pedro (D6).
> Board: [`docs/sprints/2026-S49.md`](2026-S49.md) · Demo: https://agendamento-n8n-whatsapp.vercel.app

## 1. Decisões que esperam o senhor
Nenhuma. As três decisões da sprint foram tomadas e registradas:

| # | Decisão | Registro | Origem |
|---|---|---|---|
| 1 | Next.js + SQLite local + n8n + adaptadores simulados | issue #10 (fechada) | PM, dentro do brief (D6) |
| 2 | Linhas de atribuição do sistema permitidas no rodapé de commit e PR | PR #13 (integrado pelo Pedro) | Maestro, 03-Dez |
| 3 | Regra de permissão do projeto para commit, push e PR | PR #12 (integrado pelo Pedro) | Pedro, 04-Dez |

## 2. Em uma frase
MVP no prazo (marco 2026-12-17): escopo essencial de ponta a ponta integrado, CI verde, demo pública das telas no ar; README integrado (#22); falta só este registro da sprint.

## 3. Fluxo da sprint (medido em 2026-12-06 com `gh api .../pulls/<n>`)
| Indicador | Valor | Fonte |
|---|---|---|
| Frentes integradas | 8 (F1–F7 e F7-correção) | PRs #11, #14–#17, #19, #21, #22 |
| WIP execução | 1 (reduzido de 2 por ordem do Maestro, cota da conta) | board |
| Ciclo de PR (abertura → merge), sem o #11 | p50 22 min · máx. 45 min (7 PRs) | #14 7 min, #15 16, #16 12, #17 25, #19 25, #21 22, #22 45 (duas rodadas de acabamento); minutos arredondados |
| Ciclo do #11 | 46 h 46 min | bloqueado pelo conflito de regra das linhas de atribuição (03-Dez 21:08 → 05-Dez 19:54) |
| Revisões do pm-revisor | 15 | #11 ×2, #14, #15, #16, #17 ×2, #19 ×2, #21 ×2, #22 ×3, #23 ×2 (registro do PM) |
| Taxa de devolução | 6/15 | #11 (atribuição), #17 (dado pessoal no painel), #19 (nome de modelo no PR), #21 (teste sujava `tsconfig.json`), #23 ×2 (afirmação sem medida no registro do PM) |
| Testes | 193 (Vitest) + 34 execuções de e2e | `npm test`, `playwright test --list` |
| Consumo da cota | sessão do PM US$ 33,43 até 2026-12-06 00:55; frentes US$ 0,82–2,65 cada (get_session) | `get_session` |

## 4. Entregas por frente
| Frente | PR | Revisão do PM | Observação |
|---|---|---|---|
| F1 fundacao | #11 | aprovar (2ª rodada) | bloqueio de regra, resolvido pelo Pedro (#13) |
| F2 motor-horarios | #14 | aprovar | opcionais levados à F4 |
| F5 n8n-docker | #15 | aprovar | fluxos conferidos contra o pacote do n8n 1.82.1 |
| F4 whatsapp-eventos | #16 | aprovar | 7 ajustes das revisões anteriores |
| F3 paginas-agendamento | #17 | devolver → aprovar | nome e token no `/painel` público |
| F7 demo-vercel | #19 | devolver → aprovar | `VERCEL=1` liga o somente leitura |
| F7 correção | #21 | devolver → aprovar | migrações fora do pacote da função; Node 22 fixado |
| F6 readme-demo | #22 | aprovar + acabamento | prints em pt-BR, medida reproduzível |

## 5. Riscos
| ID | Risco | Estado |
|---|---|---|
| #7 | e2e instável no CI | não se materializou (nenhum vermelho intermitente) |
| #8 | contrato app ↔ n8n divergindo | mitigado: contrato escrito antes, teste dos fluxos, revisor conferiu os dois lados |
| #9 | cota em `allowed_warning` | materializou em 05-Dez 22:30; F6 segurada até o reset (D5), sem perda |
| — | `docker compose up` real nunca rodado (sem daemon nas sessões) | aceito; declarado nos PRs #15, #16 e #22; o README ainda não registra (melhoria 3) |

## 6. Melhorias propostas
| # | Melhoria | Por quê (prova) |
|---|---|---|
| 1 | Rodar `docker compose up` real numa máquina com Docker e registrar o log | nenhuma sessão tinha daemon (#15, #16) |
| 2 | Teste contra a URL do deploy (fumaça pós-deploy) no CI | o 500 da Vercel só apareceu depois do deploy (#20) |
| 3 | README dizer que o `docker compose up` foi validado por configuração e teste dos fluxos, sem execução real registrada | README.md:118-126 afirma "4 fluxos importados e 3 ativados" sem medida |

## 7. Plano da próxima semana
Fechar o MVP: integrar este registro, conferir CI verde na `main`, aviso "MVP PRONTO" ao Maestro. Nada novo depois disso sem ordem.

## 8. Lições para o framework (funil)
| # | Lição | Prova | Ocorrências | Destino proposto |
|---|---|---|---|---|
| 1 | Regra absoluta "sem identificador de modelo" conflita com o rodapé que o ambiente injeta e com o template de PR que pede `<modelo>` | #11 (devolvido), #19 (devolvido), `.github/pull_request_template.md:8` | 2 · nova | kit (CLAUDE.md e template de PR) |
| 2 | Tela pública: o critério é "nenhum dado digitado nem token no HTML", não a máscara de um campo | #17, `src/app/painel/page.tsx:87,114` @ `bdbacac` | 1 · nova | 05 (checklist de interface) |
| 3 | `next start` local não prova deploy serverless: arquivos lidos do disco em runtime precisam de guarda no `.nft.json` ou fumaça contra o deploy | #20, `ENOENT /var/task/src/db/migrations` | 1 · 04 cat. 10 | 04 / 05 §deploy |
| 4 | Portões terminam com `git status --porcelain` vazio | #21, `tsconfig.json` reescrito pelo `next build` | 1 · nova | kit (CLAUDE.md, portões) |
| 5 | A skill security-review depende de `origin/HEAD` e não acompanha o worktree da revisão | revisões #11, #14, #15, #16, #19 | 5 · nova | `pm-revisor.md` |

## 9. Orientações do Maestro
Transcritas das mensagens do Maestro (03 a 05-Dez), sem reescrever:
- "Libere as próximas frentes, no máximo 1 ativa por vez até nova ordem (o limite de 5 h da conta estourou com 7 MVPs em paralelo). No brief de cada frente, peça o aviso "PR PRONTO: <repo>#<n>" à sua sessão." — cumprido.
- "O app pode ter uma demo só de telas: somente leitura, com seed, sem login real e sem dado pessoal, com WhatsApp e Google Agenda só em modo simulado. O n8n fica só no docker-compose local. Link no README." — cumprido (#19, #21, #22).
- "No fim, antes do MVP PRONTO, rode o git grep de nomes de modelo fora de CLAUDE.md e .claude/ e limpe o que aparecer." (transcrição resumida: a expressão original lista os nomes) — rodado em 2026-12-06 01:00 UTC (PRs #11–#21) e de novo depois do #22 na `main` `9c82ca5` e neste registro: vazio.

## Não medido
- `docker compose up` real e o ciclo completo com o n8n rodando.
- Custo total das sessões de frente somado (só por sessão, via `get_session`).
- Validação do Mermaid do README por parser (instalação negada pelo classificador).

## Para o framework
- Checar o checklist do board contra a seção "Não medido" antes de publicar: a 1ª versão do board (`2026-S49.md:33`) marcou `docker compose up` como cumprido, e a 2ª citou o README como fonte sem abri-lo (PR #23 devolvido duas vezes).
