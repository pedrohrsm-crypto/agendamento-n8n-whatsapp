# Demonstração pública (Vercel, só de telas)

Atualizado em 2026-12-05 · frente `demo-vercel` (#18).

## O que a demonstração mostra
- Página inicial com os 4 profissionais, serviços e durações.
- Horários livres de cada profissional, calculados pela regra do `src/dominio/` sobre o seed.
- Uma reserva fictícia em `/reserva/demo-reserva-ficticia-ana-0000000001` (atalho na página inicial).
- O `/painel` com agendamentos do dia, a caixa do WhatsApp (6 mensagens, uma delas com falha), um evento
  pendente de entrega ao n8n e a falha de exemplo registrada. Nomes e telefones aparecem mascarados e o
  token do link não aparece.
- Os dados são fictícios e as datas são relativas a "hoje" no momento da partida a frio da instância
  (hoje, amanhã e depois de amanhã, pulando domingo). Uma instância que fica muito tempo no ar mostra
  datas de quando subiu.

## O que a demonstração não faz
- **Nenhuma escrita.** Reservar, reagendar e cancelar (`POST /api/agendamentos*`) e as rotas de escrita do
  n8n (`POST /api/n8n/mensagens`, `POST /api/n8n/falhas`) devolvem
  `403 { "erro": { "codigo": "demo_somente_leitura", "mensagem": "Demonstração somente leitura: rode localmente para reservar." } }`
  antes de ler o corpo ou abrir o banco. A interface mostra essa mensagem no lugar do erro.
- **Sem envio real.** WhatsApp e Google Agenda ficam sempre no modo simulado, mesmo que as variáveis peçam
  `real`; `N8N_WEBHOOK_URL` é ignorada. Não há n8n na demonstração.
- **Sem login e sem dado pessoal.** O painel é público de propósito, só com dados fictícios.
- **Sem persistência.** O banco é `/tmp/app.db`, recriado e semeado no primeiro acesso de cada instância.

## Variáveis no projeto da Vercel
| Variável | Valor | Para quê |
|---|---|---|
| `DEMO_SOMENTE_LEITURA` | `1` | Liga o modo demonstração (escrita bloqueada, seed de demonstração, banco em `/tmp`). Na Vercel o modo liga sozinho (`VERCEL=1`), então esquecer esta variável não abre escrita; ela continua útil fora da Vercel. |
| `APP_URL` | URL pública da demonstração, sem barra final | Base dos links dentro das mensagens simuladas. Sem ela os links mostram `http://localhost:3000`. |
| `N8N_CHAVE_APP` | texto aleatório longo (recomendado) | A demonstração não usa a chave, mas o painel é público: não deixe a chave padrão, que está no repositório, protegendo as rotas do n8n. |

Não defina `WHATSAPP_*`, `GOOGLE_AGENDA_*` nem `N8N_WEBHOOK_URL`: nada disso é usado na demonstração.
`VERCEL=1` já vem da própria plataforma: liga o modo somente leitura e aponta o banco para `/tmp`. Configuração do projeto:
Node 22 (a mesma versão do CI), comando de build `npm run build` e instalação com `npm ci`.

## Como foi provado
- `VERCEL=1 DEMO_SOMENTE_LEITURA=1 npm run build` passa; o `better-sqlite3` traz os binários prontos em
  `prebuilds/` e o `linux-x64.node` entra no rastreio de arquivos (`.nft.json`) de todas as rotas (o
  `serverExternalPackages` do `next.config.mjs` basta para o driver).
- **Correção #20 (erro 500 na primeira publicação):** as migrations são lidas do disco em tempo de execução
  (`src/db/migrar.ts`) e os `.sql` não entravam no pacote da função (`ENOENT ... scandir '/var/task/src/db/migrations'`).
  Agora o `next.config.mjs` usa `outputFileTracingIncludes` (`'/**': ['./src/db/migrations/*.sql']`). Escolhido em vez de
  embutir o SQL em módulo TS gerado por ser uma linha, sem passo de geração e sem segunda cópia das migrations; a guarda
  `src/db/rastreio-migrations.test.ts` faz um build e reprova se qualquer rota que carrega o banco não listar todos os `.sql`.
- `engines.node` é `22.x` (antes `>=22`, e a Vercel subia para Node 26). A Vercel lê esse campo, então **não há passo manual de Node no painel**.
- `next start` nesse modo foi percorrido em 360 px e 1280 px, sem rolagem horizontal (capturas em
  `docs/capturas/demo-*.png`).

## Como rodar completo localmente (com reserva, n8n e mensagens)
1. `cp .env.example .env` e deixe `DEMO_SOMENTE_LEITURA` vazio.
2. Sem n8n: `npm ci && npm run db:migrar && npm run db:seed && npm run dev`. Reservas e cancelamentos
   funcionam; os eventos ficam pendentes no painel.
3. Com n8n: `docker compose up --build` (app em :3000 e n8n em :5678, com os fluxos importados). Os envios continuam simulados até você
   definir `WHATSAPP_MODO=real` com `WHATSAPP_TOKEN` e `WHATSAPP_PHONE_NUMBER_ID`.
4. Para ver a demonstração localmente: `DEMO_SOMENTE_LEITURA=1 npm run build && DEMO_SOMENTE_LEITURA=1 npm start`.
