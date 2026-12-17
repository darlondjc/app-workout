# Professores, alunos e admin

Plano de expansão: o aluno recebe as fichas de um profissional. Quem tem vínculo não cria nem importa fichas; a ficha (conjunto de treinos, com início e fim) é do professor. Os dados de saúde vêm das avaliações feitas pelo professor.

## Papéis (vêm do e-mail verificado do login, em minúsculas)

| Papel | Como é reconhecido | Quem cria |
|---|---|---|
| Admin | documento `admins/{uid}` | **à mão, no console do Firebase** (`{ criadoEm: <número> }`) |
| Professor | documento `profissionais/{e-mail}` com `situacao: 'ativo'` | admin, pelo painel |
| Aluno vinculado | documento `vinculos/{uid}` | o próprio aluno, ao aceitar o convite |
| Aluno comum | nenhum dos anteriores | todo mundo |

Uma conta pode ter vários papéis (o professor também treina). Sem Firebase configurado, o app segue como sempre e os painéis ficam fechados.

## Coleções

- `planos/{id}`: nome, `limiteAlunos`, `valorCentavos`, `ativo`. Só o admin escreve; só cadastro, sem cobrança.
- `profissionais/{e-mail}`: nome, e-mail, `planoId`, `situacao`, `criadoEm`. Só o admin escreve.
- `alunos/{id}`: dados básicos, `situacao`, `email` (o login do aluno), `profissional` (e-mail do professor), e depois do aceite `uid` e `aceiteEm`. O professor cria e edita (não troca e-mail nem vínculo).
  - `exames/{id}`: `data`, `medidas` (mapa: gordura, músculo, visceral, TMB, cintura…), `observacoes`, `origem`. O professor grava; o aluno vinculado lê.
  - `fichas/{id}`: um documento por treino, no formato de `Ficha`. O professor grava; o aluno vinculado lê.
- `vinculos/{uid}`: `{ alunoId, profissional, aceiteEm }`. Um por aluno; aceitar outro professor o substitui (o anterior perde o acesso na hora).

## Vínculo e consentimento (LGPD)

1. O professor cadastra o aluno com o e-mail de login dele.
2. O aluno entra com esse e-mail, encontra o cadastro (`where email == o seu`) e **aceita** (lote: `alunos/{id}.uid + aceiteEm` e `vinculos/{uid}`). O aceite é o consentimento.
3. Só depois do aceite o professor lê o histórico (`usuarios/{uid}/sessoes`), e o aluno lê exames e fichas. Antes, o professor só tem o cadastro que ele mesmo fez.

## O que as regras não cobrem (por escolha)

- Bloquear o aluno vinculado de criar ficha própria: as fichas pessoais ficam no documento `usuarios/{uid}`, que a pessoa sempre grava. O bloqueio é de tela e de rota (`semVinculo`).
- Limite de alunos do plano: as regras não contam documentos. O painel confere.

## Fases

1. **Base** (feita): regras + 60 testes no emulador, papéis no `CloudService`, guardas `soAdmin`, `soProfissional`, `semVinculo`.
   - **Importação da balança** (núcleo pronto, sem tela): `core/importar-balanca.ts`. O professor escolhe a marca (Withings, Xiaomi/Zepp Life, Omron, InBody ou "Outra"), o app sugere o mapeamento das colunas e o professor confere e ajusta numa prévia antes de importar. Converte unidades (gordura/água em kg → %, músculo/osso em % → kg, libras → kg), aceita CSV com `,` `;` ou tabulação, números `70,5` ou `70.5` e datas ISO, `dd/mm/aaaa` ou epoch. Um exame por dia (o último do dia vale). **Os nomes de coluna de cada marca ainda não foram conferidos com arquivos reais**: por isso a prévia com mapeamento é obrigatória; ao receber um arquivo de exemplo de cada balança, ajustar os perfis.
2. Painel do admin: professores e planos.
3. Painel do professor: alunos (dados, situação) e convite.
4. Fichas prescritas: editor no painel e fichas do professor no app do aluno.
5. Exames: bioimpedância (campos de `RegistroMedidas`) e **importação** de arquivo da balança (a definir: modelo da balança ou CSV com mapeamento de colunas).
6. Acabamento: limite do plano, política de privacidade e termos.

## Antes de usar em produção

1. **Publicar o `firestore.rules` no console do Firebase.**
2. Criar o documento `admins/{uid}` do admin no console.
