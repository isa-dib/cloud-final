const { GoogleGenAI } = require('@google/genai');

// O cliente é criado na primeira chamada: assim a API sobe (e o CRUD funciona)
// mesmo que a chave ainda não tenha sido configurada.
let ai;

function cliente() {
    if (!process.env.GEMINI_API_KEY) {
        throw new Error('Variável de ambiente GEMINI_API_KEY não configurada');
    }
    if (!ai) {
        ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    }
    return ai;
}

async function gerarConteudo(prompt, config) {

    const response = await cliente().models.generateContent({
        model: process.env.GEMINI_MODEL,
        contents: prompt,
        config
    });

    return response.text;
}

// Pede ao Gemini uma resposta em JSON e converte para objeto.
async function gerarJSON(prompt) {
    const texto = await gerarConteudo(prompt, {
        responseMimeType: 'application/json',
        temperature: 0.2
    });
    return extrairJSON(texto);
}

// Remove eventuais blocos ```json ... ``` e faz o parse do primeiro objeto encontrado.
function extrairJSON(texto) {
    if (typeof texto !== 'string') {
        throw new Error('Resposta vazia do Gemini');
    }
    const semMarkdown = texto.replace(/```(?:json)?/gi, '').trim();
    const inicio = semMarkdown.indexOf('{');
    const fim = semMarkdown.lastIndexOf('}');
    if (inicio === -1 || fim <= inicio) {
        throw new Error('O Gemini não retornou um JSON');
    }
    return JSON.parse(semMarkdown.slice(inicio, fim + 1));
}

module.exports = { gerarConteudo, gerarJSON, extrairJSON };
