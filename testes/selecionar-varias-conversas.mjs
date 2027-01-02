// SELECIONAR VÁRIAS CONVERSAS E MARCAR COMO LIDAS (02/01).
//
// Pedido do Rodrigo: "Precisa ter uma opção no Zorvin de selecionar mais de uma
// conversa, várias ao mesmo tempo, para poder marcar como lida em massa".
//
// O contato vê os tiques azuis, e por isso a prova olha tanto o que é marcado
// quanto o que NÃO é: a que ninguém escolheu, a que o banco recusou, a que o
// colega leu antes. E o ritmo: a ponte nunca recebe duas ao mesmo tempo.
//
// Com `ZORVIN_RETRATOS=pasta`, guarda as fotos das telas (nomes inventados).
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const PRIMEIROS = ["Aurora", "Benício", "Cecília", "Dalila", "Elói", "Fabíola", "Gaspar", "Helena", "Ícaro", "Jussara", "Kléber", "Lorena"];
const ULTIMOS = ["Campos", "Duarte", "Esteves", "Farias", "Galvão", "Hora"];
const RECADOS = ["Bom dia, tudo bem?", "Consegue me ligar hoje?", "Obrigada pelo retorno!", "Recebi o documento", "Qual o horário de vocês?", "Pode confirmar, por favor?"];
// 60 por ler e 6 já lidas, no telefone que abre: mais do que cabe numa seleção.
function semente() {
  const contatos = [], conversas = [], mensagens = [];
  for (let i = 0; i < 66; i += 1) {
    const nome = `${PRIMEIROS[i % 12]} ${ULTIMOS[Math.floor(i / 12)]}`;
    const numero = `55110000${String(i).padStart(5, "0")}`;
    const quando = new Date(Date.now() - (i + 1) * 60000).toISOString();
    contatos.push({ id: `sv-ct${i}`, nome, numero });
    conversas.push({ id: `sv-${i}`, advogado_id: TEL, contato_id: `sv-ct${i}`, nao_lidas: i % 11 === 5 ? 0 : 1 + (i % 3),
      arquivada: false, fixada: false, ultima_atividade: quando, ultima_mensagem: RECADOS[i % 6], esperando_desde: null,
      contato: { nome, numero, foto_url: null } });
    mensagens.push({ id: `sv-m${i}`, conversa_id: `sv-${i}`, origem: "contato", tipo: "texto", texto: RECADOS[i % 6], criado_em: quando });
  }
  return { contatos, conversas, mensagens };
}

const nav = await abrirNavegador();

// O TELEFONE QUE ABRE é aprendido, e não escrito à mão.
let TEL = null;
{
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-id]", { timeout: 40000 }).catch(() => {});
  TEL = await page.evaluate(() => {
    const e = document.querySelector("[data-conversa-id]");
    const c = e && globalThis.__TABELAS.conversas.find((x) => String(x.id) === e.getAttribute("data-conversa-id"));
    return c ? c.advogado_id : null;
  });
  await ctx.close();
}
ok("aprendi o telefone que abre", Boolean(TEL));
if (!TEL) { await nav.close(); process.exit(1); }
const PASTA = process.env.ZORVIN_RETRATOS || "";

async function abrir({ status = { lida_no_whatsapp: true }, celular = false, demora = 0 } = {}) {
  const ctx = await nav.newContext(celular
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1360, height: 900 } });
  await ctx.addInitScript((s) => {
    globalThis.__SEMENTE = s;
    try { localStorage.setItem("zorvin_ficha_fixa", "nao"); } catch (_) { /* anônima */ }
  }, semente());
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const t = { ctx, page, estouros: [], chamadas: [], juntas: 0, maximo: 0, falhar: false };
  page.on("pageerror", (e) => t.estouros.push(e.message));
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const caminho = new URL(rota.request().url()).pathname.replace("/ponte-de-mentira", "");
    const json = (c, s = 200) => rota.fulfill({ status: s, contentType: "application/json", body: JSON.stringify(c) });
    if (caminho === "/vantoro/status") return json({ ok: true, configurado: false, ...status });
    if (caminho !== "/conversa/lida") return json({});
    const corpo = rota.request().postDataJSON();
    t.juntas += 1; t.maximo = Math.max(t.maximo, t.juntas);
    const noBanco = await t.selo(corpo.conversa_id);
    t.chamadas.push({ id: corpo.conversa_id, lida: corpo.lida, noBanco });
    if (demora) await new Promise((r) => setTimeout(r, demora));
    t.juntas -= 1;
    return t.falhar ? json({ ok: false, erro: "O WhatsApp não confirmou a marca." }, 502) : json({ ok: true, marcou: true });
  });
  t.selo = (id) => page.evaluate((x) => (globalThis.__TABELAS.conversas.find((c) => c.id === x) || {}).nao_lidas, id);
  t.linha = (n) => page.locator(`[data-conversa-id="sv-${n}"]`);
  t.quantas = async () => Number(await page.locator("[data-quantas-selecionadas]").getAttribute("data-quantas-selecionadas").catch(() => -1));
  t.aviso = async () => (await page.locator("[data-aviso]").allInnerTexts()).join(" ");
  t.ate = async (pergunta, prazo = 20000) => {
    for (let i = 0; i < prazo / 100; i += 1) { if (await pergunta()) return true; await page.waitForTimeout(100); }
    return false;
  };
  t.saiu = () => t.ate(async () => (await page.locator("[data-barra-da-selecao]").count()) === 0);
  t.parou = () => t.ate(async () => (await page.locator('[data-faixa-do-whatsapp="andando"]').count()) === 0, 60000);
  t.peloMenu = async () => {
    await page.getByRole("button", { name: "Menu", exact: true }).first().click();
    await page.locator("[data-selecionar-conversas]").click();
  };
  t.foto = async (nome) => { if (PASTA) await page.screenshot({ path: `${PASTA}/${nome}.jpg`, type: "jpeg", quality: 82 }); };
  await page.goto(ENDERECO);
  await page.waitForSelector('[data-conversa-id="sv-0"]', { timeout: 30000 });
  await page.waitForTimeout(1200);
  return t;
}

console.log("\n1. No computador, pelo ⌄ da conversa");
{
  const t = await abrir();
  await t.linha(0).locator('[aria-label="Opções da conversa"]').click();
  await t.page.locator("[data-selecionar-varias]").click();
  ok("a seleção abre com a conversa do menu já marcada", (await t.quantas()) === 1 && (await t.linha(0).getAttribute("aria-checked")) === "true");
  await t.linha(1).click();
  await t.linha(2).click();
  await t.linha(5).click();
  ok("o clique marca as outras, e nenhuma conversa abre", (await t.quantas()) === 4 && (await t.page.locator("[data-topo-conversa]").count()) === 0);
  const botao = t.page.locator("[data-marcar-selecionadas]");
  ok("o botão conta só as que têm mensagem por ler", /Marcar 3 como lidas/.test(await botao.innerText()), await botao.innerText());
  await t.linha(5).click();
  ok("o segundo clique desmarca", (await t.quantas()) === 3);
  ok("a tela avisa dos tiques azuis", /tiques azuis/.test(await t.page.locator("[data-dica-da-selecao]").innerText()));
  await t.foto("Selecionando no computador");
  await botao.click();
  ok("marcadas, a seleção se fecha", await t.saiu());
  ok("e a tela diz quantas foram", /3 conversas marcadas como lidas/.test(await t.aviso()), await t.aviso());
  await t.ate(() => t.chamadas.length >= 3);
  await t.parou();
  const selos = [await t.selo("sv-0"), await t.selo("sv-1"), await t.selo("sv-2"), await t.selo("sv-3")];
  ok("o banco zerou as três, e só elas", selos.slice(0, 3).join() === "0,0,0" && selos[3] > 0, selos.join());
  ok("o WhatsApp foi avisado das três, depois do banco", t.chamadas.length === 3
     && t.chamadas.map((c) => c.id).sort().join() === "sv-0,sv-1,sv-2"
     && t.chamadas.filter((c) => c.lida === true && c.noBanco === 0).length === 3, JSON.stringify(t.chamadas));
  await t.peloMenu();
  ok("o ⋮ do topo também abre, sem nenhuma marcada", (await t.quantas()) === 0);
  ok("sem nenhuma, o botão fica desligado", await botao.isDisabled());
  await t.page.keyboard.press("Escape");
  ok("o Esc sai da seleção, e a busca volta", (await t.saiu()) && (await t.page.getByLabel("Buscar conversas").count()) === 1);
  await t.linha(0).click();
  ok("fora da seleção, o clique abre a conversa", await t.ate(async () => (await t.page.locator("[data-topo-conversa]").count()) === 1));
  ok("sem erro de JavaScript", t.estouros.length === 0, t.estouros.join(" | "));
  await t.ctx.close();
}

console.log("\n2. Muitas de uma vez: no máximo 50, e com ritmo");
{
  const t = await abrir({ demora: 30 });
  await t.peloMenu();
  const todas = t.page.locator("[data-selecionar-as-nao-lidas]");
  ok("com mais de 50 por ler, o botão diz quantas vai pegar", /50 não lidas/.test(await todas.innerText()), await todas.innerText());
  await todas.click();
  ok("ele seleciona 50", (await t.quantas()) === 50);
  await t.linha(5).click();
  ok("a 51ª não entra, e a tela diz por quê", (await t.quantas()) === 50 && /até 50 conversas/.test(await t.aviso()), await t.aviso());
  const antes = await t.page.evaluate((tel) => globalThis.__TABELAS.conversas.filter((c) => c.advogado_id === tel && c.nao_lidas > 0).length, TEL);
  await t.page.locator("[data-marcar-selecionadas]").click();
  ok("a seleção se fecha quando o banco termina", await t.saiu());
  const depois = await t.page.evaluate((tel) => globalThis.__TABELAS.conversas.filter((c) => c.advogado_id === tel && c.nao_lidas > 0).length, TEL);
  ok("o banco marcou exatamente 50", antes - depois === 50, `${antes} -> ${depois}`);
  ok("a faixa mostra o andamento no WhatsApp", await t.ate(async () => /Marcando no WhatsApp: \d+ de 50/.test((await t.page.locator("[data-faixa-do-whatsapp]").allInnerTexts()).join(""))));
  await t.foto("Andamento no WhatsApp");
  ok("e some quando acaba", await t.parou());
  ok("foram 50 avisos, nenhum repetido", t.chamadas.length === 50 && new Set(t.chamadas.map((c) => c.id)).size === 50, String(t.chamadas.length));
  ok("nunca dois ao mesmo tempo", t.maximo === 1, String(t.maximo));
  ok("sem erro de JavaScript", t.estouros.length === 0, t.estouros.join(" | "));
  await t.ctx.close();
}

console.log("\n3. No celular, segurando o dedo");
{
  const t = await abrir({ celular: true });
  const cdp = await t.ctx.newCDPSession(t.page);
  const meio = async (n) => { const b = await t.linha(n).boundingBox(); return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) }; };
  const tocar = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [p] : [] });
  const a = await meio(3);
  await tocar("touchStart", a);
  for (let i = 1; i <= 6; i += 1) { await tocar("touchMove", { x: a.x, y: a.y - i * 12 }); await t.page.waitForTimeout(20); }
  await t.page.waitForTimeout(700);
  await tocar("touchEnd");
  ok("rolar a lista não seleciona", (await t.page.locator("[data-barra-da-selecao]").count()) === 0);
  await t.page.evaluate(() => { document.querySelector("[data-lista-de-conversas]").scrollTop = 0; });
  await t.page.waitForTimeout(300);
  await tocar("touchStart", await meio(1));
  await t.page.waitForTimeout(700);
  await tocar("touchEnd");
  await t.page.waitForTimeout(500);
  ok("segurar o dedo abre a seleção com ela marcada", (await t.quantas()) === 1 && (await t.linha(1).getAttribute("aria-checked")) === "true");
  ok("e a conversa não abre", (await t.page.locator("[data-topo-conversa]").count()) === 0);
  await t.linha(2).tap();
  await t.linha(3).tap();
  await t.linha(4).tap();
  ok("o toque marca as outras", (await t.quantas()) === 4);
  const alvos = await t.page.evaluate(() => [...document.querySelectorAll("[data-barra-da-selecao] button")].map((b) => b.getBoundingClientRect())
    .map((r) => ({ alto: r.height, dentro: r.left >= -1 && r.right <= innerWidth + 1 })));
  ok("os quatro botões cabem na tela, com alvo de dedo", alvos.length === 4 && alvos.filter((r) => r.alto >= 40 && r.dentro).length === 4, JSON.stringify(alvos));
  await t.foto("Selecionando no celular");
  await t.page.locator("[data-marcar-selecionadas]").tap();
  ok("marca as quatro", (await t.saiu()) && (await t.ate(() => t.chamadas.length === 4)), JSON.stringify(t.chamadas));
  await t.parou();
  await t.linha(1).tap();
  ok("depois, o toque volta a abrir a conversa", await t.ate(async () => (await t.page.locator("[data-topo-conversa]").count()) === 1));
  ok("sem erro de JavaScript", t.estouros.length === 0, t.estouros.join(" | "));
  await t.ctx.close();
}

console.log("\n4. O WhatsApp falhou: para de insistir, e diz quais");
{
  const t = await abrir();
  t.falhar = true;
  await t.peloMenu();
  for (const n of [0, 1, 2, 3, 4]) await t.linha(n).click();
  await t.page.locator("[data-marcar-selecionadas]").click();
  const faixa = t.page.locator('[data-faixa-do-whatsapp="falhou"]');
  ok("a faixa da falha aparece", await t.ate(async () => (await faixa.count()) === 1));
  const dito = await faixa.innerText();
  const nomes = ["Aurora Campos", "Benício Campos", "Cecília Campos", "Dalila Campos", "Elói Campos"].filter((n) => dito.includes(n));
  ok("com o nome das cinco", nomes.length === 5 && /5 ficaram lidas no Zorvin, mas não no WhatsApp/.test(dito), dito);
  ok("depois de três recusas seguidas, não tenta o resto do telefone", t.chamadas.length === 3, String(t.chamadas.length));
  ok("a marca do Zorvin fica", (await t.selo("sv-0")) === 0 && (await t.selo("sv-4")) === 0);
  await t.foto("Quando o WhatsApp falha");
  t.falhar = false;
  await t.page.locator("[data-tentar-whatsapp]").click();
  ok("“Tentar de novo” avisa as cinco, e a faixa some", (await t.ate(() => t.chamadas.length === 8)) && (await t.ate(async () => (await t.page.locator("[data-faixa-do-whatsapp]").count()) === 0)), String(t.chamadas.length));
  await t.ctx.close();
}

console.log("\n5. O banco recusou: nada é avisado, e elas continuam selecionadas");
{
  const t = await abrir();
  await t.peloMenu();
  await t.linha(0).click();
  await t.linha(1).click();
  await t.page.evaluate(() => { globalThis.__ESCRITA_SEM_EFEITO = ["conversas"]; });
  await t.page.locator("[data-marcar-selecionadas]").click();
  const erro = t.page.locator("[data-erro-da-selecao]");
  ok("a tela diz quais não foram", (await t.ate(async () => (await erro.count()) === 1)) && /Aurora Campos, Benício Campos/.test(await erro.innerText()));
  ok("elas continuam selecionadas", (await t.quantas()) === 2);
  ok("e o WhatsApp não é avisado", t.chamadas.length === 0, JSON.stringify(t.chamadas));
  await t.page.evaluate(() => { globalThis.__ESCRITA_SEM_EFEITO = []; });
  await t.page.locator("[data-marcar-selecionadas]").click();
  ok("apertar de novo marca", (await t.saiu()) && (await t.ate(() => t.chamadas.length === 2)));
  await t.ctx.close();
}

console.log("\n6. O colega leu uma antes");
{
  const t = await abrir();
  await t.peloMenu();
  await t.linha(0).click();
  await t.linha(1).click();
  await t.page.evaluate(() => { globalThis.__TABELAS.conversas.find((c) => c.id === "sv-0").nao_lidas = 0; });
  await t.page.locator("[data-marcar-selecionadas]").click();
  ok("não é falha: a seleção se fecha", await t.saiu());
  await t.ate(() => t.chamadas.length >= 1);
  await t.parou();
  ok("e só a outra avisa o WhatsApp", t.chamadas.length === 1 && t.chamadas[0].id === "sv-1", JSON.stringify(t.chamadas));
  await t.ctx.close();
}

console.log("\n7. Com a marca no WhatsApp desligada, e ao trocar de lista");
{
  const t = await abrir({ status: {} });
  await t.peloMenu();
  await t.linha(0).click();
  ok("a tela não fala em tiques azuis", (await t.page.locator("[data-dica-da-selecao]").count()) === 0);
  await t.page.locator("[data-marcar-selecionadas]").click();
  ok("marca no Zorvin", (await t.saiu()) && (await t.selo("sv-0")) === 0);
  await t.page.waitForTimeout(900);
  ok("e a ponte não é chamada", t.chamadas.length === 0 && (await t.page.locator("[data-faixa-do-whatsapp]").count()) === 0);
  await t.page.locator('[data-icone-da-lista="naolidas"]').click();
  await t.page.waitForTimeout(1200);
  await t.peloMenu();
  await t.linha(1).click();
  await t.page.locator("[data-marcar-selecionadas]").click();
  ok("no filtro Não lidas, a marcada sai da lista", (await t.saiu()) && (await t.ate(async () => (await t.linha(1).count()) === 0)));
  await t.peloMenu();
  await t.linha(2).click();
  await t.page.locator('[data-telefone="Acordos 2"]').first().click();
  ok("trocar de telefone fecha a seleção", await t.saiu());
  ok("sem erro de JavaScript", t.estouros.length === 0, t.estouros.join(" | "));
  await t.ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
