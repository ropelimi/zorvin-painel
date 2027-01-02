// O STATUS DO WHATSAPP (30/12) — ver o dos contatos e postar o do telefone
//
// Pedido do Rodrigo: "ver os status dos contatos, e poder postar status
// também, igual funciona no WhatsApp Web".
//
// O QUE ESTA PROVA GUARDA
//   1. o ícone só existe com a ponte que diz ter o recurso (a de antes: 404);
//   2. a lista separa o que falta ver do já visto, e o visto fica guardado;
//   3. o arquivo é pedido só ao abrir, e a falha dele é dita;
//   4. responder grava na fila a mensagem que cita o status, e abre a conversa;
//   5. postar pede confirmação e diz sempre a quem vai; o clique dobrado é um
//      pedido só; a dúvida da Uazapi é dita e o rascunho fica;
//   6. só quem pode postar vê os botões; apagar é só do próprio status;
//   7. o Esc sai de dentro para fora e não mexe na conversa aberta atrás;
//   8. quem só vê a fila restrita não tem o ícone;
//   9. cabe no celular de 360, sem rolagem lateral;
//  10. (01/01) a lista tem a prévia de cada status, e só pede a da linha que
//      aparece; o que não abre mostra o contato;
//  11. (01/01) onde a ponte liga o visto nos dois lados, o que apareceu aqui é
//      contado a ela uma vez, o que não apareceu não é, e o que foi visto no
//      celular apaga aqui sem ninguém recarregar.
//
// A PONTE É FINGIDA; a de verdade é provada no repositório dela (seção 185).
// `ZORVIN_RETRATOS=pasta` guarda as fotos das telas, para olhar o desenho.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const RETRATOS = process.env.ZORVIN_RETRATOS;
const retrato = (page, nome) => (RETRATOS ? page.screenshot({ path: `${RETRATOS}/${nome}.jpg`, type: "jpeg", quality: 62 }) : null);
const nav = await abrirNavegador();
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
// Uma foto inventada, desenhada aqui: o retrato precisa de algo para mostrar.
const fotoDe = (url) => {
  const h = [...url].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="hsl(${h},80%,72%)"/><stop offset="1" stop-color="hsl(${(h + 150) % 360},45%,38%)"/></linearGradient></defs><rect width="720" height="1280" fill="url(#g)"/><circle cx="360" cy="520" r="110" fill="#fff3d6"/><path d="M0 900 L240 640 L420 860 L560 720 L720 900 V1280 H0Z" fill="hsl(${(h + 190) % 360},45%,24%)"/></svg>`;
};
const ha = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const s = (id, tipo, texto, h, mais = {}) => ({ id, tipo, texto, cor: null, em: ha(h), segundos: null, ...mais });

function lista({ posta = true, meus = [] } = {}) {
  return { ok: true, posso_postar: posta, telefone: { id: "a1", nome: "Dr. Jorge Mesquita", numero: "5511976378160" }, meus,
    autores: [
      { chave: "5511900000000", numero: "5511900000000", nome: "Marina Prado", foto: null, contato_id: "x",
        status: [s("S1", "texto", "Inauguração no sábado, às 10h. Venha tomar um café com a gente!", 5, { cor: "#1f5fd0" }), s("S2", "imagem", "A vista daqui", 1)] },
      { chave: "5511988887777", numero: "5511988887777", nome: "Padaria Bela Vista", foto: null, contato_id: null, status: [s("S3", "texto", "Pão quentinho", 3)] },
      { chave: "abc@lid", numero: null, nome: "Sem número", foto: null, contato_id: null, status: [s("S4", "fechado", "", 6)] },
    ] };
}

async function abrir({ estado = { status: 200, corpo: { ok: true, ligado: true, posta: "admin" } }, dados = lista(), ponte, largura = 1360, altura = 900, semente, passa = 600000, soAFila = false, rele = 0, escala = 1, escuro = false } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: escala });
  const page = await ctx.newPage();
  const estouros = [], pedidos = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript((a) => {
    globalThis.__SOU_ADMIN = true;
    if (a.soAFila) {
      globalThis.__PALAVRAS = { singular: "advogado", plural: "advogados", genero: "m", nome_da_fila_restrita: "núcleo" };
      globalThis.__SO_ENCAMINHADAS = true;
    }
    if (a.semente) globalThis.__SEMENTE = a.semente;
    globalThis.__RECUSAR_LEITURA = [];
    globalThis.__ESCRITA_SEM_EFEITO = [];
    globalThis.__ERRO_NA_GRAVACAO = {};
    globalThis.__STATUS_PASSA_EM = a.passa;
    if (a.rele) globalThis.__STATUS_RELE_EM = a.rele;
    if (a.escuro) localStorage.setItem("zorvin_modo", "escuro");
  }, { semente, passa, soAFila, rele, escuro });
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const req = rota.request(), u = new URL(req.url());
    const caminho = u.pathname.replace("/ponte-de-mentira", "");
    let corpo = null;
    try { corpo = req.postDataJSON(); } catch (_) { corpo = null; }
    if (caminho.startsWith("/status")) pedidos.push({ metodo: req.method(), caminho, busca: u.search, corpo });
    const dar = (r) => rota.fulfill({ status: r.status || 200, contentType: "application/json", body: JSON.stringify(r.corpo) });
    const r = ponte ? await ponte(req.method(), caminho, corpo) : null;
    if (r) return dar(r);
    if (caminho === "/status/estado") return dar(estado);
    if (/^\/status\/[^/]+\/arquivo$/.test(caminho)) return dar({ corpo: { ok: true, url: `https://arquivo.invalido/foto-${corpo.id}.svg`, mime: "image/svg+xml" } });
    if (/^\/status\/[^/]+\/apagar$/.test(caminho)) return dar({ corpo: { ok: true } });
    if (/^\/status\/[^/]+$/.test(caminho)) return dar({ corpo: req.method() === "GET" ? dados : { ok: true, id: "N1", recebem: 42, ficaram_de_fora: 0 } });
    return dar({ corpo: {} });
  });
  await page.route("https://arquivo.invalido/**", (rota) => (rota.request().url().includes("filme.webm") ? rota.fulfill({ status: 200, contentType: "video/webm", body: VIDEO }) : rota.request().url().endsWith(".svg")
    ? rota.fulfill({ status: 200, contentType: "image/svg+xml", body: fotoDe(rota.request().url()) }) : rota.fulfill({ status: 404, body: "" })));
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  return { ctx, page, estouros, pedidos };
}
const tem = (page, sel) => page.locator(sel).count();
async function esperar(fn, ms = 6000) {
  for (let t = 0; t < ms; t += 100) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 100)); }
  return false;
}
const clicar = (page, sel) => page.locator(sel).first().click({ timeout: 4000 }).then(() => true).catch(() => false);
async function abrirATelaDoStatus(page) {
  await esperar(() => tem(page, "[data-abrir-status]"));
  await clicar(page, "[data-abrir-status]");
  return esperar(() => tem(page, "[data-tela-do-status]"));
}
const semLateral = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth
  && [...document.querySelectorAll("[data-tela-do-status] *")].every((e) => { const r = e.getBoundingClientRect(); return !r.width || (r.right <= window.innerWidth + 1 && r.left >= -1); }));
const ordemDaLista = (page) => page.locator("[data-status-de]").evaluateAll((b) => b.map((x) => x.getAttribute("data-status-de")));

console.log("\n1. O ícone só com a ponte que tem o recurso");
{
  const { ctx, page } = await abrir({ estado: { status: 404, corpo: {} } });
  await page.waitForTimeout(1200);
  ok("a ponte de antes (404): sem o ícone", (await tem(page, "[data-abrir-status]")) === 0);
  await ctx.close();
  const b = await abrir({ estado: { corpo: { ok: true, ligado: false } } });
  await b.page.waitForTimeout(1200);
  ok("desligado na ponte: sem o ícone, e a lista não é pedida",
     (await tem(b.page, "[data-abrir-status]")) === 0 && b.pedidos.length > 0 && b.pedidos.every((p) => p.caminho === "/status/estado"));
  await b.ctx.close();
  const f = await abrir({ soAFila: true });
  await f.page.waitForTimeout(1500);
  ok("quem só vê a fila restrita: sem o ícone", (await tem(f.page, "[data-abrir-status]")) === 0);
  await f.ctx.close();
}

console.log("\n2. Ver os status");
{
  const { ctx, page, estouros, pedidos } = await abrir();
  ok("o ícone aparece, com a marca de novidade", await esperar(async () => (await page.locator("[data-abrir-status]").getAttribute("data-status-novo").catch(() => "")) === "sim"));
  ok("a conversa de quem tem status ganha o anel", await esperar(() => tem(page, '[data-ver-status-de="5511900000000"]')));
  await retrato(page, "1-lista-de-conversas");
  ok("nenhum arquivo é pedido antes de abrir", !pedidos.some((p) => p.caminho.endsWith("/arquivo")));
  ok("a tela abre", await abrirATelaDoStatus(page));
  ok("os três contatos, do mais recente ao mais antigo", (await ordemDaLista(page)).join() === "5511900000000,5511988887777,abc@lid", (await ordemDaLista(page)).join());
  await retrato(page, "2-tela-do-status");
  await clicar(page, '[data-status-de="5511900000000"]');
  ok("abre no primeiro que falta ver, com o texto e a cor dele", await esperar(async () =>
    (await page.locator("[data-status-texto]").evaluate((e) => getComputedStyle(e).backgroundColor).catch(() => "")) === "rgb(31, 95, 208)"));
  await retrato(page, "3-status-de-texto");
  await page.keyboard.press("ArrowRight");
  const arquivos = () => pedidos.filter((p) => p.caminho.endsWith("/arquivo")).map((p) => p.corpo.id).join();
  ok("a seta passa para a foto, pedida uma vez só para a prévia e para o visor", await esperar(() => tem(page, '[data-status-midia="imagem"] img')) && arquivos() === "S2", arquivos());
  await page.waitForTimeout(400);
  await retrato(page, "4-status-de-foto");
  await page.keyboard.press("ArrowRight");
  ok("acabou o dele: passa ao próximo que tem novidade", await esperar(async () => (await page.locator("[data-visor-do-status]").getAttribute("data-visor-do-status").catch(() => "")) === "S3"));
  await page.keyboard.press("ArrowRight");
  ok("o que o WhatsApp não entregou é dito", await esperar(() => tem(page, "text=não entregou o conteúdo")));
  ok("sem o número, não há campo de resposta", (await tem(page, "[data-responder-status]")) === 0);
  await page.keyboard.press("ArrowRight");
  ok("acabaram as novidades: fecha o visor", await esperar(async () => !(await tem(page, "[data-visor-do-status]"))));
  ok("vistos todos, a lista é só a dos já vistos", (await tem(page, "text=Atualizações vistas")) === 1 && (await tem(page, "text=Atualizações recentes")) === 0);
  ok("onde o visto não vale no WhatsApp, nada é contado à ponte", !pedidos.some((p) => p.caminho.endsWith("/visto")));
  await page.keyboard.press("Escape");
  ok("o Esc fecha a tela", await esperar(async () => !(await tem(page, "[data-tela-do-status]"))));
  ok("e o anel e a marca somem", (await tem(page, "[data-ver-status-de]")) === 0
    && (await page.locator("[data-abrir-status]").getAttribute("data-status-novo")) === "nao");
  await page.reload();
  await page.waitForSelector("[data-conversa-nome]");
  await esperar(() => tem(page, "[data-abrir-status]"));
  await page.waitForTimeout(800);
  ok("recarregou: o visto continua visto", (await page.locator("[data-abrir-status]").getAttribute("data-status-novo")) === "nao");
  ok("sem erro na página", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\n3. Passa sozinho, pausa, e a falha do arquivo");
{
  const { ctx, page } = await abrir({ passa: 700 });
  await abrirATelaDoStatus(page);
  await clicar(page, '[data-status-de="5511900000000"]');
  const visor = () => page.locator("[data-visor-do-status]").getAttribute("data-visor-do-status").catch(() => "");
  ok("passa ao seguinte sozinho", await esperar(async () => (await visor()) !== "S1"));
  await ctx.close();
  const b = await abrir({ passa: 700, ponte: (m, c) => (c.endsWith("/arquivo") ? { status: 502, corpo: { ok: false, erro: "A Uazapi não devolveu o arquivo deste status. Tente de novo." } } : null) });
  await abrirATelaDoStatus(b.page);
  await clicar(b.page, '[data-status-de="5511900000000"]');
  ok("a falha do arquivo é dita com a frase da ponte", await esperar(() => tem(b.page, "text=não devolveu o arquivo")));
  await b.page.waitForTimeout(1200);
  ok("e o que não abriu não passa sozinho", (await b.page.locator("[data-visor-do-status]").getAttribute("data-visor-do-status")) === "S2");
  await b.ctx.close();
}

console.log("\n4. Responder");
{
  const { ctx, page, estouros } = await abrir();
  await esperar(() => tem(page, '[data-ver-status-de="5511900000000"]'));
  await clicar(page, '[data-ver-status-de="5511900000000"]');
  ok("o clique no anel abre o status, e não a conversa", await esperar(() => tem(page, '[data-visor-do-status="S1"]')));
  await page.locator("[data-responder-status]").fill("Que ótima notícia!");
  await page.keyboard.press("Enter");
  const naFila = () => page.evaluate(() => ((globalThis.__TABELAS || {}).fila_envio || []).filter((f) => f.texto === "Que ótima notícia!"));
  ok("a resposta entra na fila", await esperar(async () => (await naFila()).length === 1), JSON.stringify(await naFila()));
  const f = (await naFila())[0] || {};
  ok("citando o status", f.responder_id_uazapi === "S1" && /^Inauguração/.test(f.resposta_previa || "") && f.resposta_status === true && f.resposta_autor === "contato" && f.status === "pendente", JSON.stringify(f));
  ok("e a conversa abre", await esperar(async () => !(await tem(page, "[data-tela-do-status]"))));
  ok("sem erro na página", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\n5. Postar um texto");
{
  let soltar; const espera = new Promise((r) => { soltar = r; });
  const { ctx, page, pedidos, estouros } = await abrir({ ponte: async (m, c) => {
    if (m === "POST" && /^\/status\/[^/]+$/.test(c)) { await espera; return { corpo: { ok: true, id: "N1", recebem: 42, ficaram_de_fora: 0 } }; }
    return null;
  } });
  const postagens = () => pedidos.filter((p) => p.metodo === "POST" && /^\/status\/[^/]+$/.test(p.caminho));
  await abrirATelaDoStatus(page);
  await clicar(page, '[data-compor="texto"]');
  ok("sem texto não posta", await page.locator("[data-postar-status]").isDisabled());
  await page.locator("[data-texto-do-status]").fill("Voltamos a atender no dia 4. Boas festas!");
  await clicar(page, '[data-cor-do-status="5"]');
  await clicar(page, '[data-letra-do-status="6"]');
  await retrato(page, "5-novo-texto");
  await page.keyboard.press("Escape");
  await clicar(page, '[data-compor="texto"]');
  ok("o Esc sai do compositor sem perder o rascunho", (await page.locator("[data-texto-do-status]").inputValue().catch(() => "")).startsWith("Voltamos"));
  await clicar(page, "[data-postar-status]");
  const conf = await page.locator("[data-confirmar-status]").innerText().catch(() => "");
  ok("a confirmação diz o número, o conteúdo e quem recebe", /Acordos 1/.test(conf) && /91111-2222/.test(conf) && /Voltamos a atender/.test(conf) && /Todos os contatos/.test(conf), conf);
  await retrato(page, "6-confirmar");
  ok("nada foi postado antes de confirmar", postagens().length === 0);
  await page.locator("[data-confirmar]").dblclick({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  ok("postando, o Esc não fecha", (await tem(page, "[data-confirmar-status]")) === 1);
  soltar();
  ok("postou e avisou para quantos", await esperar(() => tem(page, "text=Status postado para 42 contatos.")));
  ok("o clique dobrado é um pedido só", postagens().length === 1, String(postagens().length));
  const c = (postagens()[0] || {}).corpo || {};
  ok("com o texto, a cor, a letra e o público", c.tipo === "texto" && c.cor === 5 && c.fonte === 6 && c.para === "todos" && c.texto.startsWith("Voltamos"), JSON.stringify(c));
  ok("e a lista é pedida de novo", pedidos.some((p) => p.metodo === "GET" && p.busca === "?de_novo=1"));
  ok("sem erro na página", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\n6. Postar uma foto para alguns, e a dúvida da Uazapi");
{
  const { ctx, page, pedidos } = await abrir({ ponte: (m, c) => (m === "POST" && /^\/status\/[^/]+$/.test(c)
    ? { status: 504, corpo: { ok: false, talvez: true, erro: "A Uazapi não confirmou, e o status pode ter saído. Confira antes de postar de novo." } } : null) });
  await abrirATelaDoStatus(page);
  await clicar(page, '[data-compor="midia"]');
  await page.locator("[data-arquivo-do-status]").setInputFiles({ name: "notas.txt", mimeType: "text/plain", buffer: Buffer.from("oi") });
  ok("o que não é foto nem vídeo é recusado aqui", await esperar(() => tem(page, "text=Escolha uma foto ou um vídeo.")));
  await page.locator("[data-arquivo-do-status]").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: Buffer.from(PNG, "base64") });
  ok("a foto aparece na prévia", await esperar(() => tem(page, '[data-previa-do-status="imagem"] img')));
  await page.locator("#legenda-do-status").fill("Nosso novo endereço");
  await clicar(page, '[data-para="escolhidos"]');
  ok("sem ninguém escolhido não posta", await page.locator("[data-postar-status]").isDisabled());
  await page.locator("[data-buscar-quem-recebe]").fill("Dias Costa");
  ok("a busca acha o contato", await esperar(() => tem(page, "[data-achado]")));
  await clicar(page, "[data-achado]");
  ok("escolhido, sai dos achados e entra na escolha", (await tem(page, "[data-escolhido]")) === 1);
  await retrato(page, "7-foto-para-alguns");
  await clicar(page, "[data-postar-status]");
  ok("a confirmação diz só quem recebe", /Só Dias Costa/.test(await page.locator("[data-confirmar-status]").innerText().catch(() => "")));
  await clicar(page, "[data-confirmar]");
  ok("a dúvida é dita", await esperar(() => tem(page, "text=pode ter saído")));
  ok("o rascunho fica", (await page.locator("#legenda-do-status").inputValue().catch(() => "")) === "Nosso novo endereço");
  const envios = pedidos.filter((p) => p.metodo === "POST" && /^\/status\/[^/]+$/.test(p.caminho));
  ok("e o painel não tenta de novo sozinho", envios.length === 1);
  const c = (envios[0] || {}).corpo || {};
  ok("a foto vai em JPG, só para o escolhido", c.tipo === "imagem" && String(c.arquivo).startsWith("data:image/jpeg;base64,") && JSON.stringify(c.para) === '["553186543210"]', JSON.stringify({ ...c, arquivo: String(c.arquivo).slice(0, 30) }));
  await ctx.close();
}

console.log("\n7. O meu status, e quem não pode postar");
{
  const meus = [s("M1", "texto", "Boas festas", 2)];
  const { ctx, page, pedidos } = await abrir({ dados: lista({ meus }) });
  await abrirATelaDoStatus(page);
  await clicar(page, '[data-status-de="meus"]');
  ok("o meu abre com o Apagar", await esperar(() => tem(page, "[data-apagar-status]")));
  await retrato(page, "8-meu-status");
  await clicar(page, "[data-apagar-status]");
  ok("apagar pede confirmação", (await tem(page, '[data-confirmar-status="apagar"]')) === 1 && !pedidos.some((p) => p.caminho.endsWith("/apagar")));
  await clicar(page, "[data-confirmar]");
  ok("e manda o id do meu status", await esperar(() => pedidos.some((p) => p.caminho.endsWith("/apagar") && p.corpo.id === "M1")));
  await ctx.close();
  const b = await abrir({ dados: lista({ posta: false, meus }) });
  await abrirATelaDoStatus(b.page);
  ok("quem não pode postar não vê os botões", (await tem(b.page, "[data-compor]")) === 0);
  await clicar(b.page, '[data-status-de="meus"]');
  await b.page.waitForTimeout(300);
  ok("nem o Apagar", (await tem(b.page, "[data-visor-do-status]")) === 1 && (await tem(b.page, "[data-apagar-status]")) === 0);
  await b.ctx.close();
}

console.log("\n8. A falha da lista, e a conversa aberta atrás");
{
  const { ctx, page } = await abrir({ ponte: (m, c) => (m === "GET" && /^\/status\/a/.test(c)
    ? { status: 502, corpo: { ok: false, erro: "A Uazapi recusou a chave do telefone Dr. Jorge Mesquita (401)." } } : null) });
  await page.locator("[data-conversa-nome]").first().click();
  await page.waitForTimeout(500);
  const abertaAntes = await tem(page, "text=Selecione uma conversa");
  await abrirATelaDoStatus(page);
  ok("a falha é dita, e não vira lista vazia", await esperar(() => tem(page, "[data-erro-do-status]")) && (await tem(page, "[data-status-vazio]")) === 0);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  ok("o Esc fechou só o status", (await tem(page, "[data-tela-do-status]")) === 0 && (await tem(page, "text=Selecione uma conversa")) === abertaAntes);
  await ctx.close();
}

console.log("\n9. No celular de 360");
{
  const { ctx, page, estouros } = await abrir({ largura: 360, altura: 740 });
  await abrirATelaDoStatus(page);
  ok("a lista cabe", await semLateral(page));
  await retrato(page, "9-celular-lista");
  await clicar(page, '[data-status-de="5511900000000"]');
  await page.waitForTimeout(400);
  ok("o visor cabe", (await tem(page, "[data-visor-do-status]")) === 1 && await semLateral(page));
  await retrato(page, "10-celular-visor");
  await page.keyboard.press("Escape");
  ok("o Esc volta à lista", await esperar(async () => !(await tem(page, "[data-visor-do-status]")) && await tem(page, "[data-compor]")));
  await clicar(page, '[data-compor="texto"]');
  await page.waitForTimeout(300);
  ok("o compositor cabe", (await tem(page, "[data-compositor-do-status]")) === 1 && await semLateral(page));
  await retrato(page, "11-celular-compor");
  ok("sem erro na página", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\n10. As prévias e a lista como a do WhatsApp");
const pessoa = (n, nome, status) => ({ chave: `55119000000${n}`, numero: `55119000000${n}`, nome, foto: null, contato_id: null, status });
// Um vídeo inventado, gravado aqui mesmo pelo navegador.
const VIDEO = await (async () => {
  const p = await nav.newPage();
  const b64 = await p.evaluate(async () => {
    const t = document.createElement("canvas"); t.width = 180; t.height = 320;
    const c = t.getContext("2d"); let n = 0;
    const pinta = setInterval(() => { c.fillStyle = `hsl(${200 + n}, 70%, 45%)`; c.fillRect(0, 0, 180, 320); c.fillStyle = "#ffe08a"; c.fillRect(40 + n, 120, 70, 70); n += 3; }, 40);
    const g = new MediaRecorder(t.captureStream(25), { mimeType: "video/webm" }), partes = [];
    g.ondataavailable = (e) => partes.push(e.data);
    g.start(); await new Promise((r) => setTimeout(r, 900));
    await new Promise((r) => { g.onstop = r; g.stop(); }); clearInterval(pinta);
    const b = new Uint8Array(await new Blob(partes).arrayBuffer()); let s = ""; for (const x of b) s += String.fromCharCode(x);
    return btoa(s);
  });
  await p.close();
  return Buffer.from(b64, "base64");
})();
const GENTE = [
  pessoa(10, "Helena (vizinha Bia)", [s("P1", "fechado", "", 0.05)]),
  pessoa(11, "Marina Prado", [s("P2", "texto", "Oi", 5), s("P3", "imagem", "A vista daqui", 0.49)]),
  pessoa(12, "Padaria Bela Vista", [s("P4", "texto", "Pão quentinho saindo agora!", 2.1, { cor: "#b86e00" })]),
  pessoa(13, "Otávio (Empresa X)", [s("P5", "audio", "", 3.2)]),
  pessoa(14, "Bruna Dias", [4.9, 4.8, 4.7, 4.6, 4.5].map((h, i) => s(`C${i}`, "imagem", "", h))),
  pessoa(15, "Ateliê da Nina", [s("P6", "imagem", "", 6)]),
  pessoa(16, "João Teste", [s("P7", "video", "", 7)]),
  ...Array.from({ length: 14 }, (_, i) => pessoa(20 + i, `Contato ${String.fromCharCode(65 + i)}`, [s(`L${i}`, "imagem", "", 8 + i)])),
];
{
  const ponte = (m, c, corpo) => (c.endsWith("/arquivo") && corpo.id === "P6" ? { corpo: { ok: true, url: "https://arquivo.invalido/sumiu.jpg" } }
    : c.endsWith("/arquivo") && corpo.id === "P7" ? { corpo: { ok: true, url: "https://arquivo.invalido/filme.webm" } } : null);
  const { ctx, page, pedidos, estouros } = await abrir({ largura: 390, altura: 844, escala: 2, dados: { ...lista(), autores: GENTE }, ponte, escuro: true });
  await abrirATelaDoStatus(page);
  const previa = (k) => page.locator(`[data-status-de="55119000000${k}"] [data-previa]`);
  const pronta = (k) => previa(k).getAttribute("data-previa-pronta").catch(() => "");
  ok("a foto aparece dentro do anel", await esperar(async () => (await pronta(11)) === "sim") && (await previa(11).getAttribute("data-previa")) === "imagem");
  ok("a do texto é o texto, na cor dele", /Pão quentinho/.test(await previa(12).innerText()) && (await previa(12).locator("span").first().evaluate((e) => getComputedStyle(e).backgroundColor)) === "rgb(184, 110, 0)");
  ok("a foto que não abre, e o que não foi entregue, mostram o contato", await esperar(() => tem(page, '[data-status-de="5511900000015"] [data-avatar-inicial]')) && (await pronta(15)) === "nao"
     && (await previa(10).locator("[data-avatar-inicial]").getAttribute("data-avatar-inicial")) === "HV");
  const pedidas = () => pedidos.filter((p) => p.caminho.endsWith("/arquivo")).map((p) => p.corpo.id);
  await page.waitForTimeout(800);
  ok("só a prévia das linhas que aparecem é pedida, e só a do último status", pedidas().length > 2 && !pedidas().includes("L13") && !pedidas().includes("C0") && pedidas().includes("C4"), pedidas().join());
  const txt = await page.locator("[data-lista-do-status]").innerText();
  ok("o tempo é dito como no WhatsApp", /há 29 min/.test(txt) && /há 2h/.test(txt) && !/hoje às/.test(txt), txt.slice(0, 300));
  ok("há o Adicionar status, com a câmera e o lápis", /Adicionar status/.test(txt) && (await tem(page, '[data-o-meu-status] [data-compor="midia"]')) === 1 && (await tem(page, '[data-o-meu-status] [data-compor="texto"]')) === 1);
  ok("cabe na tela", await semLateral(page));
  const altos = await page.locator("[data-status-de]").evaluateAll((b) => b.slice(0, 4).map((x) => x.getBoundingClientRect().height));
  ok("os anéis não se encostam", altos.length === 4 && altos.every((h) => h >= 76), altos.join());
  ok("do vídeo aparece um quadro", await esperar(async () => (await pronta(16)) === "sim"));
  await retrato(page, "12-iphone-lista");
  await page.locator('[data-status-de="5511900000033"]').scrollIntoViewIfNeeded();
  ok("rolou até o fim: aí a última é pedida", await esperar(() => pedidas().includes("L13")));
  await page.locator("[data-procurar-status]").fill("PADARIA");
  ok("a busca acha pelo nome", await esperar(async () => (await ordemDaLista(page)).join() === "5511900000012"), (await ordemDaLista(page)).join());
  await page.locator("[data-procurar-status]").fill("ninguem com este nome");
  ok("e diz quando não há", await esperar(() => tem(page, "[data-status-sem-achado]")));
  await page.locator("[data-procurar-status]").fill("");
  await clicar(page, "[data-adicionar-status]");
  ok("tocar em Adicionar status abre a foto ou o vídeo", await esperar(() => tem(page, "[data-arquivo-do-status]")));
  ok("sem erro na página", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
  const v = await abrir({ dados: { ...lista({ posta: false }), autores: GENTE } });
  await abrirATelaDoStatus(v.page);
  ok("quem não pode postar não vê o Adicionar status", await esperar(() => tem(v.page, "[data-status-de]")) && (await tem(v.page, "[data-o-meu-status]")) === 0);
  await v.ctx.close();
}

console.log("\n11. O visto vale no Zorvin e no WhatsApp");
{
  const naPonte = new Set(["P7"]);
  const ponte = (m, c, corpo) => {
    if (c.endsWith("/visto")) { for (const id of corpo.ids) naPonte.add(id); return { corpo: { ok: true, marcou: corpo.ids.length } }; }
    if (c.endsWith("/arquivo") && ["P6", "P7"].includes(corpo.id)) return { corpo: { ok: true, url: `https://arquivo.invalido/${corpo.id === "P6" ? "sumiu.jpg" : "filme.webm"}` } };
    if (m === "GET" && /^\/status\/a/.test(c)) {
      return { corpo: { ...lista(), visto_no_whatsapp: true, autores: GENTE.slice(0, 7).map((a) => ({ ...a, status: a.status.map((x) => (naPonte.has(x.id) ? { ...x, visto: true } : x)) })) } };
    }
    return null;
  };
  const { ctx, page, pedidos, estouros } = await abrir({ largura: 390, altura: 844, escala: 2, ponte, rele: 600, escuro: true });
  const contados = () => pedidos.filter((p) => p.caminho.endsWith("/visto")).flatMap((p) => p.corpo.ids).join();
  const vistas = () => page.locator("[data-lista-do-status]").innerText().then((t) => (t.split("Atualizações vistas")[1] || ""), () => "");
  await abrirATelaDoStatus(page);
  ok("o que já foi visto no WhatsApp vem em Atualizações vistas", await esperar(async () => /João Teste/.test(await vistas())), await vistas());
  ok("abrir a lista não conta nada como visto", contados() === "");
  await page.waitForTimeout(600);
  await retrato(page, "13-iphone-com-vistas");
  await clicar(page, '[data-status-de="5511900000012"]');
  ok("o que apareceu é contado à ponte", await esperar(() => contados() === "P4"), contados());
  await page.keyboard.press("Escape");
  ok("e passa para Atualizações vistas", await esperar(async () => /Padaria/.test(await vistas())));
  await clicar(page, '[data-status-de="5511900000012"]');
  await page.waitForTimeout(400);
  ok("rever não conta de novo", contados() === "P4", contados());
  await page.keyboard.press("Escape");
  await clicar(page, '[data-status-de="5511900000015"]');
  ok("a foto que não abriu", await esperar(() => tem(page, "text=O arquivo deste status não abriu.")));
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  ok("não é contada como vista", contados() === "P4" && !/Ateliê/.test(await vistas()), contados());
  await clicar(page, '[data-status-de="5511900000010"]');
  await page.waitForTimeout(400);
  await page.keyboard.press("Escape");
  ok("o que o WhatsApp não entregou sai das novidades, e não é contado", await esperar(async () => /Helena/.test(await vistas())) && contados() === "P4", contados());
  naPonte.add("P5");
  ok("visto no celular: apaga aqui sozinho, com a tela aberta", await esperar(async () => /Otávio/.test(await vistas())), await vistas());
  ok("sem erro na página", estouros.length === 0, estouros.join(" | "));
  await ctx.close();

  const d = await abrir({ ponte });
  await abrirATelaDoStatus(d.page);
  ok("no computador, a tela diz que o contato pode ver", /pode ver que este número viu/.test(await d.page.locator("[data-aviso-do-visto]").innerText().catch(() => "")));
  await d.page.waitForTimeout(900);
  await retrato(d.page, "14-computador-lista");
  await clicar(d.page, '[data-status-de="5511900000011"]');
  await esperar(() => tem(d.page, '[data-status-midia="imagem"] img'));
  await d.page.keyboard.press("ArrowRight");
  await d.page.waitForTimeout(700);
  await retrato(d.page, "15-computador-visor");
  await d.ctx.close();

  // A PONTE FORA DO AR NA HORA DO VISTO: tenta mais uma vez sozinho.
  let vez = 0;
  const f = await abrir({ ponte: (m, c, corpo) => (c.endsWith("/visto") && ++vez === 1 ? { status: 502, corpo: { ok: false, erro: "x" } } : ponte(m, c, corpo)) });
  await abrirATelaDoStatus(f.page);
  await clicar(f.page, '[data-status-de="5511900000013"]');
  await clicar(f.page, '[data-status-de="5511900000014"]');
  ok("a falha do visto é tentada de novo", await esperar(() => vez >= 2, 12000), String(vez));
  await f.ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
process.exit(falhas ? 1 : 0);
