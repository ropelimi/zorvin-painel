// A FILEIRA DE ÍCONES E O PAINEL DE FILTROS (02/12)
//
// Pedido do Rodrigo, com a foto de outro programa: as abas Novos, Em
// Atendimento e Finalizados viram ícones (o nome ao passar o mouse), junto com
// Não lidas, Falha e Arquivadas, "para eliminar mais duas linhas"; e o
// "Responsável" vira "Filtros", com Departamentos, Responsável, Tags e Ordem.
// E, no mesmo dia: "Cada filtro tem que ter a possibilidade de pesquisar
// digitando também".
//
// O QUE ESTA PROVA GUARDA:
//   1. os seis ícones, nesta ordem, numa linha só, cada um com o nome no
//      `title`, e a fita de antes e a linha "Arquivadas" não voltam;
//   2. cada ícone é um lugar: escolhido, ele fica marcado e a lista muda;
//      Falha mostra a conversa cujo envio falhou; Arquivadas é a pasta;
//   3. o botão Filtros abre o painel com as seções, e CADA seção tem o seu
//      campo de pesquisa, que filtra e diz quando não acha nada;
//   4. escolher uma tag liga o filtro (o botão conta), "Limpar filtros" desliga,
//      e o Esc fecha o painel;
//   5. no celular (390, 360 e 320) a fileira cabe numa linha, sem rolar de
//      lado, e o painel cabe na tela.
import { abrirNavegador, ENDERECO, abrirFiltros } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const ORDEM = ["aguardando", "naolidas", "aberto", "finalizado", "falha", "arquivadas"];

const nav = await abrirNavegador();

async function abrir(largura, altura, celular = false) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura },
                                     ...(celular ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-icones-da-lista]", { timeout: 20000 }).catch(() => {});
  await page.waitForSelector("[data-conversa-nome]", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  return { ctx, page, estouros };
}
const clicar = async (page, sel) => {
  const l = page.locator(sel).first();
  if (!(await l.count())) return false;
  await l.click().catch(() => {});
  await page.waitForTimeout(500);
  return true;
};
const fileira = (page) => page.evaluate(() => {
  const f = document.querySelector("[data-icones-da-lista]");
  if (!f) return null;
  const bs = [...f.querySelectorAll("[data-icone-da-lista]")];
  const tops = bs.map((b) => Math.round(b.getBoundingClientRect().top));
  const tela = document.documentElement.clientWidth;
  return {
    ordem: bs.map((b) => b.getAttribute("data-icone-da-lista")),
    titulos: bs.map((b) => b.getAttribute("title") || ""),
    umaLinha: tops.every((t) => t === tops[0]),
    dentro: bs.every((b) => { const r = b.getBoundingClientRect(); return r.left >= -0.5 && r.right <= tela + 0.5; }),
    alturas: bs.map((b) => b.getBoundingClientRect().height),
    numerosInteiros: bs.every((b) => { const n = b.querySelector("[data-numero-do-icone]"); return !n || n.scrollWidth <= b.clientWidth + 0.5; }),
    ativo: (f.querySelector("[data-icone-ativo]") || {}).getAttribute?.("data-icone-da-lista") || null,
    rolaDeLado: document.documentElement.scrollWidth > tela + 0.5,
  };
});
const nomesDaLista = (page) => page.evaluate(() =>
  [...document.querySelectorAll("[data-lista-de-conversas] [data-conversa-nome]")].map((e) => e.textContent.trim()));
const numero = (page, k) => page.evaluate((k) => {
  const n = document.querySelector(`[data-icone-da-lista="${k}"] [data-numero-do-icone]`);
  return n ? Number(n.getAttribute("data-numero-do-icone")) : null;
}, k);

// ==================================================================
console.log("\n1. A fileira, no computador");
{
  const { ctx, page, estouros } = await abrir(1366, 800);
  const f = await fileira(page);
  ok("a fileira de ícones existe", !!f);
  ok("os seis ícones, nesta ordem", f && JSON.stringify(f.ordem) === JSON.stringify(ORDEM), f && f.ordem.join(","));
  ok("numa linha só", f && f.umaLinha);
  const nomes = ["Novos", "Não lidas", "Em Atendimento", "Finalizados", "Falha", "Arquivadas"];
  ok("cada ícone diz o nome ao passar o mouse", f && f.titulos.length === nomes.length && nomes.every((n, i) => f.titulos[i].startsWith(n)), f && f.titulos.join(" | "));
  ok("abre em Em Atendimento", f && f.ativo === "aberto", f && f.ativo);
  ok("a fita de antes não volta", (await page.locator("[data-fita-de-filtros], [data-aba=\"tudo\"], [data-mais-filtros]").count()) === 0);
  ok("nem a linha nem o cabeçalho das Arquivadas", (await page.locator("[data-nao-lidas-arquivadas], [data-vendo-arquivadas]").count()) === 0);
  ok("nem o botão Responsável de antes", (await page.locator("[data-responsaveis-botao], [data-seletor-de-responsaveis]").count()) === 0);
  ok("nem a pílula da ordem", (await page.locator("[data-ordem]").count()) === 0);

  // Não lidas: em qualquer aba.
  const nl = await numero(page, "naolidas");
  ok("Não lidas tem número", nl != null && nl > 0, String(nl));
  await clicar(page, '[data-icone-da-lista="naolidas"]');
  await page.waitForTimeout(800);
  ok("Não lidas fica marcado", (await fileira(page)).ativo === "naolidas");
  // Falha: a conversa cujo envio falhou.
  await page.waitForFunction(() => document.querySelector('[data-icone-da-lista="falha"] [data-numero-do-icone]'), null, { timeout: 8000 }).catch(() => {});
  const nf = await numero(page, "falha");
  ok("Falha tem número", nf != null && nf >= 1, String(nf));
  ok("e o número de Falha em vermelho, com alguma conversa", await page.evaluate(() => {
    const n = document.querySelector('[data-icone-da-lista="falha"] [data-numero-do-icone]');
    if (!n) return false;
    const [r, g, b] = getComputedStyle(n).color.match(/\d+/g).map(Number);
    return r > g + 60 && r > b + 60;
  }));
  await clicar(page, '[data-icone-da-lista="falha"]');
  await page.waitForTimeout(1200);
  ok("Falha fica marcado", (await fileira(page)).ativo === "falha");
  const naFalha = await nomesDaLista(page);
  ok("e a lista mostra as conversas com falha", naFalha.length === nf, `${naFalha.length} na lista, ${nf} no ícone`);
  // Arquivadas.
  await clicar(page, '[data-icone-arquivadas]');
  await page.waitForTimeout(1000);
  ok("Arquivadas fica marcado", (await fileira(page)).ativo === "arquivadas");
  await clicar(page, '[data-icone-da-lista="aguardando"]');
  await page.waitForTimeout(1000);
  ok("e Novos volta a ser uma aba", (await fileira(page)).ativo === "aguardando");
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}

// ==================================================================
console.log("\n2. O painel de filtros, e a pesquisa em cada filtro");
{
  const { ctx, page, estouros } = await abrir(1366, 800);
  const botao = page.locator("[data-filtros-botao]");
  ok("o botão diz Filtros", (await botao.count()) === 1 && /Filtros/.test(await botao.innerText().catch(() => "")));
  ok("e sem filtro ligado", (await botao.getAttribute("data-filtros-botao").catch(() => "")) === "nenhum");
  await abrirFiltros(page);
  ok("abre o painel", (await page.locator("[data-painel-de-filtros]").count()) === 1);
  const secoes = await page.locator("[data-filtro-secao]").evaluateAll((es) => es.map((e) => e.getAttribute("data-filtro-secao")));
  ok("com Tags e Ordem", secoes.includes("tags") && secoes.includes("ordem"), secoes.join(","));
  ok("e Responsável", secoes.includes("responsavel"), secoes.join(","));
  ok("e Departamentos (a bancada tem mais de um)", secoes.includes("departamentos"), secoes.join(","));
  const CAMPO = { tags: "mais-filtros", ordem: "filtro-ordem", responsavel: "responsaveis", departamentos: "filtro-departamentos" };
  for (const k of ["departamentos", "responsavel", "tags", "ordem"]) {
    ok(`${k}: a seção abre`, await abrirFiltros(page, k));
    const campo = page.locator(`[data-painel-de-filtros] [data-campo-de-pesquisa="${CAMPO[k]}"] input`);
    ok(`${k}: tem o campo de pesquisa`, (await campo.count()) === 1);
    if (!(await campo.count())) continue;
    await campo.fill("zzqqxx");
    await page.waitForTimeout(200);
    ok(`${k}: o que não existe diz que não achou`, (await page.locator("[data-painel-de-filtros] [data-nada-com-a-pesquisa]").count()) === 1);
    await campo.fill("");
  }
  // A pesquisa filtra de verdade.
  await abrirFiltros(page, "tags");
  const tags = await page.locator("[data-etiqueta-da-seta]").evaluateAll((es) => es.map((e) => e.textContent.trim()));
  ok("a bancada tem etiquetas", tags.length >= 2, tags.join(","));
  if (tags.length >= 2) {
    await page.locator('[data-campo-de-pesquisa="mais-filtros"] input').fill(tags[0].slice(0, 4));
    await page.waitForTimeout(200);
    const achadas = await page.locator("[data-etiqueta-da-seta]").evaluateAll((es) => es.map((e) => e.textContent.trim()));
    ok("a pesquisa de Tags deixa só o que casa", achadas.includes(tags[0]) && achadas.length < tags.length, achadas.join(","));
    await page.locator('[data-campo-de-pesquisa="mais-filtros"] input').fill("");
  }
  await abrirFiltros(page, "ordem");
  await page.locator('[data-campo-de-pesquisa="filtro-ordem"] input').fill("antigas");
  await page.waitForTimeout(200);
  const ordens = await page.locator("[data-ordem-opcao]").evaluateAll((es) => es.map((e) => e.getAttribute("data-ordem-opcao")));
  ok("a pesquisa de Ordem deixa só o que casa, sem acento", JSON.stringify(ordens) === '["antigas"]', ordens.join(","));
  // Escolher uma tag liga o filtro, e fecha o painel.
  await abrirFiltros(page, "tags");
  await page.locator("[data-etiqueta-da-seta]").first().click().catch(() => {});
  await page.waitForTimeout(800);
  ok("escolher fecha o painel", (await page.locator("[data-painel-de-filtros]").count()) === 0);
  ok("e o botão conta o filtro ligado", (await botao.getAttribute("data-filtros-botao").catch(() => "")) === "ligados"
     && (await page.locator("[data-filtros-ligados]").getAttribute("data-filtros-ligados").catch(() => "")) === "1");
  await abrirFiltros(page);
  await clicar(page, "[data-limpar-filtros]");
  ok("Limpar filtros desliga", (await botao.getAttribute("data-filtros-botao").catch(() => "")) === "nenhum");
  if (!(await page.locator("[data-painel-de-filtros]").count())) await abrirFiltros(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  ok("o Esc fecha o painel", (await page.locator("[data-painel-de-filtros]").count()) === 0);
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}

// ==================================================================
console.log("\n3. No celular");
for (const largura of [390, 360, 320]) {
  const { ctx, page, estouros } = await abrir(largura, largura === 320 ? 568 : 780, true);
  const f = await fileira(page);
  ok(`${largura}: os seis ícones numa linha só`, f && f.ordem.length === 6 && f.umaLinha, f && JSON.stringify(f.ordem));
  ok(`${largura}: todos dentro da tela, e nada rola de lado`, f && f.dentro && !f.rolaDeLado);
  ok(`${largura}: os números cabem no ícone`, f && f.numerosInteiros);
  ok(`${largura}: cada ícone tem o alvo de dedo`, f && f.alturas.every((h) => h >= 39.5), f && f.alturas.join(","));
  await abrirFiltros(page, "tags");
  const p = await page.evaluate(() => {
    const el = document.querySelector("[data-painel-de-filtros]");
    if (!el) return null;
    const r = el.getBoundingClientRect(), d = document.documentElement;
    return { dentro: r.left >= -0.5 && r.right <= d.clientWidth + 0.5 && r.bottom <= d.clientHeight + 0.5,
             rola: d.scrollWidth > d.clientWidth + 0.5 };
  });
  ok(`${largura}: o painel cabe na tela`, p && p.dentro && !p.rola, JSON.stringify(p));
  ok(`${largura}: a tela não estourou`, !estouros.length, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
