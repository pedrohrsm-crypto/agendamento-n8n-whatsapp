# Frente: motor-horarios (`front/motor-horarios`)

**Agente de área:** dev · **Classe:** padrão
**Delegado por:** PM agendamento-n8n-whatsapp em 2026-12-03 · **Estimativa:** 4 h
**Modelo da sessão:** padrão de frente — não toca migration de produção, pagamento nem segurança sensível (D-PM9).

## Objetivo (uma frase)
Implementar a regra de horários livres (duração, intervalo, antecedência, expediente, ocupações e
bloqueios da agenda externa simulada) e a API pública de agendamento (consultar, reservar, reagendar, cancelar).

## Fronteira
- **Toca:** `src/dominio/`, `src/servicos/agendamentos.ts`, `src/adaptadores/agenda-externa/`
  (interface, simulado com bloqueios determinísticos por data e profissional, Google pela API freeBusy
  só com token), `src/app/api/profissionais/`, `src/app/api/horarios/`, `src/app/api/agendamentos/`,
  repositórios em `src/db/`, migration nova se precisar (`002_...`).
- **Não toca:** páginas (`src/app/**/page.tsx`), `src/adaptadores/whatsapp/`, `src/app/api/n8n/`, `n8n/`, `.github/`.
- **Costura com:** F4 lê `eventos_saida` (você grava o evento na mesma transação da mudança, sem enviar
  o webhook — o envio é da F4); F3 consome a API.

## Critério de aceite (verificável)
- [x] `src/dominio/horarios.ts` função pura seguindo `docs/ARQUITETURA.md` §4, com testes de: duração
      que não cabe no fim do expediente, intervalo após agendamento existente, antecedência mínima,
      bloqueio externo, dia sem expediente, dia cheio em < 50 ms.
- [x] Adaptador agenda externa: `modo` simulado por padrão, sem chave nunca quebra; Google real atrás de
      `GOOGLE_AGENDA_MODO=real` com teste do mapeamento da resposta freeBusy (fetch simulado).
- [x] API conforme `docs/ARQUITETURA.md` §6 (pública): 201/409/422; token aleatório; cancelar idempotente;
      reagendar recalcula conflito ignorando o próprio agendamento.
- [x] Reserva concorrente: teste de integração com duas reservas no mesmo horário → uma 201 e uma 409.
- [x] Criar/reagendar/cancelar grava em `eventos_saida` (`agendamento.criado|reagendado|cancelado`) na mesma transação.
- [x] Toda escrita confere `changes`; nenhum erro descartado.
- [x] Portões verdes local e no CI; template de PR preenchido; commits `tipo(motor-horarios): texto (#issue)`.

## Leitura obrigatória antes de começar
- `CLAUDE.md`, `docs/ARQUITETURA.md` (inteiro), `docs/PLANEJAMENTO.md` §2, §4, §7.

## Situação (2026-12-05)
Entregue na branch `front/motor-horarios`; aceite conferido item a item no PR. Ajustes extras da revisão da fundação
(aviso de configuração no log; seed que falha na primeira abertura) também entraram. O board da sprint fica com o PM.

## Entrega
PR para a `main` com os portões rodados. Acompanhe o próprio PR até o CI verde. Fim com `=== FIM DE TRABALHO ===`.
