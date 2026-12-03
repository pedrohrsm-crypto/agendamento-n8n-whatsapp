# Planejamento com as áreas — agendamento-n8n-whatsapp

> Procedimento PFA-01, passo 1.0 (framework, capítulo 14), na versão curta de um MVP de portfólio.
> **Framework:** v2.0 · **Data:** 2026-12-03 · **Escala:** S · **Aprovado pelo dono:** [x] brief do Maestro de 2026-12-03 (D6)

## 0. O projeto em uma página
- **Problema e para quem:** estúdio genérico com 4 profissionais que agenda por mensagem e perde horário com falta.
- **Tipo de produto** (11 §5): SaaS web (demonstração local) + automação (n8n).
- **Porte** (16): curto — `docs/CRONOGRAMA.md`.
- **Primeiro marco e data:** MVP pronto em 2026-12-17.
- **Fora do escopo:** login real, pagamento, multiempresa, chaves reais de Google e Meta.
- **Contratos técnicos:** `docs/ARQUITETURA.md` (lido por toda frente).

## 1. UX/UI
- **Exige:** fluxo de reserva em no máximo 4 passos (profissional → serviço → horário → dados); funciona em 360 px; estados vazio, carregando e erro; foco visível.
- **Arrisca:** horário mostrado no fuso errado → um lugar só para formatar (`src/lib/tempo.ts`).
- **Mede:** e2e do fluxo completo em 360 px e 1280 px.
- **Portão:** e2e no CI.
- **Fontes lidas:** framework 05 §4 (DoD de interface).

## 2. Segurança
- **Exige:** nenhum segredo no repositório; links de gestão da reserva com token aleatório (não o id sequencial); validação de entrada no servidor; rotas chamadas pelo n8n protegidas por cabeçalho `x-chave-n8n` (valor de `.env`, padrão de demonstração no `.env.example`).
- **Arrisca:** token do WhatsApp em log → o adaptador nunca loga cabeçalho.
- **Portão:** revisão do `pm-revisor` (security-review quando tocar segredo).
- **Fontes lidas:** framework 04 cat. 2 e 11.

## 3. DevOps
- **Exige:** CI com lint, typecheck, test, build e e2e; `docker compose up` sobe app e n8n; Node 22 em todo lugar.
- **Arrisca:** e2e lento ou instável no CI → servidor de produção (`next start`) no e2e, banco de teste recriado por seed.
- **Portão:** `.github/workflows/ci.yml`.

## 4. Desempenho
- **Exige:** cálculo de horários de um dia em < 50 ms para 4 profissionais (função pura, sem I/O dentro do laço).
- **Mede:** teste unitário com um dia cheio.

## 5. Marketing
- **Exige:** README como estudo de caso (problema, decisões, arquitetura, prints, GIF); post do MVP no LinkedIn em `docs/divulgacao/linkedin-mvp.md`.
- **Não se aplica:** preço, funil — portfólio.

## 6. Suporte
- **Não se aplica:** sem canal público de atendimento (decisão vigente 12 do framework: portfólio fica sem ela).

## 7. Back-end e dados
- **Exige:** SQLite com migrations SQL numeradas e idempotentes; seed fictício (4 profissionais, serviços, expediente, bloqueios); tabela de eventos de saída (outbox) para o n8n e tabela de falhas.
- **Arrisca:** concorrência na reserva (dois clientes no mesmo horário) → checagem de conflito dentro de transação + índice.
- **Portão:** teste de integração da reserva concorrente.

## 8. Pagamentos
- **Não se aplica:** sem cobrança no MVP.

## 9. Privacidade e LGPD
- **Exige:** só dados fictícios no seed; telefone do cliente usado só para mensagem do agendamento; README explica que o modo simulado não envia nada para fora.
- **Não se aplica:** retenção e exportação — sem dado real.

## 10. Conflitos entre áreas
| Área A quer | Área B exige | Issue `decisao` |
|---|---|---|
| — | — | nenhum |

## 11. O que sai deste plano
- [x] Riscos abertos como issues `risco`
- [x] Contratos em `docs/ARQUITETURA.md`
- [x] Critério de sucesso no `GESTAO.md` §1
