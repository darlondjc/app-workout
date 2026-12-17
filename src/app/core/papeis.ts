/** Planos, professores, alunos e vínculos (coleções `planos`, `profissionais`, `alunos` e `vinculos` do Firestore). */

/** Plano de um professor. Só cadastro por enquanto: o limite de alunos é conferido pelo painel, sem cobrança. */
export interface Plano {
  id: string;
  nome: string;
  limiteAlunos: number;
  valorCentavos: number;
  ativo: boolean;
}

/** Professor cadastrado pelo admin. O id do documento é o e-mail em minúsculas, o mesmo do login dele. */
export interface Profissional {
  /** E-mail em minúsculas (= id do documento). */
  email: string;
  nome: string;
  planoId: string;
  situacao: 'ativo' | 'inativo';
  criadoEm: number;
}

/** Aluno cadastrado pelo professor. O e-mail é o login do aluno; `uid` e `aceiteEm` vêm do aceite do vínculo. */
export interface Aluno {
  id: string;
  nome: string;
  /** E-mail do login do aluno, em minúsculas. */
  email: string;
  /** E-mail do professor dono do cadastro. */
  profissional: string;
  situacao: 'ativo' | 'inativo';
  nascimento?: string;
  sexo?: string;
  telefone?: string;
  /** Altura em cm. */
  altura?: number;
  objetivo?: string;
  observacoes?: string;
  /** Conta do aluno; só existe depois do aceite. */
  uid?: string;
  /** Quando o aluno aceitou o vínculo (ms): é o consentimento para o professor ver os dados de saúde. */
  aceiteEm?: number;
  criadoEm: number;
}

/** `vinculos/{uid}`: o professor que acompanha esta pessoa (um por aluno). */
export interface Vinculo {
  alunoId: string;
  /** E-mail do professor. */
  profissional: string;
  aceiteEm: number;
}

/** O que a pessoa logada pode ser, além de aluno comum. Uma conta pode ter vários papéis. */
export interface Papeis {
  admin: boolean;
  /** Preenchido quando o e-mail do login é de um professor ativo. */
  profissional: Profissional | null;
  /** Preenchido quando a pessoa aceitou ser acompanhada por um professor: fichas e exames vêm dele. */
  vinculo: Vinculo | null;
}

export const SEM_PAPEIS: Papeis = { admin: false, profissional: null, vinculo: null };

/** E-mails são comparados em minúsculas e sem espaços, no app e nas regras do Firestore. */
export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizarEmail(email));
}
