import type { FirebaseOptions } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { lerPapeis } from './firebase.papeis';
import { FirebaseSocial } from './firebase.social';
import { JanelaLogin } from './janela-login';
import { Sessao } from './models';
import { Papeis } from './papeis';
import { Cancelar, DocEstado, NuvemBackend, Provedor, Usuario } from './sync';

const CHAVE_EMAIL = 'app-workout:email-login';

const PROVEDORES: Record<string, Provedor> = { 'google.com': 'google', password: 'email' };

interface Fb {
  auth: typeof import('firebase/auth');
  fs: typeof import('firebase/firestore');
}

/** Remove `undefined` e deixa só dados simples, que o Firestore aceita. */
const limpo = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Firebase carregado sob demanda (fica fora do pacote inicial). */
export class FirebaseBackend implements NuvemBackend {
  private readonly janela = new JanelaLogin();

  private constructor(
    private readonly m: Fb,
    private readonly auth: Auth,
    private readonly db: Firestore,
  ) {}

  static async criar(config: FirebaseOptions): Promise<FirebaseBackend> {
    const [app, auth, fs] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
    const instancia = app.getApps()[0] ?? app.initializeApp(config);
    const db = fs.initializeFirestore(instancia, {
      // Cache no aparelho: funciona sem internet e envia as gravações quando voltar a conexão.
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
    });
    return new FirebaseBackend({ auth, fs }, auth.getAuth(instancia), db);
  }

  /** Parte social (amigos, timeline, curtidas e comentários) sobre o mesmo banco. */
  social(): FirebaseSocial {
    return new FirebaseSocial(this.m.fs, this.db);
  }

  /** Admin, professor e vínculo da pessoa logada (veja `core/papeis.ts`). */
  papeis(uid: string, email: string): Promise<Papeis> {
    return lerPapeis(this.m.fs, this.db, uid, email);
  }

  aoMudarUsuario(cb: (u: Usuario | null) => void, erro: (e: unknown) => void): Cancelar {
    // Conclui um login por redirecionamento, se houver (alguns navegadores bloqueiam o popup).
    void this.m.auth.getRedirectResult(this.auth).catch(erro);
    return this.m.auth.onAuthStateChanged(this.auth, (u) =>
      cb(
        u
          ? {
              uid: u.uid,
              nome: u.displayName ?? '',
              email: u.email ?? '',
              foto: u.photoURL,
              provedor: PROVEDORES[u.providerData[0]?.providerId ?? ''],
            }
          : null,
      ),
    );
  }

  async entrar(): Promise<void> {
    const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = this.m.auth;
    const provedor = new GoogleAuthProvider();
    try {
      await this.janela.abrir(() => signInWithPopup(this.auth, provedor));
    } catch (e) {
      const codigo = (e as { code?: string }).code;
      if (codigo === 'auth/popup-blocked' || codigo === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(this.auth, provedor);
        return;
      }
      throw e;
    }
  }

  /** Manda por e-mail um link que entra direto na conta (cria a conta se for a primeira vez). */
  async enviarLinkEmail(email: string): Promise<void> {
    const url = new URL('entrar', document.baseURI).href;
    await this.m.auth.sendSignInLinkToEmail(this.auth, email, { url, handleCodeInApp: true });
    try {
      localStorage.setItem(CHAVE_EMAIL, email);
    } catch {
      // sem armazenamento: o link só vale se for aberto de novo digitando o e-mail
    }
  }

  /** Conclui a entrada se a página foi aberta pelo link do e-mail. Devolve false se não era um link. */
  async concluirLinkEmail(): Promise<boolean> {
    const { isSignInWithEmailLink, signInWithEmailLink } = this.m.auth;
    if (!isSignInWithEmailLink(this.auth, location.href)) return false;
    let email: string | null = null;
    try {
      email = localStorage.getItem(CHAVE_EMAIL);
    } catch {
      // ver abaixo
    }
    if (!email) throw Object.assign(new Error('sem e-mail guardado'), { code: 'app/email-link-outro-aparelho' });
    await signInWithEmailLink(this.auth, email, location.href);
    try {
      localStorage.removeItem(CHAVE_EMAIL);
    } catch {
      // nada a limpar
    }
    return true;
  }

  sair(): Promise<void> {
    return this.m.auth.signOut(this.auth);
  }

  ouvirEstado(uid: string, cb: (doc: DocEstado | null, pendente: boolean) => void, erro: (e: unknown) => void): Cancelar {
    const { doc, onSnapshot } = this.m.fs;
    return onSnapshot(
      doc(this.db, 'usuarios', uid),
      (snap) => cb(snap.exists() ? (snap.data() as DocEstado) : null, snap.metadata.hasPendingWrites),
      erro,
    );
  }

  gravarEstado(uid: string, dados: DocEstado): Promise<void> {
    const { doc, setDoc } = this.m.fs;
    return setDoc(doc(this.db, 'usuarios', uid), limpo(dados));
  }

  ouvirSessoes(uid: string, cb: (s: Sessao[]) => void, erro: (e: unknown) => void, limite?: number): Cancelar {
    const { collection, onSnapshot, query, orderBy, limit } = this.m.fs;
    const sessoes = collection(this.db, 'usuarios', uid, 'sessoes');
    return onSnapshot(
      limite ? query(sessoes, orderBy('data', 'desc'), limit(limite)) : sessoes,
      (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as Sessao), id: d.id }))),
      erro,
    );
  }

  gravarSessao(uid: string, sessao: Sessao): Promise<void> {
    const { doc, setDoc } = this.m.fs;
    return setDoc(doc(this.db, 'usuarios', uid, 'sessoes', sessao.id as string), limpo(sessao));
  }

  aguardarGravacoes(): Promise<void> {
    return this.m.fs.waitForPendingWrites(this.db);
  }
}
