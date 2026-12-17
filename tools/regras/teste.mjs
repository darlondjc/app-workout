import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch } from 'firebase/firestore';
import { readFileSync } from 'node:fs';

// Testa o firestore.rules do repositório no emulador: os fluxos do app têm de passar e os ataques a grupos e ligações
// (conexoes) têm de ser negados. Rode com `npm install && npm test` dentro de tools/regras.

const chave = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

async function rodar(rotulo, arquivo) {
  const env = await initializeTestEnvironment({
    projectId: 'demo-regras',
    firestore: { rules: readFileSync(arquivo, 'utf8'), host: '127.0.0.1', port: 8089 },
  });
  const db = (u) => env.authenticatedContext(u).firestore();
  // Login com e-mail: `ver` falso simula e-mail não verificado.
  const dbEmail = (u, email, ver = true) => env.authenticatedContext(u, { email, email_verified: ver }).firestore();
  const sem = (f) => env.withSecurityRulesDisabled((c) => f(c.firestore()));
  const semear = () => sem(async (d) => {
    await setDoc(doc(d, 'grupos/G1'), { dono: 'owner', membros: ['owner', 'a', 'b', 'c'], pedidos: [], acesso: 'aberto', nome: 'G' });
    await setDoc(doc(d, 'grupos/G2'), { dono: 'owner', membros: ['owner'], pedidos: ['p1', 'p2'], acesso: 'aprovado', nome: 'G2' });
    await setDoc(doc(d, 'grupos/G3'), { dono: 'owner', membros: ['owner', 'a', 'b'], pedidos: [], acesso: 'aprovado', nome: 'G3' });
    await setDoc(doc(d, `conexoes/${chave('a', 'b')}`), { membros: ['a', 'b'], grupos: ['G1'] });
    await setDoc(doc(d, 'usuarios/b/sessoes/s1'), { id: 's1' });
    // Professores e alunos: ids de professor são o e-mail em minúsculas.
    await setDoc(doc(d, 'admins/adm'), { criadoEm: 1 });
    await setDoc(doc(d, 'planos/p1'), { nome: 'Básico', limiteAlunos: 10, valorCentavos: 4990, ativo: true });
    await setDoc(doc(d, 'profissionais/prof@x.com'), { nome: 'Prof', email: 'prof@x.com', planoId: 'p1', situacao: 'ativo', criadoEm: 1 });
    await setDoc(doc(d, 'profissionais/outro@x.com'), { nome: 'Outro', email: 'outro@x.com', planoId: 'p1', situacao: 'ativo', criadoEm: 1 });
    await setDoc(doc(d, 'profissionais/off@x.com'), { nome: 'Off', email: 'off@x.com', planoId: 'p1', situacao: 'inativo', criadoEm: 1 });
    // A1: cadastro novo (ainda sem aceite). A2: já aceito pela conta `al2`. A3: aluno de outro professor.
    await setDoc(doc(d, 'alunos/A1'), { nome: 'Ana', email: 'ana@x.com', profissional: 'prof@x.com', situacao: 'ativo', criadoEm: 1 });
    await setDoc(doc(d, 'alunos/A2'), { nome: 'Beto', email: 'beto@x.com', profissional: 'prof@x.com', situacao: 'ativo', uid: 'al2', aceiteEm: 5, criadoEm: 1 });
    await setDoc(doc(d, 'alunos/A3'), { nome: 'Caio', email: 'caio@x.com', profissional: 'outro@x.com', situacao: 'ativo', uid: 'al3', aceiteEm: 5, criadoEm: 1 });
    await setDoc(doc(d, 'alunos/A5'), { nome: 'Beto', email: 'beto@x.com', profissional: 'outro@x.com', situacao: 'ativo', criadoEm: 1 });
    await setDoc(doc(d, 'vinculos/al2'), { alunoId: 'A2', profissional: 'prof@x.com', aceiteEm: 5 });
    await setDoc(doc(d, 'vinculos/al3'), { alunoId: 'A3', profissional: 'outro@x.com', aceiteEm: 5 });
    await setDoc(doc(d, 'usuarios/al2/sessoes/s1'), { id: 's1' });
    await setDoc(doc(d, 'usuarios/al3/sessoes/s1'), { id: 's1' });
    await setDoc(doc(d, 'alunos/A2/exames/e1'), { data: '2026-01-01', medidas: { gordura: 20 }, criadoEm: 1 });
    await setDoc(doc(d, 'alunos/A1/exames/e1'), { data: '2026-01-01', medidas: { gordura: 20 }, criadoEm: 1 });
    await setDoc(doc(d, 'alunos/A2/fichas/f1'), { nome: 'Treino A', itens: [], criadoEm: 1 });
  });
  const casos = [];
  const t = (nome, deveria, fn) => casos.push({ nome, deveria, fn });

  // ---- Fluxos legítimos (têm de continuar funcionando) ----
  t('legítimo: membro sai do grupo', true, () => updateDoc(doc(db('a'), 'grupos/G1'), { membros: ['owner', 'b', 'c'] }));
  t('legítimo: dono sai e passa o posto', true, () => updateDoc(doc(db('owner'), 'grupos/G1'), { membros: ['a', 'b', 'c'], dono: 'a' }));
  t('legítimo: entrar por link aberto', true, () => updateDoc(doc(db('z'), 'grupos/G1'), { membros: ['owner', 'a', 'b', 'c', 'z'] }));
  t('legítimo: pedir para entrar', true, () => updateDoc(doc(db('p3'), 'grupos/G2'), { pedidos: ['p1', 'p2', 'p3'] }));
  t('legítimo: cancelar o próprio pedido', true, () => updateDoc(doc(db('p1'), 'grupos/G2'), { pedidos: ['p2'] }));
  t('legítimo: dono aceita um pedido', true, () => updateDoc(doc(db('owner'), 'grupos/G2'), { membros: ['owner', 'p1'], pedidos: ['p2'] }));
  t('legítimo: dono recusa um pedido', true, () => updateDoc(doc(db('owner'), 'grupos/G2'), { pedidos: ['p1'] }));
  t('legítimo: dono muda o acesso', true, () => updateDoc(doc(db('owner'), 'grupos/G1'), { acesso: 'aprovado' }));
  t('legítimo: colega do grupo lê o treino do outro', true, () => getDoc(doc(db('a'), 'usuarios/b/sessoes/s1')));

  // ---- Ataques (têm de ser negados) ----
  t('ATAQUE: membro sai, expulsa outros, coloca estranhos e nomeia o dono', false,
    () => updateDoc(doc(db('a'), 'grupos/G1'), { membros: ['b', 'x', 'y'], dono: 'x' }));
  t('ATAQUE: membro sai e troca o dono sem ser dono', false,
    () => updateDoc(doc(db('a'), 'grupos/G1'), { membros: ['owner', 'b', 'c'], dono: 'b' }));
  t('ATAQUE: sair com elemento repetido para derrubar outro membro', false,
    () => updateDoc(doc(db('a'), 'grupos/G1'), { membros: ['owner', 'b', 'b'] }));
  t('ATAQUE: entrar no link aberto derrubando membros', false,
    () => updateDoc(doc(db('z'), 'grupos/G1'), { membros: ['owner', 'a', 'z', 'w', 'q'] }));
  t('ATAQUE: apagar o pedido de outra pessoa', false,
    () => updateDoc(doc(db('q'), 'grupos/G2'), { pedidos: ['p1'] }));
  t('ATAQUE: cancelar o pedido derrubando outro com repetido', false,
    () => updateDoc(doc(db('p1'), 'grupos/G2'), { pedidos: ['p2', 'p2'] }));
  t('ATAQUE: dono coloca no grupo quem não pediu', false,
    () => updateDoc(doc(db('owner'), 'grupos/G2'), { membros: ['owner', 'vitima'] }));
  t('ATAQUE: dono inventa pedido', false,
    () => updateDoc(doc(db('owner'), 'grupos/G2'), { pedidos: ['p1', 'p2', 'vitima'] }));
  t('ATAQUE: dono troca o dono por mudança direta', false,
    () => updateDoc(doc(db('owner'), 'grupos/G2'), { dono: 'x' }));

  // ---- Ligação que não some (item 2) ----
  t('ATAQUE: quem saiu do grupo (sem apagar a ligação) ainda lê o treino', false, async () => {
    await sem((d) => updateDoc(doc(d, 'grupos/G1'), { membros: ['owner', 'b', 'c'] })); // a saiu; a ligação ficou
    return getDoc(doc(db('a'), 'usuarios/b/sessoes/s1'));
  });
  t('legítimo: segue lendo se ainda dividem outro grupo', true, async () => {
    await sem(async (d) => {
      await updateDoc(doc(d, `conexoes/${chave('a', 'b')}`), { grupos: ['G1', 'G3'] });
      await updateDoc(doc(d, 'grupos/G1'), { membros: ['owner', 'b', 'c'] });
    });
    return getDoc(doc(db('a'), 'usuarios/b/sessoes/s1'));
  });
  t('legítimo: ligação com 3 grupos em comum', true, async () => {
    await sem(async (d) => {
      await setDoc(doc(d, 'grupos/G4'), { dono: 'owner', membros: ['a', 'b'], pedidos: [], acesso: 'aberto', nome: 'G4' });
    });
    return updateDoc(doc(db('a'), `conexoes/${chave('a', 'b')}`), { grupos: ['G1', 'G3', 'G4'] });
  });
  t('limite: 4º grupo em comum na ligação é recusado', false, async () => {
    await sem(async (d) => {
      await setDoc(doc(d, 'grupos/G4'), { dono: 'owner', membros: ['a', 'b'], pedidos: [], acesso: 'aberto', nome: 'G4' });
      await setDoc(doc(d, 'grupos/G5'), { dono: 'owner', membros: ['a', 'b'], pedidos: [], acesso: 'aberto', nome: 'G5' });
      await updateDoc(doc(d, `conexoes/${chave('a', 'b')}`), { grupos: ['G1', 'G3', 'G4'] });
    });
    return updateDoc(doc(db('a'), `conexoes/${chave('a', 'b')}`), { grupos: ['G1', 'G3', 'G4', 'G5'] });
  });
  t('legítimo: criar a ligação ao entrar no grupo', true, async () => {
    await sem((d) => setDoc(doc(d, 'grupos/G6'), { dono: 'owner', membros: ['m', 'n'], pedidos: [], acesso: 'aberto', nome: 'G6' }));
    return setDoc(doc(db('m'), `conexoes/${chave('m', 'n')}`), { membros: ['m', 'n'], grupos: ['G6'] });
  });


  // ---- Amigos mais chegados (amizades) ----
  const pedido = (de, para) => ({ id: chave(de, para), membros: [de, para].sort(), de, status: 'pendente' });
  const pedidoDoc = (u, de, para) => doc(db(u), `amizades/${chave(de, para)}`);
  const criarPedido = (de, para) => sem((x) => setDoc(doc(x, `amizades/${chave(de, para)}`), pedido(de, para)));
  t('legítimo: pedir amizade', true, () => setDoc(pedidoDoc('ana', 'ana', 'bia'), pedido('ana', 'bia')));
  t('legítimo: quem recebeu aceita o pedido', true, async () => {
    await criarPedido('ana', 'bia');
    return updateDoc(pedidoDoc('bia', 'ana', 'bia'), { status: 'aceita' });
  });
  t('legítimo: qualquer um dos dois desfaz a amizade', true, async () => {
    await criarPedido('ana', 'bia');
    return deleteDoc(pedidoDoc('ana', 'ana', 'bia'));
  });
  t('ATAQUE: quem pediu aceita o próprio pedido', false, async () => {
    await criarPedido('ana', 'bia');
    return updateDoc(pedidoDoc('ana', 'ana', 'bia'), { status: 'aceita' });
  });
  t('ATAQUE: criar a amizade já como aceita', false,
    () => setDoc(pedidoDoc('ana', 'ana', 'bia'), { ...pedido('ana', 'bia'), status: 'aceita' }));
  t('ATAQUE: pedir em nome de outra pessoa', false,
    () => setDoc(pedidoDoc('ana', 'ana', 'bia'), { ...pedido('ana', 'bia'), de: 'bia' }));
  t('ATAQUE: pedido com identificador que não é a chave do par', false,
    () => setDoc(doc(db('ana'), 'amizades/qualquer'), pedido('ana', 'bia')));
  t('ATAQUE: terceiro lê o pedido dos outros', false, async () => {
    await criarPedido('ana', 'bia');
    return getDoc(pedidoDoc('eva', 'ana', 'bia'));
  });
  t('ATAQUE: terceiro apaga a amizade dos outros', false, async () => {
    await criarPedido('ana', 'bia');
    return deleteDoc(pedidoDoc('eva', 'ana', 'bia'));
  });
  t('legítimo: amigo aceito lê o treino e o que foi compartilhado', true, async () => {
    await sem(async (x) => {
      await setDoc(doc(x, `amizades/${chave('eva', 'bia')}`), { ...pedido('eva', 'bia'), status: 'aceita' });
      await setDoc(doc(x, 'usuarios/bia/compartilhado/peso'), { registros: [] });
    });
    return getDoc(doc(db('eva'), 'usuarios/bia/compartilhado/peso'));
  });
  t('ATAQUE: pedido ainda pendente não libera o que é só de amigo', false, async () => {
    await sem(async (x) => {
      await setDoc(doc(x, `amizades/${chave('eva', 'bia')}`), pedido('eva', 'bia'));
      await setDoc(doc(x, 'usuarios/bia/compartilhado/peso'), { registros: [] });
    });
    return getDoc(doc(db('eva'), 'usuarios/bia/compartilhado/peso'));
  });
  t('ATAQUE: colega de grupo (sem ser amigo) lê o que é só de amigo', false, async () => {
    await sem((x) => setDoc(doc(x, 'usuarios/b/compartilhado/peso'), { registros: [] }));
    return getDoc(doc(db('a'), 'usuarios/b/compartilhado/peso'));
  });

  // ---- Código pessoal (codigos) ----
  t('legítimo: reservar o próprio código', true, () => setDoc(doc(db('ana'), 'codigos/ABCD2345'), { uid: 'ana' }));
  t('legítimo: consultar um código (para pedir amizade)', true, async () => {
    await sem((x) => setDoc(doc(x, 'codigos/ABCD2345'), { uid: 'bia' }));
    return getDoc(doc(db('ana'), 'codigos/ABCD2345'));
  });
  t('ATAQUE: sobrescrever o código de outra pessoa', false, async () => {
    await sem((x) => setDoc(doc(x, 'codigos/ABCD2345'), { uid: 'bia' }));
    return setDoc(doc(db('ana'), 'codigos/ABCD2345'), { uid: 'ana' });
  });
  t('ATAQUE: apontar o código para outra pessoa', false, () => setDoc(doc(db('ana'), 'codigos/ABCD2345'), { uid: 'bia' }));
  t('ATAQUE: guardar campos extras no código', false,
    () => setDoc(doc(db('ana'), 'codigos/ABCD2345'), { uid: 'ana', lixo: 'x'.repeat(1000) }));
  t('ATAQUE: apagar o código de outra pessoa', false, async () => {
    await sem((x) => setDoc(doc(x, 'codigos/ABCD2345'), { uid: 'bia' }));
    return deleteDoc(doc(db('ana'), 'codigos/ABCD2345'));
  });
  t('ATAQUE: sem login não consulta códigos', false, async () => {
    await sem((x) => setDoc(doc(x, 'codigos/ABCD2345'), { uid: 'bia' }));
    return getDoc(doc(env.unauthenticatedContext().firestore(), 'codigos/ABCD2345'));
  });

  // ---- Limites de tamanho e de campos ----
  const grande = (n) => 'x'.repeat(n);
  const aviso = { autor: 'a', autorNome: 'Ana', autorFoto: null, tipo: 'comentario', eventoId: 'e1', texto: 'oi', criadoEm: 1 };
  t('legítimo: aviso de comentário com os campos do app', true, () => setDoc(doc(db('a'), 'usuarios/b/atividades/av1'), aviso));
  t('legítimo: aviso de curtida sem texto', true, () => setDoc(doc(db('a'), 'usuarios/b/atividades/av2'), { autor: 'a', autorNome: 'Ana', autorFoto: null, tipo: 'curtida', eventoId: 'e1', criadoEm: 1 }));
  t('ATAQUE: aviso com campo extra grande', false, () => setDoc(doc(db('a'), 'usuarios/b/atividades/av1'), { ...aviso, lixo: grande(5000) }));
  t('ATAQUE: aviso com nome enorme', false, () => setDoc(doc(db('a'), 'usuarios/b/atividades/av1'), { ...aviso, autorNome: grande(5000) }));
  t('ATAQUE: aviso com tipo inventado', false, () => setDoc(doc(db('a'), 'usuarios/b/atividades/av1'), { ...aviso, tipo: 'spam' }));
  t('ATAQUE: aviso com foto enorme', false, () => setDoc(doc(db('a'), 'usuarios/b/atividades/av1'), { ...aviso, autorFoto: grande(100000) }));
  const comentario = { autor: 'a', autorNome: 'Ana', autorFoto: 'https://lh3.googleusercontent.com/x', texto: 'ótimo', criadoEm: 1 };
  t('legítimo: comentário com os campos do app', true, () => setDoc(doc(db('a'), 'usuarios/b/eventos/e1/comentarios/c1'), comentario));
  t('ATAQUE: comentário com campo extra grande', false, () => setDoc(doc(db('a'), 'usuarios/b/eventos/e1/comentarios/c1'), { ...comentario, lixo: grande(5000) }));
  t('ATAQUE: comentário com nome enorme', false, () => setDoc(doc(db('a'), 'usuarios/b/eventos/e1/comentarios/c1'), { ...comentario, autorNome: grande(5000) }));
  t('legítimo: curtida', true, () => setDoc(doc(db('a'), 'usuarios/b/eventos/e1/curtidas/a'), { criadoEm: 1 }));
  t('ATAQUE: curtida com campo extra', false, () => setDoc(doc(db('a'), 'usuarios/b/eventos/e1/curtidas/a'), { criadoEm: 1, lixo: grande(5000) }));
  t('legítimo: perfil como o app grava', true, () => setDoc(doc(db('a'), 'perfis/a'), { nome: 'Ana', foto: grande(12000), codigo: 'ABCD2345', metaSemanal: 3, atualizadoEm: 1 }, { merge: true }));
  t('legítimo: perfil sem foto', true, () => setDoc(doc(db('a'), 'perfis/a'), { nome: 'Ana', foto: null, atualizadoEm: 1 }, { merge: true }));
  t('ATAQUE: perfil com nome enorme', false, () => setDoc(doc(db('a'), 'perfis/a'), { nome: grande(5000), foto: null }));
  t('ATAQUE: perfil com foto enorme', false, () => setDoc(doc(db('a'), 'perfis/a'), { nome: 'Ana', foto: grande(100000) }));
  t('legítimo: gráfico de peso compartilhado', true, () => setDoc(doc(db('a'), 'usuarios/a/compartilhado/peso'), { registros: [{ data: '2026-01-01', kg: 70 }], atualizadoEm: 1 }));
  t('ATAQUE: compartilhado com campo extra', false, () => setDoc(doc(db('a'), 'usuarios/a/compartilhado/peso'), { registros: [], lixo: grande(5000) }));
  t('ATAQUE: compartilhado com lista gigante', false, () => setDoc(doc(db('a'), 'usuarios/a/compartilhado/peso'), { registros: Array.from({ length: 10001 }, () => 1), atualizadoEm: 1 }));
  t('legítimo: sessão do treino', true, () => setDoc(doc(db('a'), 'usuarios/a/sessoes/s1'), { id: 's1', data: '2026-01-01', fichaId: 'f', nota: 'ombro', registros: [{ exerciseId: 'x', series: [] }] }));
  t('legítimo: apagar a própria sessão', true, () => deleteDoc(doc(db('a'), 'usuarios/a/sessoes/s1')));
  t('ATAQUE: sessão com nota enorme', false, () => setDoc(doc(db('a'), 'usuarios/a/sessoes/s1'), { id: 's1', data: '2026-01-01', fichaId: 'f', nota: grande(5000) }));
  t('ATAQUE: sessão com milhares de exercícios', false, () => setDoc(doc(db('a'), 'usuarios/a/sessoes/s1'), { id: 's1', data: '2026-01-01', fichaId: 'f', registros: Array.from({ length: 101 }, () => ({ exerciseId: 'x', series: [] })) }));

  // ---- Professores e alunos ----
  const novoAluno = { nome: 'Dani', email: 'dani@x.com', profissional: 'prof@x.com', situacao: 'ativo', criadoEm: 2 };
  const prof = () => dbEmail('pu', 'Prof@X.com');
  t('legítimo: admin cadastra professor', true, () => setDoc(doc(db('adm'), 'profissionais/novo@x.com'), { nome: 'N', email: 'novo@x.com', planoId: 'p1', situacao: 'ativo', criadoEm: 2 }));
  t('legítimo: admin cadastra plano', true, () => setDoc(doc(db('adm'), 'planos/p2'), { nome: 'Pro', limiteAlunos: 50, valorCentavos: 9990, ativo: true }));
  t('legítimo: pessoa descobre que é admin', true, () => getDoc(doc(db('adm'), 'admins/adm')));
  t('legítimo: professor (e-mail com maiúsculas) lê o próprio cadastro', true, () => getDoc(doc(prof(), 'profissionais/prof@x.com')));
  t('legítimo: professor lê os planos', true, () => getDoc(doc(prof(), 'planos/p1')));
  t('legítimo: professor cadastra aluno', true, () => setDoc(doc(prof(), 'alunos/N1'), novoAluno));
  t('legítimo: professor edita dados e situação do aluno', true, () => updateDoc(doc(prof(), 'alunos/A1'), { situacao: 'inativo', telefone: '11999999999' }));
  t('legítimo: professor edita aluno já vinculado', true, () => updateDoc(doc(prof(), 'alunos/A2'), { objetivo: 'Hipertrofia' }));
  t('legítimo: professor lista os próprios alunos', true, () => getDocs(query(collection(prof(), 'alunos'), where('profissional', '==', 'prof@x.com'))));
  t('legítimo: aluno acha o próprio cadastro pelo e-mail', true, () => getDocs(query(collection(dbEmail('u1', 'Ana@x.com'), 'alunos'), where('email', '==', 'ana@x.com'))));
  t('legítimo: aluno aceita o vínculo (lote com vinculos)', true, () => {
    const d = dbEmail('al1', 'ana@x.com');
    const b = writeBatch(d);
    b.update(doc(d, 'alunos/A1'), { uid: 'al1', aceiteEm: 9 });
    b.set(doc(d, 'vinculos/al1'), { alunoId: 'A1', profissional: 'prof@x.com', aceiteEm: 9 });
    return b.commit();
  });
  t('legítimo: aluno aceita outro professor e troca o vínculo', true, () => {
    const d = dbEmail('al2', 'beto@x.com');
    const b = writeBatch(d);
    b.update(doc(d, 'alunos/A5'), { uid: 'al2', aceiteEm: 9 });
    b.set(doc(d, 'vinculos/al2'), { alunoId: 'A5', profissional: 'outro@x.com', aceiteEm: 9 });
    return b.commit();
  });
  t('ATAQUE: professor antigo ainda lê o histórico depois da troca de vínculo', false, async () => {
    await sem(async (d) => setDoc(doc(d, 'vinculos/al2'), { alunoId: 'A5', profissional: 'outro@x.com', aceiteEm: 9 }));
    await sem(async (d) => updateDoc(doc(d, 'alunos/A5'), { uid: 'al2', aceiteEm: 9 }));
    return getDoc(doc(prof(), 'usuarios/al2/sessoes/s1'));
  });
  t('legítimo: aluno lê o próprio vínculo', true, () => getDoc(doc(db('al2'), 'vinculos/al2')));
  t('legítimo: aluno desfaz o vínculo', true, () => deleteDoc(doc(db('al2'), 'vinculos/al2')));
  t('legítimo: professor lê o histórico do aluno vinculado', true, () => getDoc(doc(prof(), 'usuarios/al2/sessoes/s1')));
  t('legítimo: professor lê o histórico completo do aluno (consulta)', true, () => getDocs(collection(prof(), 'usuarios/al2/sessoes')));
  t('legítimo: professor grava exame do aluno vinculado', true, () => setDoc(doc(prof(), 'alunos/A2/exames/e2'), { data: '2026-02-01', medidas: { gordura: 19.5, musculo: 40 }, origem: 'csv', criadoEm: 3 }));
  t('legítimo: professor grava exame antes do aceite', true, () => setDoc(doc(prof(), 'alunos/A1/exames/e2'), { data: '2026-02-01', medidas: { gordura: 19.5 }, criadoEm: 3 }));
  t('legítimo: professor grava ficha do aluno', true, () => setDoc(doc(prof(), 'alunos/A2/fichas/f2'), { nome: 'Treino B', itens: [], criadoEm: 3 }));
  t('legítimo: aluno vinculado lê exame e ficha', true, async () => {
    const d = dbEmail('al2', 'beto@x.com');
    await getDoc(doc(d, 'alunos/A2/exames/e1'));
    await getDoc(doc(d, 'alunos/A2/fichas/f1'));
    await getDocs(collection(d, 'alunos/A2/fichas'));
  });
  t('legítimo: professor apaga aluno', true, () => deleteDoc(doc(prof(), 'alunos/A1')));

  t('ATAQUE: pessoa comum se cadastra como professor', false, () => setDoc(doc(dbEmail('x', 'x@x.com'), 'profissionais/x@x.com'), { nome: 'X', email: 'x@x.com', planoId: 'p1', situacao: 'ativo', criadoEm: 2 }));
  t('ATAQUE: professor muda a própria situação/plano', false, () => updateDoc(doc(prof(), 'profissionais/prof@x.com'), { planoId: 'p2' }));
  t('ATAQUE: pessoa comum se cria admin', false, () => setDoc(doc(db('x'), 'admins/x'), { criadoEm: 1 }));
  t('ATAQUE: professor cria plano', false, () => setDoc(doc(prof(), 'planos/p9'), { nome: 'Grátis', limiteAlunos: 9999, valorCentavos: 0, ativo: true }));
  t('ATAQUE: e-mail não verificado se passa por professor', false, () => getDoc(doc(dbEmail('pu', 'prof@x.com', false), 'profissionais/prof@x.com')));
  t('ATAQUE: e-mail não verificado cadastra aluno', false, () => setDoc(doc(dbEmail('pu', 'prof@x.com', false), 'alunos/N1'), novoAluno));
  t('ATAQUE: professor inativo cadastra aluno', false, () => setDoc(doc(dbEmail('po', 'off@x.com'), 'alunos/N1'), { ...novoAluno, profissional: 'off@x.com' }));
  t('ATAQUE: professor cadastra aluno em nome de outro professor', false, () => setDoc(doc(prof(), 'alunos/N1'), { ...novoAluno, profissional: 'outro@x.com' }));
  t('ATAQUE: professor cadastra aluno já vinculado (uid/aceite forjados)', false, () => setDoc(doc(prof(), 'alunos/N1'), { ...novoAluno, uid: 'zz', aceiteEm: 1 }));
  t('ATAQUE: e-mail do aluno com maiúsculas', false, () => setDoc(doc(prof(), 'alunos/N1'), { ...novoAluno, email: 'Dani@x.com' }));
  t('ATAQUE: professor lê aluno de outro professor', false, () => getDoc(doc(prof(), 'alunos/A3')));
  t('ATAQUE: professor lê todos os alunos (consulta aberta)', false, () => getDocs(collection(prof(), 'alunos')));
  t('ATAQUE: professor troca o e-mail do aluno', false, () => updateDoc(doc(prof(), 'alunos/A1'), { email: 'outra@x.com' }));
  t('ATAQUE: professor força o aceite do aluno', false, () => updateDoc(doc(prof(), 'alunos/A1'), { uid: 'zz', aceiteEm: 9 }));
  t('ATAQUE: professor passa o aluno para outro professor', false, () => updateDoc(doc(prof(), 'alunos/A1'), { profissional: 'outro@x.com' }));
  t('ATAQUE: outro professor edita aluno alheio', false, () => updateDoc(doc(dbEmail('ou', 'outro@x.com'), 'alunos/A1'), { situacao: 'inativo' }));
  t('ATAQUE: aluno aceita o cadastro de outra pessoa', false, () => {
    const d = dbEmail('mal', 'mal@x.com');
    const b = writeBatch(d);
    b.update(doc(d, 'alunos/A1'), { uid: 'mal', aceiteEm: 9 });
    b.set(doc(d, 'vinculos/mal'), { alunoId: 'A1', profissional: 'prof@x.com', aceiteEm: 9 });
    return b.commit();
  });
  t('ATAQUE: e-mail não verificado aceita o vínculo', false, () => {
    const d = dbEmail('al1', 'ana@x.com', false);
    const b = writeBatch(d);
    b.update(doc(d, 'alunos/A1'), { uid: 'al1', aceiteEm: 9 });
    b.set(doc(d, 'vinculos/al1'), { alunoId: 'A1', profissional: 'prof@x.com', aceiteEm: 9 });
    return b.commit();
  });
  t('ATAQUE: aluno muda o que não é uid/aceite no próprio cadastro', false, () => {
    const d = dbEmail('al1', 'ana@x.com');
    const b = writeBatch(d);
    b.update(doc(d, 'alunos/A1'), { uid: 'al1', aceiteEm: 9, profissional: 'outro@x.com' });
    return b.commit();
  });
  t('ATAQUE: aluno aceita com o uid de outra pessoa', false, () => updateDoc(doc(dbEmail('al1', 'ana@x.com'), 'alunos/A1'), { uid: 'outro', aceiteEm: 9 }));
  t('ATAQUE: aluno refaz o aceite já dado', false, () => updateDoc(doc(dbEmail('al2', 'beto@x.com'), 'alunos/A2'), { uid: 'al2', aceiteEm: 99 }));
  t('ATAQUE: vínculo sem aceite no cadastro', false, () => setDoc(doc(dbEmail('al1', 'ana@x.com'), 'vinculos/al1'), { alunoId: 'A1', profissional: 'prof@x.com', aceiteEm: 9 }));
  t('ATAQUE: vínculo apontando para outro professor', false, () => {
    const d = dbEmail('al1', 'ana@x.com');
    const b = writeBatch(d);
    b.update(doc(d, 'alunos/A1'), { uid: 'al1', aceiteEm: 9 });
    b.set(doc(d, 'vinculos/al1'), { alunoId: 'A1', profissional: 'outro@x.com', aceiteEm: 9 });
    return b.commit();
  });
  t('ATAQUE: gravar vínculo de outra pessoa', false, () => setDoc(doc(db('x'), 'vinculos/al2'), { alunoId: 'A2', profissional: 'prof@x.com', aceiteEm: 5 }));
  t('ATAQUE: ler o vínculo de outra pessoa', false, () => getDoc(doc(db('x'), 'vinculos/al2')));
  t('ATAQUE: professor lê histórico de aluno de outro professor', false, () => getDoc(doc(prof(), 'usuarios/al3/sessoes/s1')));
  t('ATAQUE: professor lê histórico de quem não aceitou', false, () => getDoc(doc(prof(), 'usuarios/al1/sessoes/s1')));
  t('ATAQUE: professor inativo lê histórico do aluno', false, () => getDoc(doc(dbEmail('po', 'off@x.com'), 'usuarios/al2/sessoes/s1')));
  t('ATAQUE: e-mail não verificado lê histórico do aluno', false, () => getDoc(doc(dbEmail('pu', 'prof@x.com', false), 'usuarios/al2/sessoes/s1')));
  t('ATAQUE: professor grava no histórico do aluno', false, () => setDoc(doc(prof(), 'usuarios/al2/sessoes/s9'), { id: 's9', data: '2026-01-01', fichaId: 'f' }));
  t('ATAQUE: professor lê o estado (fichas próprias) do aluno', false, () => getDoc(doc(prof(), 'usuarios/al2')));
  t('ATAQUE: aluno grava exame', false, () => setDoc(doc(dbEmail('al2', 'beto@x.com'), 'alunos/A2/exames/e9'), { data: '2026-02-01', medidas: { gordura: 5 }, criadoEm: 3 }));
  t('ATAQUE: aluno grava a própria ficha prescrita', false, () => setDoc(doc(dbEmail('al2', 'beto@x.com'), 'alunos/A2/fichas/f9'), { nome: 'Minha', itens: [], criadoEm: 3 }));
  t('ATAQUE: aluno lê exame antes do aceite', false, () => getDoc(doc(dbEmail('al1', 'ana@x.com'), 'alunos/A1/exames/e1')));
  t('ATAQUE: aluno lê exame de outro aluno', false, () => getDoc(doc(dbEmail('al2', 'beto@x.com'), 'alunos/A3/fichas/f1')));
  t('ATAQUE: outro professor lê exame do aluno', false, () => getDoc(doc(dbEmail('ou', 'outro@x.com'), 'alunos/A2/exames/e1')));
  t('ATAQUE: outro professor grava ficha no aluno', false, () => setDoc(doc(dbEmail('ou', 'outro@x.com'), 'alunos/A2/fichas/f9'), { nome: 'X', itens: [], criadoEm: 3 }));
  t('ATAQUE: exame com campo extra', false, () => setDoc(doc(prof(), 'alunos/A2/exames/e9'), { data: '2026-02-01', medidas: {}, criadoEm: 3, admin: true }));
  t('ATAQUE: ficha com milhares de itens', false, () => setDoc(doc(prof(), 'alunos/A2/fichas/f9'), { nome: 'X', itens: Array.from({ length: 101 }, () => ({})), criadoEm: 3 }));

  let ok = 0;
  const linhas = [];
  for (const c of casos) {
    await env.clearFirestore();
    await semear();
    let passou;
    try { await c.fn(); passou = true; } catch { passou = false; }
    const certo = passou === c.deveria;
    if (certo) ok++;
    linhas.push(`${certo ? 'OK     ' : 'FALHOU '} ${c.nome}  (${passou ? 'permitido' : 'negado'})`);
  }
  console.log(`\n=== ${rotulo}: ${ok}/${casos.length} comportamentos corretos ===`);
  console.log(linhas.join('\n'));
  await env.cleanup();
  if (ok !== casos.length) process.exitCode = 1;
}

await rodar('firestore.rules', 'firestore.rules');
