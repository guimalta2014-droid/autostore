const API_URL = "http://localhost:3333";

let state = { token: localStorage.getItem("autostore_token") || null, usuario: JSON.parse(localStorage.getItem("autostore_usuario") || "null") };

function api(path, opts = {}) {
  return fetch(API_URL + path, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(state.token ? { Authorization: "Bearer " + state.token } : {}),
      ...(opts.headers || {}),
    },
  }).then(async (r) => {
    const data = await r.json().catch(() => null);
    if (!r.ok) throw new Error(data?.error ? JSON.stringify(data.error) : "Erro na requisição");
    return data;
  });
}

async function login() {
  const email = document.getElementById("loginEmail").value;
  const senha = document.getElementById("loginSenha").value;
  const errEl = document.getElementById("loginError");
  errEl.textContent = "";
  try {
    const data = await api("/auth/login", { method: "POST", body: JSON.stringify({ email, senha }) });
    state.token = data.token;
    state.usuario = data.usuario;
    localStorage.setItem("autostore_token", data.token);
    localStorage.setItem("autostore_usuario", JSON.stringify(data.usuario));
    showApp();
  } catch (e) {
    errEl.textContent = "Falha no login: " + e.message;
  }
}

function logout() {
  state = { token: null, usuario: null };
  localStorage.removeItem("autostore_token");
  localStorage.removeItem("autostore_usuario");
  document.getElementById("appScreen").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");
}

function showApp() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("appScreen").classList.remove("hidden");
  document.getElementById("userLabel").textContent = `${state.usuario.nome} (${state.usuario.perfil})`;
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });
  switchTab("dashboard");
}

function switchTab(tab) {
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll("main section").forEach((s) => s.classList.add("hidden"));
  document.getElementById("tab-" + tab).classList.remove("hidden");
  if (tab === "dashboard") renderDashboard();
  if (tab === "produtos") renderProdutos();
  if (tab === "fornecedores") renderFornecedores();
  if (tab === "funcionarios") renderFuncionarios();
  if (tab === "vendas") renderVendas();
}

async function renderDashboard() {
  const el = document.getElementById("tab-dashboard");
  el.innerHTML = "Carregando...";
  const [ticket, maisVendidos, baixoEstoque, faturamento] = await Promise.all([
    api("/relatorios/ticket-medio"),
    api("/relatorios/mais-vendidos"),
    api("/produtos/baixo-estoque"),
    api("/relatorios/faturamento-diario"),
  ]);
  const faturamentoTotal = faturamento.reduce((s, f) => s + f.total, 0);
  el.innerHTML = `
    <div class="stat-grid">
      <div class="stat"><div class="value">R$ ${faturamentoTotal.toFixed(2)}</div><div class="label">Faturamento total</div></div>
      <div class="stat"><div class="value">R$ ${ticket.ticketMedio.toFixed(2)}</div><div class="label">Ticket médio</div></div>
      <div class="stat"><div class="value">${ticket.totalVendas}</div><div class="label">Vendas concluídas</div></div>
      <div class="stat"><div class="value">${baixoEstoque.length}</div><div class="label">Produtos c/ estoque baixo</div></div>
    </div>
    <div class="card">
      <h2>Produtos mais vendidos</h2>
      <table>
        <thead><tr><th>Produto</th><th>Quantidade vendida</th></tr></thead>
        <tbody>${maisVendidos.map((p) => `<tr><td>${p.produto}</td><td>${p.quantidade}</td></tr>`).join("") || "<tr><td colspan=2>Sem vendas ainda</td></tr>"}</tbody>
      </table>
    </div>
    <div class="card">
      <h2>Alertas de reposição (RF10)</h2>
      <table>
        <thead><tr><th>Produto</th><th>Estoque atual</th><th>Estoque mínimo</th></tr></thead>
        <tbody>${baixoEstoque.map((p) => `<tr><td>${p.nome}</td><td class="low-stock">${p.estoqueAtual}</td><td>${p.estoqueMinimo}</td></tr>`).join("") || "<tr><td colspan=3>Nenhum alerta</td></tr>"}</tbody>
      </table>
    </div>
  `;
}

async function renderProdutos() {
  const el = document.getElementById("tab-produtos");
  const produtos = await api("/produtos");
  el.innerHTML = `
    <div class="card">
      <h2>Cadastrar produto (RF11)</h2>
      <form class="inline" id="formProduto">
        <input name="nome" placeholder="Nome" required />
        <input name="codigoBarras" placeholder="Código de barras" required />
        <input name="categoria" placeholder="Categoria" />
        <input name="preco" type="number" step="0.01" placeholder="Preço" required />
        <input name="estoqueAtual" type="number" placeholder="Estoque atual" value="0" />
        <input name="estoqueMinimo" type="number" placeholder="Estoque mínimo" value="0" />
        <button class="primary" type="submit">Adicionar</button>
      </form>
    </div>
    <div class="card">
      <h2>Produtos cadastrados</h2>
      <table>
        <thead><tr><th>Nome</th><th>Código</th><th>Categoria</th><th>Preço</th><th>Estoque</th><th></th></tr></thead>
        <tbody>${produtos
          .map(
            (p) => `<tr>
              <td>${p.nome}</td><td>${p.codigoBarras}</td><td>${p.categoria || "-"}</td>
              <td>R$ ${p.preco.toFixed(2)}</td>
              <td class="${p.estoqueAtual <= p.estoqueMinimo ? "low-stock" : ""}">${p.estoqueAtual}</td>
              <td><button onclick="excluirProduto(${p.id})">Excluir</button></td>
            </tr>`
          )
          .join("")}</tbody>
      </table>
    </div>
  `;
  document.getElementById("formProduto").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api("/produtos", {
        method: "POST",
        body: JSON.stringify({
          nome: fd.get("nome"),
          codigoBarras: fd.get("codigoBarras"),
          categoria: fd.get("categoria") || undefined,
          preco: Number(fd.get("preco")),
          estoqueAtual: Number(fd.get("estoqueAtual") || 0),
          estoqueMinimo: Number(fd.get("estoqueMinimo") || 0),
        }),
      });
      renderProdutos();
    } catch (err) {
      alert("Erro: " + err.message);
    }
  };
}

async function excluirProduto(id) {
  if (!confirm("Excluir este produto?")) return;
  await api("/produtos/" + id, { method: "DELETE" });
  renderProdutos();
}

async function renderFornecedores() {
  const el = document.getElementById("tab-fornecedores");
  const fornecedores = await api("/fornecedores");
  el.innerHTML = `
    <div class="card">
      <h2>Cadastrar fornecedor (RF23)</h2>
      <form class="inline" id="formFornecedor">
        <input name="nome" placeholder="Nome / Razão social" required />
        <input name="cnpj" placeholder="CNPJ" />
        <input name="telefone" placeholder="Telefone" />
        <input name="email" placeholder="E-mail" />
        <button class="primary" type="submit">Adicionar</button>
      </form>
    </div>
    <div class="card">
      <h2>Fornecedores</h2>
      <table>
        <thead><tr><th>Nome</th><th>CNPJ</th><th>Telefone</th><th>E-mail</th></tr></thead>
        <tbody>${fornecedores.map((f) => `<tr><td>${f.nome}</td><td>${f.cnpj || "-"}</td><td>${f.telefone || "-"}</td><td>${f.email || "-"}</td></tr>`).join("")}</tbody>
      </table>
    </div>
  `;
  document.getElementById("formFornecedor").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await api("/fornecedores", {
      method: "POST",
      body: JSON.stringify({ nome: fd.get("nome"), cnpj: fd.get("cnpj") || undefined, telefone: fd.get("telefone") || undefined, email: fd.get("email") || undefined }),
    });
    renderFornecedores();
  };
}

async function renderFuncionarios() {
  const el = document.getElementById("tab-funcionarios");
  const funcionarios = await api("/funcionarios");
  el.innerHTML = `
    <div class="card">
      <h2>Cadastrar funcionário (RF24)</h2>
      <form class="inline" id="formFuncionario">
        <input name="nome" placeholder="Nome" required />
        <input name="email" placeholder="E-mail" required />
        <input name="senha" type="password" placeholder="Senha" required />
        <input name="cargo" placeholder="Cargo" required />
        <button class="primary" type="submit">Adicionar</button>
      </form>
    </div>
    <div class="card">
      <h2>Funcionários</h2>
      <table>
        <thead><tr><th>Nome</th><th>E-mail</th><th>Cargo</th><th>Status</th></tr></thead>
        <tbody>${funcionarios
          .map((f) => `<tr><td>${f.usuario.nome}</td><td>${f.usuario.email}</td><td>${f.cargo}</td><td><span class="badge ${f.status === "ativo" ? "ok" : "warn"}">${f.status}</span></td></tr>`)
          .join("")}</tbody>
      </table>
    </div>
  `;
  document.getElementById("formFuncionario").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api("/funcionarios", {
        method: "POST",
        body: JSON.stringify({ nome: fd.get("nome"), email: fd.get("email"), senha: fd.get("senha"), cargo: fd.get("cargo") }),
      });
      renderFuncionarios();
    } catch (err) {
      alert("Erro: " + err.message);
    }
  };
}

async function renderVendas() {
  const el = document.getElementById("tab-vendas");
  const vendas = await api("/vendas");
  el.innerHTML = `
    <div class="card">
      <h2>Vendas recentes</h2>
      <table>
        <thead><tr><th>#</th><th>Data</th><th>Itens</th><th>Total</th><th>Pagamento</th><th>Status</th></tr></thead>
        <tbody>${vendas
          .map(
            (v) => `<tr>
              <td>${v.id}</td>
              <td>${new Date(v.dataVenda).toLocaleString("pt-BR")}</td>
              <td>${v.itens.map((i) => `${i.quantidade}x ${i.produto.nome}`).join(", ")}</td>
              <td>R$ ${v.valorTotal.toFixed(2)}</td>
              <td>${v.pagamentos[0]?.formaPagamento || "-"}</td>
              <td><span class="badge ${v.status === "concluida" ? "ok" : "warn"}">${v.status}</span></td>
            </tr>`
          )
          .join("")}</tbody>
      </table>
    </div>
  `;
}

if (state.token && state.usuario) {
  showApp();
}
