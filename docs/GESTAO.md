# Gestão — agendamento-n8n-whatsapp

> Kanban e PMBOK 8 adaptados (framework, seção 09). **Escala:** S
> **Atualizado em:** 2026-12-03 · **Dono:** Pedro · **PM:** sessão "PM agendamento-n8n-whatsapp"
>
> Único documento de gestão mantido à mão. Riscos e decisões são **issues** (`risco`, `decisao`);
> o board e a sprint ficam em `docs/sprints/AAAA-Sss.md` (desvio registrado no `CLAUDE.md`).

## 1. Tese do produto (Governança)
- **Problema e para quem:** um pequeno estúdio com 4 profissionais perde horários com faltas e com
  confirmação manual por mensagem. O MVP mostra agendamento on-line que respeita a agenda externa de
  cada profissional e automatiza confirmação, lembretes, reagendamento e cancelamento pelo WhatsApp via n8n.
- **Objetivo do próximo marco (MVP de portfólio):** escopo essencial de ponta a ponta, rodando local
  com `docker compose up`, testes e CI verdes, README com prints e GIF.
- **Critério de sucesso:** um recrutador clona, roda em menos de 5 minutos sem nenhuma chave e vê o
  ciclo completo (reserva → confirmação → lembrete → reagendamento/cancelamento → falha registrada).
- **Limites:** prazo de referência 2 semanas (até 2026-12-17) · custo R$ 0 (sem banco online, sem conta paga).
- **Fora do escopo:** login real, pagamento, multiempresa, integração real com Google/Meta (só o
  adaptador pronto para receber a chave), painel administrativo completo.

## 2. Definição de Fluxo (Kanban)
| Coluna | Entra quando | Limite de WIP |
|---|---|---|
| Opções | Ideia ou achado registrado | — |
| Pronta para começar | Brief com fronteira e critério de aceite verificável | 5 |
| *— ponto de compromisso —* | | |
| Execução | Sessão de frente criada | 2 (D5) |
| Integração | PR aberto com portões verdes, em revisão do `pm-revisor` | 2 |
| Concluída | Integrada na `main` por merge commit, CI verde | — |

**Definição de Pronto:** brief com fronteira · critério de aceite verificável · classe de serviço · dependências integradas.
**Definição de Concluído:** DoD do template de PR + veredito `aprovar` + CI verde + merge commit na `main`.
**Validação com cliente:** dispensada — projeto de portfólio sem cliente; o Pedro valida só o trabalho final (D6).
**Bloqueio:** label `bloqueado`; continua contando no WIP.

## 3. Classes de serviço
| Classe | Label | Política |
|---|---|---|
| Urgente | `urgente` | Fura o WIP; no máximo 1 |
| Data fixa | `data-fixa` | — (nenhuma neste MVP) |
| Padrão | — | Ordem pelas dependências do caminho crítico |
| Estrutural | `estrutural` | Base, CI e README |

## 4. Cadências
| Cadência | Quando | Pauta |
|---|---|---|
| Revisão do board | Início de cada turno do PM | Frentes envelhecendo, PRs abertos, CI |
| Sprint | Semana ISO | Abre com o plano em `docs/sprints/`; fecha com o relatório (skill `gerencia`), sem apresentação ao Pedro (D6) |
| Fechamento do MVP | D7 cumprida e CI verde na `main` | Aviso "MVP PRONTO" ao Maestro |

## 5. Marcos e go/no-go
| Marco | Data-alvo | Critério de go/no-go |
|---|---|---|
| M0 Base e fundação | 2026-12-04 | App sobe, seed roda, CI verde na `main` |
| M1 Agendamento de ponta a ponta | 2026-12-09 | Reserva com bloqueio externo, e2e verde |
| M2 Automação | 2026-12-12 | Fluxos n8n + WhatsApp simulado + docker-compose |
| M3 MVP pronto | 2026-12-17 | D7 completa: README com prints e GIF, CI verde |

## 6. Orçamento
| Item | Previsto | Limite | Alerta |
|---|---|---|---|
| IA (plano fixo: conta a cota) | 6 frentes, no máximo 2 ao mesmo tempo | D5 | `rate_limit_info` em `allowed_warning` → segurar frentes novas |
| Infra | R$ 0 | R$ 0 | qualquer conta paga é bloqueio → Maestro |

## 7. Partes interessadas
| Quem | Interesse | Como é ouvido |
|---|---|---|
| Pedro (dono) | MVP no LinkedIn como currículo | Só no trabalho final (D6) |
| Maestro (sessão do programa) | Padrão e cota entre os 7 MVPs | Gatilho "BLOQUEIO" ou "MVP PRONTO" |

## 8. Recursos e capacidade
- **Capacidade:** 2 sessões de frente em paralelo (D5) · 1 sessão de PM.
- **Latência de decisão do dono:** não se aplica (D6: o brief do Maestro já é o aceite).

## 9. Linha de base das métricas de fluxo
| Data | WIP | Vazão/semana | Idade máxima | Tempo de ciclo mediano / p85 |
|---|---|---|---|---|
| 2026-12-03 | 0 | — (primeira sprint) | — | — |
