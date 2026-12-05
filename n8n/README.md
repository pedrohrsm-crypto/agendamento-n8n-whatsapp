# n8n — fluxos de automação

O app decide **o quê** (regras, texto das mensagens, registro); o n8n decide **quando** (gatilho por
evento, agenda de 15 em 15 minutos, tratamento de erro). Contrato: `docs/ARQUITETURA.md` §6 e §7.

## Subir tudo

```bash
docker compose up --build
```

- App: <http://localhost:3000> (banco SQLite no volume `app-dados`; criado e semeado na primeira requisição).
- n8n: <http://localhost:5678> (versão fixada em `docker-compose.yml`).
- Na subida, `n8n/importar.sh` importa os 4 fluxos de `n8n/fluxos/`, ativa os 3 principais (o `registro-falhas` só tem Error Trigger e não se ativa: o n8n o chama como *error workflow*) e inicia o n8n.
  Os fluxos do repositório prevalecem: ao reiniciar, são importados de novo.
- Tudo roda em modo **simulado** por padrão (WhatsApp e Google Agenda), sem nenhuma chave.
- Variáveis do compose: `N8N_CHAVE_APP` (cabeçalho `x-chave-n8n`; troque fora da demonstração),
  `WHATSAPP_MODO`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `GOOGLE_AGENDA_MODO`,
  `GOOGLE_AGENDA_TOKEN`. Os fluxos só usam `{{$env.APP_URL}}` e `{{$env.N8N_CHAVE_APP}}`.

## O que cada fluxo faz

| Arquivo | Gatilho | O que faz |
|---|---|---|
| `confirmacao.json` | Webhook `POST /webhook/agendamento-criado` | `POST /api/n8n/mensagens` com tipo `confirmacao` |
| `lembretes.json` | Agenda a cada 15 min | `GET /api/n8n/lembretes?janela=24h` e `?janela=2h`; para cada item, `POST /api/n8n/mensagens` (`lembrete_24h` / `lembrete_2h`) |
| `reagendamento-cancelamento.json` | Webhook `POST /webhook/agendamento-alterado` | Switch pelo `tipo` do evento: `agendamento.reagendado` → `reagendamento`; `agendamento.cancelado` → `cancelamento` |
| `registro-falhas.json` | Error Trigger | `POST /api/n8n/falhas` com `origem: n8n`, nome do fluxo, mensagem e nó que falhou |

Os três primeiros têm `errorWorkflow = registro-falhas`. Resposta `502` do app (WhatsApp falhou) conta
como falha do nó HTTP, o fluxo para e a falha cai no `registro-falhas`. Nenhum nó ignora erro.

## Importar à mão (sem o compose)

1. No n8n: **Workflows → Import from File**, uma vez para cada arquivo de `n8n/fluxos/`.
   Importe `registro-falhas.json` primeiro; o `id` dele (`registro-falhas`) é o que os outros chamam.
2. Defina as variáveis de ambiente do processo do n8n: `APP_URL` (ex.: `http://localhost:3000`),
   `N8N_CHAVE_APP` (a mesma do app) e `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`.
3. Ative `confirmacao`, `lembretes` e `reagendamento-cancelamento` (não o `registro-falhas`). No app, defina `N8N_WEBHOOK_URL` (ex.: `http://localhost:5678/webhook`).

Pela linha de comando: `n8n import:workflow --separate --input=n8n/fluxos` e
`n8n update:workflow --id=<fluxo> --active=true` para cada um dos 3 principais.

## Trocar para o WhatsApp real

Nenhum fluxo muda: quem fala com o WhatsApp é o adaptador do app. Defina no ambiente do **app**
`WHATSAPP_MODO=real`, `WHATSAPP_TOKEN` e `WHATSAPP_PHONE_NUMBER_ID` (no compose, em um `.env` fora do
git) e reinicie. Sem as duas chaves o app volta sozinho ao modo simulado e avisa no log. Os templates
de mensagem precisam estar aprovados na conta do WhatsApp Business. Nunca coloque o token em um fluxo.

## Demonstrar uma falha

No modo simulado, telefone terminado em `0000` falha de propósito: a reserva continua válida, a
mensagem fica como `falhou` e o `registro-falhas` grava a ocorrência.
