// A GAVETA DOS FILTROS (02/12, a terceira rodada). Pedido do Rodrigo, com três
// fotos de outro programa: "faça ele aparecer na direita, igual esse exemplo.
// E em todos os tipos de filtro precisa ter o 'Limpar selecionados', e veja o
// exemplo do filtro 'Tag' que sobrepõe o menu de filtros, fica as opções a
// frente".
//
// Confere: a gaveta colada à direita da coluna da lista, da altura dela (no
// celular, a tela inteira); as opções de cada seção PINTADAS por cima das
// seções de baixo (elementFromPoint), e não empurrando-as; "Limpar
// selecionados" em todo filtro e "Selecionar todos" nos de várias escolhas;
// nada vale antes do Pronto; o clique fora do cartão e o Esc fecham o cartão
// antes da gaveta.
import { abrirNavegador, ENDERECO, abrirFiltros, aplicarFiltros } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const FOTOS = process.env.FOTOS_DA_GAVETA || "";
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
  await page.waitForTimeout(250);
  return true;
};
// mede depois de a entrada da gaveta (.16s) terminar: no meio dela a gaveta
// ainda está deslocada, e numa máquina ocupada a medida pegava o meio.
const caixa = (page, sel) => page.evaluate(async (sel) => {
  await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));
  const e = document.querySelector(sel);
  if (!e) return null;
  const r = e.getBoundingClientRect();
  return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
}, sel);
// o que está PINTADO no meio de um elemento: dentro de qual seletor
const pintadoEm = (page, alvo, dentroDe) => page.evaluate(([alvo, dentroDe]) => {
  const e = document.querySelector(alvo);
  if (!e) return null;
  const r = e.getBoundingClientRect();
  const p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return !!(p && p.closest(dentroDe));
}, [alvo, dentroDe]);
const foto = async (page, nome) => { if (FOTOS) await page.screenshot({ path: `${FOTOS}/${nome}.png` }).catch(() => {}); };
const texto = async (page, sel) => { const l = page.locator(sel).first(); return (await l.count()) ? (await l.innerText().catch(() => "")) : ""; };

// ==================================================================
console.log("\n1. No computador, a gaveta à direita da lista");
{
  const { ctx, page, estouros } = await abrir(1366, 800);
  ok("o painel abre", await abrirFiltros(page));
  const g = await caixa(page, "[data-painel-de-filtros]");
  const col = await caixa(page, "[data-coluna-da-lista]");
  ok("é a gaveta da direita", (await page.locator('[data-gaveta-dos-filtros="direita"]').count()) === 1);
  ok("colada à direita da coluna da lista", g && col && Math.abs(g.left - col.right) <= 1, g && col && `${g.left} x ${col.right}`);
  ok("da altura da coluna", g && col && Math.abs(g.top - col.top) <= 1 && Math.abs(g.height - col.height) <= 1, g && col && `${g.top}/${g.height} x ${col.top}/${col.height}`);
  ok("e larga o bastante (300 a 380)", g && g.width >= 300 && g.width <= 380.5, g && String(g.width));
  ok("dentro da janela", g && g.right <= 1366 + 0.5);
  ok("o Pronto e o Limpar filtros à vista, no pé", await pintadoEm(page, "[data-aplicar-filtros]", "[data-aplicar-filtros]")
     && await pintadoEm(page, "[data-limpar-filtros]", "[data-limpar-filtros]"));
  await foto(page, "1-gaveta");

  // As Tags: o cartão PINTADO por cima da seção de baixo.
  await abrirFiltros(page, "tags");
  ok("a seção das tags abre", (await page.locator('[data-filtro-secao="tags"][data-secao-aberta="sim"]').count()) === 1);
  ok("o cartão das opções existe", (await page.locator('[data-filtro-secao="tags"] [data-opcoes-do-filtro]').count()) === 1);
  const antes = await caixa(page, '[data-filtro-secao-botao="ordem"]');
  ok("a seção de baixo não foi empurrada", antes && (await caixa(page, '[data-filtro-secao-botao="tags"]')).bottom + 30 > antes.top,
     antes && String(antes.top));
  ok("o cartão fica NA FRENTE da seção de baixo", await pintadoEm(page, '[data-filtro-secao-botao="ordem"]', "[data-opcoes-do-filtro]"));
  ok("com sombra", await page.evaluate(() => getComputedStyle(document.querySelector("[data-opcoes-do-filtro]")).boxShadow !== "none"));
  ok("tem “Selecionar todos”", /Selecionar todos/.test(await texto(page, "[data-selecionar-todas-tags]")));
  ok("e “Limpar selecionados”", /Limpar selecionados/.test(await texto(page, "[data-limpar-tags]")));
  ok("o Limpar desligado sem nada marcado", await page.locator("[data-limpar-tags]").isDisabled().catch(() => false));
  await foto(page, "2-tags");
  await clicar(page, "[data-selecionar-todas-tags]");
  const n = await page.locator('[data-filtro-secao="tags"] [data-etiqueta-da-seta]').count();
  const marcadas = await page.locator('[data-filtro-secao="tags"] [data-etiqueta-da-seta][aria-selected="true"]').count();
  ok("Selecionar todos marca todas", n > 0 && marcadas === n, `${marcadas} de ${n}`);
  ok("e o resumo da seção diz", !/Todas/.test(await texto(page, '[data-filtro-secao="tags"] [data-resumo-do-filtro]')));
  ok("e nada vale antes do Pronto", (await page.locator("[data-filtros-botao]").getAttribute("data-filtros-botao")) === "nenhum");
  await clicar(page, "[data-limpar-tags]");
  ok("Limpar selecionados desmarca todas",
     (await page.locator('[data-filtro-secao="tags"] [data-etiqueta-da-seta][aria-selected="true"]').count()) === 0);

  // A pesquisa: Selecionar todos marca só as achadas.
  const campo = page.locator('[data-filtro-secao="tags"] input').first();
  const primeira = await page.locator('[data-filtro-secao="tags"] [data-etiqueta-da-seta]').first().innerText().catch(() => "");
  await campo.fill(primeira.trim()).catch(() => {});
  await page.waitForTimeout(200);
  const achadas = await page.locator('[data-filtro-secao="tags"] [data-etiqueta-da-seta]').count();
  await clicar(page, "[data-selecionar-todas-tags]");
  await campo.fill("").catch(() => {});
  await page.waitForTimeout(200);
  const depois = await page.locator('[data-filtro-secao="tags"] [data-etiqueta-da-seta][aria-selected="true"]').count();
  ok("com pesquisa, Selecionar todos marca só as achadas", achadas >= 1 && achadas < n && depois === achadas, `${depois} marcadas, ${achadas} achadas de ${n}`);
  await clicar(page, "[data-limpar-tags]");

  // O clique fora do cartão (dentro da gaveta) fecha o cartão, e a gaveta fica.
  await page.mouse.click((g.left + g.right) / 2, g.top + 25);
  await page.waitForTimeout(250);
  ok("o clique fora do cartão fecha o cartão", (await page.locator("[data-secao-aberta]").count()) === 0);
  ok("e a gaveta continua", (await page.locator("[data-painel-de-filtros]").count()) === 1);

  // Responsável.
  await abrirFiltros(page, "responsavel");
  ok("Responsável: “Selecionar todos”", /Selecionar todos/.test(await texto(page, "[data-selecionar-todos-responsaveis]")));
  ok("e “Limpar selecionados”", /Limpar selecionados/.test(await texto(page, "[data-responsaveis-todos]")));
  ok("o cartão na frente das Tags", await pintadoEm(page, '[data-filtro-secao-botao="tags"]', "[data-opcoes-do-filtro]"));
  await clicar(page, "[data-selecionar-todos-responsaveis]");
  const op = await page.locator("[data-responsavel-opcao]").count();
  const opM = await page.locator('[data-responsavel-opcao][aria-selected="true"]').count();
  ok("Selecionar todos marca todos", op > 0 && opM === op, `${opM} de ${op}`);
  await clicar(page, "[data-responsaveis-todos]");
  ok("Limpar selecionados desmarca", (await page.locator('[data-responsavel-opcao][aria-selected="true"]').count()) === 0);
  await foto(page, "3-responsavel");

  // Ordem. O cartão do Responsável cobre a Ordem (é o pedido): fecha antes.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  await abrirFiltros(page, "ordem");
  ok("Ordem: “Limpar selecionados”", /Limpar selecionados/.test(await texto(page, "[data-limpar-ordem]")));
  ok("e sem “Selecionar todos” (uma escolha só)",
     (await page.locator('[data-filtro-secao="ordem"] [data-rodape-do-filtro]').innerText().catch(() => "")).indexOf("Selecionar todos") === -1);
  ok("o cartão da Ordem à vista", await pintadoEm(page, "[data-limpar-ordem]", "[data-limpar-ordem]"));
  await clicar(page, '[data-ordem-opcao="antigas"]');
  ok("escolher Antigas", (await page.locator('[data-ordem-opcao="antigas"]').getAttribute("aria-selected", { timeout: 2000 }).catch(() => null)) === "true");
  await clicar(page, "[data-limpar-ordem]");
  ok("Limpar selecionados volta para Mais recentes", (await page.locator('[data-ordem-opcao="recentes"]').getAttribute("aria-selected", { timeout: 2000 }).catch(() => null)) === "true");

  // O Esc: o cartão primeiro, a gaveta depois.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  ok("o primeiro Esc fecha o cartão", (await page.locator("[data-secao-aberta]").count()) === 0
     && (await page.locator("[data-painel-de-filtros]").count()) === 1);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  ok("o segundo fecha a gaveta", (await page.locator("[data-painel-de-filtros]").count()) === 0);

  // O Pronto aplica.
  await abrirFiltros(page, "tags");
  await clicar(page, '[data-filtro-secao="tags"] [data-etiqueta-da-seta]');
  ok("o Pronto aplica e fecha", await aplicarFiltros(page));
  ok("e o filtro fica ligado", (await page.locator("[data-filtros-botao]").getAttribute("data-filtros-botao")) === "ligados");
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}

// ==================================================================
for (const [larg, alt] of [[390, 844], [360, 740]]) {
  console.log(`\n2. No celular (${larg}), a tela inteira`);
  const { ctx, page, estouros } = await abrir(larg, alt, true);
  ok("o painel abre", await abrirFiltros(page));
  const g = await caixa(page, "[data-painel-de-filtros]");
  const tela = await page.evaluate(() => document.documentElement.clientWidth);
  ok("ocupa a tela inteira", g && g.left <= 0.5 && g.top <= 0.5 && Math.abs(g.width - tela) <= 1, g && JSON.stringify(g));
  await abrirFiltros(page, "tags");
  const c = await caixa(page, "[data-opcoes-do-filtro]");
  ok("o cartão dentro da tela", c && c.left >= 0 && c.right <= tela + 0.5, c && JSON.stringify(c));
  ok("a página não rola de lado", await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 0.5));
  ok("o rodapé do cartão alcançável", await page.locator("[data-limpar-tags]").isVisible().catch(() => false));
  const alvos = await page.evaluate(() => [...document.querySelectorAll("[data-opcoes-do-filtro] button")].map((b) => b.getBoundingClientRect().height));
  ok("os itens com o alvo de dedo", alvos.length > 0 && alvos.filter((h) => h < 40).length === 0, JSON.stringify(alvos));
  await foto(page, `4-celular-${larg}`);
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
