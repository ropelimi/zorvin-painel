// A SETA DOS FILTROS NA LINHA DO "RECENTES", NO CELULAR (25/11)
// — INVERTIDA EM 02/12, quando a fita saiu.
//
// Pedido do Rodrigo em 25/11, com a foto do iPhone: a seta de "mais filtros"
// descia sozinha para uma segunda linha, embaixo do "Tudo". "Mantendo tudo em
// uma única linha." Em 02/12 ele pediu mais: as abas viram ÍCONES, a fita
// (Tudo · Não lidas · ordem · seta) sai, e os filtros (tags, ordem,
// responsável, departamento) vão para o painel "Filtros". Esta prova guardava
// a fita numa linha só; hoje guarda o que a substituiu, pelo mesmo motivo:
// nada desce para uma segunda linha, nada é cortado, e nada faz a tela rolar
// de lado.
//
// ------------------------------------------------------------
// O QUE ESTA PROVA GUARDA
//
//   1. a fita não volta (nem "Tudo", nem a seta, nem a pílula da ordem);
//   2. no celular, de 320 a 430, com "Não lidas 103": os seis ícones numa
//      linha só, dentro da coluna, pintados, e nenhum número cortado;
//   3. com quatro dígitos a 320: o número encurta ("1,2k"), não corta, e o
//      `title` diz o número inteiro;
//   4. o ícone das Tags (04/12; era o botão Filtros) tem 40 pontos de alvo
//      de dedo, e abre as tags;
//   5. com uma etiqueta escolhida, os ícones continuam numa linha; e o
//      rastro de quem participou mora na linha própria, logo abaixo, com o
//      nome à vista;
//   6. o menu da ordem (agora dentro do painel) cabe na tela, e a tela não
//      rola de lado;
//   7. no computador, a mesma fileira numa linha, e nenhuma fita.
import { abrirNavegador, ENDERECO, abrirFiltros, aplicarFiltros, abrirQuem, temOQuem, tituloDoQuem } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();

async function abrir({ largura, altura = 800, naoLidas = 103, ordem = "recentes" }) {
  const celular = largura < 768;
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura },
                                     ...(celular ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addInitScript(([n, o]) => {
    try { localStorage.setItem("zorvin_ordem", o); } catch (_) { /* sem armazenamento */ }
    if (n) globalThis.__CONTAGEM_DAS_ABAS_FIXA = { aguardando: 2, aberto: 377, finalizado: 433,
                                                  nao_lidas: { aguardando: 1, aberto: n, finalizado: 0 } };
  }, [naoLidas, ordem]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-icones-da-lista]");
  await page.waitForTimeout(2200);
  return { ctx, page, estouros };
}

const clicar = async (page, sel) => {
  const l = page.locator(sel).first();
  if (!(await l.count())) return false;
  return l.click({ timeout: 4000 }).then(() => true).catch(() => false);
};

/** A fileira medida: as linhas, quem está dentro, quem foi cortado, quem está pintado. */
function medir(page) {
  return page.evaluate(() => {
    const f = document.querySelector("[data-icones-da-lista]");
    if (!f) return null;
    const fr = f.getBoundingClientRect();
    const itens = [...f.querySelectorAll("[data-icone-da-lista]")];
    const caixas = itens.map((e) => e.getBoundingClientRect());
    const tops = new Set(caixas.map((r) => Math.round(r.top)));
    const pintado = (el) => {
      const r = el.getBoundingClientRect();
      const q = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!q && (q === el || el.contains(q));
    };
    const cortado = (el) => {
      if (!el || !el.textContent) return false;
      const rg = document.createRange();
      rg.selectNodeContents(el);
      const t = rg.getBoundingClientRect(), b = el.closest("[data-icone-da-lista]").getBoundingClientRect();
      return el.scrollWidth > el.clientWidth + 0.5 || t.left < b.left - 0.5 || t.right > b.right + 0.5;
    };
    const nl = f.querySelector('[data-icone-da-lista="naolidas"]');
    return {
      linhas: tops.size, itens: itens.length,
      dentro: caixas.every((r) => r.left >= fr.left - 0.5 && r.right <= fr.right + 0.5),
      pintados: itens.map(pintado),
      cortados: itens.map((e) => cortado(e.querySelector("[data-numero-do-icone]"))),
      numero: nl?.querySelector("[data-numero-do-icone]")?.textContent.trim() ?? null,
      title: nl?.getAttribute("title") || "",
      fita: !!document.querySelector("[data-fita-de-filtros]") || !!document.querySelector('[data-aba="tudo"]')
            || !!document.querySelector("[data-mais-filtros]") || !!document.querySelector("[data-ordem]"),
      rola: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      fundo: fr.bottom,
    };
  });
}

console.log("\n1. No celular, com \"Não lidas 104\": os ícones numa linha só, e nada cortado");
for (const [largura, altura] of [[430, 932], [393, 852], [390, 844], [375, 812], [360, 740], [320, 640]]) {
  const { ctx, page, estouros } = await abrir({ largura, altura });
  const m = await medir(page);
  ok(`a ${largura}: a fileira está lá, com os seis ícones`, !!m && m.itens === 6, JSON.stringify(m));
  if (!m) { await ctx.close(); continue; }
  ok(`a ${largura}: a fita de antes não volta`, !m.fita);
  ok(`a ${largura}: uma linha só`, m.linhas === 1, `${m.linhas} linhas`);
  ok(`a ${largura}: tudo dentro da coluna`, m.dentro);
  ok(`a ${largura}: tudo pintado`, m.pintados.length === 6 && m.pintados.every(Boolean), JSON.stringify(m.pintados));
  ok(`a ${largura}: nenhum número cortado`, m.cortados.length === 6 && m.cortados.every((v) => !v), JSON.stringify(m.cortados));
  ok(`a ${largura}: as não lidas são só as de Em Atendimento (103: a de Novas não conta, 09/12)`, m.numero === "103", String(m.numero));
  ok(`a ${largura}: a tela não rola de lado`, !m.rola);
  ok(`a ${largura}: sem erro de JavaScript`, estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\n2. Quatro dígitos a 320: o número encurta, e não corta");
{
  const { ctx, page } = await abrir({ largura: 320, altura: 640, naoLidas: 1234, ordem: "esperando" });
  const m = await medir(page);
  ok("uma linha só, dentro", !!m && m.linhas === 1 && m.dentro, JSON.stringify(m));
  ok("o número encurta para 1,2k", !!m && m.numero === "1,2k", String(m?.numero));
  ok("nenhum número cortado", !!m && m.cortados.length === 6 && m.cortados.every((v) => !v), JSON.stringify(m?.cortados));
  ok("o title diz o número inteiro (só Em Atendimento)", !!m && /Não lidas: 1234/.test(m.title), m?.title);
  ok("a tela não rola de lado", !!m && !m.rola);
  await ctx.close();
}

console.log("\n3. Os ícones dos filtros, a 360");
{
  const { ctx, page } = await abrir({ largura: 360, altura: 740 });
  const b = await page.evaluate(() => [...document.querySelectorAll("[data-filtro-icone]")].map((e) => {
    const r = e.getBoundingClientRect(); return { w: r.width, h: r.height };
  }));
  ok("cada ícone dos filtros tem 40 pontos de alvo", b.length === 3 && b.every((x) => x.h >= 39.5 && x.w >= 39.5), JSON.stringify(b));
  ok("e abre as tags", await abrirFiltros(page, "tags") && await page.locator("[data-menu-mais-filtros]").count() === 1);
  await ctx.close();
}

console.log("\n4. Com uma etiqueta escolhida, e com o rastro de quem participou");
for (const largura of [390, 360]) {
  const { ctx, page } = await abrir({ largura, altura: 800 });
  await abrirFiltros(page, "tags");
  const escolheu = await page.locator("[data-menu-mais-filtros] button", { hasText: "Aguardando cliente" }).first()
    .click({ timeout: 4000 }).then(() => true).catch(() => false);
  // Desde 04/12 a etiqueta vale na hora; "aplicar" só fecha a lista.
  const aplicou = await aplicarFiltros(page);
  await page.waitForTimeout(800);
  let m = await medir(page);
  ok(`a ${largura}: escolhi a etiqueta "Aguardando cliente"`, escolheu && aplicou
     && /Aguardando cliente/.test(await page.locator('[data-filtro-icone="tags"]').first().getAttribute("aria-label").catch(() => "")));
  ok(`a ${largura}, com a etiqueta: os ícones numa linha só, dentro`, !!m && m.linhas === 1 && m.dentro, JSON.stringify(m));
  await abrirQuem(page);
  await page.waitForTimeout(400);
  const marcou = await clicar(page, '[data-quem="JENIFER ALMEIDA"]');
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(800);
  m = await medir(page);
  ok(`a ${largura}: liguei o filtro de quem participou`, marcou && await page.locator("[data-filtro-quem]").count() === 1);
  ok(`a ${largura}, com o rastro: os ícones continuam numa linha só`, !!m && m.linhas === 1 && m.dentro && m.itens === 6,
     JSON.stringify(m));
  const rastro = await page.evaluate(() => {
    const r = document.querySelector("[data-filtro-quem]"), f = document.querySelector("[data-icones-da-lista]");
    if (!r || !f) return null;
    const rr = r.getBoundingClientRect(), fr = f.getBoundingClientRect();
    const nome = r.querySelector("button span:not([style*='flex-shrink'])") || r.querySelector("button span");
    const q = document.elementFromPoint(rr.left + 30, rr.top + rr.height / 2);
    return { naLinhaDeBaixo: !!r.closest("[data-rastro-no-celular]") && rr.top >= fr.bottom - 0.5,
             naTela: rr.left >= 0 && rr.right <= document.documentElement.clientWidth, pintado: !!q && r.contains(q),
             nome: nome ? nome.getBoundingClientRect().width : 0 };
  });
  ok(`a ${largura}, com o rastro: ele mora na linha de baixo, pintado e na tela`,
     !!rastro && rastro.naLinhaDeBaixo && rastro.naTela && rastro.pintado, JSON.stringify(rastro));
  ok(`a ${largura}, com o rastro: o nome à vista`, !!rastro && rastro.nome >= 40, JSON.stringify(rastro));
  ok(`a ${largura}, com o rastro: a tela não rola de lado`, !!m && !m.rola);
  await ctx.close();
}

console.log("\n5. O menu da ordem cabe na tela");
for (const largura of [390, 360, 320]) {
  const { ctx, page } = await abrir({ largura, altura: 760 });
  await abrirFiltros(page, "ordem");
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const m = document.querySelector("[data-menu-ordem]");
    if (!m) return null;
    const b = m.getBoundingClientRect();
    return { esq: Math.round(b.left), dir: Math.round(b.right), largura: document.documentElement.clientWidth,
             rola: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
  });
  ok(`a ${largura}: o menu abre, inteiro na tela`, !!r && r.esq >= 0 && r.dir <= r.largura, JSON.stringify(r));
  ok(`a ${largura}: e a tela não rola de lado`, !!r && !r.rola);
  await ctx.close();
}

console.log("\n6. No computador, a mesma fileira, e nenhuma fita");
{
  const { ctx, page } = await abrir({ largura: 1366, altura: 900 });
  const m = await medir(page);
  ok("os seis ícones numa linha só, dentro", !!m && m.itens === 6 && m.linhas === 1 && m.dentro, JSON.stringify(m));
  ok("a fita de antes não volta", !!m && !m.fita);
  ok("as não lidas dizem 103 (só Em Atendimento)", !!m && m.numero === "103", String(m?.numero));
  await abrirQuem(page);
  await page.waitForTimeout(400);
  await clicar(page, '[data-quem="JENIFER ALMEIDA"]');
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(800);
  ok("o rastro de quem participou mora na linha própria",
     await page.locator("[data-rastro-no-celular] [data-filtro-quem]").count() === 1);
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
process.exit(falhas ? 1 : 0);
