const TIPOS = ['RECEITA', 'DESPESA'];

const CATEGORIAS = [
    'ALIMENTACAO', 'TRANSPORTE', 'MORADIA',
    'SAUDE', 'EDUCACAO', 'LAZER', 'SALARIO',
    'INVESTIMENTOS', 'OUTROS'
];

const FUSO = 'America/Sao_Paulo';

// "Alimentação" -> "ALIMENTACAO"
function normalizar(valor) {
    if (typeof valor !== 'string') return valor;
    return valor.trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Data de hoje no fuso de Brasília (o Cloud Run roda em UTC).
function hoje() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date());
}

function dataValida(texto) {
    if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
    const [ano, mes, dia] = texto.split('-').map(Number);
    const d = new Date(Date.UTC(ano, mes - 1, dia));
    return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

function converterValor(valor) {
    if (typeof valor === 'string' && /^\d+([.,]\d{1,2})?$/.test(valor.trim())) {
        valor = Number(valor.trim().replace(',', '.'));
    }
    if (typeof valor !== 'number' || !Number.isFinite(valor) || valor <= 0) return null;
    return Math.round(valor * 100) / 100;
}

// Valida os dados de uma movimentação.
// parcial = true: valida apenas os campos enviados (usado no PUT).
// Retorna { erros: [...], movimentacao: {...campos normalizados} }.
function validarMovimentacao(entrada, { parcial = false } = {}) {
    const erros = [];
    const mov = {};

    if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) {
        return { erros: ['O corpo da requisição deve ser um objeto JSON'], movimentacao: mov };
    }

    const informado = campo => entrada[campo] !== undefined && entrada[campo] !== null;

    if (!parcial || informado('descricao')) {
        if (typeof entrada.descricao !== 'string' || !entrada.descricao.trim()) {
            erros.push('descricao é obrigatória e deve ser um texto');
        } else if (entrada.descricao.trim().length > 200) {
            erros.push('descricao deve ter no máximo 200 caracteres');
        } else {
            mov.descricao = entrada.descricao.trim();
        }
    }

    if (!parcial || informado('tipo')) {
        const tipo = normalizar(entrada.tipo);
        if (!TIPOS.includes(tipo)) {
            erros.push(`tipo deve ser um de: ${TIPOS.join(', ')}`);
        } else {
            mov.tipo = tipo;
        }
    }

    if (!parcial || informado('valor')) {
        const valor = converterValor(entrada.valor);
        if (valor === null) {
            erros.push('valor deve ser um número maior que zero');
        } else {
            mov.valor = valor;
        }
    }

    if (!parcial || informado('categoria')) {
        const categoria = normalizar(entrada.categoria);
        if (!CATEGORIAS.includes(categoria)) {
            erros.push(`categoria deve ser uma de: ${CATEGORIAS.join(', ')}`);
        } else {
            mov.categoria = categoria;
        }
    }

    if (informado('data')) {
        if (!dataValida(entrada.data)) {
            erros.push('data deve estar no formato AAAA-MM-DD');
        } else {
            mov.data = entrada.data;
        }
    } else if (!parcial) {
        mov.data = hoje();
    }

    return { erros, movimentacao: mov };
}

// Lê ?mes=12&ano=2026 (ou só ?ano=2026) e devolve o intervalo de datas.
// Retorna { periodo: null } quando nada é informado.
function lerPeriodo(query, { obrigatorio = false } = {}) {
    const { mes, ano } = query;

    if (mes === undefined && ano === undefined) {
        return obrigatorio
            ? { erro: 'Informe os parâmetros mes e ano. Ex.: ?mes=12&ano=2026' }
            : { periodo: null };
    }

    if (!/^\d{4}$/.test(String(ano ?? ''))) {
        return { erro: 'ano deve ter 4 dígitos. Ex.: ?mes=12&ano=2026' };
    }
    const a = Number(ano);

    if (mes === undefined) {
        if (obrigatorio) return { erro: 'Informe o parâmetro mes (1 a 12)' };
        return { periodo: { inicio: `${a}-01-01`, fim: `${a}-12-31`, ano: a } };
    }

    const m = Number(mes);
    if (!/^\d{1,2}$/.test(String(mes)) || m < 1 || m > 12) {
        return { erro: 'mes deve ser um número entre 1 e 12' };
    }

    const mm = String(m).padStart(2, '0');
    const ultimoDia = new Date(Date.UTC(a, m, 0)).getUTCDate();
    return { periodo: { inicio: `${a}-${mm}-01`, fim: `${a}-${mm}-${ultimoDia}`, mes: m, ano: a } };
}

module.exports = { TIPOS, CATEGORIAS, hoje, validarMovimentacao, lerPeriodo };
