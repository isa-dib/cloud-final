const express = require('express');
const { validarMovimentacao, lerPeriodo, TIPOS } = require('../validacao');
const db = require('../firestore');

const router = express.Router();

// POST /api/movimentacoes
router.post('/', async (req, res) => {
    const { erros, movimentacao } = validarMovimentacao(req.body);
    if (erros.length) {
        return res.status(400).json({ erro: 'Dados inválidos', detalhes: erros });
    }
    const criada = await db.criarMovimentacao(movimentacao);
    res.status(201).json(criada);
});

// GET /api/movimentacoes  (filtros opcionais: ?mes=12&ano=2026&tipo=DESPESA&categoria=LAZER)
router.get('/', async (req, res) => {
    const { erro, periodo } = lerPeriodo(req.query);
    if (erro) return res.status(400).json({ erro });

    let movimentacoes = await db.listarMovimentacoes(periodo);

    if (req.query.tipo) {
        const tipo = String(req.query.tipo).toUpperCase();
        if (!TIPOS.includes(tipo)) {
            return res.status(400).json({ erro: `tipo deve ser um de: ${TIPOS.join(', ')}` });
        }
        movimentacoes = movimentacoes.filter(m => m.tipo === tipo);
    }
    if (req.query.categoria) {
        const categoria = String(req.query.categoria).toUpperCase();
        movimentacoes = movimentacoes.filter(m => m.categoria === categoria);
    }

    res.json(movimentacoes);
});

// GET /api/movimentacoes/:id
router.get('/:id', async (req, res) => {
    const movimentacao = await db.buscarMovimentacao(req.params.id);
    if (!movimentacao) return res.status(404).json({ erro: 'Movimentação não encontrada' });
    res.json(movimentacao);
});

// PUT /api/movimentacoes/:id  (aceita um ou mais campos)
router.put('/:id', async (req, res) => {
    const { erros, movimentacao } = validarMovimentacao(req.body, { parcial: true });
    if (erros.length) {
        return res.status(400).json({ erro: 'Dados inválidos', detalhes: erros });
    }
    if (Object.keys(movimentacao).length === 0) {
        return res.status(400).json({
            erro: 'Informe ao menos um campo: descricao, tipo, valor, categoria ou data'
        });
    }

    const existente = await db.buscarMovimentacao(req.params.id);
    if (!existente) return res.status(404).json({ erro: 'Movimentação não encontrada' });

    const atualizada = await db.atualizarMovimentacao(req.params.id, movimentacao);
    res.json(atualizada);
});

// DELETE /api/movimentacoes/:id
router.delete('/:id', async (req, res) => {
    const existente = await db.buscarMovimentacao(req.params.id);
    if (!existente) return res.status(404).json({ erro: 'Movimentação não encontrada' });

    await db.excluirMovimentacao(req.params.id);
    res.status(204).end();
});

module.exports = router;
