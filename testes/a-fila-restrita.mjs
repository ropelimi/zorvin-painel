// A FILA RESTRITA (10/12, script 094 da ponte; na UNG, "o núcleo").
//
// Pedido da UNG: a captação qualifica o aluno e "passa para o núcleo"; as
// pessoas do núcleo veem só as conversas passadas (o recorte é do banco), e o
// Quazar para de responder nelas (a ponte). Aqui: sem o nome da fila no banco
// (o escritório), nada aparece; com ele, o menu do responsável passa e tira a
// conversa da fila, o alto da conversa diz que ela está lá, e quem é da fila
// não tem o gesto.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();
const abrir = async ({ fila = null, soAFila = false } = {}) => {
  const ctx = await nav.newContext({ viewport: { width: 1920, height: 900 } });
  const page = await ctx.newPage();
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.addInitScript(({ fila, soAFila }) => {
    globalThis.__PALAVRAS = { singular: "advogado", plural: "advogados", genero: "m", ...(fila ? { nome_da_fila_restrita: fila } : {}) };
    globalThis.__SO_ENCAMINHADAS = soAFila;
  }, { fila, soAFila });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-id]", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const conv = await page.locator("[data-conversa-id]").first().getAttribute("data-conversa-id");
  await page.locator(`[data-conversa-id="${conv}"]`).first().click();
  await page.waitForTimeout(1000);
  return { ctx, page, erros, conv };
};
const abrirMenu = async (page) => {
  await page.locator("button[data-responsavel-da-conversa]").first().click().catch(() => {});
  await page.waitForTimeout(300);
};
const quazarAVista = async (page) => {
  const r = {
    resumir: await page.locator("[data-resumo-botao]").count(),
    sugerir: await page.locator("[data-copiloto-botao]").count(),
  };
  await page.getByRole("button", { name: "Menu" }).first().click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(400);
  r.menu = await page.locator("[data-abrir-quazar]").count();
  await page.keyboard.press("Escape").catch(() => {});
  return r;
};
const linha = (page, id) => page.evaluate((c) => (globalThis.__TABELAS.conversas.find((x) => String(x.id) === c) || {}), id);

console.log("\nSem o nome da fila no banco (o escritório), nada aparece");
{
  const { ctx, page, erros } = await abrir();
  const q = await quazarAVista(page);
  ok("quem não é da fila tem o Quazar (o contraste)", q.sugerir === 1 && q.resumir === 1 && q.menu === 1, JSON.stringify(q));
  await abrirMenu(page);
  ok("o menu do responsável abre", await page.locator("[data-menu-responsavel]").count() === 1);
  ok("e não oferece passar para fila nenhuma", await page.locator("[data-passar-para-a-fila]").count() === 0);
  ok("nem há selo da fila", await page.locator("[data-selo-da-fila]").count() === 0);
  ok("sem erro na página", erros.length === 0, erros.join(" | "));
  await ctx.close();
}

console.log("\nCom o nome da fila, o menu passa e tira a conversa");
{
  const { ctx, page, erros, conv } = await abrir({ fila: "núcleo" });
  await abrirMenu(page);
  const item = page.locator("[data-passar-para-a-fila]");
  ok("o menu oferece \"Passar para o núcleo\"", (await item.count()) === 1 && /Passar para o núcleo/.test(await item.innerText()),
     (await item.count()) ? await item.innerText() : "sem item");
  await item.click();
  await page.waitForTimeout(1800);
  const aviso = await page.evaluate(() => (document.querySelector("[data-aviso]") || {}).innerText || "");
  const l = await linha(page, conv);
  ok("a conversa ganha a marca no banco", !!l.encaminhada_em && l.encaminhada_por === "u1", JSON.stringify({ e: l.encaminhada_em, p: l.encaminhada_por }));
  const selo = page.locator("[data-selo-da-fila]");
  ok("o alto da conversa diz \"No núcleo\"", (await selo.count()) === 1 && /No núcleo/.test(await selo.innerText()));
  ok("e o aviso diz que o Quazar não responde mais nela", /Quazar não responde mais/.test(aviso), aviso);
  await abrirMenu(page);
  const tirar = page.locator('[data-passar-para-a-fila="tirar"]');
  ok("o menu passa a oferecer \"Tirar do núcleo\"", (await tirar.count()) === 1 && /Tirar do núcleo/.test(await tirar.innerText()));
  await tirar.click();
  await page.waitForTimeout(1800);
  const l2 = await linha(page, conv);
  ok("tirar apaga a marca", !l2.encaminhada_em && !l2.encaminhada_por, JSON.stringify(l2.encaminhada_em));
  ok("e o selo some", await page.locator("[data-selo-da-fila]").count() === 0);
  ok("sem erro na página", erros.length === 0, erros.join(" | "));
  await ctx.close();
}

console.log("\nQuem é da fila não passa nem tira");
{
  const { ctx, page, erros } = await abrir({ fila: "núcleo", soAFila: true });
  await abrirMenu(page);
  ok("o menu abre", await page.locator("[data-menu-responsavel]").count() === 1);
  ok("e não tem o gesto da fila", await page.locator("[data-passar-para-a-fila]").count() === 0);
  // E SEM O QUAZAR (11/12): o núcleo só finaliza a matrícula.
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(300);
  const q = await quazarAVista(page);
  ok("sem o \"Sugerir resposta\" do Quazar", q.sugerir === 0, JSON.stringify(q));
  ok("sem o \"Resumir\" do Quazar", q.resumir === 0, JSON.stringify(q));
  ok("e sem \"Conversas do Quazar\" no menu", q.menu === 0, JSON.stringify(q));
  ok("sem erro na página", erros.length === 0, erros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
