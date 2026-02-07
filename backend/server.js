require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3000;

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

function safeExtractText(resposta) {

    try {   
        if (!resposta) return '';
        if (resposta.response) {
            const r = resposta.response;
            if (typeof r.text === 'function') return r.text();
            if (typeof r.text === 'string') return r.text;
        }
        if (typeof resposta.text === 'function') return resposta.text();
        if (typeof resposta.output === 'string') return resposta.output;
        if (Array.isArray(resposta.candidates) && resposta.candidates.length > 0) {
            const c = resposta.candidates[0];
            if (c && (c.content || c.text)) return c.content || c.text;
        }
        return JSON.stringify(resposta);
    } catch (e) {
        return JSON.stringify(resposta);
    }
}

app.post("/api/preco", async (req, res) => {
    try {
        const { produto } = req.body;

        const prompt = `
Você é uma IA que responde APENAS JSON válido.
Sem explicações, sem texto fora do JSON.

Calcule valores aproximados de:
- preço médio
- frete médio
- taxa média
- total

Para o produto: ${produto}

Formato obrigatório:
{
  "precoMedio": número,
  "freteMedio": número,
  "taxaMedia": número,
  "total": número
}
`;

        const resposta = await model.generateContent(prompt);


        let texto = safeExtractText(resposta);
        if (texto instanceof Promise) texto = await texto;

        texto = texto.replace(/```\s*json\s*/i, '');
        texto = texto.replace(/```/g, '');
        texto = texto.trim();


        let json;
        try {
            json = JSON.parse(texto);
        } catch (parseErro) {
            console.error('Erro ao parsear JSON da IA:', parseErro);
            return res.status(502).json({ erro: 'IA retornou JSON inválido', raw: texto });
        }

        res.json(json);

    } catch (erro) {
        console.error("Erro na rota /api/preco:", erro);
            if (erro && erro.stack) console.error(erro.stack);
        res.status(500).json({ erro: "Erro ao consultar IA" });
    }
});


app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
});
