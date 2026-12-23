// A FICHA PELO VÍNCULO, QUANDO O TELEFONE NÃO ESTÁ NELA (22/12)
//
// Relato do Rodrigo, com a foto: a conversa estava ligada à ficha do Vantoro
// (as etiquetas e a faixa das tarefas da OS vinham dela), e a coluna "Ficha no
// Vantoro" dizia "Este número ainda não tem cadastro". A coluna procurava só
// pelo telefone, e o telefone da conversa não estava na ficha.
//
// O QUE ESTA PROVA GUARDA
//   1. com o contato ligado a um cadastro e a busca pelo telefone vazia, a
//      ficha abre o cadastro ligado (lido pelo id), e não "não tem cadastro";
//   2. sem vínculo e sem achado pelo telefone, continua "não tem cadastro";
//   3. com o vínculo e a ficha pelo id falhando, continua "não tem cadastro"
//      (e nada estoura);
//   4. (23/12) com o telefone fora do cadastro, a ficha avisa "Este número não
//      está no cadastro de …", e o botão o acrescenta como mais um telefone; com
//      o telefone na ficha, nenhum aviso.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const LIGADO = { id: 2516, nome: "MARIA DE TESTE DA SILVA", cpf: "111.111.111-11",
                 telefone: "5511900000000", telefone2: "", observacoes: "",
                 documentos: 0, processos: [], ordem_servico: null };

const nav = await abrirNavegador();

async function abrirFicha({ vinculo, fichaPeloId, telefones = null }) {
  const ctx = await nav.newContext({ viewport: { width: 1500, height: 900 } });
  const page = await ctx.newPage();
  const estouros = [];
  const pedidos = [];
  const posts = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  if (vinculo) {
    await page.addInitScript((id) => {
      window.__AJUSTAR_CONTATOS = { "ct-apelido": { vantoro_cliente_id: id } };
    }, vinculo);
  }
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const url = new URL(rota.request().url());
    pedidos.push(url.pathname);
    if (/\/vantoro\/cliente\/\d+\/telefones$/.test(url.pathname) && rota.request().method() === "POST") {
      const corpo = JSON.parse(rota.request().postData() || "{}");
      posts.push({ caminho: url.pathname, corpo });
      const d = String(corpo.numero || "").replace(/\D/g, "");
      return rota.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify({ ok: true, telefones: [{ id: 1, numero: "5511900000000", digitos: "5511900000000", principal: true },
                                                     { id: 2, numero: corpo.numero, digitos: d, principal: false }] }) });
    }
    if (url.pathname.endsWith("/vantoro/status")) {
      return rota.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify({ ligado: true, configurado: true }) });
    }
    if (url.pathname.endsWith("/vantoro/cliente")) {
      return rota.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify({ clientes: [], opcoes: {} }) });
    }
    if (/\/vantoro\/cliente\/[^/]+$/.test(url.pathname)) {
      if (!fichaPeloId) return rota.fulfill({ status: 502, contentType: "application/json",
        body: JSON.stringify({ erro: "o Vantoro não respondeu" }) });
      return rota.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify({ ok: true, cliente: telefones ? { ...LIGADO, telefones } : LIGADO }) });
    }
    rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
  });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(1200);
  const linha = page.locator('[data-conversa-nome*="Deus"]');
  if (await linha.count()) { await linha.first().click(); await page.waitForTimeout(1200); }
  if (!(await page.locator("[data-ficha]").count())) {
    const b = page.locator("[data-abrir-ficha]");
    if (await b.count() && await b.first().isVisible()) await b.first().click().catch(() => {});
  }
  await page.waitForTimeout(2000);
  const texto = await page.evaluate(() => [...document.querySelectorAll("[data-ficha]")]
    .map((f) => f.innerText + " " + [...f.querySelectorAll("input, textarea")].map((i) => i.value).join(" "))
    .join(" ")).catch(() => "");
  return { ctx, page, estouros, pedidos, posts, texto };
}

console.log("\nLigada ao cadastro, e o telefone fora dele");
{
  const { ctx, estouros, pedidos, texto } = await abrirFicha({ vinculo: 2516, fichaPeloId: true });
  ok("a ficha não diz \"não tem cadastro\"", !/não tem cadastro/.test(texto), texto.slice(0, 160));
  ok("mostra o cadastro ligado", /MARIA DE TESTE DA SILVA/.test(texto), texto.slice(0, 160));
  ok("lê a ficha pelo id do vínculo", pedidos.some((p) => /\/vantoro\/cliente\/2516$/.test(p)), pedidos.join(" "));
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nSem vínculo, e nada pelo telefone");
{
  const { ctx, estouros, pedidos, texto } = await abrirFicha({ vinculo: null, fichaPeloId: true });
  ok("continua dizendo \"não tem cadastro\"", /não tem cadastro/.test(texto), texto.slice(0, 160));
  ok("e não pergunta ficha nenhuma pelo id", !pedidos.some((p) => /\/vantoro\/cliente\/[^/]+$/.test(p)), pedidos.join(" "));
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nCom vínculo, e a ficha pelo id falhando");
{
  const { ctx, estouros, texto } = await abrirFicha({ vinculo: 2516, fichaPeloId: false });
  ok("cai no \"não tem cadastro\" de antes", /não tem cadastro/.test(texto), texto.slice(0, 160));
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nLigada ao cadastro, e o número da conversa fora dele: o aviso e o botão");
let numeroDaConversa = "";
{
  const { ctx, page, estouros, posts } = await abrirFicha({ vinculo: 2516, fichaPeloId: true });
  const aviso = page.locator("[data-numero-fora-do-cadastro]");
  ok("a ficha avisa que o número não está no cadastro", await aviso.count() === 1
     && /Este número não está no cadastro de MARIA DE TESTE DA SILVA/.test(await aviso.innerText().catch(() => "")),
     await aviso.innerText().catch(() => "sem aviso"));
  const botao = page.locator("[data-acrescentar-numero-da-conversa]");
  if (await botao.count()) await botao.click().catch(() => {});
  await page.waitForTimeout(1200);
  const p = posts[0] || {};
  numeroDaConversa = String((p.corpo || {}).numero || "");
  ok("o botão acrescenta o número da conversa ao cadastro ligado", /\/vantoro\/cliente\/2516\/telefones$/.test(p.caminho || "")
     && /^\(\d\d\) \d{4,5}-\d{4}$/.test(numeroDaConversa), JSON.stringify(posts));
  ok("e o aviso some", await page.locator("[data-numero-fora-do-cadastro]").count() === 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nLigada ao cadastro, com o número da conversa nele: nenhum aviso");
{
  const d = numeroDaConversa.replace(/\D/g, "");
  const { ctx, page, estouros } = await abrirFicha({ vinculo: 2516, fichaPeloId: true,
    telefones: [{ id: 1, numero: "5511900000000", digitos: "5511900000000", principal: true },
                { id: 2, numero: numeroDaConversa, digitos: d, principal: false }] });
  ok("o número já na ficha não ganha aviso", d.length >= 10 && await page.locator("[data-numero-fora-do-cadastro]").count() === 0, d);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
process.exit(falhas ? 1 : 0);
