# Instruções para este repositório

- **Merge na `main`**: só mescle (ou faça push direto) na `main` quando o dono do repositório pedir explicitamente. Trabalhe em uma branch própria e faça push dela; a aprovação de um merge vale só para aquele pedido.
- **Versão e changelog**: ao ser pedido para commitar ou mesclar na `main`, ao atualizar o `public/data/changelog.json` (e a `version` do `package.json`), avalie o tipo das mudanças desde a última versão para subir o dígito certo (`MAIOR.MENOR.CORREÇÃO`):
  - **MAIOR** (2.0.0): mudança incompatível, como perda ou migração de dados sem volta, ou remoção de uma funcionalidade.
  - **MENOR** (1.38.0): funcionalidade nova ou mudança perceptível de tela ou de fluxo.
  - **CORREÇÃO** (1.37.1): só correção de bug ou ajuste pequeno, sem funcionalidade nova.
  - Havendo mais de um tipo, vale o maior, e os dígitos à direita voltam a zero.
- **Mudanças visuais**: invoque a skill `frontend-design`, reaproveite os componentes e variáveis do app (`btn`, `btn--destaque`, `btn--claro`, chips, cards, `--ink`, `--accent`) e confira por screenshot em largura de celular antes de entregar.
