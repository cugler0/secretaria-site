// Visual novo do painel (todos os ramos). Camada por cima: usa as funções e a API que já existem e não muda nenhuma regra.
// O visual antigo continua no código para emergência: localStorage sec_visual = "antigo". Quem está nele vê o botão "Usar visual novo".
const VN = { cab: "", sv: [], pq: 0, ini: null, cx: null, rec: [] };
VN.quer = () => { try { return localStorage.getItem("sec_visual") !== "antigo"; } catch (e) { return true; } };
VN.serve = () => !!D && ["barbearia", "salao", "clinica", "petshop", "veterinaria"].includes(tipo());
VN.on = () => document.documentElement.dataset.visual === "novo";
VN.trocar = v => { try { localStorage.setItem("sec_visual", v); } catch (e) {} location.reload(); };

const VN_GRUPOS = [["", ["inicio", "agenda", "frete", "clientes"]], ["Atendimento", ["inter", "receitas"]], ["Dinheiro", ["vendas", "caixa", "comissao", "nota", "resumo"]], ["Cadastros", ["servicos", "estoque", "pacotes", "clube", "equipe", "retorno"]], ["Ajustes", ["negocio", "secretaria", "acessos", "convites", "demo"]]];
const VN_TIT = { inicio: "Início", frete: "Leva e traz", inter: "Internação", receitas: "Receitas", agenda: "Agenda", clientes: "Clientes", vendas: "Vendas", estoque: "Estoque", retorno: "Retorno", resumo: "Resumo do mês", caixa: "Caixa", comissao: "Comissões", nota: "Nota fiscal", servicos: "Serviços", pacotes: "Pacotes", clube: "Clube de assinatura", equipe: "Equipe e horários", negocio: "Negócio", secretaria: "Secretária digital", acessos: "Acessos", convites: "Convites", demo: "Demonstração" };
// Cores dos barbeiros: ordem conferida para quem tem daltonismo no fundo escuro
const VN_CORES = ["#4f8fe8", "#1fa37a", "#9a72dd", "#c98a1b", "#cf5c96", "#8a9430", "#2b9db3", "#d9654f"];
const vnEl = (tag, attrs, html) => { const e = document.createElement(tag); for (const k in attrs || {}) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; };
const vnAba = () => (document.querySelector('nav.abas [aria-selected="true"]') || { dataset: {} }).dataset.aba || "";
const vnNome = e => e.titulo.replace("[CONFIRMADO]", "").trim().split(" - ").slice(-1)[0];

// ---------- Montagem (uma vez só) ----------
function vnMontar() {
  if (VN.pronto) return; VN.pronto = true;
  PAL.splice(0, PAL.length, ...VN_CORES.map(c => ["#2a2f36", c]));
  const nav = document.querySelector("nav.abas"), ini = vnEl("button", { role: "tab", "data-aba": "inicio", id: "aba-inicio", class: "esconde" }, "Início"); ini.onclick = () => abrirAba("inicio"); nav.prepend(ini);
  for (const [g, l] of VN_GRUPOS) { if (g) nav.append(vnEl("div", { class: "vn-g", "data-g": l.join() }, g)); for (const a of l) { const b = nav.querySelector('[data-aba="' + a + '"]'); if (b) nav.append(b); } }
  nav.addEventListener("click", ev => { if (ev.target.closest("button")) vnMenu(false); });
  document.querySelector("header").append(vnEl("div", { id: "vn-pe" }, '<button type="button" id="vn-sair">Sair</button><button type="button" id="vn-tema"></button>'));
  $("vn-sair").onclick = () => $("sair").click(); $("vn-tema").onclick = () => vnTema(document.documentElement.dataset.tema === "claro" ? "escuro" : "claro"); vnTema();
  const main = document.querySelector("main");
  main.prepend(vnEl("div", { id: "vn-cab" }, '<h1 id="vn-h"></h1><button type="button" class="sec" id="vn-link">Copiar link de agendamento</button><button type="button" class="sec vn-so-pc" id="vn-venda">Nova venda</button><button type="button" class="vn-so-pc" id="vn-novo">Novo agendamento</button>'));
  $("vn-venda").onclick = () => abrirAba("vendas"); $("vn-link").onclick = vnLink; $("vn-novo").onclick = () => $("ag-novo").click();
  main.append(vnEl("section", { id: "s-inicio", class: "esconde" }, '<div id="vn-esp"></div><div id="vn-ini"></div>')); $("vn-ini").addEventListener("click", acaoEvento);
  document.body.append(vnEl("nav", { id: "vn-barra", "aria-label": "Atalhos" }, '<button type="button" data-ic="inicio" data-vb="inicio">Início</button><button type="button" data-ic="agenda" data-vb="agenda">Agenda</button><button type="button" data-ic="novo" data-vb="novo" class="vn-mais1">Agendar</button><button type="button" data-ic="vendas" data-vb="vendas">Venda</button><button type="button" data-ic="mais" data-vb="mais" aria-expanded="false">Mais</button>'));
  $("vn-barra").onclick = ev => { const b = ev.target.closest("[data-vb]"); if (!b) return; const k = b.dataset.vb; if (k === "mais") return vnMenu(!document.documentElement.classList.contains("vn-menu")); vnMenu(false); if (k === "novo") return $("ag-novo").click(); abrirAba(k); scrollTo(0, 0); };
  addEventListener("keydown", ev => { if (ev.key === "Escape") vnMenu(false); }); addEventListener("resize", () => { if (innerWidth > 999) vnMenu(false); });
  // Agenda: barbeiros em botões e resumo do dia; lista de espera e bloqueio lado a lado
  const lista = $("ag-lista"); lista.before(vnEl("div", { id: "vn-ag" }, '<div class="vn-ps" id="vn-ps" role="group" aria-label="Filtrar por profissional"></div><div class="vn-rs" id="vn-rs" aria-live="polite"></div>'));
  $("vn-ps").onclick = ev => { const b = ev.target.closest("[data-p]"); if (!b) return; $("ag-prof").value = b.dataset.p; $("ag-prof").dispatchEvent(new Event("change")); };
  const duas = vnEl("div", { class: "vn-duas" }); $("le-box").before(duas); duas.append($("le-box"), $("bl-btn").closest(".cartao"));
  lista.addEventListener("pointermove", vnLivreMove); lista.addEventListener("pointerleave", () => vnLivreSai()); lista.addEventListener("click", vnLivreClique);
  vnMontarVenda(); vnMontarClientes(); vnAvisos();
}
// Tema claro ou escuro: fica guardado no aparelho. Sem escolha, escuro.
function vnTema(t) { if (t) try { localStorage.setItem("sec_tema", t); } catch (e) {} else try { t = localStorage.getItem("sec_tema"); } catch (e) {} const h = document.documentElement.dataset; if (t === "claro") h.tema = "claro"; else delete h.tema; $("vn-tema").textContent = t === "claro" ? "Tema escuro" : "Tema claro"; }
// O que muda de um ramo para outro. Clínica não vende produto: o atalho vira a lista de pacientes.
function vnRamo() { const b = $("vn-barra").children[3], v = vendeProduto(); b.dataset.vb = b.dataset.ic = v ? "vendas" : "clientes"; b.textContent = v ? "Venda" : $("aba-clientes").textContent; }
function vnMenu(abrir) { document.documentElement.classList.toggle("vn-menu", abrir); const b = document.querySelector('[data-vb="mais"]'); if (b) { b.setAttribute("aria-expanded", abrir); vnMarcar(); } }
function vnMarcar() { const a = vnAba(), m = document.documentElement.classList.contains("vn-menu"); document.querySelectorAll("#vn-barra [data-vb]").forEach(b => b.setAttribute("aria-current", m ? b.dataset.vb === "mais" : b.dataset.vb === a || (b.dataset.vb === "mais" && !["inicio", "agenda", vendeProduto() ? "vendas" : "clientes"].includes(a)))); }
// Avisos: some sozinho quando deu certo; erro fica até tocar.
function vnAvisos() {
  const m = $("msg-geral"); let t = 0; m.addEventListener("click", () => { m.textContent = ""; });
  new MutationObserver(() => { clearTimeout(t); if (m.textContent && !m.classList.contains("erro")) t = setTimeout(() => { m.textContent = ""; }, 7000); }).observe(m, { childList: true, attributes: true, attributeFilter: ["class"] });
}
function vnGrupos() { document.querySelectorAll("nav.abas .vn-g").forEach(g => g.classList.toggle("esconde", !g.dataset.g.split(",").some(a => { const b = document.querySelector('nav.abas [data-aba="' + a + '"]'); return b && !b.classList.contains("esconde"); }))); }

// ---------- Encaixe no que já existe ----------
const vnCarregar = carregar;
carregar = async function () {
  await vnCarregar(); const usar = VN.serve() && VN.quer(); try { sessionStorage.setItem("sec_vn", usar ? "1" : ""); sessionStorage.setItem("sec_vn_ramo", usar ? tipo() : ""); } catch (e) {}
  if (!usar && VN.pronto) { if (D) location.reload(); return; } // trocou para um negócio de outro ramo
  if (!usar) { delete document.documentElement.dataset.visual; if (VN.serve()) vnConvite(); return; }
  document.documentElement.dataset.visual = "novo"; document.documentElement.dataset.ramo = tipo(); vnMontar(); vnRamo(); $("aba-inicio").classList.toggle("esconde", !DONO); document.querySelector('[data-vb="inicio"]').classList.toggle("esconde", !DONO); document.querySelector("#vn-barra").style.gridTemplateColumns = "repeat(" + (DONO ? 5 : 4) + ",1fr)";
  if (!VN.modo) { VN.modo = 1; let g = null; try { g = localStorage.getItem("ag_modo"); } catch (e) {} if (!g && D.profissionais.filter(p => p.ativo && p.tem_agenda).length > 1) AG.modo = "dia"; } // com mais de um barbeiro, o dia lado a lado é o que dá para ler
  VN.ini = null; VN.cx = null; VN.sv = []; vnGrupos(); vnChips(); vnCatalogo(); desenharEquipe();
};
// Quem está no visual antigo tem como voltar para o novo
function vnConvite() { if ($("vn-novo-v")) return; const b = vnEl("button", { type: "button", class: "sec peq", id: "vn-novo-v" }, "Usar visual novo"); b.onclick = () => VN.trocar("novo"); $("sair").before(b); }
const vnAbrir = abrirAba;
abrirAba = function (nome) {
  if (nome === "inicio" && !(VN.on() && DONO)) nome = "agenda"; vnAbrir(nome); if (!VN.on()) return;
  const a = vnAba(); vnTitulo(a); vnMarcar(); if (a === "inicio") { vnInicio(); vnEsperando(); if (typeof carregarAtender === "function") carregarAtender(); } if (a === "vendas") { vnCatalogo(); vnReceber(); }
};
// Link para o cliente marcar sozinho: o mesmo da aba Negócio
async function vnLink() {
  const b = $("vn-link"), m = $("msg-geral"); if (b.disabled) return; b.disabled = true; let url = "";
  const ler = api("link_ler").then(r => { if (!r.ativo) throw new Error("O link de agendamento está desligado. Para ligar, abra Negócio, no primeiro quadro."); return url = location.origin + "/agendar.html?n=" + encodeURIComponent(r.slug); });
  try {
    // no iPhone a cópia só vale se começar no toque, por isso o endereço entra como promessa
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) { const t = ler.then(u => new Blob([u], { type: "text/plain" })); t.catch(() => {}); try { await navigator.clipboard.write([new ClipboardItem({ "text/plain": t })]); } catch (e) { await ler; await navigator.clipboard.writeText(url); } }
    else { await ler; await navigator.clipboard.writeText(url); }
    mostrar(m, "Link copiado. É só colar na conversa com o cliente.", "ok");
  } catch (e) { mostrar(m, url ? "Não deu para copiar sozinho. O link é: " + url : e.message, "erro"); }
  b.disabled = false;
}
function vnTitulo(a) { $("vn-link").classList.toggle("esconde", !DONO || !["inicio", "agenda"].includes(a)); $("vn-h").innerHTML = esc((a === "clientes" ? $("aba-clientes").textContent : VN_TIT[a]) || "") + (a === "inicio" ? "<small>" + esc((t => t.charAt(0).toUpperCase() + t.slice(1))(new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }))) + "</small>" : ""); $("vn-venda").classList.toggle("esconde", a === "vendas" || !vendeProduto()); }

// Cliente esperando a equipe: aparece também no Início e na barra do celular
function vnEsperando() {
  const e = typeof AT === "undefined" ? [] : AT.l.filter(x => x.espera), n = e.length, b = document.querySelector('[data-vb="agenda"]'); if (b) b.innerHTML = "Agenda" + (n ? '<span class="at-num">' + n + "</span>" : "");
  $("vn-esp").innerHTML = n ? '<div class="vn-pend"><span><strong>' + esc(e[0].nome || telBonito(e[0].tel)) + "</strong>" + (n > 1 ? " e mais " + (n - 1) + (n > 2 ? " clientes estão" : " cliente estão") : " está") + ' esperando a equipe no WhatsApp.</span><button type="button" class="peq" data-vi="esperando">Ver conversa</button></div>' : "";
}
if (typeof desenharAtender === "function") { const vnDesAt = desenharAtender; desenharAtender = function () { vnDesAt(); if (VN.on() && VN.pronto) vnEsperando(); }; }

// ---------- Agenda ----------
// Situação de cada horário, só com o que o sistema sabe de verdade
function vnSit(e) {
  if (e.bloqueio) return ["", ""]; if (e.presenca === "faltou") return ["faltou", "Faltou"]; if (e.presenca === "veio") return ["veio", "Veio"];
  const c = chegadaDe(e); if (c) return c.i ? ["atendendo", chegadaTxt(c)] : ["esperando", chegadaTxt(c)];
  const g = new Date(), i = new Date(e.inicio), f = new Date(e.fim || e.inicio); if (e.dia_todo) return ["", ""];
  return g >= i && g < f ? ["agora", "Agora"] : g >= f ? ["passou", "Terminou"] : e.confirmado ? ["confirmado", "Confirmado"] : ["marcado", "Marcado"];
}
const VN_LEG = [["var(--st-marcado)", "Marcado"], ["var(--st-confirmado)", "Confirmado"], ["var(--st-marcado)", "Agora, sem marcar", 1], ["var(--st-esperando)", "Esperando"], ["var(--st-atendendo)", "Em atendimento"], ["var(--st-veio)", "Veio"], ["var(--st-faltou)", "Faltou"], ["var(--st-passou)", "Terminou, sem marcar"]];
function vnChips() {
  const ps = D.profissionais.filter(p => p.ativo && p.tem_agenda), s = $("ag-prof").value; $("vn-ps").classList.toggle("esconde", ps.length < 2);
  $("vn-ps").innerHTML = '<button type="button" class="vn-p" data-p="" aria-pressed="' + !s + '">Todos</button>' + ps.map(p => '<button type="button" class="vn-p" data-p="' + p.id + '" aria-pressed="' + (String(p.id) === s) + '" style="--cor:' + corProf(p.id)[1] + '"><i></i>' + esc(p.nome) + '</button>').join("");
}
// Colunas da tela na ordem em que foram desenhadas: dia e profissional de cada uma
function vnColunas() { const p = periodoAgenda(), s = $("ag-prof").value; if (AG.modo === "semana") return Array.from({ length: 7 }, (_, i) => ({ dia: somaDias(p.de, i), prof: s })); return AG.profs && AG.profs.length > 1 ? AG.profs.map(x => ({ dia: AG.ref, prof: String(x.id) })) : [{ dia: AG.ref, prof: s || String(((AG.profs || [])[0] || {}).id || "") }]; }
const vnTurnos = (pid, dia) => { const ds = DIAS_RH[dataDe(dia).getDay()][1].replace("sábado", "sabado"), ps = D.profissionais.filter(p => p.ativo && p.tem_agenda && (!pid || String(p.id) === String(pid))); return ps.filter(p => !folgaNoDia(p, dia)).flatMap(p => (p.horarios || []).filter(h => h.dia === ds).map(h => [minHM(h.inicio), minHM(h.fim)])); };
function vnPX() { return VN.on() ? 84 : 52; }
const vnDesenhar = desenharAgenda;
desenharAgenda = function () {
  const antes = $("ag-lista").querySelector(".grade-wrap"); if (antes) VN.st = antes.scrollTop; vnDesenhar(); if (!VN.on()) return; const L = $("ag-lista"); vnChips();
  L.querySelectorAll(".bloco[data-ev]").forEach(b => { const e = AG.evs[Number(b.dataset.ev)], [k, t] = e ? vnSit(e) : ["", ""]; if (!k) return; b.dataset.st = k; const fino = b.offsetWidth < 74; b.classList.toggle("vn-fino", fino); b.classList.toggle("vn-curto", b.offsetHeight < 46); b.classList.toggle("vn-baixo", b.offsetHeight < 26); b.title = hm(e.inicio) + " às " + hm(e.fim) + ", " + curto(e) + (servicosCurto(e) ? ", " + servicosCurto(e) : "") + ", " + e.profissional + ", " + t; if (!fino && b.offsetHeight > 46) b.insertAdjacentHTML("beforeend", '<span class="vn-st">' + t + "</span>"); b.setAttribute("aria-label", vnNome(e) + ", " + hm(e.inicio) + " às " + hm(e.fim) + ", " + e.profissional + ", " + t); });
  if (["dia", "semana"].includes(AG.modo)) {
    const [h0, h1] = faixaHoras(), PX = vnPX(), cols = vnColunas();
    L.querySelectorAll(".grade .col").forEach((c, i) => { const x = cols[i]; if (!x) return; c.dataset.vd = x.dia; c.dataset.vp = x.prof || ""; let t = h0 * 60; const faixa = (a, b) => { if (b > a) c.insertAdjacentHTML("afterbegin", '<div class="vn-fora" style="top:' + (a - h0 * 60) / 60 * PX + "px;height:" + (b - a) / 60 * PX + 'px"></div>'); }; for (const [a, b] of vnTurnos(x.prof, x.dia).sort((p, q) => p[0] - q[0])) { faixa(t, Math.min(a, h1 * 60)); t = Math.max(t, b); } faixa(t, h1 * 60); });
    L.insertAdjacentHTML("beforeend", '<div class="legenda vn-leg">' + VN_LEG.filter(x => podeChegar() || !["Esperando", "Em atendimento"].includes(x[1])).map(([c, t, x]) => '<span style="--cor:' + c + '"><i' + (x ? ' class="vn-anel"' : "") + "></i>" + t + "</span>").join("") + "</div>");
    const g = L.querySelector(".grade-wrap"), chave = AG.modo + AG.ref + $("ag-prof").value; const d = new Date(), a = L.querySelector(".agora"); if (a) L.querySelector(".horas").insertAdjacentHTML("beforeend", '<b class="vn-hora" style="top:' + a.style.top + '">' + pad(d.getHours()) + ":" + pad(d.getMinutes()) + "</b>"); if (g && VN.rolou === chave) g.scrollTop = VN.st || 0; else if (g) { VN.rolou = chave; if (a) g.scrollTop = Math.max(0, ((d.getHours() - h0) * 60 + d.getMinutes()) / 60 * PX - 130); }
  }
  const evs = AG.evs.filter(e => !e.bloqueio && !e.dia_todo), n = k => evs.filter(e => vnSit(e)[0] === k).length, r = [[evs.filter(e => e.presenca !== "faltou").length, "marcados"], [n("confirmado"), "confirmados"], [n("esperando"), "esperando"], [n("atendendo"), "em atendimento"], [n("agora"), "agora, sem marcar"], [n("veio"), "vieram"], [n("faltou"), "faltaram"]];
  $("vn-rs").innerHTML = evs.length ? r.filter(([v], i) => v || !i).map(([v, t]) => "<span><b>" + v + "</b> " + t + "</span>").join("") : "";
};
// Tocar em um espaço livre já abre o agendamento com profissional, dia e hora
function vnLivreEm(ev) {
  const c = ev.target.closest(".col"); if (!VN.on() || !c || !c.dataset.vd || ev.target.closest(".bloco,.vn-fora")) return null;
  const [h0] = faixaHoras(), passo = Math.min(30, Number(D.negocio.duracao) || 30), y = ev.clientY - c.getBoundingClientRect().top, t = Math.floor((h0 * 60 + y / vnPX() * 60) / passo) * passo, d = new Date(c.dataset.vd + "T" + pad(Math.floor(t / 60)) + ":" + pad(t % 60)); return d <= new Date() || t >= 1440 ? null : { c, t, passo, h0 };
}
function vnLivreSai() { document.querySelectorAll(".vn-livre").forEach(x => x.remove()); }
function vnLivreMove(ev) { if (ev.pointerType !== "mouse") return; const x = vnLivreEm(ev), v = document.querySelector(".vn-livre"); if (!x) return vnLivreSai(); const k = x.c.dataset.vd + x.c.dataset.vp + x.t; if (v && v.dataset.k === k) return; vnLivreSai(); const e = vnEl("div", { class: "vn-livre", "data-k": k, style: "top:" + ((x.t - x.h0 * 60) / 60 * vnPX() + 1) + "px;height:" + (Math.max(30, x.passo) / 60 * vnPX() - 2) + "px" }, "Agendar às " + pad(Math.floor(x.t / 60)) + ":" + pad(x.t % 60)); x.c.append(e); }
function vnLivreClique(ev) {
  const x = vnLivreEm(ev); if (!x) return; vnLivreSai(); const dia = x.c.dataset.vd, prof = x.c.dataset.vp; $("ag-novo").click(); $("na-data").value = dia; $("na-hora").value = pad(Math.floor(x.t / 60)) + ":" + pad(x.t % 60);
  if (prof && [...$("na-prof").options].some(o => o.value === prof)) $("na-prof").value = prof; $("na-data").dispatchEvent(new Event("change"));
}

// ---------- Início ----------
const vnConta = (r, evs) => { const a = CX.r, b = CX.evs; CX.r = r; CX.evs = evs; try { return cxConta(); } finally { CX.r = a; CX.evs = b; } };
const vnMes = n => { const d = new Date(); return isoDe(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)).slice(0, 7); };
async function vnLerMes(mes) { const [a, m] = mes.split("-").map(Number), [r, l] = await Promise.all([api("caixa_ler", { mes }), api("agenda_listar", { de: mes + "-01", ate: mes + "-" + pad(new Date(a, m, 0).getDate()) })]); return { r, evs: l.eventos || [], c: vnConta(r, l.eventos || []) }; }
async function vnInicio(forcar) {
  const cx = $("vn-ini"), neg = String(D.negocio.id), vez = VN.vi = (VN.vi || 0) + 1, x = VN.ini; if (x && x.neg === neg) vnDesenharInicio(x); else cx.innerHTML = '<div class="vn-gr"><div class="cartao vn-8"><p class="vazio vn-esp" role="status">Carregando…</p></div><div class="cartao vn-4"><p class="vazio vn-esp" role="status">Carregando…</p></div><div class="cartao"><p class="vazio vn-esp">Carregando…</p></div></div>';
  if (!forcar && x && x.neg === neg && x.dia === hojeISO() && Date.now() - x.em < 45000) return;
  try { const a = await vnLerMes(vnMes(0)); if (vez !== VN.vi || neg !== String(D.negocio.id)) return; VN.ini = { neg, em: Date.now(), dia: hojeISO(), a, b: x && x.neg === neg && x.dia.slice(0, 7) === hojeISO().slice(0, 7) ? x.b : null }; vnDesenharInicio(VN.ini); }
  catch (e) { if (vez === VN.vi && !(x && x.neg === neg)) { cx.innerHTML = '<div class="cartao"><p class="msg erro" style="margin:0">' + esc(e.message) + '</p><div class="acoes"><button type="button" class="sec" id="vn-denovo">Tentar de novo</button></div></div>'; $("vn-denovo").onclick = () => vnInicio(true); } return; }
  if (!VN.ini.b) try { const b = await vnLerMes(vnMes(-1)); if (vez === VN.vi && VN.ini && VN.ini.neg === neg) { VN.ini.b = b; vnDesenharInicio(VN.ini); } } catch (e) { /* sem o mês passado só some a comparação */ }
}
const vnPorDia = (l, n) => { const o = Array(n).fill(0); for (const x of l) { const i = Number(x.dia.slice(8)) - 1; if (i >= 0 && i < n) o[i] = cent(o[i] + (Number(x.valor) || 0)); } return o; };
const vnCurto = v => Math.abs(v) >= 10000 ? "R$ " + (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 }) + " mil" : "R$ " + Math.round(v).toLocaleString("pt-BR");
function vnEscala(m) { if (!(m > 0)) return [100, 2]; const p = Math.pow(10, Math.floor(Math.log10(m))), t = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= m) || 10 * p; return [t, 2]; }
function vnDesenharInicio(x) {
  const c = x.a.c, h = hojeISO(), dN = Number(h.slice(8)), [ano, mes] = h.split("-").map(Number), nDias = new Date(ano, mes, 0).getDate(), nomeMes = new Date().toLocaleDateString("pt-BR", { month: "long" }), mp = new Date(ano, mes - 2, 15), nomePass = mp.toLocaleDateString("pt-BR", { month: "long" }), nP = new Date(ano, mes - 1, 0).getDate();
  const ent = vnPorDia(c.receb, nDias), entP = x.b ? vnPorDia(x.b.c.receb, nP) : null, soma = (l, n) => cent(l.slice(0, n).reduce((t, v) => t + v, 0)), totM = soma(ent, nDias), totP = entP ? soma(entP, dN) : null, hojeV = ent[dN - 1];
  const var_ = totP > 0 ? (totM - totP) / totP * 100 : null, txtVar = !totM ? "Nada entrou ainda neste mês." : totP == null ? "" : var_ == null ? "Nada entrou até o dia " + dN + " de " + nomePass + "." : '<span class="vn-va ' + (var_ >= 0 ? "ma" : "me") + '">' + (var_ >= 0 ? "▲ " : "▼ ") + Math.abs(var_).toLocaleString("pt-BR", { maximumFractionDigits: 0 }) + "%</span> em relação a " + reais(totP) + ", até o dia " + dN + " de " + nomePass + ".";
  const evH = x.a.evs.filter(e => !e.bloqueio && !e.dia_todo && String(e.inicio).slice(0, 10) === h && e.presenca !== "faltou").sort((a, b) => a.inicio < b.inicio ? -1 : 1), acabou = e => e.presenca === "veio" || (new Date(e.fim || e.inicio) <= new Date() && !chegadaDe(e)), feitosH = evH.filter(acabou).length + x.a.r.avulsos.filter(a => a.dia === h).length, prox = evH.filter(e => !acabou(e)), esp = prox.filter(e => (chegadaDe(e) || { i: 1 }).i == null).length, atd = prox.filter(e => (chegadaDe(e) || {}).i).length;
  const falta = c.receb.filter(i => i.dia === h && i.resto > 0 && cxSemForma(i) && i.chave).length; VN.prox = prox;
  // desempenho do mês: horários feitos e atendimentos sem horário marcado
  const pb = {}, sv = {}, usos = x.a.r.pacotes, val = Object.fromEntries(c.feitos.map(i => [i.id, i.valor || 0]));
  for (const e of x.a.evs) if (e.id in val) { const k = String(e.profissional_id), p = pb[k] = pb[k] || { n: 0, v: 0, nome: e.profissional }; p.n++; p.v = cent(p.v + val[e.id]); for (const s of servicosDoEvento(e)) sv[nomeSv(s)] = (sv[nomeSv(s)] || 0) + 1; }
  for (const a of x.a.r.avulsos) { const k = String(a.profissional_id), p = pb[k] = pb[k] || { n: 0, v: 0, nome: (D.profissionais.find(y => String(y.id) === k) || {}).nome || "" }; p.n++; p.v = cent(p.v + Number(a.valor)); sv[a.descricao] = (sv[a.descricao] || 0) + 1; }
  const barras = (l, cor, fmt, extra) => { const m = Math.max(...l.map(i => i[1]), 1); return l.map(i => '<div class="vn-br" title="' + esc(i[0]) + '"><span>' + esc(i[0]) + (extra ? " <small>" + extra(i) + "</small>" : "") + "</span><span>" + fmt(i[1]) + '</span><div><i style="width:' + Math.max(0, i[1] / m * 100) + "%;--cor:" + cor(i) + '"></i></div></div>').join(""); };
  const lb = Object.entries(pb).map(([k, p]) => [p.nome, p.v, k, p.n]).sort((a, b) => b[1] - a[1]), ls = Object.entries(sv).sort((a, b) => b[1] - a[1]).slice(0, 6), vazio = t => '<p class="vazio">' + t + "</p>";
  const velho = (x.a.r.dias || []).filter(y => y.dia < h && y.dia >= hojeISO(-31) && y.aberto_em && !y.fechado_em).sort((a, b) => a.dia < b.dia ? 1 : -1)[0];
  $("vn-ini").innerHTML = (velho ? '<div class="vn-pend"><span>O caixa de ' + brData(velho.dia).slice(0, 5) + ' ficou aberto.</span><button type="button" class="sec peq" data-vi="caixa" data-dia="' + velho.dia + '">Fechar agora</button></div>' : "") + (falta ? '<div class="vn-pend"><span>' + (falta === 1 ? "1 atendimento de hoje está" : falta + " atendimentos de hoje estão") + ' sem a forma de pagamento.</span><button type="button" class="sec peq" data-vi="receber">Marcar agora</button></div>' : "") +
    '<div class="vn-gr"><div class="cartao vn-8"><div class="vn-t"><h2>Faturamento de ' + nomeMes + '</h2><div class="vn-lg"><span><i style="background:var(--ouro)"></i>' + nomeMes + "</span>" + (entP ? '<span><i style="background:var(--antes)"></i>' + nomePass + "</span>" : "") + '</div></div><p class="vn-grd">' + reais(totM) + '</p><p class="sub" style="margin:0">' + txtVar + '</p><div class="vn-gf" id="vn-g1"></div></div>' +
    '<div class="cartao vn-4"><h2 style="margin:0">Hoje</h2><p class="vn-grd">' + reais(hojeV) + '</p><p class="sub" style="margin:0">' + feitosH + (feitosH === 1 ? " atendimento feito" : " atendimentos feitos") + '</p><dl class="cx-linhas" style="margin-top:18px"><div><dt>Agendados hoje</dt><dd>' + evH.length + "</dd></div><div><dt>Ainda por atender</dt><dd>" + prox.length + "</dd></div><div><dt>Atendimentos no mês</dt><dd>" + (c.feitos.length + x.a.r.avulsos.length) + "</dd></div>" + (x.a.r.dias ? "<div><dt>Caixa</dt><dd>" + (g => g && g.fechado_em ? "Fechado" : g && g.aberto_em ? "Aberto às " + horaReg(g.aberto_em) : "Não aberto")(x.a.r.dias.find(y => y.dia === h)) + "</dd></div>" : "") + (c.faltas.length ? "<div><dt>Faltas no mês</dt><dd>" + c.faltas.length + "</dd></div>" : "") + "</dl></div>" +
    '<div class="cartao vn-5"><div class="vn-t"><h2>Próximos ' + (tipo() === "clinica" ? "pacientes" : "clientes") + '</h2><button type="button" class="sec peq" data-vi="agenda">Ver agenda</button></div>' + (esp + atd ? '<p class="sub" style="margin:6px 0 0">' + [esp ? "<strong>" + esp + "</strong> esperando" : "", atd ? "<strong>" + atd + "</strong> em atendimento" : ""].filter(Boolean).join(", ") + "</p>" : "") + '<div style="margin-top:8px">' + (prox.length ? prox.map((e, i) => [e, i]).sort((a, b) => !!chegadaDe(b[0]) - !!chegadaDe(a[0]) || a[1] - b[1]).slice(0, 6).map(([e, i]) => { const g = new Date(e.inicio) <= new Date(), c = chegadaDe(e); return '<div class="vn-prl"><button type="button" class="vn-prox" data-vi="ev" data-i="' + i + '"><time>' + hm(e.inicio) + "</time><span><strong>" + esc(vnNome(e)) + "</strong><small>" + esc([servicosDoEvento(e).map(nomeSv).join(" + "), e.profissional].filter(Boolean).join(", ")) + "</small>" + (c ? '<span class="etiqueta' + (c.i ? "" : " vn-esp1") + '">' + chegadaTxt(c) + "</span>" : g ? '<span class="etiqueta cinza">Está na hora</span>' : e.confirmado ? '<span class="etiqueta verde">Confirmado</span>' : "") + "</span></button>" + (!podeChegar() ? "" : c && c.i ? '<button type="button" class="sec peq" data-pres="veio" data-id="' + esc(e.id) + '" data-dia="' + h + '">Terminou</button>' : c ? botaoCheg(e, "comecou", "Começou") : botaoCheg(e, "chegou", "Chegou")) + "</div>"; }).join("") + (prox.length > 6 ? '<p class="miudo" style="margin:8px 0 0">E mais ' + (prox.length - 6) + ".</p>" : "") : vazio(evH.length ? "Ninguém mais marcado para hoje." : "Nenhum horário marcado para hoje.")) + "</div></div>" +
    '<div class="cartao vn-7"><div class="vn-t"><h2>Entradas e saídas</h2><div class="vn-lg"><span><i style="background:#3fa37c"></i>Entrou</span><span><i style="background:#d9654f"></i>Saiu</span></div></div><div class="cl-num" style="margin-top:12px">' + [[c.entrou, "entrou"], [c.saiu, "saiu"], [c.saldo, c.saldo < 0 ? "faltou" : "sobrou"]].map(([v, t]) => "<div><dt>" + t + "</dt><dd>" + reais(Math.abs(v)) + "</dd></div>").join("") + '</div><div class="vn-gf" id="vn-g2"></div>' + '</div>' +
    '<div class="cartao vn-6"><h2>Barbeiros em '.replace("Barbeiros", tipo() === "barbearia" ? "Barbeiros" : "Equipe") + nomeMes + "</h2>" + (lb.length ? barras(lb, i => corProf(i[2])[1], reais, i => i[3] + (i[3] === 1 ? " atendimento" : " atendimentos")) : vazio("Nenhum atendimento feito neste mês.")) + "</div>" +
    '<div class="cartao vn-6"><h2>Serviços mais feitos</h2>' + (ls.length ? barras(ls, () => "var(--ouro)", v => v + (v === 1 ? " vez" : " vezes")) : vazio("Nenhum serviço feito neste mês.")) + "</div></div>";
  const sai = vnPorDia([...c.gastos, ...x.a.r.comissoes], nDias), ac = (l, n) => { let t = 0; return l.slice(0, n).map(v => t = cent(t + v)); };
  vnLinhas($("vn-g1"), [["var(--ouro)", nomeMes, ac(ent, dN)], ...(entP ? [["var(--antes)", nomePass, ac(entP, nP)]] : [])], Math.max(nDias, nP)); vnColunasG($("vn-g2"), ent, sai, dN, mes);
}
// Linha acumulada do mês: esta contra a passada
function vnLinhas(cx, ser, n) {
  const forte = ser[0][0];
  const W = Math.max(320, cx.clientWidth || 700), H = W < 480 ? 190 : 230, e = 58, b = 24, [mx] = vnEscala(Math.max(...ser.flatMap(s => s[2]), 0)), X = i => e + i * (W - e - 10) / (n - 1), Y = v => 10 + (H - b - 10) * (1 - v / mx);
  const cam = l => l.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join("");
  cx.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Faturamento acumulado por dia">' + [0, .5, 1].map(k => '<line x1="' + e + '" x2="' + W + '" y1="' + Y(mx * k) + '" y2="' + Y(mx * k) + '" stroke="var(--fio)"/><text x="' + (e - 10) + '" y="' + (Y(mx * k) + 4) + '" text-anchor="end">' + vnCurto(mx * k) + "</text>").join("") + [1, 5, 10, 15, 20, 25, 30].filter(d => d <= n).map(d => '<text x="' + X(d - 1) + '" y="' + (H - 4) + '" text-anchor="middle">' + d + "</text>").join("") +
    ser.slice().reverse().map(([c, , l]) => l.length ? (c === forte ? '<path d="' + cam(l) + "L" + X(l.length - 1) + " " + Y(0) + "L" + X(0) + " " + Y(0) + 'Z" fill="' + c + '" opacity=".1"/>' : "") + '<path d="' + cam(l) + '" fill="none" stroke="' + c + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' + (c === forte ? '<circle cx="' + X(l.length - 1) + '" cy="' + Y(l[l.length - 1]) + '" r="5" fill="' + c + '" stroke="var(--s1)" stroke-width="2"/>' : "") : "").join("") + '<line class="vn-cr" y1="10" y2="' + (H - b) + '" stroke="var(--mira)" visibility="hidden"/></svg>';
  vnDica(cx, n, X, W, i => { const l = ser.filter(s => i < s[2].length).map(s => "<br>" + s[1] + ": <b>" + reais(s[2][i]) + "</b>"); return l.length ? "Até o dia " + (i + 1) + l.join("") : ""; });
  vnTabela(cx, ["Dia", ...ser.map(s => s[1] + ", acumulado")], Array.from({ length: n }, (_, i) => [i + 1, ...ser.map(s => i < s[2].length ? reais(s[2][i]) : "")]));
}
function vnColunasG(cx, ent, sai, ate, mes) {
  const n = ent.length, W = Math.max(320, cx.clientWidth || 600), H = W < 480 ? 170 : 200, e = 58, b = 24, [mx] = vnEscala(Math.max(...ent, ...sai, 0)), passo = (W - e - 4) / n, l = Math.min(10, Math.max(2, (passo - 4) / 2)), X = i => e + passo * (i + .5), Y = v => 10 + (H - b - 10) * (1 - v / mx);
  const bar = (x, v, c) => { if (!(v > 0)) return ""; const y = Y(v), h = Y(0) - y, r = Math.min(4, l / 2, h); return '<path d="M' + x + " " + Y(0) + "V" + (y + r) + "Q" + x + " " + y + " " + (x + r) + " " + y + "H" + (x + l - r) + "Q" + (x + l) + " " + y + " " + (x + l) + " " + (y + r) + "V" + Y(0) + 'Z" fill="' + c + '"/>'; };
  cx.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Entradas e saídas por dia">' + [0, .5, 1].map(k => '<line x1="' + e + '" x2="' + W + '" y1="' + Y(mx * k) + '" y2="' + Y(mx * k) + '" stroke="var(--fio)"/><text x="' + (e - 10) + '" y="' + (Y(mx * k) + 4) + '" text-anchor="end">' + vnCurto(mx * k) + "</text>").join("") + [1, 5, 10, 15, 20, 25, 30].filter(d => d <= n).map(d => '<text x="' + X(d - 1) + '" y="' + (H - 4) + '" text-anchor="middle">' + d + "</text>").join("") + ent.map((v, i) => bar(X(i) - l - 1, v, "#3fa37c") + bar(X(i) + 1, sai[i], "#d9654f")).join("") + '<line class="vn-cr" visibility="hidden"/></svg>';
  vnDica(cx, n, X, W, i => "Dia " + pad(i + 1) + "/" + pad(mes) + "<br>Entrou: <b>" + reais(ent[i]) + "</b><br>Saiu: <b>" + reais(sai[i]) + "</b>");
  vnTabela(cx, ["Dia", "Entrou", "Saiu"], ent.map((v, i) => [i + 1, reais(v), reais(sai[i])]).filter((_, i) => ent[i] || sai[i])); cx.insertAdjacentHTML("beforeend", '<p class="miudo" style="margin:6px 0 0">O gráfico não inclui a taxa da maquininha, que entra no total do mês.</p>');
}
function vnDica(cx, n, X, W, txt) {
  const s = cx.querySelector("svg"), t = vnEl("div", { class: "vn-tip", hidden: "" }), cr = s.querySelector(".vn-cr"); cx.append(t);
  s.onpointermove = ev => { const r = s.getBoundingClientRect(), k = W / r.width, x = (ev.clientX - r.left) * k; let i = 0, m = 1e9; for (let j = 0; j < n; j++) { const d = Math.abs(X(j) - x); if (d < m) { m = d; i = j; } } const h = txt(i); if (!h) { t.hidden = true; return; } t.innerHTML = h; t.hidden = false; if (cr.hasAttribute("y1")) { cr.setAttribute("x1", X(i)); cr.setAttribute("x2", X(i)); cr.setAttribute("visibility", "visible"); } const px = X(i) / k; t.style.left = Math.max(0, Math.min(r.width - t.offsetWidth, px + (px > r.width / 2 ? -t.offsetWidth - 12 : 12))) + "px"; };
  s.onpointerleave = () => { t.hidden = true; cr.setAttribute("visibility", "hidden"); };
}
function vnTabela(cx, cab, l) { cx.insertAdjacentHTML("beforeend", '<details class="vn-tb"><summary>Ver em tabela</summary><div><table><thead><tr>' + cab.map(c => "<th>" + esc(c) + "</th>").join("") + "</tr></thead><tbody>" + l.map(r => "<tr>" + r.map(c => "<td>" + esc(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table></div></details>"); }
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-vi]"); if (!b) return; const k = b.dataset.vi; if (k === "agenda") { AG.ref = hojeISO(); AG.modo = "dia"; abrirAba("agenda"); } if (k === "receber" && !vendeProduto()) { CX.mes = hojeISO().slice(0, 7); CX.dia = hojeISO(); $("aba-caixa").click(); setTimeout(() => { const f = $("cx-fdia"); if (f) f.scrollIntoView({ behavior: "smooth", block: "start" }); }, 1500); } else if (k === "receber") { abrirAba("vendas"); setTimeout(() => $("vn-rc").scrollIntoView({ behavior: "smooth", block: "start" }), 300); }
  if (k === "caixa") { CX.mes = b.dataset.dia.slice(0, 7); CX.dia = b.dataset.dia; CX.cont = ""; $("aba-caixa").click(); }
  if (k === "esperando") { const x = AT.l.find(y => y.espera); if (x) abrirConversa(x.id); }
  if (k === "ev" && VN.prox[b.dataset.i]) abrirEvento(VN.prox[b.dataset.i]);
});
// Chegou, começou e terminou direto do Início
const vnAnotar = anotarChegada; anotarChegada = function (id, c) { vnAnotar(id, c); if (VN.ini) { VN.ini.a.evs.forEach(e => { if (e.id === id) e.chegada = c; }); if (VN.on() && vnAba() === "inicio") vnDesenharInicio(VN.ini); } };
setInterval(() => { if (VN.on() && VN.ini && vnAba() === "inicio" && !document.hidden && !document.querySelector("dialog[open]")) { if (Date.now() - VN.ini.em > 180000) vnInicio(true); } }, 30000);
// Mexeu na agenda a partir do Início: atualiza os números
const vnCarregarAgenda = carregarAgenda; carregarAgenda = async function () { if (VN.ini) VN.ini.em = 0; const r = await vnCarregarAgenda(); if (VN.on() && vnAba() === "inicio") vnInicio(true); return r; };
let vnRz = 0; addEventListener("resize", () => { clearTimeout(vnRz); vnRz = setTimeout(() => { if (VN.on() && vnAba() === "inicio" && VN.ini && innerWidth !== VN.lg) { VN.lg = innerWidth; vnDesenharInicio(VN.ini); } }, 200); });

// ---------- Venda: serviços e produtos no mesmo carrinho ----------
function vnMontarVenda() {
  const cart = $("vd-bf").closest(".cartao"), pdv = vnEl("div", { id: "vn-pdv" }), car = vnEl("div", { class: "cartao", id: "vn-car" }, "<h2>Carrinho</h2>"); cart.before(pdv); pdv.append(cart, car); cart.querySelector("h2").textContent = "O que vai vender";
  car.append(vnEl("div", { id: "vn-svs" }), $("vd-itens"), $("vd-fim"), $("vd-msg")); cart.append(vnEl("div", { id: "vn-cat" }));
  $("vd-busca").oninput = () => buscaVenda(); $("vd-desc").oninput = $("vd-rec").oninput = () => somaVenda(); // estes campos guardavam a função antiga
  $("vd-desc").closest("label").append(vnEl("span", { id: "vn-nd", class: "miudo esconde" }, "Vale só para os produtos. No serviço, mude o preço."));
  $("vd-ok").classList.add("esconde"); const ok = vnEl("button", { type: "button", id: "vn-ok" }, "Finalizar"); $("vd-ok").after(ok); ok.onclick = vnFinalizar;
  pdv.after(vnEl("div", { class: "cartao esconde", id: "vn-rc" })); $("s-vendas").append(vnEl("button", { type: "button", id: "vn-vercar" })); $("vn-vercar").onclick = () => car.scrollIntoView({ behavior: "smooth", block: "start" });
  new IntersectionObserver(l => { VN.carVe = l[l.length - 1].isIntersecting; vnVerCar(); }, { rootMargin: "0px 0px -140px" }).observe(car);
  $("vn-cat").onclick = ev => { const b = ev.target.closest("[data-vs],[data-vp2]"); if (!b) return; if (b.dataset.vp2) return porNaVenda(EQ.l.find(p => String(p.id) === b.dataset.vp2), true); const s = D.servicos.find(x => String(x.id) === b.dataset.vs), ps = vnQuem(s); VN.sv.push({ k: ++VN.pq, s, preco: s.preco == null ? "" : Number(s.preco), prof: ps.some(p => String(p.id) === VN.ultimo) ? VN.ultimo : ps.length === 1 ? String(ps[0].id) : "" }); mostrar($("vd-msg"), ""); desenharVenda(); };
  $("vn-svs").addEventListener("input", ev => { const i = VN.sv.find(x => String(x.k) === ev.target.dataset.k); if (!i) return; if (ev.target.matches("select")) { i.prof = ev.target.value; if (i.prof) VN.ultimo = i.prof; } else { i.preco = num(ev.target.value); somaVenda(); } });
  $("vn-svs").addEventListener("click", ev => { const b = ev.target.closest("[data-vt]"); if (b) { VN.sv = VN.sv.filter(x => String(x.k) !== b.dataset.vt); desenharVenda(); } });
  $("vn-rc").onclick = async ev => { const b = ev.target.closest("[data-vf]"); if (!b) return; const i = VN.rec[b.dataset.i]; if (b.dataset.vf === "dividido") return dividirPagamento(i.nome, i.resto, i.partes, async l => { await api("caixa_forma", { chave: i.chave, forma: maiorParte(l), partes: l, dia: i.dia }); if (VN.ini) VN.ini.em = 0; mostrar($("msg-geral"), i.nome + ": " + partesTxt(l) + ".", "ok"); vnReceber(); }); $("vn-rc").querySelectorAll("button").forEach(x => { x.disabled = true; }); try { await api("caixa_forma", { chave: i.chave, forma: b.dataset.vf, dia: i.dia }); if (VN.ini) VN.ini.em = 0; mostrar($("msg-geral"), i.nome + ": " + reais(i.resto) + " em " + FORMAS_X[b.dataset.vf] + ".", "ok"); } catch (e) { mostrar($("msg-geral"), e.message, "erro"); } vnReceber(); };
}
const vnQuem = s => { const ids = (s.profissional_ids || []).map(String); return D.profissionais.filter(p => p.ativo && (!ids.length || ids.includes(String(p.id)))); };
function vnCatalogo() {
  if (!VN.on()) return; const q = semAc($("vd-busca").value).trim(), sv = DONO ? D.servicos.filter(s => !q || semAc(nomeSv(s)).includes(q)) : [], pr = EQ.neg === String(D.negocio.id) ? EQ.l.filter(p => !p.uso).slice(0, 12) : [];
  $("vn-cat").innerHTML = (sv.length ? '<p class="vn-sub">Serviços<small>Só para quem chegou sem marcar. Quem tem horário na Agenda já conta sozinho.</small></p><div class="vn-cat">' + sv.map(s => '<button type="button" class="vn-it" data-vs="' + s.id + '">' + esc(nomeSv(s)) + "<span><b>" + (s.preco == null ? "a combinar" : reais(s.preco)) + "</b>" + (s.duracao ? s.duracao + " min" : "") + "</span></button>").join("") + "</div>" : "") +
    (!q && pr.length ? '<p class="vn-sub">Produtos</p><div class="vn-cat">' + pr.map(p => '<button type="button" class="vn-it" data-vp2="' + p.id + '">' + esc(p.nome) + "<span><b>" + reais(p.preco) + "</b>" + (Number(p.estoque) <= 0 ? '<em style="color:var(--vermelho);font-style:normal">acabou</em>' : "tem " + qtdBR(p.estoque)) + "</span></button>").join("") + "</div>" + (EQ.l.filter(p => !p.uso).length > 12 ? '<p class="miudo" style="margin:8px 0 0">Para ver os outros, procure pelo nome.</p>' : "") : "");
}
const vnBusca = buscaVenda; buscaVenda = function () { vnBusca(); vnCatalogo(); };
const vnSvTotal = () => cent(VN.sv.reduce((t, i) => t + (Number(i.preco) || 0), 0));
const vnDesVenda = desenharVenda;
desenharVenda = function () {
  if (VN.on()) $("vn-svs").innerHTML = VN.sv.map(i => '<div class="vn-sv"><strong>' + esc(nomeSv(i.s)) + '</strong><label>Quem atendeu<select data-k="' + i.k + '">' + '<option value="">Escolha</option>' + vnQuem(i.s).map(p => '<option value="' + p.id + '"' + (String(p.id) === i.prof ? " selected" : "") + ">" + esc(p.nome) + "</option>").join("") + '</select></label><label>Preço (R$)<input inputmode="decimal" data-k="' + i.k + '" value="' + (i.preco === "" ? "" : Number(i.preco).toFixed(2).replace(".", ",")) + '"></label><button type="button" class="perigo peq" data-vt="' + i.k + '" aria-label="Tirar ' + escA(nomeSv(i.s)) + '">Tirar</button></div>').join("");
  vnDesVenda(); if (VN.on() && VN.sv.length) { if (!VD.itens.length) $("vd-itens").innerHTML = ""; $("vd-fim").classList.remove("esconde"); somaVenda(); } else if (VN.on() && !VD.itens.length) $("vd-itens").innerHTML = '<p class="vazio">Toque em um serviço ou produto para começar.</p>';
};
function vnVerCar() { const b = $("vn-vercar"), n = VD.itens.length + VN.sv.length; b.classList.toggle("tem", n > 0 && !VN.carVe); b.innerHTML = "<span>Ver carrinho (" + n + ")</span><span>" + reais(cent(Math.max(0, totVenda().t) + vnSvTotal())) + "</span>"; }
totalPagar = () => VN.on() ? cent(Math.max(0, totVenda().t) + vnSvTotal()) : cent(Math.max(0, totVenda().t));
const vnSoma = somaVenda;
somaVenda = function () {
  vnSoma(); if (!VN.on()) return; vnVerCar(); const s = totVenda(), v = vnSvTotal(), t = cent(Math.max(0, s.t) + v); $("vd-desc").closest("label").classList.toggle("esconde", !VD.itens.length); $("vn-nd").classList.toggle("esconde", !(VD.itens.length && VN.sv.length)); if (!v) return; $("vd-tot").textContent = reais(t);
  $("vd-troco").textContent = trocoTxt(Number(numV("vd-rec")) || 0, parteDinheiro(t));
};
const vnZerar = zerarVenda; zerarVenda = function () { if (!VN.seg) VN.sv = []; vnZerar(); };
// Produtos vão pela venda de sempre. Cada serviço vira um atendimento sem horário marcado, que já conta no Caixa e na comissão.
// Tira um valor da fila de pagamentos: devolve o que saiu e o que sobrou
function vnTirar(fila, valor) { const leva = [], sobra = []; let q = cent(valor); for (const p of fila) { const v = Math.min(p.v, q); if (v > 0) leva.push({ f: p.f, v: cent(v) }); q = cent(q - v); if (cent(p.v - v) > 0) sobra.push({ f: p.f, v: cent(p.v - v) }); } return [leva, sobra]; }
async function vnFinalizar() {
  const er = m => mostrar($("vd-msg"), m, "erro"), b = $("vn-ok"); if (b.disabled) return; if (!VD.itens.length && !VN.sv.length) return er("O carrinho está vazio.");
  if (VN.sv.some(i => !i.prof)) return er("Escolha quem atendeu em cada serviço."); if (VN.sv.some(i => !(Number(i.preco) > 0 && Number(i.preco) <= 99999))) return er("Confira o preço dos serviços."); if (!VD.forma) return er("Escolha como o cliente pagou.");
  if (!divisaoBate()) return er("A divisão não bate com o total. Toque em Dividir de novo.");
  const de = { forma: VD.forma, partes: VD.partes }, tinha = VD.itens.length, chave = VD.chave, total = totalPagar(), vProd = Math.max(0, totVenda().t); b.disabled = true;
  // o que o cliente pagou vira uma fila: os produtos pegam primeiro, depois cada serviço
  let fila = de.forma === "dividido" ? de.partes.map(p => ({ ...p })) : [{ f: de.forma, v: total }]; const usar = l => { VD.forma = l.length > 1 ? "dividido" : (l[0] || fila[0] || { f: "" }).f; VD.partes = l.length > 1 ? l : null; };
  try {
    if (tinha) { VN.seg = true; const [leva, sobra] = vnTirar(fila, vProd); usar(leva); try { await fecharVenda(); } finally { VN.seg = false; } if (VD.chave === chave) { VD.forma = de.forma; VD.partes = de.partes; somaVenda(); return; } fila = sobra; usar(fila); desenharVenda(); } // não fechou: a mensagem já está na tela
    if (!VN.sv.length) return; mostrar($("vd-msg"), "Salvando…"); const hoje = hojeISO(), ler = async () => (await api("caixa_ler", { mes: hoje.slice(0, 7) })).avulsos, feitos = []; let antes = new Set((await ler()).map(a => a.id)), semForma = 0;
    while (VN.sv.length) {
      const i = VN.sv[0], [leva, sobra] = vnTirar(fila, cent(i.preco)), passou = () => { VN.sv.shift(); fila = sobra; usar(fila); }, desc = nomeSv(i.s), igual = a => !antes.has(a.id) && a.dia === hoje && String(a.profissional_id) === i.prof && Number(a.valor) === cent(i.preco) && a.descricao === desc; let falhou = null;
      try { await api("comissao_avulso", { profissional_id: i.prof, dia: hoje, servico_id: i.s.id, descricao: desc, valor: cent(i.preco) }); } catch (e) { falhou = e; }
      let l; try { l = await ler(); } catch (e) { passou(); desenharVenda(); throw new Error(falhou ? "Não deu para saber se " + desc + " foi salvo. Confira no Caixa antes de lançar de novo." : desc + " foi salvo, mas sem a forma de pagamento. Marque no Caixa."); }
      const a = l.find(igual); if (!a) { if (falhou) throw falhou; semForma++; } else { antes = new Set(l.map(x => x.id)); try { await api("caixa_forma", { chave: "av:" + a.id, forma: maiorParte(leva), dia: hoje, ...(leva.length > 1 ? { partes: leva } : {}) }); } catch (e) { semForma++; } } // caiu a internet na volta: confere no Caixa se já tinha salvo, para não lançar duas vezes
      passou(); feitos.push(desc);
    }
    zerarVenda(); if (VN.ini) VN.ini.em = 0; mostrar($("vd-msg"), "Registrado: " + reais(total) + "." + (semForma ? " Falta marcar a forma de pagamento de " + semForma + (semForma === 1 ? " serviço" : " serviços") + " no Caixa." : ""), semForma ? "erro" : "ok"); vnReceber();
  } catch (e) { desenharVenda(); er((tinha && VD.chave !== chave ? "Os produtos foram vendidos. Faltou o serviço: " : "") + e.message); } finally { b.disabled = false; }
}
// Atendimentos da Agenda que terminaram hoje e ainda não têm a forma de pagamento
async function vnReceber() {
  const cx = $("vn-rc"); if (!DONO) return cx.classList.add("esconde"); const neg = String(D.negocio.id), vez = VN.vr = (VN.vr || 0) + 1;
  try { const h = hojeISO(), [r, l] = await Promise.all([api("caixa_ler", { mes: h.slice(0, 7) }), api("agenda_listar", { de: h, ate: h })]); if (vez !== VN.vr || neg !== String(D.negocio.id)) return; VN.rec = vnConta(r, l.eventos || []).receb.filter(i => i.dia === h && i.chave && cxSemForma(i)); } catch (e) { return; }
  cx.classList.toggle("esconde", !VN.rec.length); cx.innerHTML = "<h2>Atendimentos de hoje para receber</h2><p class=\"sub\">Toque em como o cliente pagou.</p>" + VN.rec.map((i, k) => '<div class="vn-rec"><div><strong style="font-weight:500">' + esc(i.nome) + '</strong><div class="miudo">' + esc([i.hora, i.prof].filter(Boolean).join(", ")) + '</div></div><div class="cm-val" style="font-weight:600">' + reais(i.resto) + '</div><div class="vn-fs">' + [...Object.entries(FORMAS_X), ...(podeDividir() ? [["dividido", "Dividir"]] : [])].map(([f, t]) => '<button type="button" class="sec peq" data-vf="' + f + '" data-i="' + k + '">' + t + "</button>").join("") + "</div></div>").join("");
}

// ---------- Clientes: filtros rápidos ----------
const VN_CL = { todos: ["Todos", () => true], marcado: ["Com horário marcado", c => !!c.proxima], sumidos: ["Sumidos há 45 dias", c => !c.proxima && c.ultima && new Date() - new Date(c.ultima) > 45 * 864e5], fieis: ["Mais frequentes", c => c.vezes > 1], faltas: ["Já faltaram", c => c.faltas > 0] };
function vnMontarClientes() { VN.cl = "todos"; $("cl-busca").closest("label").after(vnEl("div", { id: "vn-cl", role: "group", "aria-label": "Filtrar clientes" })); $("vn-cl").onclick = ev => { const b = ev.target.closest("[data-f]"); if (b) { VN.cl = b.dataset.f; CC.ver = 60; desenharClientes(); } }; }
const vnDesClientes = desenharClientes;
desenharClientes = function () {
  if (!VN.on()) return vnDesClientes(); const t = CC.l, f = VN_CL[VN.cl][1]; $("vn-cl").innerHTML = Object.entries(VN_CL).map(([k, [n, g]]) => { const q = t.filter(g).length; return k !== "todos" && !q && VN.cl !== k ? "" : '<button type="button" class="vn-p" style="padding-left:13px" data-f="' + k + '" aria-pressed="' + (VN.cl === k) + '">' + n + ' <span class="miudo">' + q + "</span></button>"; }).join("");
  CC.l = t.filter(f); if (VN.cl === "fieis") CC.l.sort((a, b) => b.vezes - a.vezes); try { vnDesClientes(); } finally { CC.l = t; } const m = $("cl-lista").querySelector(".miudo"); if (m && VN.cl === "fieis") m.textContent = m.textContent.replace(", do mais recente para o mais antigo", ", de quem vem mais para quem vem menos");
};
