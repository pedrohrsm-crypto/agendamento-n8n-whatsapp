# Guia visual do redesign — agendamento-n8n-whatsapp

> Recebido do Estúdio dos MVPs em 2026-12-06 21:34 UTC (pedido do Maestro, autorização do Pedro). Fonte: direção
> criativa do carrossel do LinkedIn (05-12-2026), adaptada à interface web. Os links do carrossel e da capa ficam
> com o Estúdio e o Maestro; este texto basta. A seção final, **Adaptações do PM**, prevalece onde o guia conflita
> com as regras do projeto.

## Conceito
"Folha de agenda noturna". Cada tela é uma folha de planner: aba de seção no topo e uma **régua de horários** como
elemento-assinatura (a marca do horário atual em açafrão). Tinta azul-noite, areia como cor de papel, cobalto como
cor de ação e açafrão como marca do "agora". Calmo e organizado.

**Tema por área:** a área do **cliente** (início, reserva em 3 passos, minha reserva) usa o tema **claro** (areia)
por padrão; o **painel** usa o tema **escuro** (tinta) por padrão. Os dois temas existem nas duas áreas.

## Paleta
| Papel | Escuro | Claro |
|---|---|---|
| Fundo | tinta `#0F1320` | areia `#F4ECDD` |
| Superfície / cartão | `#1A1F30` | `#FFFDF8` |
| Texto principal | areia `#F4E5C8` | tinta `#161A2E` |
| Texto de apoio | `#B9B3A6` | `#4A4F63` |
| Ação / link | cobalto-claro `#9DB7FF` | cobalto `#1E47C8` |
| Botão primário (fundo / texto) | `#9DB7FF` / `#0F1320` | `#1E47C8` / `#FFFFFF` |
| "Agora" / destaque / chip | açafrão `#F0A202` (texto ou fundo; chip com texto `#161A2E`) | açafrão `#F0A202` **só como fundo** com texto `#161A2E`; nunca como texto |
| Sucesso / confirmado | `#7CC48A` | `#2E6B3A` |
| Erro / falha | `#FF8A80` | `#B3261E` |
| Atenção (texto) | açafrão `#F0A202` | `#8A5A00` |
| Borda | `#2A3045` | `#E2D6BF` |
| Contorno de input | `#727C9C` | `#8E8775` |

Contrastes declarados pelo Estúdio (WCAG 2.x): todo par de texto ≥ 4,5:1; contornos de input 3,96:1 (escuro) e
3,52:1 (claro). **A frente V1 mede todos de novo no teste-guarda.**

## Fontes
- Títulos: **Fraunces 700** (opsz alto, sem itálico). Alternativa: Roboto Serif 700 condensada (wdth ≈ 75).
- Corpo e interface: **Inter** 400, 500, 600.
- Horários, contagens, durações ("24 h", "2 h", "15 min"), IDs: **JetBrains Mono 500**.

## Escala tipográfica (rem, base 16)
| Uso | Tamanho / entrelinha | Fonte |
|---|---|---|
| display (horário escolhido na confirmação) | 2,75 / 1,05 | JetBrains Mono 500 |
| h1 | 2,25 / 1,1 | Fraunces 700 |
| h2 | 1,75 / 1,2 | Fraunces 700 |
| h3 | 1,25 / 1,3 | Fraunces 700 |
| corpo | 1 / 1,55 | Inter 400 (forte 600) |
| pequeno (mínimo) | 0,875 / 1,45 | Inter |
| horário em grade | 1 | JetBrains Mono 500 |

## Espaçamento e grade
- Base 8; escala 4, 8, 12, 16, 24, 32, 48, 72 (em rem: 0,25 … 4,5).
- Margem da página: 16 em 360, 24 no tablet, 72 no desktop; conteúdo até 1200 (75rem).
- Reserva do cliente: coluna única de até 560 (35rem), também no desktop, com o indicador de 3 passos fixo no topo.
- Painel: agenda do dia com uma coluna por profissional (4) no desktop; em 360, uma profissional por vez, com seletor.

## Raios e sombras
- Raio 12 em cartões ("folhas"), 8 em inputs e botões, chips em pílula.
- Aba de seção: retângulo com raio 8 só nos cantos de cima, encostado no cartão.
- Sombra no claro: `0 2px 0 #E2D6BF` + `0 8px 24px rgba(22,26,46,.08)` (folha sobre a mesa). No escuro, sem
  sombra, com borda `#2A3045`. Sombra açafrão deslocada (`6px 6px 0 #F0A202`) **só** no cartão de confirmação final.

## Componentes
- **Cabeçalho do painel:** faixa tinta com o nome do estúdio (fictício) em Fraunces 700 areia, a data do dia em mono
  e um contador de falhas com ícone. **Cabeçalho do cliente:** areia, logotipo tipográfico e o indicador de passos.
- **Navegação do painel:** abas de pasta (Agenda, Mensagens, Eventos pendentes, Falhas); a ativa tem o fundo da
  superfície e borda açafrão de 3 no topo. No celular, menu inferior com alvo de 44.
- **Régua de horários** (assinatura): faixa horizontal com marcas por hora e a marca do horário atual em açafrão. No
  painel, uma linha "agora" em açafrão atravessa a agenda.
- **Indicador de 3 passos:** 1 Serviço · 2 Data e horário · 3 Seus dados. Atual: número em chip açafrão com texto
  tinta; feitos: ✓ em cobalto.
- **Grade de horários:** botões em mono, 44 de altura. Horário indisponível não aparece (regra do produto).
- **Cartões de evento/mensagem:** linha do tempo "reserva → lembrete 24 h → lembrete 2 h → atendimento", com
  marcas; status em chip com ícone e palavra (Agendado, Enviado, Falhou, Simulado).
- **Botões:** primário cobalto (claro) / cobalto-claro (escuro); secundário com contorno de 1,5; destrutivo
  (cancelar reserva) na cor de erro. Altura 44, Inter 600. Foco: anel 2 açafrão, afastamento 2.
- **Tabelas** (eventos, falhas): cabeçalho Inter 600 0,875rem na cor de apoio, linhas de 48, horários e IDs em
  mono, telefone sempre mascarado.
- **Formulários:** rótulo acima, input na superfície com o contorno de input, foco cobalto 2, erro com ícone e
  texto abaixo.
- **Mensageiro:** sempre genérico ("mensagem", "mensageiro"), ícone de balão genérico e selo "simulado" quando for
  o caso. Sem logo nem nome de terceiros.
- **Estados vazio/carregando/erro:** folha de agenda em branco ilustrada, frase curta, uma ação.

## Ilustração e ícones
- Ícones de linha 1,75, tamanho 20, no desenho do Lucide: relógio, calendário, balão, sino.
- Ilustração: folhas de planner, régua de horários, lua discreta, nas cores da paleta. Sem fotos, sem pessoas
  reais, sem logos de mensageiro ou de agenda externa.

## Evitar
- Açafrão como texto no tema claro.
- Nome ou logo de mensageiro e de agenda de terceiros **nas telas** (o nome do repositório, o endereço da demo e o
  README podem manter).
- Dizer na interface que a automação roda de verdade: o envio é simulado por padrão.
- Dados pessoais reais; números que não estejam no README.

## Adaptações do PM (prevalecem sobre o guia)
| # | Ponto do guia | Decisão | Motivo |
|---|---|---|---|
| A1 | Fontes do Google Fonts | `next/font/local` com os `.woff2` (Fraunces, Inter, JetBrains Mono) e a licença OFL no repositório, copiados de pacote `@fontsource*` só para extrair os arquivos (não fica como dependência) | Ordem do Maestro: sem CDN em tempo de execução; o build não depende de rede |
| A2 | Ícones Lucide | SVG inline num componente próprio com os 4–8 desenhos usados e o aviso da licença ISC; sem dependência nova | Menos superfície; o desenho é livre (ISC) e não é marca |
| A3 | Tema por área | Padrão da área (cliente claro, painel escuro); botão de alternância nas duas áreas, escolha guardada no navegador e aplicada antes da pintura (sem piscar) | Guia + ordem (dois temas); `prefers-color-scheme` deixa de decidir sozinho |
| A4 | Foco açafrão | No escuro, anel açafrão 2 com afastamento 2. No claro, açafrão sobre areia dá cerca de 1,8:1: anel duplo (açafrão + contorno tinta) ou outra solução com ≥ 3:1 contra o fundo, medida no teste-guarda | Ordem: foco visível; WCAG 1.4.11 |
| A5 | "Atalho para o próximo dia com vaga" | Fora do redesign (exige regra nova de horários). Entra só "ver o dia seguinte", que avança a data, sem calcular vaga. Registrado em Opções | Ordem: mesmas regras; regra de horário só em `src/dominio/` |
| A6 | Mensageiro genérico | Nenhum "WhatsApp" em texto visível das telas: "Caixa de mensagens (simulada)", canal da falha exibido como "Mensageiro". `data-testid` (ex.: `caixa-whatsapp`), nomes de código, rotas e README não mudam | Guia; e2e só mudam textos |
| A7 | Nome do estúdio fictício | "Estúdio Noturno" | Genérico, coerente com o conceito |
| A8 | Abas do painel | Abas que levam às seções da mesma página (âncoras, `aria-current` na ativa); todas as seções continuam no HTML | Mantém fluxos e e2e |
| A9 | Painel em 360: uma profissional por vez | Seletor com rolagem interna (scroll-snap) ou botões; todas as profissionais continuam no HTML; sem rolagem horizontal da página | Mantém e2e (`painel-profissional`) |
| A10 | Contador de falhas no cabeçalho | Conta as falhas que a página já lê, com o rótulo "falhas registradas" (não "pendentes") | Sem consulta nova; a tela não promete o que não mede |
| A11 | Linha do tempo e chips | Só com dados existentes (tipo e status da mensagem, status da reserva, modo simulado da config); nunca inventa etapa | Ordem: mesmos dados |
| A12 | "Agora" na régua | Hora atual no fuso de exibição via `src/lib/tempo.ts`, calculada no servidor a cada requisição | Fuso num lugar só |
| A13 | px e hex do guia | Viram tokens em `globals.css` (tamanhos em rem); nenhum hex ou px fora dele | DoD do template de PR |
