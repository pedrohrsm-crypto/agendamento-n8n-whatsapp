#!/bin/sh
# Importa os fluxos de /fluxos, ativa todos e sobe o n8n. Rodado como entrypoint do serviço n8n.
# Reimportar a cada subida mantém o banco do n8n igual ao que está versionado em n8n/fluxos/.
set -eu
n8n import:workflow --separate --input=/fluxos
n8n update:workflow --all --active=true
exec n8n start
