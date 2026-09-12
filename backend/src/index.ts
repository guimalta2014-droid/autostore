import "dotenv/config";
import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth";
import { produtosRouter } from "./routes/produtos";
import { vendasRouter } from "./routes/vendas";
import { caixaRouter } from "./routes/caixa";
import { fornecedoresRouter } from "./routes/fornecedores";
import { funcionariosRouter } from "./routes/funcionarios";
import { promocoesRouter } from "./routes/promocoes";
import { relatoriosRouter } from "./routes/relatorios";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (_req, res) => res.json({ status: "ok", service: "AutoStore API" }));

app.use("/auth", authRouter);
app.use("/produtos", produtosRouter);
app.use("/vendas", vendasRouter);
app.use("/caixa", caixaRouter);
app.use("/fornecedores", fornecedoresRouter);
app.use("/funcionarios", funcionariosRouter);
app.use("/promocoes", promocoesRouter);
app.use("/relatorios", relatoriosRouter);

const PORT = process.env.PORT || 3333;
app.listen(PORT, () => console.log(`AutoStore API rodando em http://localhost:${PORT}`));
