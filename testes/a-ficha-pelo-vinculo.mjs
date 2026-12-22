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
//      (e nada estoura).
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

async function abrirFicha({ vinculo, fichaPeloId }) {
  const ctx = await nav.newContext({ viewport: { width: 1500, height: 900 } });
  const page = await ctx.newPage();
  const estouros = [];
  const pedidos = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  if (vinculo) {
    await page.addInitScript((id) => {
      window.__AJUSTAR_CONTATOS = { "ct-apelido": { vantoro_cliente_id: id } };
    }, vinculo);
  }
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const url = new URL(rota.request().url());
    pedidos.push(url.pathname);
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
        body: JSON.stringify({ ok: true, cliente: LIGADO }) });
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
  return { ctx, page, estouros, pedidos, texto };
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

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
process.exit(falhas ? 1 : 0);
