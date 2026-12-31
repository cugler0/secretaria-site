// Topo da Agenda: clientes esperando a equipe. Dá para ler a conversa, responder pelo número da loja e devolver para a secretária.
const AT = { l: [], vistos: null, id: null, t: 0, ocupado: false, msgs: "" };
const semEla = () => { const n = D.negocio, h = n.robo_horarios, g = n.robo_agora || {}; return n.robo_ativo === false ? "A secretária está pausada: quem responde é a equipe." : h && h.ativo && g.dentro === false ? "Fora do horário da secretária: quem responde é a equipe." : ""; };
const haQuanto = d => { const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 6e4)); return m < 1 ? "agora" : m < 60 ? "há " + m + " min" : m < 1440 ? "há " + Math.floor(m / 60) + " h" : "há " + Math.floor(m / 1440) + (m < 2880 ? " dia" : " dias"); };
async function carregarAtender() {
  if (!D || !D.negocio) return; const neg = String(D.negocio.id); if (AT.neg && AT.neg !== neg) { AT.neg = neg; AT.vistos = null; AT.l = []; desenharAtender(); } if (AT.ocupado) return; AT.ocupado = true; AT.t = Date.now();
  try {
    const r = await api("x_atender_listar"); if (String(D.negocio.id) !== neg) { AT.t = 0; return; }
    AT.neg = neg;
    AT.l = r.lista || []; const esp = AT.l.filter(x => x.espera), chave = x => x.id + "|" + (x.mudo ? x.novas : x.desde), novos = AT.vistos ? esp.filter(x => !AT.vistos.has(chave(x))) : [];
    AT.vistos = new Set(esp.map(chave)); desenharAtender();
    if (novos.length) { bipAtender(); try { if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification((novos[0].nome || "Um cliente") + " está esperando a equipe"); } catch (e) {} }
  } catch (e) {} finally { AT.ocupado = false; }
}
function desenharAtender() {
  const esp = AT.l.filter(x => x.espera), l = [...esp, ...AT.l.filter(x => !x.espera)], aba = document.querySelector('nav.abas [data-aba="agenda"]');
  aba.innerHTML = "Agenda" + (esp.length ? ' <span class="at-num" aria-label="' + esp.length + (esp.length === 1 ? " cliente esperando" : " clientes esperando") + '">' + esp.length + '</span>' : "");
  $("at-box").innerHTML = l.map(x => '<div class="at-item' + (x.espera ? "" : " at-calmo") + '"><div class="at-txt"><strong>' + esc(x.nome || telBonito(x.tel)) + (x.espera ? x.mudo ? " respondeu" : " está esperando a equipe" : " está com a equipe") + '</strong><div class="miudo">' + (x.nome ? esc(telBonito(x.tel)) + ", " : "") + haQuanto(x.espera ? x.desde : x.humano_em) + (x.espera && x.mudo && x.novas > 1 ? ", " + x.novas + " mensagens" : "") + '</div>' + (x.espera && x.ultima ? '<p>“' + esc(x.ultima.length > 180 ? x.ultima.slice(0, 180) + "…" : x.ultima) + '”</p>' : "") + '<div class="miudo">' + (semEla() || (x.mudo ? "A secretária está quieta nesta conversa." : "A secretária continua respondendo até alguém da equipe entrar.")) + '</div></div><div class="acoes"><button type="button" class="' + (x.espera ? "" : "sec ") + 'peq" data-at="ver" data-id="' + x.id + '">' + (x.espera ? "Responder" : "Abrir conversa") + '</button><button type="button" class="sec peq" data-at="ok" data-id="' + x.id + '">Atendido</button></div></div>').join("");
}
let somAt; addEventListener("pointerdown", () => { try { somAt = somAt || new (window.AudioContext || window.webkitAudioContext)(); if (somAt.state === "suspended") somAt.resume(); } catch (e) {} });
function bipAtender() { if (!somAt || somAt.state !== "running") return; try { [0, .25].forEach(t => { const o = somAt.createOscillator(), g = somAt.createGain(), a = somAt.currentTime + t; o.frequency.value = 880; g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(.3, a + .02); g.gain.exponentialRampToValueAtTime(.0001, a + .2); o.connect(g); g.connect(somAt.destination); o.start(a); o.stop(a + .22); }); } catch (e) {} }
async function atendido(id) {
  await api("x_atender_resolver", { id }); AT.l = AT.l.filter(x => String(x.id) !== String(id)); desenharAtender(); mostrar($("msg-geral"), semEla() ? "Pronto. Se ele escrever de novo, volta a aparecer aqui." : "Pronto. A secretária volta a responder esse cliente.", "ok");
}
$("at-box").addEventListener("click", async ev => {
  const b = ev.target.closest("[data-at]"); if (!b) return; if (b.dataset.at === "ver") return abrirConversa(b.dataset.id); b.disabled = true;
  try { await atendido(b.dataset.id); } catch (e) { b.disabled = false; mostrar($("msg-geral"), e.message, "erro"); }
});
function abrirConversa(id) {
  const x = AT.l.find(y => String(y.id) === String(id)); if (!x) return; AT.id = String(id); AT.msgs = ""; $("ac-t").textContent = x.nome || telBonito(x.tel); $("ac-s").textContent = telBonito(x.tel) + (x.motivo ? ". " + x.motivo : ""); $("ac-l").innerHTML = '<p class="vazio">Carregando…</p>'; $("ac-x").value = ""; $("ac-env").disabled = false; mostrar($("ac-m"), ""); $("dlg-at").showModal(); lerConversa(true);
}
function desenharMensagens(r) {
  const l = $("ac-l"), h = r.mensagens.map(m => '<div class="at-m at-' + m.quem + '"><div class="miudo">' + (m.quem === "cliente" ? "Cliente" : m.quem === "equipe" ? "Equipe" : "Secretária") + ", " + new Date(m.em * 1000).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + (m.falhou ? ", <strong>não chegou</strong>" : "") + '</div>' + (m.texto ? '<div>' + esc(m.texto).replace(/\n/g, "<br>") + '</div>' : "") + m.anexos.map(a => /^https:\/\//.test(a.url) ? '<a href="' + escA(a.url) + '" target="_blank" rel="noopener">Abrir ' + esc(a.tipo.toLowerCase()) + '</a>' : '<div class="miudo">[' + esc(a.tipo) + ']</div>').join(" ") + '</div>').join("") || '<p class="vazio">Nenhuma mensagem.</p>';
  if (h !== AT.msgs) { const fim = !AT.msgs || l.scrollHeight - l.scrollTop - l.clientHeight < 60; AT.msgs = h; l.innerHTML = h; if (fim) l.scrollTop = l.scrollHeight; }
  $("ac-resp").classList.toggle("esconde", !r.pode); $("ac-env").classList.toggle("esconde", !r.pode); $("ac-fora").classList.toggle("esconde", r.pode);
}
async function lerConversa(primeira) {
  const id = AT.id; if (!id || AT.lendo) return; AT.lendo = true;
  try { const r = await api("x_atender_ver", { id }); if (AT.id === id) desenharMensagens(r); } catch (e) { if (AT.id === id && primeira) { $("ac-l").innerHTML = ""; mostrar($("ac-m"), e.message, "erro"); } } finally { AT.lendo = false; }
}
$("ac-env").onclick = async () => {
  const id = AT.id, t = $("ac-x").value.trim(); if (!t) { $("ac-x").focus(); return mostrar($("ac-m"), "Escreva a mensagem.", "erro"); } $("ac-env").disabled = true; mostrar($("ac-m"), "Enviando…");
  try { const r = await api("x_atender_enviar", { id, texto: t }); if (AT.id !== id) return; $("ac-x").value = ""; mostrar($("ac-m"), semEla() ? "Enviada. Quando terminar, toque em Atendido." : "Enviada. A secretária fica quieta até você tocar em Atendido.", "ok"); desenharMensagens(r); $("ac-l").scrollTop = 1e6; carregarAtender(); }
  catch (e) { if (AT.id === id) mostrar($("ac-m"), e.message, "erro"); } finally { $("ac-env").disabled = false; }
};
$("ac-x").addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $("ac-env").click(); } });
$("ac-ok").onclick = async () => { $("ac-ok").disabled = true; try { await atendido(AT.id); $("dlg-at").close(); } catch (e) { mostrar($("ac-m"), e.message, "erro"); } finally { $("ac-ok").disabled = false; } };
$("ac-fechar").onclick = () => { if ($("ac-x").value.trim() && !confirm("Fechar sem enviar o que você escreveu?")) return; $("dlg-at").close(); };
$("dlg-at").addEventListener("cancel", e => { if ($("ac-x").value.trim() && !confirm("Fechar sem enviar o que você escreveu?")) e.preventDefault(); }); $("dlg-at").addEventListener("close", () => { AT.id = null; });
setInterval(() => { if (!D) return; if (AT.id && !document.hidden) lerConversa(); if (Date.now() - AT.t > (document.hidden ? 115e3 : 28e3)) carregarAtender(); }, 8000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - AT.t > 8000) carregarAtender(); });
