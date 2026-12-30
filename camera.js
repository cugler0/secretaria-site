// Leitura de código de barras pela câmera (Estoque e Vendas). Usa o leitor do próprio navegador quando existe; senão, a biblioteca ZXing (licença MIT).
const codN = c => String(c || "").trim().replace(/^0+(?=\d)/, "");
const produtoDoCodigo = c => EQ.l.find(p => p.codigo && codN(p.codigo) === codN(c));
// Confere o dígito final dos códigos de produto, para não aceitar leitura errada
function codigoValido(c) { if (!/^(\d{8}|\d{12,13})$/.test(c)) return c.length >= 4 && c.length <= 60; const d = [...c].map(Number), v = d.pop(); return (10 - d.reverse().reduce((t, n, i) => t + n * (i % 2 ? 1 : 3), 0) % 10) % 10 === v; }
const CAM = { fluxo: null, vez: 0, fn: null, som: null, vistos: {}, ult: "", iguais: 0 };
let zxingP = null;
const carregarZxing = () => zxingP || (zxingP = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "zxing.min.js"; s.onload = () => ok(self.ZXing); s.onerror = () => { zxingP = null; s.remove(); no(new Error("Não deu para carregar o leitor. Confira a internet e tente de novo.")); }; document.head.appendChild(s); }));
async function criarLeitor() {
  try { if ("BarcodeDetector" in self) { const q = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf"], t = await BarcodeDetector.getSupportedFormats(), f = q.filter(x => t.includes(x)); if (f.includes("ean_13")) { const b = new BarcodeDetector({ formats: f }); return async v => { const r = await b.detect(v); return r.length ? r[0].rawValue : ""; }; } } } catch (e) {}
  const Z = await carregarZxing(), F = Z.BarcodeFormat, h = new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.ITF]], [Z.DecodeHintType.TRY_HARDER, true]]), m = new Z.MultiFormatReader(), c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }); m.setHints(h);
  return async v => { const L = v.videoWidth, A = v.videoHeight; if (!L) return ""; const e = Math.min(1, 1000 / L); c.width = Math.round(L * e); c.height = Math.round(A * .6 * e); x.drawImage(v, 0, A * .2, L, A * .6, 0, 0, c.width, c.height); try { return m.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)))).getText(); } catch (err) { return ""; } finally { m.reset(); } };
}
function bipe(bom) { try { const a = CAM.som, o = a.createOscillator(), g = a.createGain(); o.frequency.value = bom ? 1180 : 300; g.gain.value = .12; o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + (bom ? .1 : .3)); } catch (e) {} try { if (navigator.vibrate) navigator.vibrate(bom ? 60 : [80, 60, 80]); } catch (e) {} }
const avisoCam = (t, tipo) => mostrar($("cam-m"), t, tipo);
// Sem câmera, a janela continua servindo para o leitor
const semCamera = t => { $("cam-q").classList.add("esconde"); avisoCam(t + " Se tiver leitor de código de barras, pode passar o produto agora.", "erro"); };
function fecharCamera() { CAM.vez++; CAM.fn = null; if (CAM.fluxo) CAM.fluxo.getTracks().forEach(t => t.stop()); CAM.fluxo = null; $("cam-v").srcObject = null; try { if (CAM.som) CAM.som.close(); } catch (e) {} CAM.som = null; if ($("dlg-cam").open) $("dlg-cam").close(); }
async function abrirCamera(titulo, fn) {
  const vez = ++CAM.vez; CAM.fn = fn; CAM.vistos = {}; CAM.ult = ""; CAM.iguais = 0; $("cam-t").textContent = titulo; $("cam-extra").innerHTML = ""; $("cam-luz").classList.add("esconde"); $("cam-q").classList.remove("esconde"); avisoCam("Abrindo a câmera…"); $("dlg-cam").showModal();
  try { CAM.som = new (self.AudioContext || self.webkitAudioContext)(); CAM.som.resume(); } catch (e) {}
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return semCamera("Este navegador não abre a câmera. Use o Chrome ou o Safari, fora do Instagram ou do WhatsApp.", "erro");
  let f; try { f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } }); } catch (e) { if (vez === CAM.vez) semCamera(e.name === "NotAllowedError" ? "A câmera está bloqueada para este site. Toque no cadeado ao lado do endereço, libere a Câmera e tente de novo." : e.name === "NotFoundError" ? "Este aparelho não tem câmera." : e.name === "NotReadableError" ? "Outro aplicativo está usando a câmera. Feche ele e tente de novo." : "Não deu para abrir a câmera.", "erro"); return; }
  if (vez !== CAM.vez) return f.getTracks().forEach(t => t.stop());
  CAM.fluxo = f; const v = $("cam-v"), tr = f.getVideoTracks()[0]; v.srcObject = f; try { await v.play(); } catch (e) {}
  try { const cp = tr.getCapabilities ? tr.getCapabilities() : {}; if (cp.focusMode && cp.focusMode.includes("continuous")) tr.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {}); if (cp.torch) { let on = false; $("cam-luz").classList.remove("esconde"); $("cam-luz").onclick = () => { on = !on; tr.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); $("cam-luz").textContent = on ? "Apagar luz" : "Acender luz"; }; $("cam-luz").textContent = "Acender luz"; } } catch (e) {}
  let ler; try { ler = await criarLeitor(); } catch (e) { if (vez === CAM.vez) semCamera(e.message); return; }
  if (vez !== CAM.vez) return; avisoCam("Aponte a câmera para o código, a um palmo de distância, ou use o leitor.");
  while (vez === CAM.vez) { let c = ""; try { c = v.readyState >= 2 ? String(await ler(v) || "").trim() : ""; } catch (e) {} if (vez !== CAM.vez) break; if (c && codigoValido(c)) await leuCodigo(c); await new Promise(r => setTimeout(r, 110)); }
}
// Só aceita depois de 2 leituras iguais. O mesmo código só vale de novo depois de sair da frente da câmera.
async function leuCodigo(c) {
  CAM.iguais = c === CAM.ult ? CAM.iguais + 1 : 1; CAM.ult = c; const ag = Date.now(), an = CAM.vistos[c] || 0; if (CAM.iguais < 2) return; CAM.vistos[c] = ag; if (ag - an < 1300) return; if (CAM.fn) await CAM.fn(c);
}
const garanteProdutos = async () => { if (EQ.neg !== String(D.negocio.id)) await lerProdutos(); };
async function lerNoEstoque() {
  abrirCamera("Ler código", async c => { await garanteProdutos(); const p = produtoDoCodigo(c); if (!p && !DONO) { bipe(false); return avisoCam("Código " + c + " não está cadastrado. Peça para o dono cadastrar.", "erro"); } bipe(true); fecharCamera(); if (p) acaoEstoque("escolha", p); else formProduto(null, c); });
}
async function lerNaVenda() {
  $("cam-extra").innerHTML = "";
  abrirCamera("Passar produtos", async c => {
    await garanteProdutos(); const p = produtoDoCodigo(c);
    if (!p) { bipe(false); avisoCam("Código " + c + " não está cadastrado.", "erro"); $("cam-extra").innerHTML = DONO ? '<button type="button" class="sec" id="cam-cad">Cadastrar este produto</button>' : ""; if (DONO) $("cam-cad").onclick = () => { fecharCamera(); formProduto(null, c, id => { const n = EQ.l.find(x => x.id === id); if (n) porNaVenda(n, true); }); }; return; }
    if (p.uso) { bipe(false); $("cam-extra").innerHTML = ""; return avisoCam(p.nome + " é material de uso, não é para vender.", "erro"); }
    porNaVenda(p, true); bipe(true); $("cam-extra").innerHTML = ""; const i = VD.itens.find(x => x.produto_id === p.id); avisoCam(p.nome + ", " + reais(p.preco) + (Number(i.qtd) > 1 ? ". Agora são " + qtdBR(i.qtd) : "") + ". Total: " + reais(totVenda().t), "ok");
  });
}
$("eq-cam").onclick = lerNoEstoque; $("vd-cam").onclick = lerNaVenda; $("cam-x").onclick = fecharCamera; $("dlg-cam").addEventListener("cancel", ev => { ev.preventDefault(); fecharCamera(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && $("dlg-cam").open) fecharCamera(); });

// ---------- Leitor de código de barras (USB ou Bluetooth) ----------
// O leitor funciona como um teclado muito rápido que aperta Enter no fim. A velocidade separa o leitor de quem digita.
const LT = { txt: "", t0: 0, t: 0, el: null, antes: "" };
const abaAtual = () => (document.querySelector('nav.abas [aria-selected="true"]') || {}).dataset?.aba;
async function leitorLeu(c) {
  await garanteProdutos();
  if ($("dlg-cam").open) { if (CAM.fn) await CAM.fn(c); return; }
  if ($("dlg-x").open) { if (!$("xp-cod")) return; $("xp-cod").value = c; const o = produtoDoCodigo(c); mostrar($("xj-m"), o ? "Atenção: esse código já é do produto " + o.nome + "." : "Código lido.", o ? "erro" : "ok"); return; }
  const p = produtoDoCodigo(c), a = abaAtual();
  if (a === "vendas") { if (p) { if (porNaVenda(p, true) !== false) mostrar($("vd-msg"), p.nome + " na venda.", "ok"); } else if (DONO) formProduto(null, c, id => { const n = EQ.l.find(x => x.id === id); if (n) porNaVenda(n, true); }); else mostrar($("vd-msg"), "Código " + c + " não está cadastrado. Peça para o dono cadastrar.", "erro"); }
  else if (a === "estoque" && $("eq-imp").classList.contains("esconde")) { if (p) acaoEstoque("escolha", p); else if (DONO) formProduto(null, c); else mostrar($("eq-msg"), "Código " + c + " não está cadastrado. Peça para o dono cadastrar.", "erro"); }
}
document.addEventListener("keydown", ev => {
  if (!D || !["vendas", "estoque"].includes(abaAtual()) || ev.ctrlKey || ev.altKey || ev.metaKey) return; const ag = performance.now(), el = ev.target;
  if (ev.key === "Enter" || ev.key === "Tab") {
    const s = LT.txt, rapido = s.length >= 6 && ag - LT.t < 120 && (LT.t - LT.t0) / (s.length - 1) < 45; LT.txt = ""; if (!rapido || !/^[0-9A-Za-z.\-]+$/.test(s) || !/\d{4}/.test(s) || !codigoValido(s)) return;
    ev.preventDefault(); ev.stopPropagation(); if (LT.el && "value" in LT.el && LT.el.tagName !== "BUTTON" && LT.el.tagName !== "SELECT") { LT.el.value = ["vd-busca", "eq-busca", "xp-cod"].includes(LT.el.id) ? "" : LT.antes; LT.el.dispatchEvent(new Event("input", { bubbles: true })); }
    leitorLeu(s).catch(e => mostrar($("msg-geral"), e.message, "erro")); return;
  }
  if (ev.key.length !== 1) return; if (!LT.txt || ag - LT.t > 120) { LT.txt = ""; LT.t0 = ag; LT.el = el; LT.antes = el && "value" in el ? el.value : ""; } LT.txt += ev.key; LT.t = ag;
}, true);
