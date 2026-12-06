# Arquitetura e contratos — agendamento-n8n-whatsapp

> Escrito pelo PM em 2026-12-03, antes da primeira frente. **Toda frente lê este arquivo.** Mudar um
> contrato daqui exige dizer no corpo do PR o que mudou e por quê; o PM atualiza o arquivo na revisão.

## 1. Visão geral

```
Navegador ──► Next.js (app + API) ──► SQLite (data/app.db)
                 │   ▲                    
   webhook (evento)  │ HTTP com x-chave-n8n
                 ▼   │
                n8n (fluxos em n8n/fluxos/*.json)
                 │
                 └─► POST /api/n8n/mensagens ──► adaptador WhatsApp (simulado | Cloud API)

Adaptador Agenda externa (simulado | Google Agenda) ──► bloqueios usados no cálculo de horários
```

- **O app decide o quê** (regras de horário, texto das mensagens, registro). **O n8n decide quando**
  (gatilho por evento, agenda de 15 em 15 min para lembretes, tratamento de erro).
- Sem n8n rodando, o app continua funcionando: o evento fica pendente em `eventos_saida` e aparece no painel.

## 2. Pastas
| Pasta | Conteúdo | Frente dona |
|---|---|---|
| `src/db/` | `conexao.ts`, `migrations/NNN_nome.sql`, `migrar.ts`, `seed.ts`, repositórios | F1 (base), F2 e F4 acrescentam migrations novas |
| `src/lib/tempo.ts` | fuso `America/Sao_Paulo`, conversão local ↔ UTC, formatação | F1 |
| `src/lib/config.ts` | leitura de variáveis de ambiente com padrão simulado | F1 |
| `src/dominio/` | regras puras (horários livres, validação) — sem I/O | F2 |
| `src/servicos/` | casos de uso (criar, reagendar, cancelar agendamento; enviar mensagem) | F2, F4 |
| `src/adaptadores/agenda-externa/` | interface + simulado + Google | F2 |
| `src/adaptadores/whatsapp/` | interface + simulado + Cloud API | F4 |
| `src/app/` | páginas e rotas de API | F1 (layout, `/`), F2 (API pública), F3 (páginas), F4 (`/api/n8n/*`, `/painel`) |
| `n8n/fluxos/` | fluxos exportados em JSON | F5 |
| `e2e/` | Playwright | F1 (fumaça), F3 |

## 3. Modelo de dados (SQLite; datas em UTC, texto ISO 8601)
| Tabela | Colunas principais |
|---|---|
| `profissionais` | `id` (slug), `nome`, `especialidade`, `agenda_externa_id` |
| `servicos` | `id` (slug), `nome`, `duracao_min`, `intervalo_min` (folga depois do atendimento), `antecedencia_min` (minutos de antecedência mínima para reservar) |
| `profissional_servicos` | `profissional_id`, `servico_id` |
| `expedientes` | `profissional_id`, `dia_semana` (0 = domingo), `inicio` (`HH:MM` local), `fim` (`HH:MM` local) |
| `agendamentos` | `id`, `token` (aleatório, 32+ caracteres), `profissional_id`, `servico_id`, `cliente_nome`, `cliente_telefone` (E.164), `inicio`, `fim`, `status` (`confirmado` \| `cancelado`), `criado_em`, `atualizado_em`, `lembrete_24h_em`, `lembrete_2h_em` |
| `eventos_saida` | `id`, `tipo`, `agendamento_id`, `payload` (JSON), `criado_em`, `entregue_em`, `tentativas`, `ultimo_erro` |
| `mensagens` | `id`, `agendamento_id`, `tipo` (`confirmacao` \| `lembrete_24h` \| `lembrete_2h` \| `reagendamento` \| `cancelamento`), `telefone`, `texto`, `modo` (`simulado` \| `real`), `status` (`enviada` \| `falhou`), `id_externo`, `erro`, `criado_em` |
| `falhas` | `id`, `origem` (`app` \| `n8n` \| `whatsapp` \| `agenda`), `fluxo`, `mensagem`, `detalhe` (JSON), `criado_em` |

Seed fictício: 4 profissionais (ex.: "Ana Ribeiro — Cabelo", "Bruno Costa — Barba", "Carla Mendes —
Estética", "Diego Alves — Massoterapia"), 2–3 serviços cada com duração, intervalo e antecedência
diferentes, expediente de segunda a sábado. Telefones fictícios no formato `+5511900000001`.

## 4. Regras de horário (F2, `src/dominio/horarios.ts`)
- Passo da grade: 15 min, a partir do início do expediente do dia (hora local).
- Um início `t` é livre se: `t >= agora + antecedencia_min`; `[t, t + duracao]` cabe no expediente;
  e `[t, t + duracao + intervalo]` não cruza nenhuma ocupação.
- Ocupações: agendamentos `confirmado` do profissional (`[inicio, fim + intervalo do serviço deles]`)
  e bloqueios da agenda externa (`[inicio, fim]`).
- Reserva: dentro de uma transação, recalcula e confere conflito antes de inserir; conflito → HTTP 409.

## 5. Adaptadores (modo simulado é o padrão; nunca quebram sem chave)
```ts
// src/adaptadores/agenda-externa/tipos.ts
export interface Bloqueio { inicio: Date; fim: Date; titulo: string }
export interface AgendaExterna {
  modo: 'simulado' | 'real'
  listarBloqueios(agendaExternaId: string, de: Date, ate: Date): Promise<Bloqueio[]>
}
// GOOGLE_AGENDA_MODO=simulado (padrão) | real (exige GOOGLE_AGENDA_TOKEN; usa a API freeBusy)

// src/adaptadores/whatsapp/tipos.ts
export interface MensagemTemplate { telefone: string; template: string; parametros: string[]; texto: string }
export interface EnviadorWhatsApp {
  modo: 'simulado' | 'real'
  enviar(m: MensagemTemplate): Promise<{ idExterno: string }> // lança erro em falha
}
// WHATSAPP_MODO=simulado (padrão) | real (exige WHATSAPP_TOKEN e WHATSAPP_PHONE_NUMBER_ID;
// POST https://graph.facebook.com/v21.0/{phone-number-id}/messages, type "template")
// Simulado: telefone terminado em 0000 falha de propósito (demonstra o registro de falhas).
```

## 6. API
**Pública (navegador):**
| Método e rota | Corpo / query | Resposta |
|---|---|---|
| `GET /api/profissionais` | — | `[{ id, nome, especialidade, servicos: [{ id, nome, duracaoMin, intervaloMin, antecedenciaMin }] }]` |
| `GET /api/horarios` | `profissional`, `servico`, `data=AAAA-MM-DD` (local) | `{ data, horarios: ["2026-12-10T12:00:00.000Z", ...] }` |
| `POST /api/agendamentos` | `{ profissionalId, servicoId, inicio, clienteNome, clienteTelefone }` | `201 { token }` · `409` conflito · `422` validação |
| `GET /api/agendamentos/[token]` | — | detalhe |
| `POST /api/agendamentos/[token]/reagendar` | `{ inicio }` | `200` · `409` · `422` |
| `POST /api/agendamentos/[token]/cancelar` | — | `200` (idempotente) |

**Para o n8n** (cabeçalho `x-chave-n8n: $N8N_CHAVE_APP`; sem ele, `401`):
| Método e rota | Corpo / query | Resposta |
|---|---|---|
| `POST /api/n8n/mensagens` | `{ agendamentoId, tipo }` | `200 { status: "enviada" \| "ja_enviada", idExterno }` · `502 { status: "falhou", erro }` (a falha já fica registrada em `mensagens` e `falhas`) |
| `GET /api/n8n/lembretes` | `janela=24h \| 2h` | `[{ agendamentoId }]` — confirmados que começam entre agora e agora + janela e ainda sem o lembrete daquela janela |
| `POST /api/n8n/falhas` | `{ origem, fluxo, mensagem, detalhe }` | `201` |

**Eventos do app para o n8n** (webhook; `N8N_WEBHOOK_URL`, ex.: `http://n8n:5678/webhook`):
| Evento | URL | Corpo |
|---|---|---|
| `agendamento.criado` | `POST {N8N_WEBHOOK_URL}/agendamento-criado` | `{ tipo, agendamentoId, ocorridoEm }` |
| `agendamento.reagendado` | `POST {N8N_WEBHOOK_URL}/agendamento-alterado` | idem |
| `agendamento.cancelado` | `POST {N8N_WEBHOOK_URL}/agendamento-alterado` | idem |

O evento é gravado em `eventos_saida` na mesma transação da mudança e enviado depois; 2xx marca
`entregue_em`; erro soma `tentativas`, grava `ultimo_erro` e registra em `falhas` (origem `app`).

## 7. Fluxos do n8n (F5)
| Arquivo | Gatilho | O que faz |
|---|---|---|
| `confirmacao.json` | Webhook `agendamento-criado` | `POST /api/n8n/mensagens` tipo `confirmacao` |
| `lembretes.json` | Agenda a cada 15 min | `GET /api/n8n/lembretes?janela=24h` e `2h` → `POST /api/n8n/mensagens` por item |
| `reagendamento-cancelamento.json` | Webhook `agendamento-alterado` | Switch pelo `tipo` → mensagem `reagendamento` ou `cancelamento` |
| `registro-falhas.json` | Error Trigger (definido como *error workflow* dos outros três) | `POST /api/n8n/falhas` com o nome do fluxo, o nó e a mensagem |

Resposta `502` do app conta como falha no fluxo (o nó HTTP não ignora erro) e cai no `registro-falhas`.

## 8. Variáveis de ambiente (`.env.example`)
| Variável | Padrão | Uso |
|---|---|---|
| `DATABASE_PATH` | `data/app.db` | arquivo SQLite |
| `GOOGLE_AGENDA_MODO` | `simulado` | `real` exige `GOOGLE_AGENDA_TOKEN` |
| `WHATSAPP_MODO` | `simulado` | `real` exige `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` |
| `N8N_WEBHOOK_URL` | vazio (eventos ficam pendentes) | no compose: `http://n8n:5678/webhook` |
| `N8N_CHAVE_APP` | `troque-esta-chave-de-demonstracao` | cabeçalho `x-chave-n8n` |
| `APP_URL` | `http://localhost:3000` | usado pelo n8n (no compose: `http://app:3000`) |
| `DEMO_SOMENTE_LEITURA` | vazio | `1`/`true`/`sim` liga o modo demonstração (somente leitura, banco em `/tmp/app.db`, WhatsApp, Google Agenda e n8n desligados). **Na Vercel o modo liga sozinho** (`VERCEL=1`, definida pela plataforma), então a variável é opcional lá; fora da Vercel só ela liga o modo. Veja `docs/DEMO.md` |

## 9. Acréscimos da frente whatsapp-eventos (contrato, sem quebrar o que o n8n já chama)
- `POST /api/n8n/mensagens` também responde `404` (agendamento inexistente), `409` (`agendamento_cancelado` / `agendamento_ativo`: o tipo não combina com o estado) e `422` (corpo inválido). `confirmacao` e `cancelamento` também são idempotentes (`ja_enviada`).
- `POST /api/n8n/falhas` responde `201 { id }` e `422` para origem fora de `app|n8n|whatsapp|agenda` ou mensagem vazia.
- Lembrete é reservado (coluna `lembrete_*_em`) antes do envio e liberado se o envio falha: no máximo um envio por janela.
- Despacho: no máximo 5 tentativas automáticas por evento; depois fica pendente e visível em `/painel`. Evento que falha segura os seguintes do mesmo agendamento.
- `/painel?data=AAAA-MM-DD` (padrão: hoje): sem login, dados fictícios.
