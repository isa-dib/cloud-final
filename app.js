require('dotenv').config();

const express = require('express');

const app = express();
app.use(express.json());

app.get('/', (req, res) => {
    res.json({
        mensagem: 'API de Finanças Pessoais rodando no Cloud Run!',
        endpoints: [
            'POST   /api/movimentacoes',
            'GET    /api/movimentacoes',
            'GET    /api/movimentacoes/:id',
            'PUT    /api/movimentacoes/:id',
            'DELETE /api/movimentacoes/:id',
            'GET    /api/financeiro/saldo',
            'GET    /api/financeiro/resumo',
            'GET    /api/financeiro/categorias',
            'POST   /api/ia/classificar',
            'GET    /api/ia/analisar?mes=12&ano=2026',
            'GET    /api/ia/teste'
        ]
    });
});

app.use('/api/movimentacoes', require('./routes/movimentacoes'));
app.use('/api/financeiro', require('./routes/financeiro'));
app.use('/api/ia', require('./routes/ia'));

app.use((req, res) => {
    res.status(404).json({ erro: 'Rota não encontrada' });
});

// O Express 5 encaminha para cá os erros das rotas async.
app.use((erro, req, res, next) => {
    if (erro.type === 'entity.parse.failed') {
        return res.status(400).json({ erro: 'JSON inválido no corpo da requisição' });
    }
    console.error(erro);
    res.status(500).json({ erro: 'Erro interno no servidor' });
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});
