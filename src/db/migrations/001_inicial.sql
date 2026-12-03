-- Modelo de dados inicial (docs/ARQUITETURA.md §3). Datas em UTC, texto ISO 8601.

CREATE TABLE profissionais (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  especialidade TEXT NOT NULL,
  agenda_externa_id TEXT NOT NULL
);

CREATE TABLE servicos (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  duracao_min INTEGER NOT NULL CHECK (duracao_min > 0),
  intervalo_min INTEGER NOT NULL DEFAULT 0 CHECK (intervalo_min >= 0),
  antecedencia_min INTEGER NOT NULL DEFAULT 0 CHECK (antecedencia_min >= 0)
);

CREATE TABLE profissional_servicos (
  profissional_id TEXT NOT NULL REFERENCES profissionais (id),
  servico_id TEXT NOT NULL REFERENCES servicos (id),
  PRIMARY KEY (profissional_id, servico_id)
);

-- Horários locais (America/Sao_Paulo) no formato HH:MM; dia_semana 0 = domingo.
CREATE TABLE expedientes (
  profissional_id TEXT NOT NULL REFERENCES profissionais (id),
  dia_semana INTEGER NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
  inicio TEXT NOT NULL CHECK (inicio GLOB '[0-2][0-9]:[0-5][0-9]'),
  fim TEXT NOT NULL CHECK (fim GLOB '[0-2][0-9]:[0-5][0-9]'),
  PRIMARY KEY (profissional_id, dia_semana),
  CHECK (inicio < fim)
);

CREATE TABLE agendamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE CHECK (length(token) >= 32),
  profissional_id TEXT NOT NULL REFERENCES profissionais (id),
  servico_id TEXT NOT NULL REFERENCES servicos (id),
  cliente_nome TEXT NOT NULL,
  cliente_telefone TEXT NOT NULL,
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('confirmado', 'cancelado')),
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL,
  lembrete_24h_em TEXT,
  lembrete_2h_em TEXT,
  CHECK (inicio < fim)
);

-- Barreira contra reserva dupla: dois agendamentos confirmados não começam no mesmo instante
-- para o mesmo profissional. A checagem completa de sobreposição é feita na transação da reserva.
CREATE UNIQUE INDEX idx_agendamentos_profissional_inicio
  ON agendamentos (profissional_id, inicio)
  WHERE status = 'confirmado';
CREATE INDEX idx_agendamentos_inicio ON agendamentos (inicio);

CREATE TABLE eventos_saida (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL,
  agendamento_id INTEGER NOT NULL REFERENCES agendamentos (id),
  payload TEXT NOT NULL,
  criado_em TEXT NOT NULL,
  entregue_em TEXT,
  tentativas INTEGER NOT NULL DEFAULT 0,
  ultimo_erro TEXT
);
CREATE INDEX idx_eventos_saida_pendentes ON eventos_saida (entregue_em);

CREATE TABLE mensagens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  agendamento_id INTEGER NOT NULL REFERENCES agendamentos (id),
  tipo TEXT NOT NULL CHECK (tipo IN ('confirmacao', 'lembrete_24h', 'lembrete_2h', 'reagendamento', 'cancelamento')),
  telefone TEXT NOT NULL,
  texto TEXT NOT NULL,
  modo TEXT NOT NULL CHECK (modo IN ('simulado', 'real')),
  status TEXT NOT NULL CHECK (status IN ('enviada', 'falhou')),
  id_externo TEXT,
  erro TEXT,
  criado_em TEXT NOT NULL
);
CREATE INDEX idx_mensagens_agendamento ON mensagens (agendamento_id, tipo);

CREATE TABLE falhas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  origem TEXT NOT NULL CHECK (origem IN ('app', 'n8n', 'whatsapp', 'agenda')),
  fluxo TEXT,
  mensagem TEXT NOT NULL,
  detalhe TEXT,
  criado_em TEXT NOT NULL
);
