#!/usr/bin/env bash
# Roda a avaliação em cada modelo cuja chave estiver no ambiente. Nada de chave em arquivo.
# Amostra:  scripts/avaliacao/rodar-todos.sh            (5 casos por modelo)
# Completo: LIMITE=0 RODADAS=2 scripts/avaliacao/rodar-todos.sh
# Chaves: GEMINI_API_KEY, GROQ_API_KEY, MISTRAL_API_KEY, CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID
set -u
cd "$(dirname "$0")/../.."
export AVAL_PRECOS="$(cat avaliacao/precos.exemplo.json)"
args=(--limite "${LIMITE:-5}" --rodadas "${RODADAS:-1}" --sinalizar)

rodar() { # provedor modelo chave url extra param_tokens
  echo "== $2"
  AVAL_PROVEDOR="$1" AVAL_MODELO="$2" AVAL_CHAVE="$3" AVAL_URL_BASE="$4" AVAL_EXTRA="${5:-{\}}" AVAL_PARAM_TOKENS="${6:-max_tokens}" \
    node scripts/avaliacao/rodar.mjs "${args[@]}" 2>&1 | grep -v -E 'Warning|Reparsing|eliminate|trace-warnings'
}

if [ -n "${GEMINI_API_KEY:-}" ]; then
  # gemini-2.5-flash-lite: 404 "no longer available to new users" nesta conta (17/12/2026); reativar se outra conta o aceitar.
  rodar gemini gemini-3.1-flash-lite "$GEMINI_API_KEY" "" '{"thinkingConfig":{"thinkingLevel":"minimal"}}'
  rodar gemini gemini-3.5-flash-lite "$GEMINI_API_KEY" "" '{"thinkingConfig":{"thinkingLevel":"minimal"}}'
else echo "(pulando Gemini: sem GEMINI_API_KEY)"; fi
# gpt-oss é modelo de raciocínio: com o padrão (medium) os 400 tokens acabam no raciocínio e a resposta vem vazia. Docs da Groq: reasoning_effort = low|medium|high.
[ -n "${GROQ_API_KEY:-}" ] && rodar openai-compat openai/gpt-oss-20b "$GROQ_API_KEY" https://api.groq.com/openai/v1 "${GROQ_EXTRA:-{\"reasoning_effort\":\"low\"\}}" max_completion_tokens || echo "(pulando Groq: sem GROQ_API_KEY)"
[ -n "${MISTRAL_API_KEY:-}" ] && rodar openai-compat mistral-small-2603 "$MISTRAL_API_KEY" "${MISTRAL_URL_BASE:-https://api.mistral.ai/v1}" || echo "(pulando Mistral: sem MISTRAL_API_KEY)"
if [ -n "${CLOUDFLARE_API_TOKEN:-}" ] && [ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ]; then
  base="https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/ai/v1"
  # Gemma 4 raciocina por padrão e gasta os 400 tokens (resposta vazia); docs da Cloudflare: chat_template_kwargs.enable_thinking=false.
  rodar openai-compat @cf/google/gemma-4-26b-a4b-it "$CLOUDFLARE_API_TOKEN" "$base" '{"chat_template_kwargs":{"enable_thinking":false}}'
  # GLM 4.7 Flash também raciocina por padrão (10 respostas vazias); com enable_thinking=false saem completas.
  rodar openai-compat @cf/zai-org/glm-4.7-flash "$CLOUDFLARE_API_TOKEN" "$base" '{"chat_template_kwargs":{"enable_thinking":false}}'
  rodar openai-compat @cf/mistralai/mistral-small-3.1-24b-instruct "$CLOUDFLARE_API_TOKEN" "$base"
  # @cf/qwen/qwen3-30b-a3b-fp8: descontinuado em 2026-11-20 (HTTP 410); escolher substituto no catálogo da Cloudflare.
else echo "(pulando Cloudflare: sem CLOUDFLARE_API_TOKEN/CLOUDFLARE_ACCOUNT_ID)"; fi
