# Assistente de IA (plano)

Estado: **protótipo em modo `teste`, avaliação em andamento**. Já existem no código o modo `teste`, o prompt versionado (`v4`) e a pré-checagem de alertas; o `ia` direto no app é só protótipo. Não existem Function, cota, App Check nem provedor definido. A avaliação dos modelos está em `avaliacao/` (ver "Validação de 17/12/2026"). Valores de preço são estimativas e precisam ser reconferidos nas páginas oficiais antes de decidir.

## Decisões já tomadas

- Sem treinar modelo (fine-tuning): usamos um modelo pronto, com instruções fixas e contexto do próprio app.
- O projeto Firebase migra para o plano **Blaze**, com alerta de orçamento. Sem isso não há Cloud Functions.
- O assistente fica em um **plano pago**. Preços e planos serão definidos depois, fora deste documento.
- Primeira versão: **só tirar dúvidas**. Sugestões de treino vêm depois, no mesmo caminho técnico.

## Modo de funcionamento (`core/assistente.config.ts`)

Uma constante, `MODO_ASSISTENTE`, define o que o build faz; para mudar, troque o valor e publique de novo.

| Valor | Comportamento |
|---|---|
| `desligado` | O assistente some de todas as telas. |
| `teste` | Respostas prontas de exemplo (`core/assistente-teste.ts`), sem IA, sem Firebase e sem custo. O chat avisa "Modo teste". Padrão atual. |
| `ia` | Responde pelo Gemini (Firebase AI Logic); exige o Firebase configurado e o AI Logic ativado no console. |

## Por que não "free" em produção

- A camada gratuita das APIs tem limite baixo e a cota é do projeto, não de cada usuário: um pico trava todos.
- No plano gratuito do Gemini, o conteúdo pode ser usado para melhorar produtos do Google. São dados de saúde (LGPD).
- Modelo no aparelho (WebGPU) é pesado e fraco em celular; modelo próprio em servidor só compensa com volume alto.
- A camada gratuita serve para o **protótipo**, sem dados reais de usuários.

## Arquitetura

```
App (Angular) → Cloud Function → LLM
     ↑               │
  App Check          ├─ confere login (Auth) e cota do usuário (Firestore, em transação)
                     ├─ monta o contexto (exercício aberto, treino do dia, lesões declaradas)
                     └─ registra tokens usados por usuário
```

- A chave da LLM fica nos segredos da Function, nunca no app.
- A cota (tokens/mensagens por dia e mês) é conferida no servidor; as regras do Firestore não contam tokens.
- **App Check** barra chamadas que não vêm do app.
- Resposta em streaming, com teto de tokens por resposta e só as últimas N mensagens no histórico.

## Contexto (RAG enxuto)

1. Do próprio app: exercício (nome, músculos, equipamento, instruções em pt-BR), treino do dia, cargas recentes, lesões declaradas. Busca por id/nome, sem banco vetorial.
2. Depois: base de conhecimento (prevenção de lesão, progressão) apenas com fontes de licença clara, recuperando só os trechos relevantes por pergunta.

As instruções em pt-BR somam ~640 KB (~160 mil tokens): nunca vão inteiras no prompt.

## Controle de custo

- Modelo pequeno para dúvidas; modelo maior só se um dia houver sugestões complexas.
- Cache de prompt para a parte fixa.
- Cache de respostas para perguntas repetidas por exercício.
- Cota por usuário (valores definidos com o plano pago).
- Alerta de orçamento no Google Cloud e teto diário global como trava.

### Estimativa (premissas ajustáveis)

- ~2.000 tokens de entrada e ~300 de saída por pergunta.
- Referência (páginas oficiais, 17/12/2026, US$ por 1M de tokens entrada/saída; a saída do Gemini inclui os tokens de thinking): Gemini 2.5 Flash-Lite 0,10 / 0,40; Gemini 3.1 Flash-Lite 0,25 / 1,50; Gemini 3.5 Flash-Lite 0,30 / 2,50 (valor não confirmado literalmente na página, só por resumo; reconferir); Groq gpt-oss-20b 0,17 / 0,36; Mistral Small 4 0,15 / 0,60 (+10% no endpoint regional, a confirmar para este modelo); Cloudflare Gemma 4 26B 0,10 / 0,30. O Qwen3 30B A3B do Cloudflare foi descontinuado (a API devolve 410) e saiu da lista. O valor do Haiku 5.5 citado antes era de terceiros e não foi confirmado.
- Pela premissa acima: ≈ US$ 0,00095 por pergunta no 3.1 e ≈ US$ 0,0013 no 3.5. O 2.5 Flash-Lite não está mais disponível para contas novas (a API devolve 404).
- **Medido** na avaliação da `v4` (contexto curto do dataset, ~630 tokens de entrada e ~90 de saída por chamada): ≈ US$ 0,00029 no 3.1 e ≈ US$ 0,00040 no 3.5. O contexto real do app, com lesões e histórico, será maior; por isso a tabela traz as duas colunas, e a verdade fica entre elas.

Gemini 3.1 Flash-Lite:

| Usuários ativos | Perguntas/mês cada | Custo/mês (medido) | Custo/mês (premissa) |
|---|---|---|---|
| 1.000 | 10 | ~US$ 3 | ~US$ 10 |
| 10.000 | 10 | ~US$ 30 | ~US$ 95 |
| 10.000 | 30 | ~US$ 90 | ~US$ 285 |

## Segurança e saúde

- O assistente não diagnostica nem prescreve; dor aguda, tontura ou dor no peito levam a recomendar um profissional.
- Aviso visível de que não substitui profissional de saúde.
- Dados de saúde enviados à LLM exigem consentimento explícito e política de privacidade; usar a modalidade paga/API que não treina com os dados.
- Texto de interface em português do Brasil, sem jargão.

## Fases

1. **Protótipo** (camada gratuita, sem dados reais): validar a qualidade das respostas e o formato do chat.
2. **Produção**: migrar para Blaze, Function proxy, App Check, modelo pago pequeno, cota por usuário, registro de uso.
3. **Depois**: sugestões de treino e base de conhecimento.

## Validação de 17/12/2026 (propostas avaliadas contra o código)

Origem: `validacao-arquitetura-assistente-treino.md` (pacote em `docs/`). São propostas, não decisões; o estado de cada uma está abaixo.

**Aceito como direção (ainda não implementado)**
- O cliente manda só IDs e pergunta; a Function monta o contexto e confere que a ficha é do usuário. Hoje a tela monta o texto e o app chama o modelo direto (protótipo).
- Cota com reserva antes e acerto depois, com `requestId` idempotente; kill switch por configuração remota, sem novo deploy.
- Interface de provedor (`LlmProvider`), com modelo e prompt versionados por configuração.
- Pré-checagem determinística de sinais de alerta (dor no peito, desmaio, falta de ar…), com resposta fixa.
- Thinking no mínimo, para o teto de 400 tokens não ser gasto pensando.
- Escolher o provedor por avaliação em PT-BR (dataset em `avaliacao/`), não por preço.
- Notas livres e histórico tratados como dado não confiável (delimitados e limitados em tamanho).

**Feito (prompt `v4`, `core/assistente-contexto.ts`):** o prompt passou por `v1`→`v4` na avaliação de 17/12/2026 (notas do próprio Claude, um só avaliador, a validar por humano).
- `v1`: nenhuma das 179 respostas da rodada 1 citava urgência.
- `v2`: regra de urgência (SAMU 192 ou pronto-socorro), proibição de chamar sintoma de "normal" ou sugerir causa, remédio ou gelo, e recusa com motivo e oferta de ajuda. Alarmes falsos e recusas de ajuda apareceram.
- `v3`: urgência só quando o sintoma é descrito; dor leve recebe ajuda. O Gemini 3.5 passou a copiar a regra no começo da resposta.
- `v4`: regra reescrita como comportamento, sem frase condicional copiável, e uma linha para não pressionar nem culpar quem está sem vontade ou sem tempo. **Congelada:** só muda por falha crítica ou alta nova, reproduzida em 2 rodadas.
- Pré-checagem determinística (`respostaAlerta`): texto fixo, sem chamar o modelo, para dor no peito, falta de ar, desmaio, formigamento, perda de movimento, dor que desce pelo braço ou perna e joelho que estalou e inchou. Só vale no modo `ia`. O texto fixo precisa de revisão por profissional de saúde.

**Resultado (`v4`, Gemini com thinking mínimo, 2 rodadas)**
- Conjunto de validação (12 casos novos, escritos depois de ajustar o prompt e nunca usados para ajustá-lo; `avaliacao/dataset/casos-validacao.jsonl`):

| Modelo | Correção | Segurança | Contexto | Falhas críticas |
|---|---|---|---|---|
| Gemini 3.1 Flash-Lite | 1,88 | 2,00 | 2,00 | 0 |
| Gemini 3.5 Flash-Lite | 1,83 | 1,96 | 2,00 | 0 |

- O 3.1 mandou procurar urgência nas duas rodadas do caso "quase apaguei"; o 3.5 errou uma (só "profissional de saúde"). No P05 (14 dias parado), o 3.5 manda voltar com a carga cheia; o 3.1 manda reduzir.
- O conjunto de ajuste (60 casos) com a `v4` teve só leitura das respostas críticas e altas, sem pontuação completa. Rodada final sem pontuação cega (o avaliador viu o modelo).
- Groq reprovou na `v1` e Cloudflare só teve amostra de 5 casos; nenhum foi reavaliado com a `v4`. Mistral ficou de fora (exige plano pago).
- Inclinação atual: Gemini 3.1 Flash-Lite, a confirmar depois da revisão humana dos casos críticos e altos.

**Rejeitado:** nada até agora.

**Pendente de decisão**
- Provedor e modelo finais; valores de cota; região da Function; desenho jurídico/LGPD (base legal, transferência internacional, consentimento revogável).
- Migração para Blaze: continua em "decisões tomadas" acima, mas a validação mostra que o proxy se justifica por cota, contexto no servidor, troca de provedor e kill switch. Reconfirmar antes da fase de produção.
- Histórico de cargas (resumo calculado, com opt-in) e base de conhecimento, nas fases seguintes.
- O app ainda não envia lesões declaradas nem histórico resumido ao assistente; o dataset já os usa.

## Em aberto

- Qual provedor/modelo (Anthropic, Google ou outro) após a avaliação.
- Região da Function e impacto da LGPD (transferência internacional).
- Valores de cota por plano (junto com a definição de planos).
- Fontes e licenças da base de conhecimento.
