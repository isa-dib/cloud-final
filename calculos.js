// Todos os cálculos financeiros são feitos aqui, no backend.
// Os valores são somados em centavos (inteiros) para evitar erros de ponto flutuante.

const centavos = valor => Math.round(Number(valor) * 100);
const reais = c => c / 100;

function resumir(movimentacoes) {
    let receitas = 0;
    let despesas = 0;
    let qtdReceitas = 0;
    let qtdDespesas = 0;

    for (const m of movimentacoes) {
        if (m.tipo === 'RECEITA') {
            receitas += centavos(m.valor);
            qtdReceitas++;
        } else if (m.tipo === 'DESPESA') {
            despesas += centavos(m.valor);
            qtdDespesas++;
        }
    }

    return {
        totalReceitas: reais(receitas),
        totalDespesas: reais(despesas),
        saldo: reais(receitas - despesas),
        quantidadeReceitas: qtdReceitas,
        quantidadeDespesas: qtdDespesas
    };
}

function despesasPorCategoria(movimentacoes) {
    const grupos = {};
    let total = 0;

    for (const m of movimentacoes) {
        if (m.tipo !== 'DESPESA') continue;
        const c = centavos(m.valor);
        grupos[m.categoria] ??= { total: 0, quantidade: 0 };
        grupos[m.categoria].total += c;
        grupos[m.categoria].quantidade++;
        total += c;
    }

    return Object.entries(grupos)
        .map(([categoria, g]) => ({
            categoria,
            total: reais(g.total),
            quantidade: g.quantidade,
            percentual: total ? Math.round((g.total / total) * 10000) / 100 : 0
        }))
        .sort((a, b) => b.total - a.total);
}

function maioresDespesas(movimentacoes, limite = 5) {
    return movimentacoes
        .filter(m => m.tipo === 'DESPESA')
        .sort((a, b) => b.valor - a.valor)
        .slice(0, limite)
        .map(({ descricao, valor, categoria, data }) => ({ descricao, valor, categoria, data }));
}

module.exports = { resumir, despesasPorCategoria, maioresDespesas };
