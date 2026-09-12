const API_URL = "http://localhost:3333";

let state = {
  token: localStorage.getItem("pdv_token") || null,
  usuario: JSON.parse(localStorage.getItem("pdv_usuario") || "null"),
  funcionarioId: null,
  caixa: null,
  carrinho: [], // { produto, quantidade }
  formaPagamento: "pix",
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

async function login() {
  const email = document.getElementById("loginEmail").value;
  const senha = document.getElementById("loginSenha").value;
  const errEl = document.getElementById("errorMsg");
  errEl.textContent = "";
  try {
    const data = await api("/auth/login", { method: "POST", body: JSON.stringify({ email, senha }) });
    if (data.usuario.perfil === "cliente") {
      errEl.textContent = "Esta tela é exclusiva para operadores e administradores.";
      return;
    }
    state.token = data.token;
    state.usuario = data.usuario;
    localStorage.setItem("pdv_token", data.token);
    localStorage.setItem("pdv_usuario", JSON.stringify(data.usuario));
    await afterLogin();
  } catch (e) {
    errEl.textContent = "Falha no login: " + e.message;
  }
}

async function afterLogin() {
  const me = await api("/auth/me");
  state.funcionarioId = me.funcionarioId;
  const caixaAberto = await api("/caixa/aberto");
  if (caixaAberto) {
    state.caixa = caixaAberto;
    showPdv();
  } else {
    showAbrirCaixa();
  }
}

function showAbrirCaixa() {
  document.getElementById("loginScreen").style.display = "none";
  document.getElementById("pdvScreen").style.display = "none";
  document.getElementById("abrirCaixaScreen").style.display = "flex";
}

async function abrirCaixa() {
  const valor = Number(document.getElementById("valorInicial").value || 0);
  const errEl = document.getElementById("errorMsgCaixa");
  errEl.textContent = "";
  try {
    const caixa = await api("/caixa/abrir", { method: "POST", body: JSON.stringify({ valorInicial: valor }) });
    state.caixa = caixa;
    showPdv();
  } catch (e) {
    errEl.textContent = "Erro: " + e.message;
  }
}

function showPdv() {
  document.getElementById("loginScreen").style.display = "none";
  document.getElementById("abrirCaixaScreen").style.display = "none";
  document.getElementById("pdvScreen").style.display = "flex";
  document.getElementById("operadorNome").textContent = state.usuario.nome;
  document.getElementById("horaAbertura").textContent = new Date(state.caixa.dataAbertura).toLocaleTimeString("pt-BR");
  document.getElementById("barcodeInput").focus();
  renderCarrinho();
}

async function fecharCaixa() {
  if (state.carrinho.length > 0) {
    alert("Finalize ou limpe a venda em andamento antes de fechar o caixa.");
    return;
  }
  const valorFinalStr = prompt("Valor final em caixa (conferência):", "");
  if (valorFinalStr === null) return;
  const valorFinal = Number(valorFinalStr || 0);
  try {
    await api(`/caixa/${state.caixa.id}/fechar`, { method: "POST", body: JSON.stringify({ valorFinal }) });
    state.caixa = null;
    showAbrirCaixa();
  } catch (e) {
    showToast("Erro ao fechar caixa: " + e.message, true);
  }
}

function logout() {
  state.token = null;
  state.usuario = null;
  state.carrinho = [];
  localStorage.removeItem("pdv_token");
  localStorage.removeItem("pdv_usuario");
  document.getElementById("pdvScreen").style.display = "none";
  document.getElementById("abrirCaixaScreen").style.display = "none";
  document.getElementById("loginScreen").style.display = "flex";
}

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
  if (existente) {
    existente.quantidade += 1;
  } else {
    state.carrinho.push({ produto, quantidade: 1 });
  }
  renderCarrinho();
}

function alterarQuantidade(produtoId, delta) {
  const item = state.carrinho.find((i) => i.produto.id === produtoId);
  if (!item) return;
  item.quantidade += delta;
  if (item.quantidade <= 0) {
    state.carrinho = state.carrinho.filter((i) => i.produto.id !== produtoId);
  }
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
        <td>
          <div class="qty-controls">
            <button class="qty-btn" onclick="alterarQuantidade(${item.produto.id}, -1)">-</button>
            ${item.quantidade}
            <button class="qty-btn" onclick="alterarQuantidade(${item.produto.id}, 1)">+</button>
          </div>
        </td>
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
  document.querySelectorAll("#formaPagamento button").forEach((b) => {
    b.classList.toggle("selected", b.dataset.forma === forma);
  });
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
  document.getElementById("barcodeInput").focus();
}

document.getElementById("barcodeInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleBarcodeSubmit();
});

document.getElementById("formaPagamento").addEventListener("click", (e) => {
  if (e.target.dataset.forma) selecionarFormaPagamento(e.target.dataset.forma);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "F2" && document.getElementById("pdvScreen").style.display !== "none") {
    e.preventDefault();
    finalizarVenda();
  }
});

document.addEventListener("click", (e) => {
  // Mantém o foco no campo de leitura sempre que o operador clicar fora de um controle interativo.
  if (
    document.getElementById("pdvScreen").style.display !== "none" &&
    document.getElementById("comprovanteOverlay").style.display !== "flex" &&
    !["BUTTON", "INPUT"].includes(e.target.tagName)
  ) {
    document.getElementById("barcodeInput").focus();
  }
});

document.getElementById("loginSenha").addEventListener("keydown", (e) => {
  if (e.key === "Enter") login();
});

if (state.token && state.usuario) {
  afterLogin().catch(() => logout());
}
