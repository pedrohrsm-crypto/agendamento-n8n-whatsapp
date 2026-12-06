# Frente: demo-vercel (`front/demo-vercel`)

**Agente de área:** devops + dev · **Classe:** estrutural
**Delegado por:** PM agendamento-n8n-whatsapp em 2026-12-05 · **Estimativa:** 2 h
**Modelo da sessão:** padrão de frente — não toca migration de produção, pagamento nem segurança sensível (D-PM9).

## Objetivo (uma frase)
Deixar o app pronto para uma demonstração pública só de telas na Vercel (plano gratuito): somente leitura,
com seed fictício, sem login, sem dado pessoal, WhatsApp e Google Agenda simulados e sem n8n.

## Fronteira
- **Toca:** `src/lib/config.ts` (variável `DEMO_SOMENTE_LEITURA`), `src/db/` (caminho do banco em `/tmp` quando
  `VERCEL` ou `DEMO_SOMENTE_LEITURA` estiverem ligados; seed a cada partida a frio), as rotas de escrita
  (`POST /api/agendamentos*`, `/api/n8n/*`) e os componentes que chamam escrita (aviso amigável), `vercel.json`
  se precisar, `.env.example`, `docs/DEMO.md`.
- **Não toca:** `src/dominio/`, `n8n/`, `.github/`, `docker-compose.yml`.

## Critério de aceite (verificável)
- [ ] Com `DEMO_SOMENTE_LEITURA=1`: navegar por profissionais, serviços, horários livres, uma reserva fictícia do seed em `/reserva/<token-de-demo>` e o `/painel` (com mensagens e uma falha de exemplo vindas do seed de demonstração); toda escrita devolve 403 `{ erro: { codigo: "demo_somente_leitura" } }` e a interface mostra "Demonstração somente leitura: rode localmente para reservar." em vez de quebrar.
- [ ] Seed de demonstração: agendamentos, mensagens (incluindo uma falha) e um evento pendente, todos fictícios, com datas relativas a "hoje", para as telas não ficarem vazias.
- [ ] Banco em `/tmp/app.db` na Vercel (sistema de arquivos só leitura fora de `/tmp`), criado e semeado no primeiro acesso de cada instância.
- [ ] `better-sqlite3` funciona no build da Vercel (Node 22); se precisar, `serverExternalPackages` no `next.config`. Provar com `next build` local com `VERCEL=1 DEMO_SOMENTE_LEITURA=1`.
- [ ] Testes: modo demo bloqueia cada rota de escrita (teste visto falhar) e não bloqueia leitura; e2e de fumaça do modo demo.
- [ ] Sem o modo demo, nada muda (suíte inteira verde).
- [ ] `docs/DEMO.md`: o que a demo mostra, o que não mostra (envio real, n8n) e como rodar completo localmente.
- [ ] Portões verdes; commits `tipo(demo-vercel): texto (#18)`.

## Leitura obrigatória antes de começar
- `CLAUDE.md`, `docs/ARQUITETURA.md`, `src/db/conexao.ts`, `src/lib/config.ts`, doc do Next instalado sobre `serverExternalPackages`.

## Entrega
PR para a `main` com os portões rodados. O deploy na Vercel é feito pelo PM depois da integração.
