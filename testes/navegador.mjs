// De onde sai o navegador.
//
// Estava escrito à mão em cada prova, apontando para um caminho que só existe
// numa máquina — em qualquer outra, a prova não abria e o erro não dizia por
// quê. Aqui o padrão é o navegador que o próprio Playwright instalou; quem
// tiver um Chromium noutro lugar aponta por `PLAYWRIGHT_CHROMIUM`.
import { chromium } from "playwright";

export function abrirNavegador(opcoes = {}) {
  const caminho = process.env.PLAYWRIGHT_CHROMIUM;
  return chromium.launch({ ...(caminho ? { executablePath: caminho } : {}), ...opcoes });
}

export const ENDERECO = process.env.ZORVIN_BANCADA || "http://127.0.0.1:5199/";

// ============================================================
//  AS TELAS NUMA GUIA PRÓPRIA (02/11)
//
//  Funil, Tarefas, Esperando resposta e Painel abrem cada uma numa
//  guia nova (`src/guias.js`), no endereço `?tela=…`. A prova que mede a TELA,
//  e não o gesto de abri-la, abre o endereço na própria página: o gesto (o
//  link, a guia nova, a guia leve) é provado em `as-telas-abrem-numa-guia-nova`.
//
//  A BANCADA MORA NA MEMÓRIA DE CADA PÁGINA, e abrir o endereço recomeça da
//  semente. A cena que gravou alguma coisa antes — o "Já tratei", a etapa, o
//  responsável — e quer ver isso na tela LEVA as tabelas (`levar`), lidas de
//  `__TABELAS` antes de sair: em produção as duas guias leem o mesmo banco.
//  Ver `__RETRATO` em `src/bancada.js`.
// ============================================================

/** As tabelas de uma guia, copiadas (as linhas, e não os arrays de lá). */
const lerTabelas = (page, nomes) => page.evaluate((ns) => Object.fromEntries(
  ns.map((n) => [n, ((globalThis.__TABELAS || {})[n] || []).map((l) => ({ ...l }))])), nomes);

/** Abre a tela `tela` na própria página. Devolve se ela apareceu. */
export async function abrirATela(page, tela, { linha = null, levar = [], prazo = 30000 } = {}) {
  if (levar.length) {
    const retrato = await lerTabelas(page, levar);
    await page.addInitScript((r) => { globalThis.__RETRATO = r; }, retrato);
  }
  const p = new URLSearchParams({ tela });
  if (linha) p.set("linha", String(linha));
  await page.goto(`${ENDERECO}?${p.toString()}`);
  return page.waitForSelector(`[data-tela="${tela}"]`, { timeout: prazo }).then(() => true).catch(() => false);
}

/** Leva as tabelas `nomes` desta guia para as guias que o contexto abrir
 *  DEPOIS — a guia nova que um clique abre nasce da semente, e a cena que
 *  gravou alguma coisa antes quer vê-la lá. Fica valendo no contexto inteiro
 *  (`ctx.addInitScript`), também para uma página que recarregar: chamada de
 *  novo, a cópia mais nova vence. */
export async function levarParaAsGuias(ctx, page, nomes) {
  const retrato = await lerTabelas(page, nomes);
  await ctx.addInitScript((r) => { globalThis.__RETRATO = r; }, retrato);
}

/** Copia as tabelas `nomes` de uma guia para outra que JÁ está aberta: o que
 *  uma gravou passa a valer na outra, como no banco que as duas dividem em
 *  produção. A guia de destino não é avisada (não há tempo real entre as
 *  bancadas): ela vê as linhas na próxima vez que ler. */
export async function copiarTabelas(de, para, nomes) {
  const retrato = await lerTabelas(de, nomes);
  await para.evaluate((r) => {
    for (const [n, linhas] of Object.entries(r)) {
      const t = (globalThis.__TABELAS || {})[n];
      if (!Array.isArray(t)) continue;
      t.length = 0;
      t.push(...linhas);
    }
  }, retrato);
}

/** O BANCO QUE AS GUIAS DIVIDEM, para a cena em que uma guia GRAVA e AVISA a
 *  outra pelo canal `zorvin-guias` (`src/guias.js`). Em produção o banco é um
 *  só, e quando o aviso sai a gravação já vale para todas as guias; na bancada
 *  cada guia tem a sua cópia. Então o aviso de uma guia só sai depois que as
 *  tabelas `nomes` dela chegam à guia `principal` — e é a guia principal que
 *  relê, como relê em produção. O aviso que a própria principal manda sai como
 *  sempre.
 *
 *  Chamada ANTES de a guia que avisa abrir: a troca do `postMessage` entra
 *  pelo contexto (`ctx.addInitScript`). */
export async function bancoDividido(ctx, principal, nomes) {
  await ctx.exposeBinding("__antesDeAvisarAsGuias", async (origem) => {
    if (origem.page && origem.page !== principal) await copiarTabelas(origem.page, principal, nomes);
  });
  await ctx.addInitScript(() => {
    const avisar = BroadcastChannel.prototype.postMessage;
    BroadcastChannel.prototype.postMessage = function (mensagem) {
      if (this.name !== "zorvin-guias" || typeof globalThis.__antesDeAvisarAsGuias !== "function") {
        return avisar.call(this, mensagem);
      }
      const canal = this;
      Promise.resolve().then(() => globalThis.__antesDeAvisarAsGuias())
        .catch(() => {}).finally(() => avisar.call(canal, mensagem));
      return undefined;
    };
  });
}

/** A guia que o gesto abre, ou `null` se nenhuma abrir. A guia nova é de
 *  quem a abriu (`noopener`), e o Playwright a entrega pelo contexto. */
export async function guiaQueAbre(ctx, gesto, prazo = 10000) {
  const esperando = ctx.waitForEvent("page", { timeout: prazo }).catch(() => null);
  await gesto();
  const nova = await esperando;
  if (nova) await nova.waitForLoadState("domcontentloaded").catch(() => {});
  return nova;
}

// OS FILTROS DA LISTA (04/12): três ícones na linha do telefone —
// "responsavel", "tags" e "ordem" (`data-filtro-icone`). Cada um abre a sua
// lista (`data-painel-de-filtros`, com `data-filtro-secao` dizendo qual), e a
// escolha vale na hora. (De 02/12 a 04/12 foi uma gaveta com "Pronto".)
// Devolve se a lista pedida abriu: a prova que confere uma lista que não
// existe reprova pelo nome, em vez de esperar 30 segundos.
/**
 * Fecha a lista de filtros aberta, se houver: desde 04/12 a escolha já vale
 * ao clicar, e "aplicar" é só fechar. Devolve se não ficou lista aberta.
 */
export async function aplicarFiltros(page) {
  const painel = page.locator("[data-painel-de-filtros]");
  if (await painel.count()) {
    const k = await painel.first().getAttribute("data-filtro-secao").catch(() => null);
    if (k) await page.locator(`[data-filtro-icone="${k}"]`).first().click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(150);
  }
  return (await painel.count()) === 0;
}

/**
 * Abre a lista do filtro, escolhe o que `seletor` acha e fecha a lista.
 * Para as provas que só querem o filtro ligado.
 */
export async function escolherNoFiltro(page, secao, seletor) {
  if (!(await abrirFiltros(page, secao))) return false;
  const el = page.locator(`[data-painel-de-filtros] ${seletor}`);
  if (!(await el.count())) return false;
  await el.first().click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(100);
  return aplicarFiltros(page);
}

export async function abrirFiltros(page, secao = null) {
  const painel = page.locator("[data-painel-de-filtros]");
  if (!secao) {
    if (await painel.count()) return true;
    const primeiro = page.locator("[data-filtro-icone]");
    if (!(await primeiro.count())) return false;
    await primeiro.first().click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(150);
    return (await painel.count()) > 0;
  }
  const aberta = await painel.first().getAttribute("data-filtro-secao", { timeout: 1000 }).catch(() => null);
  if (aberta === secao) return true;
  const icone = page.locator(`[data-filtro-icone="${secao}"]`);
  if (!(await icone.count())) return false;
  await icone.first().click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(150);
  return (await page.locator(`[data-painel-de-filtros][data-filtro-secao="${secao}"]`).count()) > 0;
}

/** "QUEM PARTICIPOU" MORA NO ⋮ (05/12): o ícone saiu da linha da marca.
 * `abrirQuem` abre o ⋮ do topo e clica no item `[data-grupo="quem"]`, e o
 * item fica à vista para quem quiser ler o `title` dele (`itemDoQuem`).
 * Com a lista já aberta, `abrirQuem` a fecha (o gesto de antes do ícone). */
export async function itemDoQuem(page) {
  const item = page.locator('[data-grupo="quem"]');
  if (await item.count()) return item.first();
  const menu = page.locator("[data-menu-do-topo]");
  if (!(await menu.count())) return item.first();
  await menu.first().click().catch(() => {});
  await page.waitForTimeout(150);
  return item.first();
}
export async function abrirQuem(page) {
  if (await page.locator("[data-menu-quem]").count()) {
    await page.keyboard.press("Escape").catch(() => {});
    await page.waitForTimeout(150);
    return true;
  }
  const item = await itemDoQuem(page);
  if (!(await item.count())) return false;
  await item.click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(200);
  return (await page.locator("[data-menu-quem]").count()) > 0;
}
/** O filtro de quem participou existe? (abre o ⋮, olha o item, e fecha o ⋮). */
export async function temOQuem(page) {
  if (await page.locator('[data-grupo="quem"]').count()) return true;
  const item = await itemDoQuem(page);
  const tem = (await item.count()) > 0;
  if (await page.locator("[data-menu-do-topo]").count()) {
    await page.locator("[data-menu-do-topo]").first().click().catch(() => {});
    await page.waitForTimeout(100);
  }
  return tem;
}
/** O `title` do item (o ⋮ é aberto e fechado). */
export async function tituloDoQuem(page) {
  const item = await itemDoQuem(page);
  const t = (await item.count()) ? ((await item.getAttribute("title")) || "") : "";
  if (await page.locator('[data-grupo="quem"]').count()) {
    await page.locator("[data-menu-do-topo]").first().click().catch(() => {});
    await page.waitForTimeout(100);
  }
  return t;
}

/** AS SEÇÕES DO HISTÓRICO NASCEM RECOLHIDAS (08/12): abre as que estiverem
 *  fechadas, clicando no cabeçalho de cada uma, como a pessoa faria. Com
 *  nomes, só essas. Espera o histórico terminar de carregar antes (as seções
 *  aparecem conforme as leituras chegam), e devolve quantas abriu. */
export async function abrirSecoesDoHistorico(page, ids = null) {
  for (let i = 0; i < 40; i++) {
    const carregando = await page.evaluate(() => {
      const t = [...document.querySelectorAll("span")].find((s) => s.textContent === "Histórico de atendimento");
      const painel = t?.parentElement?.parentElement;
      return !painel || /Levantando…/.test(painel.innerText);
    }).catch(() => true);
    if (!carregando) break;
    await page.waitForTimeout(150);
  }
  let abertas = 0;
  const seletor = ids
    ? ids.map((id) => `[data-secao-historico="${id}"][data-aberta="nao"] > [data-secao-historico-botao]`).join(", ")
    : '[data-secao-historico][data-aberta="nao"] > [data-secao-historico-botao]';
  for (let i = 0; i < 12; i++) {
    const botao = page.locator(seletor).first();
    if (!(await botao.count())) break;
    await botao.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(80);
    abertas++;
  }
  return abertas;
}
