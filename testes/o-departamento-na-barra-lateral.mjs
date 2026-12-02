// O DEPARTAMENTO NA BARRA LATERAL (02/12)
//
// Pedido do Rodrigo, com a foto do alto da lista: a linha "Sucesso do
// Cliente · 4 deptos." sai, para ganhar espaço, e a troca de departamento
// vira um ícone no alto da barra lateral, acima dos telefones.
//
// O QUE ESTA PROVA GUARDA:
//   1. a linha não volta ao alto da lista;
//   2. o ícone está na barra lateral, acima do primeiro telefone, pintado,
//      com a bolinha da cor do departamento e o nome no rótulo;
//   3. ele abre a lista ao lado da barra, inteira na tela, e trocar de
//      departamento troca os telefones da barra e o rótulo;
//   4. o clique fora e o Esc fecham a lista;
//   5. no celular, o ícone tem os 40 pontos de dedo e a lista cabe na tela.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();

async function abrir(largura, altura, celular = false) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura }, ...(celular ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  return { ctx, page, estouros };
}

const medir = (page) => page.evaluate(() => {
  const b = document.querySelector("[data-barra-lateral] [data-trocar-departamento]");
  if (!b) return null;
  const r = b.getBoundingClientRect();
  const no = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const primeiro = document.querySelector("[data-telefones-da-barra] button");
  const cor = b.querySelector("[data-cor-do-departamento]");
  return { w: r.width, h: r.height, bottom: r.bottom, pintado: !!no && (b === no || b.contains(no)),
           acimaDoTelefone: !!primeiro && r.bottom <= primeiro.getBoundingClientRect().top + 0.5,
           cor: cor ? getComputedStyle(cor).backgroundColor : null, rotulo: b.getAttribute("aria-label") };
});
const lista = (page) => page.evaluate(() => {
  const l = document.querySelector("[data-seletor-de-departamento] [role=listbox]");
  if (!l) return null;
  const r = l.getBoundingClientRect();
  const barra = document.querySelector("[data-barra-lateral]").getBoundingClientRect();
  return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, depoisDaBarra: r.left >= barra.left + 30,
           dentro: r.left >= 0 && r.right <= document.documentElement.clientWidth + 0.5 && r.bottom <= document.documentElement.clientHeight + 0.5,
           opcoes: l.querySelectorAll("[role=option]").length,
           larguraDaPagina: document.documentElement.scrollWidth, tela: document.documentElement.clientWidth };
});

// ==================================================================
console.log("\n1. No computador");
{
  const { ctx, page, estouros } = await abrir(1366, 768);
  const topo = await page.evaluate(() => {
    const t = document.querySelector("[data-atendendo-como]");
    return t ? (t.parentElement.innerText || "") : "";
  });
  ok("a linha \"N deptos.\" não está no alto da lista", !/deptos?\./i.test(topo), topo.slice(0, 160));
  ok("e nenhum seletor de departamento fora da barra lateral",
     (await page.locator("[data-trocar-departamento]").count()) === 1 &&
     (await page.locator("[data-barra-lateral] [data-trocar-departamento]").count()) === 1);
  const m = await medir(page);
  ok("o ícone está na barra lateral, pintado", m && m.pintado, JSON.stringify(m));
  ok("acima do primeiro telefone", m && m.acimaDoTelefone, JSON.stringify(m));
  ok("com a bolinha da cor do departamento", m && m.cor && m.cor !== "rgba(0, 0, 0, 0)", JSON.stringify(m));
  ok("e o nome do departamento no rótulo", m && /Agora: \S/.test(m.rotulo) && !/nenhum/.test(m.rotulo), m && m.rotulo);
  const antes = await page.locator("[data-telefones-da-barra] button").count();
  await page.locator("[data-trocar-departamento]").click();
  await page.waitForTimeout(300);
  const l = await lista(page);
  ok("abre a lista ao lado da barra", l && l.depoisDaBarra, JSON.stringify(l));
  ok("inteira na tela, sem rolar de lado", l && l.dentro && l.larguraDaPagina <= l.tela, JSON.stringify(l));
  ok("com todos os departamentos", l && l.opcoes >= 2, JSON.stringify(l));
  const outro = page.locator('[data-seletor-de-departamento] [role=option][aria-selected="false"]').first();
  const nomeDoOutro = ((await outro.innerText().catch(() => "")) || "").split("\n")[0].trim();
  await outro.click().catch(() => {});
  await page.waitForTimeout(1200);
  ok("escolher fecha a lista", (await lista(page)) === null);
  const depois = await medir(page);
  ok("e o rótulo passa a dizer o departamento escolhido", depois && nomeDoOutro && depois.rotulo.includes(nomeDoOutro),
     `${nomeDoOutro} / ${depois && depois.rotulo}`);
  const fones = await page.locator("[data-telefones-da-barra] button").count();
  ok("e a barra mostra os telefones dele", fones >= 1, `antes ${antes}, depois ${fones}`);
  // O clique fora e o Esc.
  await page.locator("[data-trocar-departamento]").click();
  await page.waitForTimeout(200);
  await page.mouse.click(900, 400);
  await page.waitForTimeout(200);
  ok("o clique fora fecha a lista", (await lista(page)) === null);
  await page.locator("[data-trocar-departamento]").click();
  await page.waitForTimeout(200);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  ok("o Esc fecha a lista", (await lista(page)) === null);
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}

// ==================================================================
console.log("\n2. No celular (390 e 360)");
for (const largura of [390, 360]) {
  const { ctx, page, estouros } = await abrir(largura, 780, true);
  const m = await medir(page);
  ok(`${largura}: o ícone tem os 40 pontos de dedo`, m && m.w >= 39.5 && m.h >= 39.5, JSON.stringify(m));
  ok(`${largura}: pintado e acima do primeiro telefone`, m && m.pintado && m.acimaDoTelefone, JSON.stringify(m));
  await page.locator("[data-trocar-departamento]").tap().catch(() => {});
  await page.waitForTimeout(300);
  const l = await lista(page);
  ok(`${largura}: a lista cabe na tela, sem rolar de lado`, l && l.dentro && l.larguraDaPagina <= l.tela, JSON.stringify(l));
  ok(`${largura}: a tela não estourou`, !estouros.length, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
