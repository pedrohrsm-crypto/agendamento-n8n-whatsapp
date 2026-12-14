# Agendamento com n8n e WhatsApp

[![CI](https://github.com/pedrohrsm-crypto/agendamento-n8n-whatsapp/actions/workflows/ci.yml/badge.svg)](https://github.com/pedrohrsm-crypto/agendamento-n8n-whatsapp/actions/workflows/ci.yml)

> ### Veja as telas funcionando: **<https://agendamento-n8n-whatsapp.vercel.app>**
> Demonstração pública, **somente leitura e com dados fictícios**. Mostra a página inicial, os horários
> livres de cada profissional, uma reserva de exemplo e o painel com a caixa do WhatsApp (uma mensagem com
> falha de propósito) e os eventos pendentes. **Não faz** reserva, reagendamento nem cancelamento (a API
> responde `403 demo_somente_leitura`), não tem n8n e não envia nada: isso só roda localmente, em
> [Como rodar](#como-rodar). Conferido em 2026-12-07: a página inicial e `/painel` respondem 200 e um
> `POST /api/agendamentos` responde 403.

![Fluxo completo: reserva, mensagem no painel, reagendamento e cancelamento](docs/img/fluxo.gif)

*Reserva → confirmação na caixa de mensagens (simulada) → reagendamento → cancelamento. A área do cliente
sai no tema claro e o painel no escuro; a legenda fica numa faixa abaixo da tela e nunca cobre botão (GIF gerado
por [`scripts/capturas.ts`](scripts/capturas.ts); veja a nota em [Imagens](#imagens)).*

## O problema

Um estúdio com 4 profissionais agenda por mensagem. O horário some quando alguém esquece de anotar, o
cliente não recebe confirmação nem lembrete e a falta de aviso vira horário perdido. Para dar bloqueio de
horário, o estúdio ainda precisa olhar a agenda pessoal de cada profissional.

## O que o MVP faz

- **Reserva em 3 passos** (serviço, data e horário, dados), em 360 px e em 1280 px. Horários livres vêm de uma
  regra única: expediente, duração, intervalo entre atendimentos, antecedência mínima e bloqueios da agenda externa.
- **Bloqueio vindo da agenda externa** (Google Agenda): o horário ocupado lá não é oferecido aqui.
- **Mensagens pelo WhatsApp** (Cloud API): confirmação, lembretes de 24 h e de 2 h, reagendamento e cancelamento.
- **Link de gestão da reserva** com token aleatório: o cliente vê, reagenda ou cancela sem login.
- **Automação no n8n**: 4 fluxos exportados em JSON (`n8n/fluxos/`), com registro de falhas.
- **Painel** com agendamentos do dia, caixa do WhatsApp, eventos pendentes de entrega ao n8n e falhas registradas.
- **Tudo roda sem chave**: WhatsApp e Google Agenda têm modo simulado por padrão (telefone terminado em `0000`
  falha de propósito, para mostrar o registro de falhas).

| Escolha do horário (cliente, tema claro) | Painel (tema escuro) |
|---|---|
| ![Escolha de horário, tema claro, 1280 px](docs/img/02-horario-claro-1280.png) | ![Painel com a caixa de mensagens, eventos pendentes e falhas, tema escuro, 1280 px](docs/img/06-painel-final-escuro-1280.png) |

Os dois temas existem nas duas áreas (botão de sol/lua no cabeçalho; a escolha fica guardada no navegador):

| Cliente no tema escuro (360 px) | Painel no tema claro (360 px) |
|---|---|
| ![Início no tema escuro, 360 px](docs/img/01-inicio-escuro-360.png) | ![Painel no tema claro, 360 px](docs/img/05-painel-claro-360.png) |

<details>
<summary>Demais telas (360 px e 1280 px)</summary>

| Início | Horário | Painel |
|---|---|---|
| ![Início em 360 px](docs/img/01-inicio-claro-360.png) | ![Horário em 360 px](docs/img/02-horario-claro-360.png) | ![Painel em 360 px](docs/img/05-painel-escuro-360.png) |

| Início (1280 px) | Dados | Reserva |
|---|---|---|
| ![Início em 1280 px](docs/img/01-inicio-claro-1280.png) | ![Dados do cliente](docs/img/03-dados-claro-1280.png) | ![Página da reserva](docs/img/04-reserva-claro-1280.png) |

| Horário (360 px, tema escuro) | Painel completo (1280 px, na hora da falha) |
|---|---|
| ![Horário no tema escuro, 360 px](docs/img/02-horario-escuro-360.png) | ![Painel em 1280 px](docs/img/05-painel-escuro-1280.png) |

</details>

## Arquitetura

```mermaid
flowchart LR
    C([Cliente no navegador]) -->|reserva, reagenda, cancela| A
    subgraph app [Next.js — telas e API]
        A[Regras e API]
    end
    A <--> DB[(SQLite<br/>data/app.db)]
    A -->|bloqueios| AG[Adaptador Agenda externa<br/>simulado ou Google]
    A -->|evento gravado no outbox<br/>e enviado ao webhook| N[n8n<br/>4 fluxos]
    N -->|POST /api/n8n/mensagens<br/>cabeçalho x-chave-n8n| A
    A -->|envia o template| W[Adaptador WhatsApp<br/>simulado ou Cloud API]
    N -.->|erro de qualquer fluxo| F[registro-falhas<br/>POST /api/n8n/falhas]
    F -.-> A
```

**O app decide o quê** (regras de horário, texto das mensagens, registro). **O n8n decide quando** (gatilho
por evento, agenda de 15 em 15 minutos, tratamento de erro). Sem n8n, o app continua funcionando: o evento
fica pendente em `eventos_saida` e aparece no painel.

```mermaid
sequenceDiagram
    participant Cl as Cliente
    participant Ap as App (Next.js)
    participant N8 as n8n
    participant Wa as WhatsApp (adaptador)
    Cl->>Ap: POST /api/agendamentos
    Ap->>Ap: grava agendamento + evento (mesma transação)
    Ap-->>Cl: 201 { token }
    Ap->>N8: webhook agendamento-criado
    N8->>Ap: POST /api/n8n/mensagens { tipo: confirmacao }
    Ap->>Wa: enviar(template)
    Wa-->>Ap: idExterno (ou erro)
    Ap-->>N8: 200 enviada · 502 falhou (registrada)
    Note over N8,Ap: a cada 15 min: GET /api/n8n/lembretes?janela=24h e 2h
```

| Fluxo (`n8n/fluxos/`) | Gatilho | O que faz |
|---|---|---|
| `confirmacao.json` | webhook `agendamento-criado` | pede a mensagem `confirmacao` |
| `lembretes.json` | a cada 15 min | busca os agendamentos das janelas de 24 h e 2 h e pede o lembrete de cada um |
| `reagendamento-cancelamento.json` | webhook `agendamento-alterado` | escolhe pelo tipo do evento: `reagendamento` ou `cancelamento` |
| `registro-falhas.json` | *Error Trigger* dos outros três | grava a falha no app (`origem: n8n`, fluxo, nó, mensagem) |

Contratos completos (tabelas, rotas, eventos, variáveis): [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).
Detalhe dos fluxos e como importá-los à mão: [`n8n/README.md`](n8n/README.md).

> **Comportamento esperado, não bug:** se a reserva for cancelada *antes* de o n8n pedir a confirmação, o app
> responde `409 agendamento_cancelado` a `POST /api/n8n/mensagens` (confirmar uma reserva cancelada não faz
> sentido) e o fluxo registra isso como falha. O nó HTTP não ignora erro de propósito: nada some em silêncio.

## Como rodar

Sem nenhuma chave: tudo começa em modo simulado.

**Só o app** (Node 22):

```bash
npm ci && npm run dev
```

Abra <http://localhost:3000>. Na primeira requisição o app cria `data/app.db`, aplica as migrations e semeia
4 profissionais fictícios. Sem n8n, os eventos ficam pendentes no [painel](http://localhost:3000/painel).

**App + n8n** (Docker):

```bash
docker compose up --build
```

App em <http://localhost:3000> e n8n em <http://localhost:5678>.

> **O que foi e o que não foi medido:** a subida real com o n8n **não foi registrada nesta versão** (nenhuma das
> sessões de construção tinha o daemon do Docker). Foram validados só: a configuração
> (`docker compose config -q`), a estrutura dos fluxos contra o contrato (`n8n/fluxos.test.ts`) e as rotas do app
> (testes de integração). O passo a passo abaixo continua valendo; se algo divergir ao rodar, o `n8n/importar.sh`
> e o log do contêiner `n8n` mostram onde.

Comportamento esperado do `n8n/importar.sh` a cada subida (não medido): importar os 4 fluxos de `n8n/fluxos/` e
ativar 3 (`confirmacao`, `lembretes` e `reagendamento-cancelamento`); o `registro-falhas` fica sem ativar, porque
é o *error workflow*, chamado pelos outros três. Reserve uma hora e veja a confirmação chegar à caixa do
WhatsApp no painel. Para ver uma falha, reserve com um telefone terminado em `0000`.

Variáveis em [`.env.example`](.env.example). Para falar com o WhatsApp de verdade: `WHATSAPP_MODO=real` com
`WHATSAPP_TOKEN` e `WHATSAPP_PHONE_NUMBER_ID` (sem as duas chaves o app volta sozinho ao simulado e avisa no log).
Detalhes da demonstração pública: [`docs/DEMO.md`](docs/DEMO.md).

## Testes e CI

| Camada | Comando | Medido em 2026-12-07 (Node 22.23.5) |
|---|---|---|
| Unitários e de integração (Vitest) | `npm test` | 291 testes em 24 arquivos |
| Ponta a ponta (Playwright, Chromium) | `npm run e2e` | 72 execuções (cada cenário roda em 360 px e em 1280 px) |
| Tipos e lint | `npm run typecheck` · `npm run lint` | `lint` com saída vazia (`--max-warnings=0`) |

O CI (`.github/workflows/ci.yml`) roda lint, typecheck, testes, build e e2e em todo PR e na `main`, com Node 22.
O cálculo de horários livres de um dia cheio (12 h de expediente, grade de 15 min, 60 ocupações) levou
**mediana de 0,27 ms** em 200 repetições (máximo de 1,53 ms e de 0,89 ms em duas rodadas, Node 22.23.5, medido em
2026-12-07 com `npm run medir:horarios`, que roda [`scripts/medir-horarios.ts`](scripts/medir-horarios.ts) sobre a
função `calcularHorariosLivres`); o teste de `src/dominio/` exige menos de 50 ms.

## Competências

**Principais:** n8n · Automação de fluxos de trabalho · Next.js · TypeScript · Arquitetura orientada a eventos

**Também usadas:** Padrão outbox · SQLite · Integração de APIs · Testes automatizados · Playwright

## Decisões técnicas

- **Next.js + SQLite local.** Um único processo serve telas e API, sem servidor de banco para subir. SQLite
  (`better-sqlite3`) em arquivo, com migrations SQL versionadas e seed fictício; reservas concorrentes são
  decididas dentro de uma transação, e toda escrita confere as linhas afetadas (`changes`). Escolha de MVP: não
  serve para várias instâncias do app.
- **Adaptadores com modo simulado por padrão.** WhatsApp e agenda externa são interfaces
  (`src/adaptadores/`) com uma implementação simulada e uma real. O modo real só liga com variável de
  ambiente; sem chave o app nunca quebra, cai no simulado e diz isso no log. É o que deixa qualquer pessoa rodar
  o projeto sem conta em lugar nenhum e dá testes determinísticos.
- **O app decide o quê, o n8n decide quando.** Regras e textos moram num lugar só, no app
  (`src/dominio/` para horários, `src/servicos/mensagens.ts` para os textos). O n8n só dispara. Trocar um fluxo
  não muda regra de negócio, e o n8n pode cair sem derrubar a reserva.
- **Outbox de eventos.** O evento (`agendamento.criado`, `reagendado`, `cancelado`) é gravado em
  `eventos_saida` **na mesma transação** da mudança e enviado ao webhook depois. Resposta 2xx marca
  `entregue_em`; erro soma `tentativas`, grava `ultimo_erro` e registra em `falhas`; depois de 5 tentativas o
  evento sai da fila automática e continua visível no painel. Sem webhook configurado, nada é perdido.
- **Idempotência dos lembretes.** O n8n roda a cada 15 min e pode repetir a chamada, então o app protege o
  cliente de mensagem duplicada: antes de enviar um lembrete ele *reserva* a marca na coluna
  `lembrete_24h_em` / `lembrete_2h_em` (só uma chamada ganha); se o envio falha, a marca é liberada; reagendar
  zera a marca, para o lembrete da nova data sair. Confirmação e cancelamento saem uma vez só (resposta
  `ja_enviada` na repetição).
- **Fuso num lugar só.** O banco guarda UTC (ISO 8601); o fuso de exibição, `America/Sao_Paulo`, é tratado
  apenas em `src/lib/tempo.ts`. O expediente é lido na hora local, não em UTC.
- **Privacidade na tela pública, com máscara.** O painel nunca mostra o nome inteiro (`Cliente E.`), o telefone
  (`+55 11 9****-0001`) nem o token do link (`/reserva/••••`); só a exibição muda, o que é gravado e enviado
  não (`src/lib/privacidade.ts`). O seed só tem dados fictícios.
- **Demo somente leitura ligada por `VERCEL=1`.** Na Vercel o modo demonstração liga sozinho: esquecer uma
  variável no painel não abre escrita para a internet. Toda rota de escrita devolve 403 antes de ler o corpo
  ou abrir o banco, WhatsApp e Google ficam simulados e o n8n desligado; o banco vira `/tmp/app.db`, recriado
  a cada partida a frio.
- **Migrações no pacote da função da Vercel.** As migrations são lidas do disco em tempo de execução e os `.sql`
  não entravam no pacote (erro 500 na primeira publicação). `outputFileTracingIncludes` no `next.config.mjs`
  os inclui, e `src/db/rastreio-migrations.test.ts` faz um build e reprova se alguma rota que abre o banco
  deixar de listá-los.

## O que ficaria para a versão completa

- **Login** para o estúdio e os profissionais (hoje o painel é público de propósito, só com dados fictícios).
- **WhatsApp e Google Agenda reais com OAuth**: os adaptadores reais existem, mas a obtenção e a renovação de
  token, a aprovação dos templates e a escrita na agenda (não só ler bloqueios) não foram feitas.
- **Postgres** no lugar do SQLite, para várias instâncias e backup gerenciado.
- **Reentrega automática da outbox** com espera crescente (hoje uma nova tentativa só ocorre quando outro evento
  dispara o despacho) e alerta quando um evento esgota as tentativas.
- **Painel administrativo**: cadastro de profissionais, serviços e expedientes, que hoje vêm do seed.
- **Multiempresa**, com isolamento de dados e configuração por estúdio.
- **Observabilidade**: logs estruturados, métricas e alertas, em vez do registro de falhas no banco.
- **LGPD de verdade**: consentimento, retenção e exclusão de dados, que não se aplicam a um MVP com dados fictícios.

## Imagens

`npx tsx scripts/capturas.ts` constrói o app, sobe num banco descartável (`data/capturas.db`), percorre o
fluxo com Playwright (Chromium, em pt-BR e no fuso `America/Sao_Paulo`) e regrava `docs/img/`; precisa de `ffmpeg`
para montar o GIF e comprimir os PNG. O cliente é capturado no tema claro e o painel no escuro, com ao menos um
print de cada área no tema oposto; a legenda do GIF vai numa faixa abaixo da tela, sem cobrir nada. Como o n8n não sobe nesse script, **o próprio script faz o papel do n8n**: chama
`POST /api/n8n/mensagens` com a chave nos momentos em que o fluxo faria. Não há captura da tela do n8n aqui:
os fluxos estão documentados acima e em `n8n/fluxos/`.

## Estrutura

`src/dominio/` (regras puras de horário) · `src/servicos/` (casos de uso) · `src/adaptadores/` (WhatsApp e agenda
externa) · `src/db/` (SQLite, migrations, seed) · `src/app/` (telas e rotas) · `n8n/fluxos/` (fluxos em JSON) ·
`e2e/` · `docs/` (contratos, planejamento, gestão).
