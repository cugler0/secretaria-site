// Nota de venda de produto (cupom, NFC-e). O painel manda só o número da venda: itens e valor saem do que está salvo.
const NC = { r: null, neg: "", n: 0, mapa: {}, lote: false };
const ncSit = c => ({ autorizada: ["verde", "Nota nº " + c.numero], recusada: ["vermelha", "Nota recusada"], cancelada: ["", "Nota cancelada"], inutilizada: ["", "Número descartado"], cancelando: ["ambar", "Cancelando nota"], conferir: ["ambar", "Conferir com o contador"] }[c.situacao] || ["ambar", "Nota esperando o governo"]);
const ncAberto = c => ["processando", "cancelando"].includes(c.situacao), ncVale = c => !!c && ["autorizada", "processando", "cancelando", "conferir"].includes(c.situacao);
const ncNeg = () => String(D.negocio.id), ncPronto = () => DONO && NC.neg === ncNeg() && NC.r && NC.r.loja && NC.r.loja.pronto;
const ncVenda = c => (/^venda:(\d+)$/.exec(c.origem) || [])[1] || "", ncBt = (k, t, id, s) => '<button type="button" class="' + (s ?? "sec ") + 'peq" data-nc="' + k + '" data-id="' + esc(id ?? "") + '">' + t + '</button>';
const ncNaNota = () => !$("s-nota").classList.contains("esconde"), ncMsg = (t, c) => mostrar($(ncNaNota() ? "nf-msg" : "vd-msg"), t, c);

// ---------- Aba Nota fiscal ----------
async function carregarCupons(quieto) {
  const cx = $("nc-corpo"); if (!D || !DONO || !vendeProduto() || !nfPode()) { cx.innerHTML = ""; return; } const neg = ncNeg(), vez = ++NC.n; if (NC.neg !== neg) { NC.neg = neg; NC.r = null; NC.mapa = {}; NC.sem = false; NC.todas = false; cx.innerHTML = ""; }
  try { const [r] = await Promise.all([nfApi("nf_cupons", { mes: NF.mes }), EQ.neg === neg ? 0 : lerProdutos()]); if (vez !== NC.n || neg !== ncNeg()) return; NC.r = r; NC.sem = !r.loja; desenharCupons(); }
  catch (e) { if (vez === NC.n && !quieto) cx.innerHTML = '<div class="cartao"><h2>Nota de venda de produto</h2><p class="msg erro">' + esc(e.message) + '</p></div>'; }
}
const ncProdutos = () => EQ.l.filter(p => !p.uso);
function desenharCupons() {
  const r = NC.r, l = r.loja, c = r.cupons || [], ps = ncProdutos(), com = ps.filter(p => r.fiscais[p.id]).length, falta = ps.length - com, codOk = !!l && (!falta || !!l.padrao);
  const passo = (ok, t, d, b) => '<div class="cm-item"><div><strong>' + t + '</strong><div class="miudo">' + d + '</div></div><div class="cm-val"><span class="etiqueta ' + (ok ? "verde" : "ambar") + '">' + (ok ? "Pronto" : "Falta") + '</span></div><div class="acoes">' + b + '</div></div>';
  const config = '<div class="cartao"><h2>Nota de venda de produto</h2><p class="miudo" style="margin:0 0 6px">É o cupom com QR Code, enviado direto para a SEFAZ. Depois de configurar, emita na aba Vendas.</p>' + passo(!!l, "Dados da loja", l ? "Inscrição estadual " + esc(l.ie) : "Inscrição estadual e endereço. O contador informa e faz o credenciamento na SEFAZ.", ncBt("loja", l ? "Mudar" : "Preencher", "", l ? "sec " : "")) +
    (l ? passo(codOk, "Códigos dos produtos", !ps.length ? "Nenhum produto cadastrado ainda." : com + " de " + ps.length + " com código próprio." + (falta ? l.padrao ? " Os outros usam o código padrão da loja." : " Os outros não saem na nota até ter código." : ""), ps.length ? ncBt("codigos", "Códigos", "", codOk ? "sec " : "") : "") : "") +
    (l ? nfValeLinha("venda", l.teste, l.teste_aprovado, l.pronto, passo) : "") + (l && l.falta_dono_do_sistema ? '<p class="miudo" style="margin:8px 0 0;color:var(--vermelho)">Falta um cadastro da Automatikai no servidor. Avise o suporte.</p>' : "") + '</div>';
  const ok = c.filter(x => x.situacao === "autorizada"), tot = cent(ok.reduce((t, x) => t + Number(x.valor), 0)), arq = c.some(x => x.chave) && !((NF.r || {}).notas || []).some(n => n.tem_arquivo), max = NC.todas ? c.length : 60;
  const lista = !l ? "" : '<div class="cartao"><h2>Notas de venda, ' + nfMesTxt(NF.mes).toLowerCase() + '</h2>' + (c.length ? '<p style="margin:0 0 8px"><strong>' + reais(tot) + '</strong> em ' + ok.length + (ok.length === 1 ? " nota" : " notas") + '</p>' + (arq ? '<div class="acoes" style="margin:0 0 12px">' + ncBt("contador", "Baixar arquivo do contador") + '</div>' : "") +
    c.slice(0, max).map(x => '<div class="cm-item"><div><strong>' + esc((x.produtos || []).join(", ") + (x.itens > 4 ? " e mais " + (x.itens - 4) : "")) + '</strong><div class="miudo">' + diaHora(x.criado_em) + (ncVenda(x) ? ", venda nº " + ncVenda(x) : "") + '</div><span class="etiqueta ' + ncSit(x)[0] + '">' + ncSit(x)[1] + '</span>' + (x.motivo ? '<div class="miudo" style="margin-top:4px">' + esc(x.motivo) + '</div>' : "") + '</div><div class="cm-val">' + reais(x.valor) + '</div><div class="acoes">' + ncAcoes(x) + '</div></div>').join("") + (c.length > max ? '<div class="acoes">' + ncBt("todas", "Mostrar todas as " + c.length) + '</div>' : "") : '<p class="vazio">Nenhuma nota de venda neste mês.</p>') + '</div>';
  $("nc-corpo").innerHTML = (l && l.teste ? '<div class="cartao" style="background:var(--ambar-claro)"><strong>Nota de venda em modo de teste.</strong> O cupom sai sem valor fiscal e não serve para entregar ao cliente.</div>' : "") + config + lista;
}
const ncAcoes = x => (["autorizada", "cancelada"].includes(x.situacao) ? ncBt("ver", "Imprimir nota", x.id) : "") + (x.situacao === "autorizada" ? ncBt("cancelar", "Cancelar nota", x.id, "perigo ") : "") + (x.situacao === "recusada" ? (ncVenda(x) ? ncBt("emitir", "Tentar de novo", ncVenda(x), "") : "") + (x.numero ? ncBt("descartar", "Descartar número", x.id) : "") : "");

const ncCampos = (f, k) => linhaC(campo(k + "n", "NCM", { v: f.ncm, max: 10, ph: "8 números" }), campo(k + "f", "CFOP", { v: f.cfop, max: 5, ph: "Ex.: 5102" }), campo(k + "s", "CSOSN", { op: [["", "Escolha"], ["102", "102"], ["103", "103"], ["300", "300"], ["400", "400"], ["500", "500, imposto já pago"]], v: f.csosn })) + linhaC(campo(k + "t", "CEST (só se o contador pedir)", { v: f.cest, max: 9 }), campo(k + "o", "Origem", { op: [["0", "0, nacional"], ["1", "1, importado direto"], ["2", "2, importado, comprado aqui"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6"], ["7", "7"], ["8", "8"]], v: f.origem || "0" }));
const ncLer = k => ({ ncm: val(k + "n"), cfop: val(k + "f"), csosn: val(k + "s"), cest: val(k + "t"), origem: val(k + "o") });
function formNcLoja() {
  const l = NC.r.loja || {}, p = l.padrao || {};
  janela("Dados da loja", "Do jeito que está na inscrição estadual. Dado errado faz a SEFAZ recusar.", campo("xo-r", "Razão social", { v: l.razao, max: 60 }) + linhaC(campo("xo-f", "Nome da loja no cupom", { v: l.fantasia || D.negocio.nome, max: 60 }), campo("xo-i", "Inscrição estadual", { v: l.ie, max: 15, ph: "9 números" })) +
    linhaC(campo("xo-u", "Rua", { v: l.rua, max: 60 }), campo("xo-n", "Número", { v: l.numero, max: 20 })) + linhaC(campo("xo-b", "Bairro", { v: l.bairro, max: 60 }), campo("xo-c", "Cidade", { v: l.cidade || "Dourados", max: 60 }), campo("xo-p", "CEP", { v: l.cep, max: 10 })) + campo("xo-t", "Telefone da loja (opcional)", { v: l.fone, max: 20 }) +
    '<p style="margin:16px 0 0"><strong>Código padrão (opcional)</strong></p><p class="miudo" style="margin:4px 0 0">Vale para produto sem código próprio. Só preencha se o contador disser que serve.</p>' + ncCampos(p, "xo-k"), "Salvar", async () => {
      const k = ncLer("xo-k"), tem = k.ncm || k.cfop || k.csosn || k.cest; await nfApi("nf_loja", { razao: val("xo-r"), fantasia: val("xo-f"), ie: val("xo-i"), rua: val("xo-u"), numero: val("xo-n"), bairro: val("xo-b"), cidade: val("xo-c"), cep: val("xo-p"), fone: val("xo-t"), ...(l.serie ? { serie: l.serie } : {}), padrao: tem ? k : null });
      await carregarCupons(); mostrar($("nf-msg"), "Dados da loja salvos.", "ok");
    });
}
function formNcCodigos() {
  const ps = ncProdutos().slice().sort((a, b) => !!NC.r.fiscais[a.id] - !!NC.r.fiscais[b.id] || a.nome.localeCompare(b.nome)), p = NC.r.loja.padrao || {};
  janela("Códigos dos produtos", "Marque os produtos que têm o mesmo código e salve. O contador informa.", '<div id="xq-w">' + ncCampos({ cfop: p.cfop || "5102", csosn: p.csosn || "102" }, "xq-") + campo("xq-b", "Procurar", { ph: "Nome ou categoria" }) + '<div class="acoes" style="margin:8px 0"><button type="button" class="sec peq" id="xq-v">Marcar todos da lista</button><button type="button" class="perigo peq" id="xq-a">Apagar código dos marcados</button></div><div style="max-height:40vh;overflow:auto">' +
    ps.map(x => { const f = NC.r.fiscais[x.id]; return '<div class="cm-item" data-xq="' + escA(semAc(x.nome + " " + (x.categoria || ""))) + '"><label class="inline" style="margin:0"><input type="checkbox" value="' + x.id + '"> <span><strong>' + esc(x.nome) + '</strong><br><span class="miudo">' + (f ? "NCM " + esc(f.ncm) + ", CFOP " + esc(f.cfop) + ", CSOSN " + esc(f.csosn) + (f.cest ? ", CEST " + esc(f.cest) : "") : "Sem código próprio") + '</span></span></label></div>'; }).join("") + '</div></div>', "Salvar nos marcados", () => gravar(ncLer("xq-")));
  const cxs = () => [...document.querySelectorAll("#xq-w [data-xq] input")], gravar = async dados => {
    const ids = cxs().filter(i => i.checked).map(i => i.value); if (!ids.length) throw new Error("Marque pelo menos um produto.");
    await nfApi("nf_fiscal", { produtos: ids, dados }); await carregarCupons(); mostrar($("nf-msg"), (dados ? "Código salvo em " : "Código apagado de ") + ids.length + (ids.length === 1 ? " produto." : " produtos."), "ok"); if (dados && ncProdutos().length > ids.length) { setTimeout(formNcCodigos, 0); } };
  // Produto marcado que sumiu na busca continua marcado: desmarca para ninguém salvar sem ver
  $("xq-b").oninput = () => { const q = semAc(val("xq-b")); for (const i of cxs()) { const d = i.closest("[data-xq]"), ve = !q || d.dataset.xq.includes(q); d.classList.toggle("esconde", !ve); if (!ve) i.checked = false; } };
  $("xq-b").onkeydown = ev => { if (ev.key === "Enter") ev.preventDefault(); };
  $("xq-v").onclick = () => { const v = cxs().filter(i => !i.closest(".esconde")), t = v.some(i => !i.checked); v.forEach(i => { i.checked = t; }); };
  $("xq-a").onclick = async () => { $("xq-a").disabled = true; try { if (confirm("Apagar o código dos produtos marcados?")) { await gravar(null); $("dlg-x").close(); } } catch (e) { mostrar($("xj-m"), e.message, "erro"); } finally { if ($("xq-a")) $("xq-a").disabled = false; } };
}

// ---------- Aba Vendas ----------
// A lista de vendas aparece primeiro; os botões da nota entram depois. Se a nota falhar, a venda não sente.
async function cupomNasVendas() {
  if (!D || !DONO || !vendeProduto()) return; const neg = ncNeg(); if (NC.neg !== neg) { NC.neg = neg; NC.r = null; NC.mapa = {}; NC.sem = false; } if (NC.sem) return;
  const ids = VD.l.map(v => Number(v.id)), vez = NC.vv = (NC.vv || 0) + 1; if (!ids.length && NC.r) return pintarCupons();
  try { const r = await nfApi("nf_cupons", { vendas: ids.length ? Math.min(...ids) + "-" + Math.max(...ids) : "0-0" }); if (neg !== ncNeg() || vez !== NC.vv) return; if (!r.loja) { NC.sem = true; NC.mapa = {}; return pintarCupons(); } NC.r = { ...(NC.r || {}), loja: r.loja, fiscais: r.fiscais, cupons: (NC.r && NC.r.cupons) || [] }; NC.mapa = {}; for (const c of r.cupons) NC.mapa[ncVenda(c)] = c; pintarCupons(); } catch (e) { /* sem nota agora: a tela de vendas segue normal */ }
}
function pintarCupons() {
  const pode = ncPronto(), livres = VD.l.filter(v => !v.cancelada && Number(v.total) > 0 && (!NC.mapa[v.id]));
  document.querySelectorAll("#vd-lista [data-ncv]").forEach(cx => { const v = VD.l.find(x => String(x.id) === cx.dataset.ncv), c = NC.mapa[cx.dataset.ncv]; if (!v) return;
    cx.innerHTML = c ? '<span class="etiqueta ' + ncSit(c)[0] + '">' + ncSit(c)[1] + '</span>' + (v.cancelada && c.situacao === "autorizada" ? ' <span class="miudo" style="color:var(--vermelho)">A venda foi cancelada, mas a nota continua valendo.</span>' : "") + (c.situacao === "recusada" && v.cancelada ? "" : " " + ncAcoes(c)) + (c.motivo && !ncVale({ situacao: c.situacao === "autorizada" ? "x" : c.situacao }) ? '<div class="miudo" style="flex-basis:100%">' + esc(c.motivo) + '</div>' : "") : pode && !v.cancelada && Number(v.total) > 0 ? ncBt("emitir", "Emitir nota", v.id) : ""; });
  $("vd-nfdia").innerHTML = pode && livres.length > 1 && !NC.lote ? ncBt("lote", "Emitir nota das " + livres.length + " vendas sem nota") : "";
}
const avisoCupom = v => ncVale(NC.mapa[v.id]) ? "\n\nATENÇÃO: esta venda tem nota fiscal. Cancele a nota primeiro: o prazo é de 30 minutos depois de emitida." : "";

async function emitirCupom(venda, x) {
  try { return (await nfApi("nf_cupom", { venda_id: String(venda), ...x })).cupom; }
  catch (e) { if (!/^Tem item sem cadastro/.test(e.message) || x.lote || x.avulso_ok) throw e; if (!confirm(e.message + "\n\nEmitir assim mesmo?")) throw new Error("Nota não emitida."); return emitirCupom(venda, { ...x, avulso_ok: true }); }
}
function formNcEmitir(id) {
  const v = VD.l.find(x => String(x.id) === String(id)), c = NC.mapa[id] || ((NC.r || {}).cupons || []).find(x => ncVenda(x) === String(id)), velha = v ? v.dia !== hojeISO() : c && dataLocal(c.criado_em) !== hojeISO();
  janela("Nota da venda nº " + id, reais(v ? v.total : c.valor) + (NC.r.loja.teste ? ". Modo de teste: a nota sai sem valor fiscal." : ""), (c && c.motivo ? '<p class="miudo" style="background:var(--ambar-claro);border-radius:9px;padding:8px 10px;margin:0 0 8px">Última tentativa: ' + esc(c.motivo) + '</p>' : "") + (velha ? '<p class="miudo" style="background:var(--ambar-claro);border-radius:9px;padding:8px 10px;margin:0 0 8px">Esta venda é de outro dia e a nota sai com a data de hoje. Confirme com o contador.</p>' : "") +
    campo("xu-d", "CPF na nota (opcional)", { v: c ? nfDoc(c.documento) : "", max: 20, ph: "CPF ou CNPJ do cliente" }) + campo("xu-n", "Nome do cliente (opcional)", { v: (c && c.cliente) || (v && v.cliente) || "", max: 60 }), "Emitir nota", async () => {
      mostrar($("xj-m"), "Enviando para a SEFAZ…"); const r = await emitirCupom(id, { documento: val("xu-d").replace(/[^0-9a-z]/gi, ""), nome: val("xu-n") }); await ncAtualiza(); if (r.situacao === "recusada") throw new Error(r.motivo || "A SEFAZ recusou a nota.");
      ncMsg(r.situacao === "autorizada" ? "Nota nº " + r.numero + " emitida. Toque em Imprimir nota para entregar ao cliente." : "Nota enviada, esperando a SEFAZ. Ela se resolve sozinha: não precisa emitir de novo.", "ok");
    });
}
const dataLocal = t => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
async function loteCupons() {
  const l = VD.l.filter(v => !v.cancelada && Number(v.total) > 0 && !NC.mapa[v.id]).sort((a, b) => a.id - b.id), neg = ncNeg(), dia = VD.dia; if (!l.length || NC.lote) return;
  if (!confirm((NC.r.loja.teste ? "MODO DE TESTE, sem valor fiscal. " : "") + "Emitir nota de " + l.length + " vendas, " + reais(cent(l.reduce((t, v) => t + Number(v.total), 0))) + " no total?\n\nElas saem sem o CPF do cliente." + (dia !== hojeISO() ? " As vendas são de outro dia e as notas saem com a data de hoje: confirme com o contador." : ""))) return;
  NC.lote = true; pintarCupons(); let ok = 0, esp = 0, rec = 0, pul = 0, k = 0, erro = "";
  try { for (const v of l) {
    if (neg !== ncNeg() || dia !== VD.dia || $("s-vendas").classList.contains("esconde")) { erro = "Parou porque você saiu da tela. Toque de novo para continuar: o que saiu não repete."; break; }
    mostrar($("vd-msg"), "Emitindo " + ++k + " de " + l.length + "… não saia desta tela.");
    try { const c = await emitirCupom(v.id, { lote: true }); c.situacao === "autorizada" ? ok++ : c.situacao === "recusada" ? rec++ : esp++; if (rec >= 3 && !ok) { erro = "Parei: as primeiras foram recusadas. " + (c.motivo || ""); break; } if (esp >= 3 && !ok) { erro = "Parei: a SEFAZ não está respondendo. Faça o resto mais tarde."; break; } }
    catch (e) { if (/^Tem item sem cadastro/.test(e.message)) { pul++; continue; } erro = e.message + " Parei aqui."; break; }
  } } finally { NC.lote = false; }
  const s = (n, a, b) => n ? n + " " + (n === 1 ? a : b) : "", t = [s(ok, "nota emitida", "notas emitidas"), s(esp, "esperando a SEFAZ", "esperando a SEFAZ"), s(rec, "recusada", "recusadas"), s(pul, "com item sem cadastro, emita pelo botão dela", "com item sem cadastro, emita uma por uma")].filter(Boolean).join(", ");
  if (neg !== ncNeg()) return; await ncAtualiza(); mostrar($($("s-vendas").classList.contains("esconde") ? "msg-geral" : "vd-msg"), [t && t + ".", erro].filter(Boolean).join(" "), erro || rec ? "erro" : "ok");
}
async function ncAtualiza() { if (ncNaNota()) await carregarCupons(true); else await cupomNasVendas(); }
async function imprimirCupom(id) {
  const r = await nfApi("nf_cupom_ver", { id: String(id) }), f = document.createElement("iframe"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; f.setAttribute("aria-hidden", "true"); f.srcdoc = r.html;
  f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { ncMsg("Não deu para abrir a impressão neste aparelho.", "erro"); } setTimeout(() => f.remove(), 60000); }; document.body.appendChild(f);
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-nc]"); if (!b || b.disabled) return; const k = b.dataset.nc, id = b.dataset.id, c = () => [...Object.values(NC.mapa), ...((NC.r || {}).cupons || [])].find(x => String(x.id) === id); b.disabled = true;
  try {
    ncMsg(""); if (k === "loja") formNcLoja(); else if (k === "codigos") formNcCodigos(); else if (k === "todas") { NC.todas = true; desenharCupons(); } else if (k === "contador") await nfContador(); else if (k === "emitir") formNcEmitir(id); else if (k === "lote") await loteCupons(); else if (k === "ver") await imprimirCupom(id);
    else if (k === "descartar") { if (confirm("Descartar o número " + c().numero + "? Use quando não for mais emitir a nota desta venda.")) { await nfApi("nf_cupom_descartar", { id }); await ncAtualiza(); ncMsg("Número descartado na SEFAZ.", "ok"); } }
    else if (k === "cancelar") { const x = c(); janela("Cancelar nota nº " + x.numero, reais(x.valor) + ". O prazo em MS é de 30 minutos depois de emitida.", campo("xl-m", "Motivo", { area: 2, max: 250, ph: "Ex.: cliente desistiu da compra" }) + '<p class="miudo" style="margin:8px 0 0">Isto cancela só a nota. A venda, cancele na aba Vendas.</p>', "Cancelar nota", async () => {
      if (val("xl-m").length < 15) throw new Error("Explique com pelo menos 15 letras."); mostrar($("xj-m"), "Enviando para a SEFAZ…"); const r = (await nfApi("nf_cupom_cancelar", { id, motivo: val("xl-m") })).cupom; await ncAtualiza(); if (r.situacao === "autorizada") throw new Error(r.motivo || "A SEFAZ não cancelou."); ncMsg(r.situacao === "cancelada" ? "Nota cancelada." : "Pedido enviado, esperando a SEFAZ.", "ok"); }, true); }
  } catch (e) { ncMsg(e.message, "erro"); } finally { b.disabled = false; }
});
setInterval(() => { if (!D || !DONO || document.hidden || $("dlg-x").open || NC.lote || NC.neg !== ncNeg() || !NC.r) return; if (ncNaNota() ? (NC.r.cupons || []).some(ncAberto) : !$("s-vendas").classList.contains("esconde") && Object.values(NC.mapa).some(ncAberto)) ncAtualiza(); }, 20000);
