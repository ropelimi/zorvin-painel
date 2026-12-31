// MARCAR COMO LIDA TAMBÉM NO WHATSAPP (30/12).
//
// Pedido do Rodrigo: "Quando eu marcar uma mensagem como lida no Zorvin, dá
// para fazer ela ser lida também no WhatsApp?" O contato vê os tiques azuis, e
// por isso o que mais importa aqui é QUANDO a chamada NÃO sai: ao abrir a
// conversa, ao responder (a resposta já marca, pela ponte) e em quem não ligou.
// Marcar como NÃO lida vai também, e o contato não vê.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();

async function abrir({ status = { lida_no_whatsapp: true }, falha = false, largura = 1360 } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("zorvin_ficha_fixa", "nao"); } catch (_) { /* anônima */ } });
  const page = await ctx.newPage();
  const estouros = [], chamadas = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const caminho = new URL(rota.request().url()).pathname.replace("/ponte-de-mentira", "");
    const json = (c, s = 200) => rota.fulfill({ status: s, contentType: "application/json", body: JSON.stringify(c) });
    if (caminho === "/vantoro/status") return json({ ok: true, configurado: false, ...status });
    if (caminho === "/conversa/lida") {
      // O QUE O BANCO DIZIA NA HORA DA CHAMADA: a marca tem de vir antes.
      const corpo = rota.request().postDataJSON();
      const noBanco = await page.evaluate((id) => (globalThis.__TABELAS.conversas.find((c) => c.id === id) || {}).nao_lidas, corpo.conversa_id);
      chamadas.push({ ...corpo, noBanco });
      return falha ? json({ ok: false, erro: "O WhatsApp não confirmou a leitura." }, 502) : json({ ok: true, marcou: true });
    }
    return json({});
  });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(1000);
  const id = await page.evaluate(() => document.querySelector("[data-conversa-nome]").getAttribute("data-conversa-id"));
  const porLer = async (n) => {
    await page.evaluate(([c, quantas]) => {
      const linha = globalThis.__TABELAS.conversas.find((x) => x.id === c);
      if (linha) linha.nao_lidas = quantas;
      globalThis.__EMITIR("UPDATE", "conversas", { id: c, nao_lidas: quantas, ultima_mensagem: "oi", ultima_atividade: new Date().toISOString() });
    }, [id, n]);
    await page.waitForTimeout(500);
  };
  const entrar = async () => {
    await page.locator("[data-conversa-nome]").first().click();
    await page.waitForSelector("[data-topo-conversa]");
    await page.waitForTimeout(500);
  };
  // A CHAMADA SAI DEPOIS DO BANCO, e a máquina ocupada demora: em 31/12 a
  // segunda chegou logo depois dos 700 ms fixos, e a prova reprovou um painel
  // certo. Espera-se por ela; o meio segundo do fim pega a chamada a mais.
  const ateChamar = async (n) => {
    for (let i = 0; i < 50 && chamadas.length < n; i += 1) await page.waitForTimeout(100);
    await page.waitForTimeout(500);
  };
  const aviso = async () => (await page.locator("[data-aviso]").allInnerTexts()).join(" ");
  return { ctx, page, estouros, chamadas, id, porLer, entrar, aviso, ateChamar };
}

console.log("\nLigado: o botão marca aqui e no WhatsApp");
{
  const t = await abrir();
  await t.porLer(2);
  await t.entrar();
  await t.page.waitForTimeout(700);
  ok("ABRIR a conversa não marca nada", t.chamadas.length === 0, JSON.stringify(t.chamadas));
  const botao = t.page.locator('[data-marcar="lida"]');
  ok("o botão diz que vale também no WhatsApp", /WhatsApp/.test(await botao.getAttribute("title") || ""));
  await botao.click();
  await t.ateChamar(1);
  ok("o clique avisa a ponte uma vez, com a conversa certa", t.chamadas.length === 1 && t.chamadas[0].conversa_id === t.id, JSON.stringify(t.chamadas));
  ok("e só depois de o banco guardar a marca", (t.chamadas[0] || {}).noBanco === 0, JSON.stringify(t.chamadas));

  await t.page.locator('[data-marcar="nao-lida"]').click();
  await t.ateChamar(2);
  ok("marcar como NÃO lida vai também, depois do banco", t.chamadas.length === 2 && t.chamadas[0].lida === true
     && t.chamadas[1].lida === false && t.chamadas[1].noBanco > 0, JSON.stringify(t.chamadas));

  // O MENU DA LISTA é outro caminho para o mesmo gesto.
  await t.page.locator('[aria-label="Opções da conversa"]').first().click();
  await t.page.getByRole("button", { name: "Marcar como lida", exact: true }).last().click();
  await t.ateChamar(3);
  ok("o menu da lista também avisa", t.chamadas.length === 3 && t.chamadas[2].conversa_id === t.id && t.chamadas[2].lida === true && t.chamadas[2].noBanco === 0, JSON.stringify(t.chamadas));

  // RESPONDER: a resposta já marca no WhatsApp, pela ponte.
  await t.porLer(1);
  const campo = t.page.locator('textarea[placeholder*="Digite uma mensagem"]');
  await campo.fill("Combinado.");
  await campo.press("Enter");
  await t.page.waitForTimeout(900);
  const zerou = await t.page.evaluate((id) => globalThis.__TABELAS.conversas.find((c) => c.id === id).nao_lidas, t.id);
  ok("responder zera o selo e não chama a rota de novo", zerou === 0 && t.chamadas.length === 3, JSON.stringify([zerou, t.chamadas]));
  ok("sem erro de JavaScript", t.estouros.length === 0, t.estouros.join(" | "));
  await t.ctx.close();
}

console.log("\nNo celular, pelo ⋮ da conversa");
{
  const t = await abrir({ largura: 390 });
  await t.porLer(1);
  await t.entrar();
  await t.page.getByRole("button", { name: "Mais opções desta conversa" }).click();
  await t.page.locator('[data-menu-marcar="lida"]').click();
  await t.ateChamar(1);
  ok("o item do menu avisa a ponte", t.chamadas.length === 1 && t.chamadas[0].conversa_id === t.id, JSON.stringify(t.chamadas));
  await t.ctx.close();
}

console.log("\nO WhatsApp falhou: a marca do Zorvin fica, e a tela diz");
{
  const t = await abrir({ falha: true });
  await t.porLer(1);
  await t.entrar();
  await t.page.locator('[data-marcar="lida"]').click();
  await t.ateChamar(1);
  ok("a conversa continua lida no Zorvin", await t.page.locator('[data-marcar="nao-lida"]').count() === 1);
  ok("e o aviso diz o que ficou por fazer", /não consegui marcar no WhatsApp/.test(await t.aviso()), await t.aviso());
  await t.ctx.close();
}

console.log("\nDesligado: tudo como antes");
{
  const t = await abrir({ status: {} });
  await t.porLer(1);
  await t.entrar();
  const botao = t.page.locator('[data-marcar="lida"]');
  ok("o botão não fala em WhatsApp", !/WhatsApp/.test(await botao.getAttribute("title") || ""));
  await botao.click();
  await t.page.waitForTimeout(900);
  ok("marca no Zorvin", await t.page.locator('[data-marcar="nao-lida"]').count() === 1);
  ok("e a rota não é chamada", t.chamadas.length === 0, JSON.stringify(t.chamadas));
  ok("sem erro de JavaScript", t.estouros.length === 0, t.estouros.join(" | "));
  await t.ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
