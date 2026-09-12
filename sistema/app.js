const API_URL = "http://localhost:3333";

const NAV = [
  { id: "dashboard", label: "Dashboard", roles: ["administrador"] },
  { id: "pdv", label: "Caixa (PDV)", roles: ["administrador", "operador"] },
  { id: "produtos", label: "Produtos", roles: ["administrador"] },
  { id: "estoque", label: "Estoque", roles: ["administrador", "operador", "repositor"] },
  { id: "fornecedores", label: "Fornecedores", roles: ["administrador"] },
  { id: "funcionarios", label: "Funcionários", roles: ["administrador"] },
  { id: "vendas", label: "Vendas", roles: ["administrador"] },
];

const CARGO_LABEL = {
  administrador: "Administrador",
  operador: "Operador de caixa",
  repositor: "Repositor de estoque",
};

let state = {
  token: localStorage.getItem("sistema_token") || null,
  usuario: JSON.parse(localStorage.getItem("sistema_usuario") || "null"),
  funcionarioId: null,
  view: null,
  carrinho: [],
  formaPagamento: "pix",
  caixaAtual: null,
};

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

function showToast(msg, isError = false) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = isError ? "error" : "";
  el.style.display = "block";
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => (el.style.display = "none"), 2500);
}

// ---------- Auth ----------

async function login() {
  const email = document.getElementById("loginEmail").value;
  const senha = document.getElementById("loginSenha").value;
  const errEl = document.getElementById("loginError");
  errEl.textContent = "";
  try {
    const data = await api("/auth/login", { method: "POST", body: JSON.stringify({ email, senha }) });
    if (data.usuario.perfil === "cliente") {
      errEl.textContent = "Esta área é exclusiva para operadores e administradores. Use o app do cliente.";
      return;
    }
    state.token = data.token;
    state.usuario = data.usuario;
    localStorage.setItem("sistema_token", data.token);
    localStorage.setItem("sistema_usuario", JSON.stringify(data.usuario));
    await afterLogin();
  } catch (e) {
    errEl.textContent = "Falha no login: " + e.message;
  }
}

async function afterLogin() {
  const me = await api("/auth/me");
  state.funcionarioId = me.funcionarioId;
  state.caixaAtual = await api("/caixa/aberto");

  if (state.usuario.perfil === "operador" && !state.caixaAtual) {
    showAbrirCaixaGate();
    return;
  }
  showApp();
}

function showAbrirCaixaGate() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("appScreen").style.display = "none";
  document.getElementById("abrirCaixaScreen").classList.remove("hidden");
}

async function abrirCaixa() {
  const valor = Number(document.getElementById("valorInicial").value || 0);
  const errEl = document.getElementById("errorMsgCaixa");
  errEl.textContent = "";
  try {
    state.caixaAtual = await api("/caixa/abrir", { method: "POST", body: JSON.stringify({ valorInicial: valor }) });
    showApp();
  } catch (e) {
    errEl.textContent = "Erro: " + e.message;
  }
}

function logout() {
  state = { token: null, usuario: null, funcionarioId: null, view: null, carrinho: [], formaPagamento: "pix", caixaAtual: null };
  localStorage.removeItem("sistema_token");
  localStorage.removeItem("sistema_usuario");
  document.getElementById("appScreen").style.display = "none";
  document.getElementById("abrirCaixaScreen").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");
}

// ---------- Shell ----------

function showApp() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("abrirCaixaScreen").classList.add("hidden");
  document.getElementById("appScreen").style.display = "block";
  document.getElementById("userNome").textContent = state.usuario.nome;
  document.getElementById("userCargo").textContent = CARGO_LABEL[state.usuario.perfil] || state.usuario.perfil;
  renderNav();
  const disponiveis = NAV.filter((n) => n.roles.includes(state.usuario.perfil));
  switchView(disponiveis[0].id);
  closeSidebar();
}

// ---------- Sidebar (menu recolhível) ----------

function toggleSidebar() {
  const sidebar = document.getElementById("sidebar");
  if (sidebar.classList.contains("open")) closeSidebar();
  else openSidebar();
}

function openSidebar() {
  document.getElementById("sidebar").classList.add("open");
  document.getElementById("sidebarOverlay").classList.add("visible");
}

function closeSidebar() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarOverlay").classList.remove("visible");
}

function renderNav() {
  const el = document.getElementById("navItems");
  el.innerHTML = NAV.filter((n) => n.roles.includes(state.usuario.perfil))
    .map((n) => `<div class="nav-item" data-view="${n.id}">${n.label}</div>`)
    .join("");
  el.querySelectorAll(".nav-item").forEach((item) => {
    item.onclick = () => {
      switchView(item.dataset.view);
      closeSidebar();
    };
  });
}

const RENDERERS = {
  dashboard: renderDashboard,
  pdv: renderPdv,
  produtos: renderProdutos,
  estoque: renderEstoque,
  fornecedores: renderFornecedores,
  funcionarios: renderFuncionarios,
  vendas: renderVendas,
};

function switchView(view) {
  state.view = view;
  document.querySelectorAll(".nav-item").forEach((el) => el.classList.toggle("active", el.dataset.view === view));
  RENDERERS[view]();
}

// ---------- Dashboard ----------

async function renderDashboard() {
  const el = document.getElementById("content");
  el.innerHTML = "<h1>Dashboard</h1>Carregando...";
  const [ticket, maisVendidos, baixoEstoque, faturamento] = await Promise.all([
    api("/relatorios/ticket-medio"),
    api("/relatorios/mais-vendidos"),
    api("/produtos/baixo-estoque"),
    api("/relatorios/faturamento-diario"),
  ]);
  const faturamentoTotal = faturamento.reduce((s, f) => s + f.total, 0);
  el.innerHTML = `
    <h1>Dashboard</h1>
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

// ---------- PDV ----------

async function renderPdv() {
  const el = document.getElementById("content");
  state.caixaAtual = await api("/caixa/aberto");

  if (!state.caixaAtual) {
    el.innerHTML = `
      <h1>Caixa (PDV)</h1>
      <div class="card" style="max-width:360px;">
        <h2>Abrir caixa</h2>
        <form class="inline" id="formAbrirCaixaInline">
          <input name="valorInicial" type="number" step="0.01" placeholder="Valor inicial (R$)" value="100.00" style="width:100%" />
          <button class="primary" type="submit" style="width:100%">Abrir caixa</button>
        </form>
      </div>
    `;
    document.getElementById("formAbrirCaixaInline").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        state.caixaAtual = await api("/caixa/abrir", { method: "POST", body: JSON.stringify({ valorInicial: Number(fd.get("valorInicial")) }) });
        renderPdv();
      } catch (err) {
        showToast("Erro: " + err.message, true);
      }
    };
    return;
  }

  el.innerHTML = `
    <div class="caixa-info">
      <span>Caixa aberto às <b style="color:var(--text)">${new Date(state.caixaAtual.dataAbertura).toLocaleTimeString("pt-BR")}</b></span>
      <button class="ghost" onclick="fecharCaixa()">Fechar caixa</button>
    </div>
    <div class="pdv-layout">
      <div class="pdv-scan">
        <input id="barcodeInput" placeholder="Escaneie ou digite o código de barras..." autofocus />
        <div class="scan-hint">Leitor USB funciona automaticamente. Ou digite o código e pressione Enter.</div>
        <div class="cart-list">
          <table id="cartTable">
            <thead><tr><th>Produto</th><th>Qtd.</th><th>Preço</th><th>Subtotal</th><th></th></tr></thead>
            <tbody id="cartBody"></tbody>
          </table>
          <div id="emptyCartMsg" class="empty-cart">Nenhum item no carrinho. Escaneie um produto para começar.</div>
        </div>
      </div>
      <div class="summary-panel">
        <h2 style="margin:0 0 12px; font-size:13px; text-transform:uppercase; color:var(--muted);">Resumo da venda</h2>
        <div class="total-box">
          <div class="value" id="totalValue">R$ 0.00</div>
          <div class="label">Total</div>
        </div>
        <h2 style="margin:0 0 12px; font-size:13px; text-transform:uppercase; color:var(--muted);">Forma de pagamento</h2>
        <div class="forma-pagamento" id="formaPagamento">
          <button data-forma="pix" class="selected">Pix</button>
          <button data-forma="cartao_credito">Cartão de Crédito</button>
          <button data-forma="cartao_debito">Cartão de Débito</button>
        </div>
        <button id="finalizarBtn" class="primary" onclick="finalizarVenda()" disabled>Finalizar venda (F2)</button>
      </div>
    </div>
  `;

  document.getElementById("barcodeInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleBarcodeSubmit();
  });
  document.getElementById("formaPagamento").addEventListener("click", (e) => {
    if (e.target.dataset.forma) selecionarFormaPagamento(e.target.dataset.forma);
  });
  document.getElementById("barcodeInput").focus();
  renderCarrinho();
}

function fecharCaixa() {
  if (state.carrinho.length > 0) {
    showToast("Finalize ou limpe a venda em andamento antes de fechar o caixa.", true);
    return;
  }
  document.getElementById("valorFinalInput").value = "";
  document.getElementById("fecharCaixaError").textContent = "";
  document.getElementById("fecharCaixaOverlay").style.display = "flex";
  document.getElementById("valorFinalInput").focus();
}

function cancelarFecharCaixa() {
  document.getElementById("fecharCaixaOverlay").style.display = "none";
}

async function confirmarFecharCaixa() {
  const errEl = document.getElementById("fecharCaixaError");
  const raw = document.getElementById("valorFinalInput").value;
  if (raw === "" || Number.isNaN(Number(raw)) || Number(raw) < 0) {
    errEl.textContent = "Informe um valor final válido (0 ou maior).";
    return;
  }
  const valorFinal = Number(raw);
  try {
    await api(`/caixa/${state.caixaAtual.id}/fechar`, { method: "POST", body: JSON.stringify({ valorFinal }) });
    document.getElementById("fecharCaixaOverlay").style.display = "none";
    state.caixaAtual = null;
    if (state.usuario.perfil === "operador") {
      showAbrirCaixaGate();
    } else {
      renderPdv();
    }
    showToast("Caixa fechado com sucesso.");
  } catch (e) {
    errEl.textContent = "Erro: " + e.message;
  }
}

document.getElementById("valorFinalInput")?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") confirmarFecharCaixa();
});

async function handleBarcodeSubmit() {
  const input = document.getElementById("barcodeInput");
  const codigo = input.value.trim();
  input.value = "";
  if (!codigo) return;
  try {
    const produto = await api(`/produtos/codigo/${encodeURIComponent(codigo)}`);
    addAoCarrinho(produto);
    showToast(`${produto.nome} — R$ ${produto.preco.toFixed(2)}`);
  } catch (e) {
    showToast("Produto não encontrado: " + codigo, true);
  }
}

function addAoCarrinho(produto) {
  const existente = state.carrinho.find((i) => i.produto.id === produto.id);
  const quantidadeDesejada = (existente?.quantidade || 0) + 1;
  if (quantidadeDesejada > produto.estoqueAtual) {
    showToast(`Estoque insuficiente para "${produto.nome}". Disponível: ${produto.estoqueAtual}.`, true);
    return;
  }
  if (existente) existente.quantidade += 1;
  else state.carrinho.push({ produto, quantidade: 1 });
  renderCarrinho();
}

function alterarQuantidade(produtoId, delta) {
  const item = state.carrinho.find((i) => i.produto.id === produtoId);
  if (!item) return;
  if (delta > 0 && item.quantidade + delta > item.produto.estoqueAtual) {
    showToast(`Estoque insuficiente para "${item.produto.nome}". Disponível: ${item.produto.estoqueAtual}.`, true);
    return;
  }
  item.quantidade += delta;
  if (item.quantidade <= 0) state.carrinho = state.carrinho.filter((i) => i.produto.id !== produtoId);
  renderCarrinho();
}

function removerItem(produtoId) {
  state.carrinho = state.carrinho.filter((i) => i.produto.id !== produtoId);
  renderCarrinho();
}

function renderCarrinho() {
  const tbody = document.getElementById("cartBody");
  const emptyMsg = document.getElementById("emptyCartMsg");
  const table = document.getElementById("cartTable");
  if (!tbody) return;

  if (state.carrinho.length === 0) {
    table.style.display = "none";
    emptyMsg.style.display = "block";
  } else {
    table.style.display = "table";
    emptyMsg.style.display = "none";
  }

  tbody.innerHTML = state.carrinho
    .map(
      (item) => `
      <tr>
        <td>${item.produto.nome}</td>
        <td><div class="qty-controls">
          <button class="qty-btn" onclick="alterarQuantidade(${item.produto.id}, -1)">-</button>
          ${item.quantidade}
          <button class="qty-btn" onclick="alterarQuantidade(${item.produto.id}, 1)">+</button>
        </div></td>
        <td>R$ ${item.produto.preco.toFixed(2)}</td>
        <td>R$ ${(item.produto.preco * item.quantidade).toFixed(2)}</td>
        <td><button class="remove-btn" onclick="removerItem(${item.produto.id})">Remover</button></td>
      </tr>`
    )
    .join("");

  const total = state.carrinho.reduce((s, i) => s + i.produto.preco * i.quantidade, 0);
  document.getElementById("totalValue").textContent = "R$ " + total.toFixed(2);
  document.getElementById("finalizarBtn").disabled = state.carrinho.length === 0;
}

function selecionarFormaPagamento(forma) {
  state.formaPagamento = forma;
  document.querySelectorAll("#formaPagamento button").forEach((b) => b.classList.toggle("selected", b.dataset.forma === forma));
}

async function finalizarVenda() {
  if (state.carrinho.length === 0) return;
  const btn = document.getElementById("finalizarBtn");
  btn.disabled = true;
  try {
    const venda = await api("/vendas/checkout", {
      method: "POST",
      body: JSON.stringify({
        itens: state.carrinho.map((i) => ({ produtoId: i.produto.id, quantidade: i.quantidade })),
        formaPagamento: state.formaPagamento,
        funcionarioId: state.funcionarioId,
      }),
    });
    mostrarComprovante(venda);
    state.carrinho = [];
    renderCarrinho();
  } catch (e) {
    showToast("Erro na venda: " + e.message, true);
    btn.disabled = false;
  }
}

function mostrarComprovante(venda) {
  document.getElementById("comprovanteTotal").textContent = "R$ " + venda.valorTotal.toFixed(2);
  document.getElementById("comprovanteForma").textContent = "Pago via " + venda.pagamentos[0].formaPagamento;
  document.getElementById("comprovanteOverlay").style.display = "flex";
}

function fecharComprovante() {
  document.getElementById("comprovanteOverlay").style.display = "none";
  const input = document.getElementById("barcodeInput");
  if (input) input.focus();
}

document.addEventListener("keydown", (e) => {
  if (e.key === "F2" && state.view === "pdv") {
    e.preventDefault();
    finalizarVenda();
  }
});

document.addEventListener("click", (e) => {
  const input = document.getElementById("barcodeInput");
  if (
    state.view === "pdv" &&
    input &&
    document.getElementById("comprovanteOverlay").style.display !== "flex" &&
    !["BUTTON", "INPUT"].includes(e.target.tagName)
  ) {
    input.focus();
  }
});

// ---------- Estoque (visão de consulta, disponível para operador e administrador) ----------

async function renderEstoque() {
  const el = document.getElementById("content");
  const produtos = await api("/produtos");
  const podeReceber = ["repositor", "administrador"].includes(state.usuario.perfil);
  const podeCadastrar = state.usuario.perfil === "repositor"; // administrador já tem a página Produtos completa
  el.innerHTML = `
    <h1>Estoque</h1>
    ${
      podeCadastrar
        ? `<div class="card">
            <h2>Cadastrar novo item no estoque (RF11)</h2>
            <form class="inline" id="formNovoItemEstoque">
              <input name="nome" placeholder="Nome" required />
              <input name="codigoBarras" placeholder="Código de barras" required />
              <input name="categoria" placeholder="Categoria" />
              <input name="preco" type="number" step="0.01" placeholder="Preço" required />
              <input name="estoqueAtual" type="number" placeholder="Quantidade recebida" value="0" />
              <input name="estoqueMinimo" type="number" placeholder="Estoque mínimo" value="0" />
              <button class="primary" type="submit">Adicionar ao estoque</button>
            </form>
          </div>`
        : ""
    }
    <div class="card">
      <h2>Produtos e níveis de estoque</h2>
      <table>
        <thead><tr><th>Nome</th><th>Código</th><th>Categoria</th><th>Estoque atual</th><th>Estoque mínimo</th>${podeReceber ? "<th>Receber mercadoria (RF33)</th>" : ""}</tr></thead>
        <tbody>${produtos
          .map(
            (p) => `<tr>
              <td>${p.nome}</td><td>${p.codigoBarras}</td><td>${p.categoria || "-"}</td>
              <td class="${p.estoqueAtual <= p.estoqueMinimo ? "low-stock" : ""}" id="estoque-${p.id}">${p.estoqueAtual}</td>
              <td>${p.estoqueMinimo}</td>
              ${
                podeReceber
                  ? `<td>
                      <div style="display:flex; gap:6px;">
                        <input type="number" min="1" placeholder="Qtd." id="receber-qtd-${p.id}" style="width:80px;" />
                        <button class="ghost" onclick="receberEstoque(${p.id})">Confirmar entrada</button>
                      </div>
                    </td>`
                  : ""
              }
            </tr>`
          )
          .join("")}</tbody>
      </table>
    </div>
  `;

  if (podeCadastrar) {
    document.getElementById("formNovoItemEstoque").onsubmit = async (e) => {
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
        showToast("Produto adicionado ao estoque.");
        renderEstoque();
      } catch (err) {
        showToast("Erro: " + err.message, true);
      }
    };
  }
}

async function receberEstoque(produtoId) {
  const input = document.getElementById(`receber-qtd-${produtoId}`);
  const quantidade = Number(input.value);
  if (!quantidade || quantidade <= 0) {
    showToast("Informe uma quantidade válida.", true);
    return;
  }
  try {
    const produto = await api(`/produtos/${produtoId}/receber-estoque`, {
      method: "POST",
      body: JSON.stringify({ quantidade }),
    });
    document.getElementById(`estoque-${produtoId}`).textContent = produto.estoqueAtual;
    document.getElementById(`estoque-${produtoId}`).classList.toggle("low-stock", produto.estoqueAtual <= produto.estoqueMinimo);
    input.value = "";
    showToast(`Entrada registrada: +${quantidade} un. de ${produto.nome}`);
  } catch (e) {
    showToast("Erro: " + e.message, true);
  }
}

// ---------- Produtos (admin) ----------

async function renderProdutos() {
  const el = document.getElementById("content");
  const produtos = await api("/produtos");
  el.innerHTML = `
    <h1>Produtos</h1>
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
              <td><button class="ghost" onclick="excluirProduto(${p.id})">Excluir</button></td>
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
      showToast("Erro: " + err.message, true);
    }
  };
}

async function excluirProduto(id) {
  if (!confirm("Excluir este produto?")) return;
  await api("/produtos/" + id, { method: "DELETE" });
  renderProdutos();
}

// ---------- Fornecedores (admin) ----------

async function renderFornecedores() {
  const el = document.getElementById("content");
  const fornecedores = await api("/fornecedores");
  el.innerHTML = `
    <h1>Fornecedores</h1>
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

// ---------- Funcionários (admin) ----------

async function renderFuncionarios() {
  const el = document.getElementById("content");
  const funcionarios = await api("/funcionarios");
  el.innerHTML = `
    <h1>Funcionários</h1>
    <div class="card">
      <h2>Cadastrar funcionário (RF24)</h2>
      <form class="inline" id="formFuncionario">
        <input name="nome" placeholder="Nome" required />
        <input name="email" placeholder="E-mail" required />
        <input name="senha" type="password" placeholder="Senha" required />
        <input name="cargo" placeholder="Cargo (ex: Operador de Caixa)" required />
        <select name="perfil" required>
          <option value="operador">Acesso: Operador de caixa</option>
          <option value="repositor">Acesso: Repositor de estoque</option>
        </select>
        <button class="primary" type="submit">Adicionar</button>
      </form>
    </div>
    <div class="card">
      <h2>Funcionários</h2>
      <table>
        <thead><tr><th>Nome</th><th>E-mail</th><th>Cargo</th><th>Acesso</th><th>Status</th></tr></thead>
        <tbody>${funcionarios
          .map(
            (f) => `<tr><td>${f.usuario.nome}</td><td>${f.usuario.email}</td><td>${f.cargo}</td><td>${CARGO_LABEL[f.usuario.perfil] || f.usuario.perfil}</td><td><span class="badge ${f.status === "ativo" ? "ok" : "warn"}">${f.status}</span></td></tr>`
          )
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
        body: JSON.stringify({
          nome: fd.get("nome"),
          email: fd.get("email"),
          senha: fd.get("senha"),
          cargo: fd.get("cargo"),
          perfil: fd.get("perfil"),
        }),
      });
      renderFuncionarios();
    } catch (err) {
      showToast("Erro: " + err.message, true);
    }
  };
}

// ---------- Vendas (admin) ----------

async function renderVendas() {
  const el = document.getElementById("content");
  const vendas = await api("/vendas");
  el.innerHTML = `
    <h1>Vendas</h1>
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

// ---------- Boot ----------

document.getElementById("loginSenha").addEventListener("keydown", (e) => {
  if (e.key === "Enter") login();
});

if (state.token && state.usuario) {
  afterLogin().catch(() => logout());
}
