// Lista os modelos Gemini disponíveis para a sua chave (para escolher o GEMINI_MODEL).
// Uso: npm run modelos
require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

async function main() {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const pager = await ai.models.list();
    for await (const modelo of pager) {
        if (modelo.supportedActions?.includes('generateContent')) {
            console.log(modelo.name.replace('models/', ''));
        }
    }
}

main().catch(erro => {
    console.error('Erro:', erro.message);
    process.exit(1);
});
