// Nota fiscal de serviço (NFS-e). O painel só pede; quem monta, assina e envia é o emissor, num servidor separado.
const NF = { r: null, neg: "", n: 0, mes: "" };
const NF_SERV = { "060101": "Barbearia, cabelo, manicure", "060201": "Estética, pele, depilação", "050801": "Banho, tosa, hospedagem de animais", "050101": "Consulta e atendimento veterinário", "050201": "Hospital veterinário", "040101": "Consulta médica", "041201": "Dentista", "040802": "Fisioterapia", "041001": "Nutrição", "041601": "Psicologia" };
const nfServicos = () => ({ barbearia: ["060101", "060201"], salao: ["060101", "060201"], petshop: ["050801"], veterinaria: ["050801", "050101", "050201"], clinica: ["040101", "041201", "040802", "041001", "041601", "060201"] }[tipo()] || Object.keys(NF_SERV));
const nfSit = n => ({ autorizada: ["verde", "Emitida"], recusada: ["vermelha", "Recusada"], cancelada: ["", "Cancelada"], cancelando: ["ambar", "Cancelando"], conferir: ["ambar", "Conferir no site do governo"] }[n.situacao] || ["ambar", "Enviando"]);
const nfAberta = n => ["processando", "pendente", "cancelando"].includes(n.situacao);
const nfMesTxt = m => { const t = new Date(m + "-15T12:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); return t.charAt(0).toUpperCase() + t.slice(1); };
const nfPode = () => NF.r && NF.r.ligado && NF.r.empresa && NF.r.empresa.pronto;

// Porta própria no servidor: se a nota fiscal falhar, o resto do painel não sente
async function nfApi(acao, dados) {
  const corpo = { token: pegarToken(), acao, dados: Object.assign({}, dados || {}) }; if (CLINICA_ADMIN) corpo.dados.clinica_id = CLINICA_ADMIN;
  const { status, d } = await postar("sec-nota", corpo);
  if (status === 401 || d.erro === "sessao") { apagarToken(); location.replace("entrar.html"); throw new Error("Sessão expirada."); }
  if (d.erro || status >= 400 || d.ok !== true) throw new Error(d.msg || "Não deu certo agora. Tente de novo."); return d;
}
async function carregarNota(quieto) {
  if (!D || !DONO) return; const neg = String(D.negocio.id), vez = ++NF.n;
  if (NF.neg !== neg) { NF.neg = neg; NF.r = null; NF.mes = hojeISO().slice(0, 7); } if (!NF.r) $("nf-corpo").innerHTML = '<p class="vazio">Carregando…</p>'; if (!quieto) mostrar($("nf-msg"), "");
  try { const r = await nfApi("nf_estado", { mes: NF.mes }); if (vez !== NF.n) return; NF.r = r; desenharNota(); if (!(r.notas || []).some(nfAberta)) for (const i of ["msg-geral", "nf-msg"]) if (/esperando o governo/.test($(i).textContent)) mostrar($(i), ""); }
  catch (e) { if (vez !== NF.n || quieto) return; mostrar($("nf-msg"), e.message, "erro"); if (!NF.r) $("nf-corpo").innerHTML = ""; }
}
function desenharNota() {
  const r = NF.r, e = r.empresa, c = e && e.certificado, bt = (k, t, s, id) => '<button type="button" class="' + (s ?? "sec ") + 'peq" data-nf="' + k + '"' + (id ? ' data-id="' + id + '"' : "") + '>' + t + '</button>';
  $("nf-nova").classList.toggle("esconde", !nfPode());
  if (!r.ligado) return void ($("nf-corpo").innerHTML = '<div class="cartao"><p style="margin:0">A parte que emite as notas ainda não foi ligada no servidor.</p></div>');
  const teste = r.teste ? '<div class="cartao" style="background:var(--ambar-claro)"><strong>Modo de teste.</strong> As notas saem com o aviso “sem validade jurídica” e não servem para entregar ao cliente.</div>' : "";
  const passo = (ok, t, d, b) => '<div class="cm-item"><div><strong>' + t + '</strong><div class="miudo">' + d + '</div></div><div class="cm-val"><span class="etiqueta ' + (ok ? "verde" : "ambar") + '">' + (ok ? "Pronto" : "Falta") + '</span></div><div class="acoes">' + b + '</div></div>';
  const vence = c && c.dias_restantes < 30 ? '<strong style="color:var(--vermelho)">' + (c.dias_restantes < 0 ? "Venceu" : "Vence") + " em " + brData(c.validade) + "</strong>. Compre outro e troque aqui." : c ? "Vale até " + brData(c.validade) + "." : "É o arquivo que assina as notas em nome da empresa.";
  const config = '<div class="cartao"><h2>Configuração</h2>' + passo(!!e, "Dados fiscais", e ? "CNPJ " + esc(nfDoc(e.cnpj)) + ", " + (e.regime === "mei" ? "MEI" : "Simples Nacional, " + brNum(e.aliquota_simples) + "%") : "CNPJ, regime e código do serviço. O contador informa.", bt("dados", e ? "Mudar" : "Preencher", e ? "sec " : "")) +
    (e ? passo(!!(c && c.dias_restantes >= 0), "Certificado digital A1", vence, bt("cert", c ? "Trocar" : "Enviar certificado", c ? "sec " : "") + (c ? bt("tirar", "Apagar", "perigo ") : "")) : "") + '</div>';
  const l = r.notas || [], ok = l.filter(n => n.situacao === "autorizada"), tot = cent(ok.reduce((t, n) => t + Number(n.valor), 0));
  const lista = !e ? "" : '<div class="cartao"><div class="cm-topo"><h2>' + nfMesTxt(NF.mes) + '</h2><div class="ag-nav"><button type="button" class="sec peq" data-nf="ant" aria-label="Mês anterior">‹</button><button type="button" class="sec peq" data-nf="prox" aria-label="Próximo mês"' + (NF.mes >= hojeISO().slice(0, 7) ? " disabled" : "") + '>›</button></div></div>' +
    (l.length ? '<dl class="cl-num" style="margin:0 0 12px">' + [[ok.length, ok.length === 1 ? "nota emitida" : "notas emitidas"], [reais(tot), "em notas"]].map(([v, t]) => '<div><dt>' + t + '</dt><dd>' + v + '</dd></div>').join("") + '</dl>' + l.map(n => { const [cor, t] = nfSit(n);
      return '<div class="cm-item"><div><strong>' + esc(n.cliente || "Sem nome do cliente") + '</strong><div class="miudo">' + brData(n.data).slice(0, 5) + ", " + esc(n.descricao) + (n.numero ? ", nota nº " + esc(n.numero) : "") + '</div><span class="etiqueta ' + cor + '">' + t + '</span>' + (n.motivo ? '<div class="miudo" style="margin-top:4px">' + esc(n.motivo) + '</div>' : "") + '</div><div class="cm-val">' + reais(n.valor) + '</div><div class="acoes">' +
        (n.tem_arquivo ? bt("pdf", "Abrir nota", "sec ", n.id) : "") + (n.situacao === "autorizada" ? bt("cancelar", "Cancelar nota", "perigo ", n.id) : "") + (n.situacao === "recusada" ? bt("denovo", "Corrigir e tentar de novo", "", n.id) : "") + '</div></div>'; }).join("") : '<p class="vazio">Nenhuma nota neste mês.' + (nfPode() ? " Abra um atendimento na Agenda e toque em Emitir nota." : "") + '</p>') + '</div>';
  $("nf-corpo").innerHTML = teste + (nfPode() ? lista + config : config + lista);
}
const nfDoc = d => { d = String(d || ""); return d.length === 14 ? d.replace(/^(..)(...)(...)(....)(..)$/, "$1.$2.$3/$4-$5") : d.length === 11 ? d.replace(/^(...)(...)(...)(..)$/, "$1.$2.$3-$4") : d; };

function formNfDados() {
  const e = NF.r.empresa || {}, tem = {}; for (const s of e.servicos || []) tem[s.codigo] = s; const cods = [...new Set([...nfServicos(), ...Object.keys(tem)])];
  janela("Dados fiscais", "Peça ao contador. Dado errado faz o governo recusar a nota.", '<div id="xn-w">' + campo("xn-c", "CNPJ da empresa", { v: nfDoc(e.cnpj), ph: "00.000.000/0000-00", max: 20 }) +
    linhaC(campo("xn-r", "Regime", { op: [["", "Escolha"], ["mei", "MEI"], ["simples", "Simples Nacional (ME ou EPP)"]], v: e.regime }), campo("xn-a", "Alíquota do Simples (%)", { num: 1, v: brNum(e.aliquota_simples), ph: "Ex.: 6", max: 6 })) +
    linhaC(campo("xn-m", "Código da cidade no IBGE", { v: e.municipio || "5003702", max: 7 }), campo("xn-i", "Inscrição municipal (se o contador pedir)", { v: e.inscricao_municipal, max: 15 })) + '<p class="miudo" style="margin:6px 0 0">5003702 é Dourados.</p>' +
    '<fieldset style="border:0;padding:0;margin:14px 0 0"><legend class="miudo" style="padding:0">Serviços que a empresa faz</legend>' + cods.map(k => '<label class="inline" style="margin-top:8px"><input type="checkbox" data-xns="' + k + '"' + (tem[k] || (!e.cnpj && cods.length === 1) ? " checked" : "") + '> ' + esc(NF_SERV[k] || k) + '</label>').join("") + '</fieldset>' +
    '<details style="margin-top:14px"' + (e.ibscbs ? " open" : "") + '><summary>Impostos novos (IBS e CBS)</summary><p class="miudo" style="margin:8px 0 0">O Simples precisa disto a partir de 01/03/2027. Só ligue quando o contador passar os códigos.</p><label class="inline"><input type="checkbox" id="xn-b"' + (e.ibscbs ? " checked" : "") + '> Enviar os impostos novos na nota</label><div id="xn-t">' +
      cods.map(k => { const s = tem[k] || {}; return '<div data-xnt="' + k + '"><p style="margin:12px 0 0"><strong>' + esc(NF_SERV[k] || k) + '</strong></p><div class="linha">' + campo("xn-n" + k, "NBS", { v: s.nbs, max: 12 }) + campo("xn-l" + k, "cClassTrib", { v: s.classe, max: 6 }) + campo("xn-o" + k, "cIndOp", { v: s.operacao, max: 6 }) + '</div></div>'; }).join("") + '</div></details></div>', "Salvar",
    async () => {
      const r = val("xn-r"), marcados = [...document.querySelectorAll("[data-xns]")].filter(i => i.checked).map(i => i.dataset.xns), b = $("xn-b").checked;
      if (!r) throw new Error("Escolha o regime da empresa."); if (r === "simples" && !(numV("xn-a") > 0)) throw new Error("Falta a alíquota do Simples. O contador informa."); if (!marcados.length) throw new Error("Marque pelo menos um serviço.");
      await nfApi("nf_empresa", { cnpj: val("xn-c"), regime: r, aliquota_simples: r === "simples" ? numV("xn-a") : null, municipio: val("xn-m"), inscricao_municipal: val("xn-i"), ...(e.serie ? { serie: e.serie } : {}), ibscbs: b, servicos: marcados.map(k => ({ codigo: k, nbs: val("xn-n" + k), classe: val("xn-l" + k), operacao: val("xn-o" + k) })) });
      await carregarNota(); mostrar($("nf-msg"), "Dados fiscais salvos.", "ok");
    });
  const ver = () => { $("xn-a").closest("label").classList.toggle("esconde", val("xn-r") !== "simples"); $("xn-t").classList.toggle("esconde", !$("xn-b").checked); document.querySelectorAll("[data-xns]").forEach(i => document.querySelector('[data-xnt="' + i.dataset.xns + '"]').classList.toggle("esconde", !i.checked)); };
  $("xn-w").onchange = ver; ver(); // preso no formulário, não na janela: ela é usada pelas outras abas
}
function formNfCert() {
  janela("Certificado digital A1", "É o arquivo .pfx ou .p12 da empresa. Ele vai direto para o emissor e fica guardado embaralhado.", '<label>Arquivo do certificado<input type="file" id="xc-f" accept=".pfx,.p12,application/x-pkcs12"></label><label>Senha do certificado<input type="password" id="xc-s" maxlength="120" autocomplete="new-password"></label><p class="miudo" style="margin:8px 0 0">Nunca mande este arquivo e a senha por WhatsApp. Quem tem os dois assina em nome da empresa.</p>', "Enviar",
    async () => {
      const f = $("xc-f").files[0], senha = $("xc-s").value; if (!f) throw new Error("Escolha o arquivo do certificado."); if (!/\.(pfx|p12)$/i.test(f.name)) throw new Error("O arquivo precisa terminar em .pfx ou .p12."); if (f.size > 60000) throw new Error("Este arquivo é grande demais para ser um certificado."); if (!senha) throw new Error("Escreva a senha do certificado.");
      const arquivo = await new Promise((ok, ruim) => { const l = new FileReader(); l.onload = () => ok(String(l.result).split(",")[1] || ""); l.onerror = () => ruim(new Error("Não deu para ler o arquivo.")); l.readAsDataURL(f); });
      const c = await nfApi("nf_convite"); if (!/^https:\/\/[a-z0-9.-]+\.automatikai\.cloud\/certificado$/.test(c.endereco || "")) throw new Error("Endereço do emissor inválido. Avise o suporte.");
      let r, d = {}; try { r = await fetch(c.endereco, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ convite: c.convite, arquivo, senha }) }); d = await r.json(); } catch (x) { throw new Error("O emissor não respondeu. Tente de novo em instantes."); }
      if (!r.ok) throw new Error(d.erro || "Não deu para guardar o certificado."); $("xj-c").innerHTML = ""; await carregarNota(); mostrar($("nf-msg"), "Certificado guardado.", "ok");
    });
}

// Dados do atendimento que entram na nota
function nfDoEvento(e, x) {
  const desc = String(e.descricao || ""), pega = k => ((desc.match(new RegExp("^" + k + ":\\s*([^\\n,]+)", "m")) || [])[1] || "").trim(), sv = servicosDoEvento(e), nomes = [...new Set(sv.map(nomeSv))].join(" + ");
  const v = x.pacote ? valorServicos(e, [e.id]) : x.ajuste != null ? Number(x.ajuste) : valorServicos(e, []), f = freteDe(e), avisos = [];
  if (x.pacote) avisos.push("Este atendimento usou pacote ou clube. Se a nota já saiu quando o cliente pagou o pacote, não emita outra."); if (f && f.taxa) avisos.push("O leva e traz (" + reais(f.taxa) + ") não entra nesta nota."); if (/^Convênio:\s*\S/m.test(desc)) avisos.push("Atendimento por convênio: confirme com o contador quem é o cliente da nota.");
  return { origem: "evento:" + e.id, data: String(e.inicio).slice(0, 10), valor: v, cliente: tipo() === "clinica" ? pega("Paciente") || pega("Cliente") : pega("Cliente"), descricao: tipo() === "clinica" ? "" : nomes, servico: !ePet() ? "" : /banho|tosa|hosped|creche|hidrata|unha/.test(normRm(nomes)) ? "050801" : /consulta|vacina|cirurgia|exame|retorno/.test(normRm(nomes)) ? "050101" : "", avisos };
}
function formNfEmitir(n) {
  const e = NF.r.empresa, s = e.servicos, op = s.length > 1 ? [["", "Escolha"], ...s.map(x => [x.codigo, NF_SERV[x.codigo] || x.codigo])] : null, sv = s.some(x => x.codigo === n.servico) ? n.servico : "";
  janela("Emitir nota fiscal", NF.r.teste ? "Modo de teste: a nota sai sem validade." : "Confira antes: depois de emitida, só cancelando.", (n.avisos || []).map(a => '<p class="miudo" style="background:var(--ambar-claro);border-radius:9px;padding:8px 10px;margin:0 0 8px">' + esc(a) + '</p>').join("") +
    linhaC(campo("xe-v", "Valor (R$)", { num: 1, v: n.valor > 0 ? Number(n.valor).toFixed(2).replace(".", ",") : "", max: 12 }), campo("xe-d", "Dia do serviço", { tipo: "date", v: n.data })) + (op ? campo("xe-s", "Tipo de serviço", { op, v: sv }) : "") + campo("xe-t", "O que foi feito", { v: n.descricao, max: 300, ph: tipo() === "clinica" ? "Vazio = nome geral do serviço" : "Ex.: Corte e barba" }) +
    (tipo() === "clinica" ? '<p class="miudo" style="margin:6px 0 0">Não escreva doença nem detalhe do tratamento.</p>' : "") + linhaC(campo("xe-c", "CPF ou CNPJ do cliente (opcional)", { v: nfDoc(n.documento), max: 20 }), campo("xe-n", "Nome do cliente", { v: n.cliente, max: 150 })) + '<p class="miudo" style="margin:6px 0 0">Sem CPF ou CNPJ, a nota sai sem o nome do cliente.</p>', "Emitir nota",
    async () => {
      const v = numV("xe-v"), doc = val("xe-c").replace(/[^0-9a-z]/gi, ""); if (!(v > 0)) throw new Error("Escreva o valor da nota."); if (!val("xe-d")) throw new Error("Escolha o dia do serviço."); if (val("xe-d") > hojeISO()) throw new Error("O serviço ainda não aconteceu."); if (op && !val("xe-s")) throw new Error("Escolha o tipo de serviço."); if (doc && !val("xe-n")) throw new Error("Escreva o nome do cliente.");
      mostrar($("xj-m"), "Enviando ao governo… pode levar até 1 minuto."); const r = await nfApi("nf_emitir", { origem: n.origem, valor: cent(v).toFixed(2), data: val("xe-d"), servico: op ? val("xe-s") : s[0].codigo, descricao: val("xe-t"), cliente: doc ? { documento: doc, nome: val("xe-n") } : null });
      const t = r.nota; if (t.situacao === "recusada") { nfAtualiza(t); throw new Error(t.motivo || "O governo recusou a nota."); }
      const m = t.ja_existia ? "Este atendimento já tinha nota: " + nfSit(t)[1].toLowerCase() + "." : t.situacao === "autorizada" ? "Nota nº " + t.numero + " emitida." : "Nota enviada, esperando o governo. Ela se resolve sozinha: não precisa emitir de novo."; nfAtualiza(t);
      const na = !$("s-nota").classList.contains("esconde"); mostrar($(na ? "nf-msg" : "msg-geral"), m, "ok"); if (!na) scrollTo(0, 0);
    });
}
function nfAtualiza() { if (!$("s-nota").classList.contains("esconde")) carregarNota(true); }
async function nfAbrirEvento(id) {
  const e = AG.evs.find(x => String(x.id) === id); if (!e) throw new Error("Atualize a Agenda e tente de novo.");
  const neg = String(D.negocio.id), r = await nfApi("nf_estado", { mes: hojeISO().slice(0, 7), origem: "evento:" + e.id, id_evento: e.id }); if (neg !== String(D.negocio.id)) return; NF.r = r; NF.neg = neg; NF.mes = hojeISO().slice(0, 7); NF.n++;
  if ($("dlg-evento").open) $("dlg-evento").close();
  if (!nfPode()) { abrirAba("nota"); return void setTimeout(() => mostrar($("nf-msg"), r.ligado ? "Antes de emitir, termine a configuração abaixo." : "", "erro"), 0); }
  const n = r.nota; if (n && n.situacao !== "recusada") return janela("Nota fiscal deste atendimento", "", '<p style="margin:0"><span class="etiqueta ' + nfSit(n)[0] + '">' + nfSit(n)[1] + '</span> ' + (n.numero ? "Nota nº " + esc(n.numero) + ", " : "") + reais(n.valor) + '</p>' + (n.motivo ? '<p class="miudo">' + esc(n.motivo) + '</p>' : "") + '<div class="acoes">' + (n.tem_arquivo ? '<button type="button" class="peq" data-nf="pdf" data-id="' + n.id + '">Abrir nota</button>' : "") + '</div>', "", null);
  const d = nfDoEvento(e, r); if (n) { d.documento = n.documento; d.avisos.unshift("Última tentativa recusada: " + (n.motivo || "")); } formNfEmitir(d);
}
// O Safari bloqueia janela aberta depois de espera: abre vazia no toque e preenche quando o arquivo chega
async function nfPdf(id) {
  const w = window.open("", "_blank"); try { const r = await nfApi("nf_pdf", { id }), b = atob(r.pdf), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const url = URL.createObjectURL(new Blob([u], { type: "application/pdf" })); if (w) w.location = url; else { const a = document.createElement("a"); a.href = url; a.download = "nota-" + id + ".pdf"; a.click(); } setTimeout(() => URL.revokeObjectURL(url), 120000); } catch (e) { if (w) w.close(); throw e; }
}
const botaoNota = e => DONO && !e.bloqueio && !e.dia_todo && passou(e) && e.presenca !== "faltou" ? '<button type="button" class="sec peq" data-nfev="' + esc(e.id) + '">Nota fiscal</button> ' : "";
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-nfev],[data-nf]"); if (!b || b.disabled) return; const x = b.dataset, na = x.nfev !== undefined, alvo = na ? ($("dlg-evento").open ? "ev-msg" : "msg-geral") : $("dlg-x").open ? "xj-m" : "nf-msg"; b.disabled = true;
  try {
    if (na) { mostrar($(alvo), "Abrindo…"); await nfAbrirEvento(x.nfev); mostrar($(alvo), ""); return; } const n = ((NF.r || {}).notas || []).find(z => String(z.id) === x.id); mostrar($(alvo), "");
    if (x.nf === "dados") formNfDados(); else if (x.nf === "cert") formNfCert(); else if (x.nf === "pdf") await nfPdf(x.id);
    else if (x.nf === "ant" || x.nf === "prox") { const d = new Date(NF.mes + "-15T12:00"); d.setMonth(d.getMonth() + (x.nf === "ant" ? -1 : 1)); NF.mes = d.getFullYear() + "-" + pad(d.getMonth() + 1); await carregarNota(); }
    else if (x.nf === "tirar") { if (confirm("Apagar o certificado? Sem ele não dá para emitir nem cancelar nota.")) { await nfApi("nf_cert_apagar"); await carregarNota(); mostrar($("nf-msg"), "Certificado apagado.", "ok"); } }
    else if (x.nf === "denovo") formNfEmitir({ origem: n.origem, data: n.data, valor: n.valor, cliente: n.cliente, documento: n.documento, descricao: n.descricao, servico: n.servico, avisos: [n.motivo].filter(Boolean) });
    else if (x.nf === "cancelar") janela("Cancelar nota nº " + n.numero, reais(n.valor) + (n.cliente ? ", " + n.cliente : ""), campo("xk-t", "Motivo", { op: [["1", "Erro na nota"], ["2", "Serviço não foi prestado"], ["9", "Outro"]] }) + campo("xk-m", "Explique em uma frase", { area: 2, max: 250, ph: "Ex.: valor digitado errado pelo atendente" }) + '<p class="miudo" style="margin:8px 0 0">Não dá para desfazer o cancelamento.</p>', "Cancelar nota", async () => { if (val("xk-m").length < 15) throw new Error("Escreva pelo menos 15 letras. O governo exige."); mostrar($("xj-m"), "Enviando ao governo…"); const r = await nfApi("nf_cancelar", { id: n.id, tipo: val("xk-t"), motivo: val("xk-m") }); await carregarNota(true); const t = r.nota; if (t.situacao === "autorizada") throw new Error(t.motivo || "A nota não foi cancelada."); mostrar($("nf-msg"), t.situacao === "cancelada" ? "Nota cancelada." : "Cancelamento enviado, esperando o governo.", "ok"); }, true);
  } catch (e) { mostrar($(alvo), e.message, "erro"); } finally { b.disabled = false; }
});
$("nf-nova").onclick = () => formNfEmitir({ origem: "avulsa:" + novaChave(), data: hojeISO(), avisos: ["Use só para atendimento que não está na Agenda. Para os outros, abra o atendimento na Agenda, senão a nota pode sair repetida."] });
setInterval(() => { if (D && DONO && NF.r && !document.hidden && !$("s-nota").classList.contains("esconde") && !$("dlg-x").open && (NF.r.notas || []).some(nfAberta)) carregarNota(true); }, 20000);
