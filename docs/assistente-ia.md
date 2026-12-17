# Assistente de IA (plano)

Estado: **planejamento**. Nada disso está implementado. Valores de preço são estimativas e precisam ser reconferidos nas páginas oficiais antes de decidir.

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
- Referência: Haiku 5.5 a US$ 0,10 / US$ 0,50 por milhão de tokens (fontes de terceiros, não confirmado na página oficial).
- ≈ US$ 0,00035 por pergunta.

| Usuários ativos | Perguntas/mês cada | Custo/mês |
|---|---|---|
| 1.000 | 10 | ~US$ 4 |
| 10.000 | 10 | ~US$ 35 |
| 10.000 | 30 | ~US$ 105 |

## Segurança e saúde

- O assistente não diagnostica nem prescreve; dor aguda, tontura ou dor no peito levam a recomendar um profissional.
- Aviso visível de que não substitui profissional de saúde.
- Dados de saúde enviados à LLM exigem consentimento explícito e política de privacidade; usar a modalidade paga/API que não treina com os dados.
- Texto de interface em português do Brasil, sem jargão.

## Fases

1. **Protótipo** (camada gratuita, sem dados reais): validar a qualidade das respostas e o formato do chat.
2. **Produção**: migrar para Blaze, Function proxy, App Check, modelo pago pequeno, cota por usuário, registro de uso.
3. **Depois**: sugestões de treino e base de conhecimento.

## Em aberto

- Qual provedor/modelo (Anthropic, Google ou outro) após testar o protótipo.
- Região da Function e impacto da LGPD (transferência internacional).
- Valores de cota por plano (junto com a definição de planos).
- Fontes e licenças da base de conhecimento.
