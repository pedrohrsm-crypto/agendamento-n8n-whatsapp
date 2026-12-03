# Frente: fundacao (`front/fundacao`)

**Agente de área:** dev · **Classe:** estrutural
**Delegado por:** PM agendamento-n8n-whatsapp em 2026-12-03 · **Estimativa:** 3 h
**Modelo da sessão:** padrão de frente — não toca migration de produção, pagamento nem segurança sensível (D-PM9).

## Objetivo (uma frase)
Deixar o app Next.js + TypeScript + SQLite de pé, com portões, seed fictício, Dockerfile e uma página
inicial que lista os 4 profissionais, tudo verde no CI.

## Fronteira
- **Toca:** `package.json`, `package-lock.json`, configs (tsconfig, eslint, vitest, playwright, next),
  `src/db/` (conexão, migrations `001_inicial.sql` com **todas** as tabelas do `docs/ARQUITETURA.md` §3,
  `migrar.ts`, `seed.ts`), `src/lib/tempo.ts`, `src/lib/config.ts`, `src/app/layout.tsx`,
  `src/app/page.tsx` (lista de profissionais), `src/app/globals.css` (tokens de cor e tipografia em
  variáveis CSS, tamanhos em `rem`), `Dockerfile`, `.dockerignore`, `e2e/fumaca.spec.ts`.
- **Não toca:** `.github/`, `docs/` (exceto se precisar corrigir um contrato: diga no PR), `CLAUDE.md`, `n8n/`.
- **Costura com:** F2 e F4 acrescentam migrations novas (`002_...`); a F3 constrói as páginas sobre o layout e os tokens.

## Critério de aceite (verificável)
- [ ] Scripts no `package.json`: `dev`, `build`, `start`, `lint` (`eslint . --max-warnings=0`, saída vazia),
      `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `e2e` (`playwright test`, que sobe o app com
      `next build && next start` num banco de teste recriado por seed), `db:migrar`, `db:seed`.
- [ ] `npm run db:migrar && npm run db:seed` cria `data/app.db` com 4 profissionais, os serviços e os
      expedientes; migrar duas vezes não quebra (idempotente).
- [ ] O app aplica migrations ao iniciar se o banco não existir (para o Docker e o e2e).
- [ ] `src/lib/tempo.ts`: conversão hora local `America/Sao_Paulo` ↔ UTC e formatação pt-BR, com testes
      (inclui um teste visto falhar).
- [ ] `src/lib/config.ts` lê as variáveis do `.env.example` com os padrões simulados.
- [ ] Página `/` lista os 4 profissionais com especialidade e serviços (dados do banco); e2e de fumaça verde.
- [ ] `docker build .` funciona (imagem Node 22, `next start`, standalone se quiser).
- [ ] Portões do `CLAUDE.md` verdes local e no CI.
- [ ] Template de PR preenchido; commits `tipo(fundacao): texto (#issue)`.

## Leitura obrigatória antes de começar
- `CLAUDE.md`, `docs/ARQUITETURA.md` (§2, §3, §8), `docs/PLANEJAMENTO.md` §1, §3, §7.
- Driver SQLite: prefira `better-sqlite3` (síncrono, simples); se escolher outro, explique no PR.

## Entrega
PR para a `main` com os portões rodados. O PM revisa (pm-revisor) e devolve ou integra.
Acompanhe o próprio PR até o CI verde. A sessão termina com `=== FIM DE TRABALHO ===`.
