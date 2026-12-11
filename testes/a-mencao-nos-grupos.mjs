// O "@" NOS GRUPOS (10/12).
//
// Pedido do Rodrigo: "apenas para os grupos, em todos os telefones, tenha a
// possibilidade de marcar algum outro usuário … onde marcamos o '@' da
// pessoa." Quem está em cada grupo a ponte anota (script 093); o painel abre a
// lista ao digitar "@" na caixa de um grupo, põe "@Nome" no texto e manda, na
// fila, quem foi marcado (`mencoes`). Quem troca o nome pelo número e avisa o
// WhatsApp é a ponte. Fora dos grupos, o "@" é só texto.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const SEMENTE = { zorvin_participantes_do_grupo: [
  { contato_id: "ct-grupo-perto", numero: "5511988887777", nome: "Eduarda Chirov" },
  { contato_id: "ct-grupo-perto", numero: "5511977776666", nome: "Edson Prova" },
  { contato_id: "ct-grupo-perto", numero: "5511966665555", nome: "Marcos Teste" },
  { contato_id: "ct-outro-grupo", numero: "5511955554444", nome: "Eduardo De Fora" },
] };

const nav = await abrirNavegador();
const abrir = async (semente) => {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.addInitScript((s) => { globalThis.__SEMENTE = s; globalThis.__DEPOSITO_COM_ENDERECO = true; }, semente);
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1000);
  return { ctx, page, erros };
};
const caixa = (page) => page.locator('textarea[data-campo="mensagem"]');
const filaDe = (page, conv) => page.evaluate((c) => (globalThis.__TABELAS.fila_envio || []).filter((x) => String(x.conversa_id) === c), conv);

console.log("\nNo grupo, o \"@\" abre quem está nele");
{
  const { ctx, page, erros } = await abrir(SEMENTE);
  const conv = await page.evaluate(() => (globalThis.__TABELAS.conversas.find((c) => c.contato_id === "ct-grupo-perto") || {}).id);
  await page.locator(`[data-conversa-id="${conv}"]`).first().click();
  await page.waitForTimeout(900);
  await caixa(page).click();
  await caixa(page).pressSequentially("Oi @Ed", { delay: 20 });
  await page.waitForTimeout(300);
  const nomes = await page.locator("[data-menu-mencao] [data-participante]").allInnerTexts();
  ok("o menu abre, filtrado pelo que se escreveu", nomes.length === 2 && nomes.some((n) => /Eduarda/.test(n)) && nomes.some((n) => /Edson/.test(n)), JSON.stringify(nomes));
  ok("e só com quem é deste grupo", !nomes.some((n) => /Eduardo De Fora|Marcos/.test(n)), JSON.stringify(nomes));
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(250);
  ok("Enter põe \"@Nome \" no lugar do que se escrevia", (await caixa(page).inputValue()) === "Oi @Edson Prova " || (await caixa(page).inputValue()) === "Oi @Eduarda Chirov ",
     await caixa(page).inputValue());
  const escolhido = (await caixa(page).inputValue()).match(/@(.+?) $/)[1];
  ok("e o menu fecha", await page.locator("[data-menu-mencao]").count() === 0);
  await caixa(page).pressSequentially("tudo bem? @mar", { delay: 20 });
  await page.waitForTimeout(250);
  await page.locator("[data-menu-mencao] [data-participante]").first().click();
  await page.waitForTimeout(250);
  ok("o clique também escolhe, e sem acento acha", /@Marcos Teste $/.test(await caixa(page).inputValue()), await caixa(page).inputValue());
  await caixa(page).pressSequentially("@x", { delay: 20 });
  await page.waitForTimeout(200);
  ok("ninguém com aquele nome: o menu não abre", await page.locator("[data-menu-mencao]").count() === 0);
  await caixa(page).press("Backspace"); await caixa(page).press("Backspace");
  await caixa(page).press("Enter");
  await page.waitForTimeout(700);
  const fila = await filaDe(page, conv);
  const ultima = fila[fila.length - 1] || {};
  const numeroDo = { "Eduarda Chirov": "5511988887777", "Edson Prova": "5511977776666" };
  ok("a mensagem vai à fila com \"@Nome\" no texto", ultima.texto === `Oi @${escolhido} tudo bem? @Marcos Teste`, JSON.stringify(ultima.texto));
  const m = (ultima.mencoes || []).map((x) => x.numero).sort();
  ok("e com quem foi marcado, para a ponte trocar pelo número", JSON.stringify(m) === JSON.stringify([numeroDo[escolhido], "5511966665555"].sort()), JSON.stringify(ultima.mencoes));
  ok("sem erro na página", erros.length === 0, erros.join(" | "));

  // O ESC DESISTE SÓ DO "@", e a marca apagada do texto não vai.
  await caixa(page).pressSequentially("@Edu", { delay: 20 });
  await page.waitForTimeout(250);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  ok("o Esc fecha o menu e apaga só o \"@\" que se escrevia", await page.locator("[data-menu-mencao]").count() === 0
     && (await caixa(page).inputValue()) === "" && await page.locator('textarea[data-campo="mensagem"]').count() === 1);
  await caixa(page).pressSequentially("@Edu", { delay: 20 });
  await page.waitForTimeout(250);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
  await caixa(page).fill("mudei de ideia");
  await caixa(page).press("Enter");
  await page.waitForTimeout(700);
  const f2 = await filaDe(page, conv);
  const u2 = f2[f2.length - 1] || {};
  ok("o marcado que saiu do texto não vai em `mencoes`", u2.texto === "mudei de ideia" && !u2.mencoes, JSON.stringify(u2));
  await ctx.close();
}

console.log("\nNa legenda de uma foto, o \"@\" também marca (11/12)");
{
  // Relato da equipe: o "@" escrito na legenda da foto não abria o menu, e a
  // pessoa não era marcada. Ele só funcionava na caixa de escrever.
  const { ctx, page, erros } = await abrir(SEMENTE);
  const conv = await page.evaluate(() => (globalThis.__TABELAS.conversas.find((c) => c.contato_id === "ct-grupo-perto") || {}).id);
  await page.locator(`[data-conversa-id="${conv}"]`).first().click();
  await page.waitForTimeout(900);
  const png = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000a49444154789c6360000000020001e221bc330000000049454e44ae426082", "hex");
  await page.setInputFiles('input[type="file"][multiple]', { name: "pauta.png", mimeType: "image/png", buffer: png });
  await page.waitForTimeout(700);
  const leg = page.locator("textarea[data-legenda-do-anexo]");
  ok("a prévia da foto abre", await leg.count() === 1);
  if (await leg.count()) {
    await leg.click();
    await leg.pressSequentially("audiência dia 16 @Ed", { delay: 20 });
    await page.waitForTimeout(300);
    const nomes = await page.locator('[data-menu-mencao="legenda"] [data-participante]').allInnerTexts().catch(() => []);
    ok("o menu do \"@\" abre na legenda, só com quem é do grupo", nomes.length === 2 && nomes.some((n) => /Eduarda/.test(n)) && !nomes.some((n) => /Eduardo De Fora/.test(n)), JSON.stringify(nomes));
    await page.locator('[data-menu-mencao="legenda"] [data-participante]').filter({ hasText: "Eduarda" }).first().click().catch(() => {});
    await page.waitForTimeout(250);
    ok("o clique põe \"@Nome \" na legenda, e a prévia continua aberta", (await leg.inputValue().catch(() => "")) === "audiência dia 16 @Eduarda Chirov ",
       await leg.inputValue().catch(() => ""));
    await leg.pressSequentially("@x", { delay: 20 });
    await page.waitForTimeout(150);
    ok("ninguém com aquele nome: o menu não abre", await page.locator('[data-menu-mencao="legenda"]').count() === 0);
    await leg.press("Backspace"); await leg.press("Backspace");
    await leg.press("Enter");
    let item = null;
    for (let i = 0; i < 20 && !item; i++) { await page.waitForTimeout(250); item = (await filaDe(page, conv)).find((x) => x.tipo === "imagem"); }
    ok("a foto vai à fila com a legenda e com quem foi marcado", item && item.texto === "audiência dia 16 @Eduarda Chirov"
       && JSON.stringify((item.mencoes || []).map((x) => x.numero)) === JSON.stringify(["5511988887777"]), JSON.stringify(item));
  }
  ok("sem erro na página", erros.length === 0, erros.join(" | "));
  await ctx.close();
}

console.log("\nFora dos grupos, o \"@\" é só texto");
{
  const { ctx, page } = await abrir(SEMENTE);
  const conv = await page.evaluate(() => (globalThis.__TABELAS.conversas.find((c) => !String((c.contato || {}).numero || "").startsWith("grupo:") && c.advogado_id === (globalThis.__TABELAS.conversas.find((x) => x.contato_id === "ct-grupo-perto") || {}).advogado_id) || {}).id);
  await page.locator(`[data-conversa-id="${conv}"]`).first().click();
  await page.waitForTimeout(900);
  await caixa(page).click();
  await caixa(page).pressSequentially("Oi @Ed", { delay: 20 });
  await page.waitForTimeout(300);
  ok("numa conversa de uma pessoa, o menu não abre", await page.locator("[data-menu-mencao]").count() === 0);
  await caixa(page).press("Enter");
  await page.waitForTimeout(700);
  const f = await filaDe(page, conv);
  ok("e a mensagem vai sem `mencoes`", f.length > 0 && !f[f.length - 1].mencoes, JSON.stringify(f[f.length - 1]));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
