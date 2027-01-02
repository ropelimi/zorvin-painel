// A RESPOSTA A UM STATUS APARECE COMO NO WHATSAPP (02/01)
//
// Pedido do Rodrigo: "Quando alguém responder um stories, precisa na conversa
// do Zorvin aparecer igual aparece no WhatsApp".
//
// O QUE ESTA PROVA GUARDA
//   1. "Você • Status" (ou o nome do contato), o sinal de status com a legenda
//      ou a palavra "Status", e a miniatura, na foto, no vídeo e no texto;
//   2. a citação comum continua igual: sem a palavra, sem miniatura, e botão;
//   3. a do status não é botão: não há mensagem para onde levar;
//   4. a miniatura que não é uma imagem nossa não é desenhada;
//   5. o banco sem o script 104: a resposta vai, e a citação diz que é status;
//   6. cabe no celular de 360, também com a legenda comprida.
//
// Os dados são inventados. `ZORVIN_RETRATOS=pasta` guarda as fotos das telas.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const RETRATOS = process.env.ZORVIN_RETRATOS;
const retrato = (page, nome) => (RETRATOS ? page.screenshot({ path: `${RETRATOS}/${nome}.jpg`, type: "jpeg", quality: 78 }) : null);
const nav = await abrirNavegador();

// ---- a conversa e as miniaturas, desenhadas aqui ----
let LINHA, MINI_A, MINI_B;
{
  const ctx = await nav.newContext(); const page = await ctx.newPage();
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  LINHA = await page.evaluate(() => {
    const id = document.querySelector("[data-conversa-nome]").getAttribute("data-conversa-id");
    return globalThis.__TABELAS.conversas.find((c) => String(c.id) === id).advogado_id;
  });
  [MINI_A, MINI_B] = await page.evaluate(() => [["#1b2a6b", "#f2a65a", "#ffe9b8"], ["#0f5f57", "#8fd3b6", "#fff7d6"]].map(([a, b, c]) => {
    const t = document.createElement("canvas"); t.width = 72; t.height = 128;
    const p = t.getContext("2d"), g = p.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, a); g.addColorStop(1, b); p.fillStyle = g; p.fillRect(0, 0, 72, 128);
    p.fillStyle = c; p.beginPath(); p.arc(36, 56, 13, 0, 7); p.fill();
    p.fillStyle = a; p.beginPath(); p.moveTo(0, 96); p.lineTo(26, 68); p.lineTo(44, 88); p.lineTo(58, 74); p.lineTo(72, 92); p.lineTo(72, 128); p.lineTo(0, 128); p.fill();
    return t.toDataURL("image/jpeg", 0.8);
  }));
  await ctx.close();
}
const CONVERSA = "conversa-do-status", LONGA = "Promoção de verão: toda a linha de praia com desconto até domingo, nas duas lojas e no site";
const ha = (min) => new Date(Date.now() - min * 60e3).toISOString();
const msg = (id, texto, min, mais = {}) => ({ id, conversa_id: CONVERSA, origem: "contato", tipo: "texto", texto, criado_em: ha(min), status: "recebida", id_uazapi: `uz-${id}`, ...mais });
const cita = (previa, autor, mais = {}) => ({ responder_id_uazapi: "STATUS-1", resposta_previa: previa, resposta_autor: autor, resposta_status: true, ...mais });
const MENSAGENS = [
  msg("rs-video", "Que lugar lindo! Feliz ano novo", 50, cita("🎥 Vídeo", "advogado", { resposta_miniatura: MINI_A })),
  msg("rs-nossa", "Obrigado! Um ótimo ano para você também", 48, { origem: "advogado", status: "enviada", enviado_por: "Rodrigo Sousa", enviado_por_id: "u1" }),
  msg("rs-foto", "Ainda tem do tamanho M?", 40, cita(LONGA, "advogado", { resposta_miniatura: MINI_B })),
  msg("rs-texto", "Oba, estarei lá!", 30, cita("Abrimos no sábado, às 10h", "advogado")),
  msg("rs-dela", "Parabéns pela inauguração!", 20, { origem: "advogado", status: "enviada", enviado_por: "Rodrigo Sousa", enviado_por_id: "u1", ...cita("📷 Foto", "contato", { resposta_miniatura: MINI_B }) }),
  msg("rs-comum", "Sim, pode ser", 10, { responder_id_uazapi: "uz-rs-nossa", resposta_previa: "Obrigado! Um ótimo ano para você também", resposta_autor: "advogado" }),
  msg("rs-estranha", "E esta aqui?", 5, cita("📷 Foto", "advogado", { resposta_miniatura: "https://fora.invalido/x.jpg" })),
];
const SEMENTE = {
  contatos: [{ id: "contato-do-status", nome: "Marina Prado", numero: "5511900004321" }],
  conversas: [{ id: CONVERSA, advogado_id: LINHA, contato_id: "contato-do-status", contato: { id: "contato-do-status", nome: "Marina Prado", numero: "5511900004321", foto_url: null },
                situacao: "aberto", nao_lidas: 0, ultima_mensagem: "E esta aqui?", ultima_atividade: ha(0), fixada: false, arquivada: false }],
  mensagens: MENSAGENS,
};
const LISTA = { ok: true, posso_postar: false, telefone: { id: "a1", nome: "Telefone", numero: "5511900000009" }, meus: [],
  autores: [{ chave: "5511900004321", numero: "5511900004321", nome: "Marina Prado", foto: null, contato_id: "contato-do-status",
    status: [{ id: "S1", tipo: "imagem", texto: "", cor: null, em: ha(60), segundos: null }] }] };

const estouros = [];
async function abrir({ largura = 1360, altura = 900, escuro = false, semColuna = false, escala = 1 } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: escala });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript((a) => {
    globalThis.__SEMENTE = a.semente;
    globalThis.__SOU_ADMIN = true;
    globalThis.__STATUS_PASSA_EM = 600000;
    if (a.semColuna) globalThis.__SEM_COLUNAS = { fila_envio: ["resposta_status"] };
    if (a.escuro) localStorage.setItem("zorvin_modo", "escuro");
  }, { semente: SEMENTE, escuro, semColuna });
  await page.route("**/ponte-de-mentira/**", (rota) => {
    const caminho = new URL(rota.request().url()).pathname.replace("/ponte-de-mentira", "");
    const corpo = caminho === "/status/estado" ? { ok: true, ligado: true, posta: "admin" }
      : /\/arquivo$/.test(caminho) ? { ok: true, url: MINI_A } : /^\/status\/[^/]+$/.test(caminho) ? LISTA : {};
    return rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(corpo) });
  });
  await page.goto(ENDERECO);
  await page.waitForSelector(`[data-conversa-nome][data-conversa-id="${CONVERSA}"]`, { timeout: 10000 });
  return { ctx, page };
}
async function esperar(fn, ms = 6000) {
  for (let t = 0; t < ms; t += 100) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 100)); }
  return false;
}
async function abrirConversa(page) {
  await page.locator(`[data-conversa-nome][data-conversa-id="${CONVERSA}"]`).first().click();
  await page.waitForSelector('[data-msg-id="rs-estranha"]', { timeout: 8000 });
  await page.waitForTimeout(700);
}
const citacao = (page, id) => page.evaluate((i) => {
  const e = document.querySelector(`[data-msg-id="${i}"] [data-citacao]`);
  if (!e) return null;
  const t = (s) => { const x = e.querySelector(s); return x ? x.textContent : null; };
  const img = e.querySelector("img");
  return { tag: e.tagName, status: e.hasAttribute("data-citacao-de-status"), autor: t("[data-citacao-autor]"), texto: t("[data-citacao-texto]"), tudo: e.textContent,
           mini: img ? img.getAttribute("src") : null, desenhou: Boolean(img && img.naturalWidth), leva: e.getAttribute("data-citacao-leva-a") };
}, id);

console.log("\n1. O status na conversa, no computador");
{
  const { ctx, page } = await abrir({ escala: 1.5 });
  await abrirConversa(page);
  const c = Object.fromEntries(await Promise.all(MENSAGENS.map(async (m) => [m.id, await citacao(page, m.id)])));
  const e = (id, autor, texto, mini) => c[id] && c[id].status && c[id].autor === autor && c[id].texto === texto && c[id].mini === mini && c[id].desenhou === Boolean(mini);
  ok("vídeo sem legenda: “Você • Status”, “Status” e a miniatura", e("rs-video", "Você • Status", "Status", MINI_A), JSON.stringify(c["rs-video"]).slice(0, 300));
  ok("foto com legenda: a legenda e a miniatura", e("rs-foto", "Você • Status", LONGA, MINI_B), JSON.stringify(c["rs-foto"]).slice(0, 300));
  ok("texto: o que estava escrito, sem miniatura", e("rs-texto", "Você • Status", "Abrimos no sábado, às 10h", null), JSON.stringify(c["rs-texto"]));
  ok("a nossa resposta ao status do contato leva o nome dele", e("rs-dela", "Marina Prado • Status", "Status", MINI_B), JSON.stringify(c["rs-dela"]).slice(0, 300));
  ok("a miniatura de fora não é desenhada", e("rs-estranha", "Você • Status", "Status", null), JSON.stringify(c["rs-estranha"]));
  ok("nenhuma delas é botão", ["rs-video", "rs-foto", "rs-texto", "rs-dela"].filter((i) => c[i] && c[i].tag === "DIV" && !c[i].leva).length === 4);
  const comum = c["rs-comum"];
  ok("a citação comum continua como era, e leva à mensagem", comum && !comum.status && comum.tag === "BUTTON" && comum.leva === "uz-rs-nossa" && comum.tudo === "VocêObrigado! Um ótimo ano para você também" && !comum.mini, JSON.stringify(comum));
  ok("quem não cita nada não ganha citação", c["rs-nossa"] === null);
  await retrato(page, "1-computador-claro");
  await ctx.close();
  const b = await abrir({ escuro: true, escala: 1.5 });
  await abrirConversa(b.page);
  await retrato(b.page, "2-computador-escuro");
  await b.ctx.close();
}

console.log("\n2. No celular de 360");
for (const escuro of [false, true]) {
  const { ctx, page } = await abrir({ largura: 360, altura: 740, escuro, escala: 2 });
  await abrirConversa(page);
  const fora = await page.evaluate(() => [...document.querySelectorAll("[data-citacao-de-status], [data-citacao-de-status] *")]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > window.innerWidth + 1 || r.left < -1); }).length + (document.documentElement.scrollWidth > window.innerWidth ? 1 : 0));
  ok(`${escuro ? "escuro" : "claro"}: nada passa da tela, com a legenda comprida`, fora === 0, String(fora));
  await page.locator('[data-msg-id="rs-video"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await retrato(page, `3-celular-${escuro ? "escuro" : "claro"}`);
  await ctx.close();
}

console.log("\n3. Respondendo pelo Zorvin");
for (const semColuna of [false, true]) {
  const { ctx, page } = await abrir({ semColuna });
  await esperar(() => page.locator('[data-ver-status-de="5511900004321"]').count());
  await page.locator('[data-ver-status-de="5511900004321"]').first().click();
  await page.waitForSelector("[data-responder-status]", { timeout: 6000 });
  await page.locator("[data-responder-status]").fill("Ficou ótimo!");
  await page.keyboard.press("Enter");
  const naFila = () => page.evaluate(() => (globalThis.__TABELAS.fila_envio || []).filter((f) => f.texto === "Ficou ótimo!"));
  await esperar(async () => (await naFila()).length > 0);
  const f = await naFila();
  ok(semColuna ? "sem o script 104, a resposta vai, uma vez, dizendo que é status" : "a resposta vai marcada como de status",
     f.length === 1 && f[0].responder_id_uazapi === "S1" && (semColuna ? !("resposta_status" in f[0]) && f[0].resposta_previa === "Status: 📷 Foto"
       : f[0].resposta_status === true && f[0].resposta_previa === "📷 Foto"), JSON.stringify(f));
  await ctx.close();
}
ok("sem erro na página", estouros.length === 0, estouros.join(" | "));

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
