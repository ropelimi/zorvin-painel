// "QUEM PARTICIPOU DA CONVERSA" EM TODOS OS TELEFONES (02/12)
//
// Pedido do Rodrigo: "Em 'Quem participou da conversa' deve listar as
// conversas em todos os telefones, igual funciona com o campo de busca."
//
// A prova planta uma colega (TESSA QUEM) que escreveu numa conversa do SAC
// (a5, o telefone aberto) e em duas do Arquivo (a13). Filtrada do SAC, ela
// tem de trazer as três, as de fora com o selo do telefone e depois da deste,
// o número ao lado do nome tem de contar as três, e o clique numa de fora tem
// de levar ao telefone dela. Num banco sem o 080 da ponte, o filtro volta a
// perguntar só pelo telefone aberto, como antes.
import { abrirNavegador, ENDERECO, abrirQuem, temOQuem, tituloDoQuem } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();
const TESSA = "u-tessa-quem";
const NOME = "TESSA QUEM";
const DAQUI = "a5-c1";
const DE_FORA = ["a13-c40", "a13-c1150"];
const iso = (minutos) => new Date(Date.now() - minutos * 60000).toISOString();
const SEMENTE = {
  usuarios: [{ id: TESSA, nome: NOME, foto_url: null, ativo: true }],
  mensagens: [DAQUI, ...DE_FORA].map((c, i) => ({
    id: `m-tessa-${i}`, conversa_id: c, origem: "advogado", tipo: "texto", texto: "Olá, aqui é da equipe.",
    enviado_por: NOME, enviado_por_id: TESSA, criado_em: iso(30 + i), status: "enviada",
  })),
};

async function clicar(page, seletor) {
  const el = page.locator(seletor);
  if (!(await el.count())) return false;
  try { await el.first().click({ timeout: 3000 }); } catch (_) { return false; }
  return true;
}
const linhas = (page) => page.evaluate(() => [...document.querySelectorAll("[data-conversa-id]")]
  .filter((el) => el.offsetParent !== null)
  .map((el) => ({
    id: el.getAttribute("data-conversa-id"),
    selo: el.querySelector("[data-selo-do-telefone]")?.getAttribute("data-selo-do-telefone") ?? null,
  })));

async function abrir(bandeiras = {}) {
  const ctx = await nav.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript(([s, b]) => {
    globalThis.__SEMENTE = s;
    globalThis.__CHAMADAS_DE_QUEM = [];
    for (const [k, v] of Object.entries(b)) globalThis[k] = v;
    try { localStorage.setItem("zorvin_advogado", "a5"); } catch (_) { /* sem armazenamento */ }
  }, [SEMENTE, bandeiras]);
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
  return { ctx, page, estouros };
}

/** Abre o menu "Quem participou" e devolve o número ao lado da Tessa ("deste telefone/de todos"). */
async function abrirMenu(page) {
  if (!(await page.locator("[data-menu-quem]").count())) {
    await abrirQuem(page);
    await page.waitForTimeout(600);
  }
  return page.evaluate((nome) => {
    const el = [...document.querySelectorAll("[data-menu-quem] [data-quem]")].find((x) => x.getAttribute("data-quem") === nome);
    if (!el) return null;
    const n = el.querySelector("[data-numero-de-quem]");
    if (!n) return null;
    return { texto: n.textContent.trim(), titulo: n.getAttribute("title") || "" };
  }, NOME);
}

console.log("\n1. A colega que respondeu em dois telefones, filtrada do SAC");
{
  const { ctx, page, estouros } = await abrir();
  const n = await abrirMenu(page);
  ok("o menu oferece a Tessa", n !== null);
  // O NÚMERO É "DESTE TELEFONE/DE TODOS" (02/12, pedido do Rodrigo: "30/100").
  ok("e o número ao lado dela diz 1 neste telefone e 3 em todos", n && n.texto === "1/3", JSON.stringify(n));
  ok("com o title dizendo o que é cada número",
     Boolean(n) && /1 conversa neste telefone, de 3 conversas em todos os telefones/.test(n.titulo), JSON.stringify(n));
  ok("escolhi a Tessa", await clicar(page, `[data-menu-quem] [data-quem="${NOME}"]`));
  await page.waitForTimeout(3500);
  const l = await linhas(page);
  const ids = l.map((x) => x.id);
  ok("as três conversas dela aparecem", ids.length >= 3 && [DAQUI, ...DE_FORA].every((id) => ids.includes(id)), JSON.stringify(ids));
  ok("e só elas", l.length === 3, JSON.stringify(ids));
  const deFora = l.filter((x) => DE_FORA.includes(x.id));
  ok("as de fora com o selo “Arquivo”", deFora.length === 2 && deFora.every((x) => x.selo === "Arquivo"), JSON.stringify(deFora));
  const aqui = l.find((x) => x.id === DAQUI);
  ok("a deste telefone sem selo", Boolean(aqui) && !aqui.selo, JSON.stringify(aqui));
  ok("e a deste telefone vem primeiro", ids[0] === DAQUI, JSON.stringify(ids));
  const chamadas = await page.evaluate(() => globalThis.__CHAMADAS_DE_QUEM || []);
  ok("as duas funções foram perguntadas em todos os telefones",
     chamadas.length >= 2 && ["atendentes_do_telefone", "conversas_por_atendente"].every((f) =>
       chamadas.some((c) => c.nome === f && c.args && c.args.p_todos_os_telefones === true)),
     JSON.stringify(chamadas.map((c) => [c.nome, c.args && c.args.p_todos_os_telefones])));

  await page.keyboard.press("Escape").catch(() => {});
  ok("cliquei na 1.150, do telefone Arquivo", await clicar(page, '[data-conversa-id="a13-c1150"]'));
  await page.waitForTimeout(3000);
  const tel = await page.evaluate(() => { try { return localStorage.getItem("zorvin_advogado"); } catch (_) { return null; } });
  ok("o clique levou ao telefone dela", tel === "a13", String(tel));
  ok("com a conversa aberta", (await page.locator("[data-topo-conversa]").count()) > 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\n2. Num banco sem o 080, só o telefone aberto, como antes");
{
  const { ctx, page, estouros } = await abrir({ __QUEM_SO_NO_TELEFONE: true });
  const n = await abrirMenu(page);
  ok("o menu oferece a Tessa, com um número só, deste telefone", n && n.texto === "1" && !n.titulo, JSON.stringify(n));
  ok("escolhi a Tessa", await clicar(page, `[data-menu-quem] [data-quem="${NOME}"]`));
  await page.waitForTimeout(3500);
  const l = await linhas(page);
  ok("só a conversa deste telefone", l.length === 1 && l[0].id === DAQUI && !l[0].selo, JSON.stringify(l));
  ok("e nenhuma faixa de falha", (await page.locator("[data-falha-de-leitura]").count()) === 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
