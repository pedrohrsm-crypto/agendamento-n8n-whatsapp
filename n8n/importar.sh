#!/bin/sh
# Importa os fluxos de /fluxos, ativa os 3 principais e sobe o n8n. Rodado como entrypoint do serviço n8n.
# Reimportar a cada subida mantém o banco do n8n igual ao que está versionado em n8n/fluxos/.
set -eu
n8n import:workflow --separate --input=/fluxos
# O registro-falhas só tem Error Trigger: não se ativa, o n8n o chama como errorWorkflow dos outros.
for id in confirmacao lembretes reagendamento-cancelamento; do
  n8n update:workflow --id="$id" --active=true
done
exec n8n start
