const { Firestore } = require('@google-cloud/firestore');

const db = new Firestore({
    databaseId: process.env.FIRESTORE_DATABASE || '(default)'
});

const colecao = db.collection(process.env.FIRESTORE_COLLECTION || 'movimentacoes');

function paraObjeto(doc) {
    return { id: doc.id, ...doc.data() };
}

// periodo = { inicio: 'AAAA-MM-DD', fim: 'AAAA-MM-DD' } ou null para todas.
// As datas são gravadas como texto AAAA-MM-DD, então a comparação de texto
// equivale à comparação cronológica e não exige índice composto.
async function listarMovimentacoes(periodo) {
    let consulta = colecao;
    if (periodo) {
        consulta = consulta
            .where('data', '>=', periodo.inicio)
            .where('data', '<=', periodo.fim);
    }
    const snapshot = await consulta.orderBy('data').get();
    return snapshot.docs.map(paraObjeto);
}

async function buscarMovimentacao(id) {
    const doc = await colecao.doc(id).get();
    return doc.exists ? paraObjeto(doc) : null;
}

async function criarMovimentacao(movimentacao) {
    const agora = new Date().toISOString();
    const dados = { ...movimentacao, criadoEm: agora, atualizadoEm: agora };
    const docRef = await colecao.add(dados);
    return { id: docRef.id, ...dados };
}

async function atualizarMovimentacao(id, alteracoes) {
    const docRef = colecao.doc(id);
    await docRef.update({ ...alteracoes, atualizadoEm: new Date().toISOString() });
    return paraObjeto(await docRef.get());
}

async function excluirMovimentacao(id) {
    await colecao.doc(id).delete();
}

module.exports = {
    listarMovimentacoes,
    buscarMovimentacao,
    criarMovimentacao,
    atualizarMovimentacao,
    excluirMovimentacao
};
