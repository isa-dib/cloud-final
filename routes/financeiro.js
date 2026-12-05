const express = require('express');
const { lerPeriodo } = require('../validacao');
const { resumir, despesasPorCategoria } = require('../calculos');
const db = require('../firestore');

const router = express.Router();

// Todos os endpoints aceitam filtro opcional de período: ?mes=12&ano=2026 ou ?ano=2026
async function carregar(req, res) {
    const { erro, periodo } = lerPeriodo(req.query);
    if (erro) {
        res.status(400).json({ erro });
        return null;
    }
    const movimentacoes = await db.listarMovimentacoes(periodo);
    return { periodo, movimentacoes };
}

function descreverPeriodo(periodo) {
    if (!periodo) return 'todas as movimentações';
    return periodo.mes ? `${String(periodo.mes).padStart(2, '0')}/${periodo.ano}` : String(periodo.ano);
}

// GET /api/financeiro/saldo
router.get('/saldo', async (req, res) => {
    const dados = await carregar(req, res);
    if (!dados) return;
    const { saldo } = resumir(dados.movimentacoes);
    res.json({ periodo: descreverPeriodo(dados.periodo), saldo });
});

// GET /api/financeiro/resumo
router.get('/resumo', async (req, res) => {
    const dados = await carregar(req, res);
    if (!dados) return;
    res.json({ periodo: descreverPeriodo(dados.periodo), ...resumir(dados.movimentacoes) });
});

// GET /api/financeiro/categorias
router.get('/categorias', async (req, res) => {
    const dados = await carregar(req, res);
    if (!dados) return;
    const categorias = despesasPorCategoria(dados.movimentacoes);
    const { totalDespesas } = resumir(dados.movimentacoes);
    res.json({ periodo: descreverPeriodo(dados.periodo), totalDespesas, categorias });
});

module.exports = router;
module.exports.descreverPeriodo = descreverPeriodo;
