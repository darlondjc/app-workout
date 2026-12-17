import type { Firestore } from 'firebase/firestore';
import { Papeis, Profissional, SEM_PAPEIS, Vinculo, normalizarEmail } from './papeis';

type Fs = typeof import('firebase/firestore');

/**
 * Descobre os papéis da pessoa que entrou. Cada leitura falha sozinha (sem conexão, e-mail não verificado…) sem derrubar
 * as outras: quem não conseguir ser confirmado como admin ou professor segue como aluno comum.
 */
export async function lerPapeis(fs: Fs, db: Firestore, uid: string, email: string): Promise<Papeis> {
  const emailLower = normalizarEmail(email);
  const [admin, profissional, vinculo] = await Promise.all([
    fs.getDoc(fs.doc(db, 'admins', uid)).then((s) => s.exists(), () => false),
    emailLower
      ? fs.getDoc(fs.doc(db, 'profissionais', emailLower)).then(
          (s) => (s.exists() && (s.data() as Profissional).situacao === 'ativo' ? { ...(s.data() as Profissional), email: emailLower } : null),
          () => null,
        )
      : Promise.resolve(null),
    fs.getDoc(fs.doc(db, 'vinculos', uid)).then(
      (s) => (s.exists() ? (s.data() as Vinculo) : null),
      () => null,
    ),
  ]);
  return admin || profissional || vinculo ? { admin, profissional, vinculo } : SEM_PAPEIS;
}
