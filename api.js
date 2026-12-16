// Comunicação com o servidor da secretária (n8n)
const BASE = "https://n8n.automatikai.cloud/webhook/";
const $ = id => document.getElementById(id);
const esc = t => { const d = document.createElement("div"); d.textContent = String(t ?? ""); return d.innerHTML; };
const reais = n => n == null || n === "" ? "a combinar" : Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function pegarToken() { try { return localStorage.getItem("sec_token") || sessionStorage.getItem("sec_token") || ""; } catch (e) { return ""; } }
function guardarToken(t, lembrar) {
  try { localStorage.removeItem("sec_token"); sessionStorage.removeItem("sec_token"); (lembrar ? localStorage : sessionStorage).setItem("sec_token", t); } catch (e) {}
}
function apagarToken() { try { localStorage.removeItem("sec_token"); sessionStorage.removeItem("sec_token"); } catch (e) {} }

async function postar(caminho, corpo) {
  let r;
  try {
    r = await fetch(BASE + caminho, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  } catch (e) { throw new Error("Sem conexão com o servidor. Confira a internet e tente de novo."); }
  let d = null; try { d = await r.json(); } catch (e) {}
  return { status: r.status, d: d || {} };
}

// Chama uma ação do painel. Erro de sessão manda para o login.
let CLINICA_ADMIN = "";
async function api(acao, dados) {
  const corpo = { token: pegarToken(), acao, dados: Object.assign({}, dados || {}) };
  if (CLINICA_ADMIN) corpo.dados.clinica_id = CLINICA_ADMIN;
  const { status, d } = await postar("sec-api", corpo);
  if (status === 401 || d.erro === "sessao") { apagarToken(); location.replace("entrar.html"); throw new Error("Sessão expirada."); }
  if (d.erro || status >= 400 || d.ok !== true) throw new Error(d.msg || (typeof d.erro === "string" && d.erro.length > 12 ? d.erro : "Não foi possível concluir. Tente de novo."));
  return d;
}

function mostrar(el, texto, tipo) { el.textContent = texto || ""; el.className = "msg" + (tipo ? " " + tipo : ""); }
