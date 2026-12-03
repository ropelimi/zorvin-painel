// A FILEIRA DE ÍCONES E O PAINEL DE FILTROS (02/12)
//
// Pedido do Rodrigo, com a foto de outro programa: as abas Novas, Em
// Atendimento e Finalizadas viram ícones (o nome ao passar o mouse), junto com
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
//   4b. (02/12, a segunda rodada) Departamentos saiu do painel; Tags tem só
//      as etiquetas, com várias marcadas e "Limpar selecionadas"; e nada vale
//      antes do "Pronto": o Esc descarta o rascunho;
//   5. no celular (390, 360 e 320) a fileira cabe numa linha, sem rolar de
//      lado, e o painel cabe na tela.
import { abrirNavegador, ENDERECO, abrirFiltros, aplicarFiltros } from "./navegador.mjs";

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
  const nomes = ["Novas", "Não lidas", "Em Atendimento", "Finalizadas", "Falha", "Arquivadas"];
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
  ok("e Novas volta a ser uma aba", (await fileira(page)).ativo === "aguardando");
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
  // INVERTIDA (02/12): "No Filtro pode remover Departamentos". A troca de
  // departamento mora no prédio da barra lateral.
  ok("e sem Departamentos (02/12)", secoes.length > 0 && !secoes.includes("departamentos"), secoes.join(","));
  const CAMPO = { tags: "mais-filtros", ordem: "filtro-ordem", responsavel: "responsaveis" };
  for (const k of ["responsavel", "tags", "ordem"]) {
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
  // Escolher uma tag e apertar Pronto liga o filtro, e fecha o painel.
  // INVERTIDA (02/12): escolher sozinho NÃO fecha mais (a cena 2b confere
  // que nada vale antes do Pronto).
  await abrirFiltros(page, "tags");
  await page.locator("[data-etiqueta-da-seta]").first().click().catch(() => {});
  await page.waitForTimeout(300);
  ok("escolher não fecha o painel (02/12)", (await page.locator("[data-painel-de-filtros]").count()) === 1);
  ok("o Pronto fecha o painel", await aplicarFiltros(page));
  await page.waitForTimeout(500);
  ok("e o botão conta o filtro ligado", (await botao.getAttribute("data-filtros-botao").catch(() => "")) === "ligados"
     && (await page.locator("[data-filtros-ligados]").getAttribute("data-filtros-ligados").catch(() => "")) === "1");
  await abrirFiltros(page);
  await clicar(page, "[data-limpar-filtros]");
  await aplicarFiltros(page); // desde 02/12, o Limpar mexe no rascunho; o Pronto aplica
  ok("Limpar filtros (e Pronto) desliga", (await botao.getAttribute("data-filtros-botao").catch(() => "")) === "nenhum");
  if (!(await page.locator("[data-painel-de-filtros]").count())) await abrirFiltros(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  ok("o Esc fecha o painel", (await page.locator("[data-painel-de-filtros]").count()) === 0);
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}


// ==================================================================
// 2b. (02/12) O pedido: "No Filtro pode remover Departamentos. Em Tags pode
// remover [Todas as conversas, Com tarefa para hoje, Grupos], deixando apenas
// tags e com a possibilidade de escolher mais de uma tag, e inclua a opção
// Limpar selecionadas. E tudo que eu selecionar no filtro não é para já
// filtrar, o filtro deve valer apenas após o usuário clicar no botão Pronto."
//
// A semente pendura "Aguardando cliente" também na a13-c5: a "Urgente" está em
// c3, c40, c700, c980 e c1150, e a "Aguardando" em c3 e c5. Com as duas, a
// lista tem de ter as SEIS — a c5 só pela Aguardando, a c40 só pela Urgente.
console.log("\n2b. Várias tags, e nada vale antes do Pronto");
{
  const ctx = await nav.newContext({ viewport: { width: 1366, height: 800 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript(() => {
    globalThis.__SEMENTE = { conversa_tags: [{ id: "ct-2b-aguardando", conversa_id: "a13-c5", tag_id: "t-aguardando" }] };
  });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-icones-da-lista]", { timeout: 20000 }).catch(() => {});
  await page.waitForSelector("[data-conversa-nome]", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  const botao = page.locator("[data-filtros-botao]");
  const ids = () => page.evaluate(() => [...document.querySelectorAll("[data-conversa-id]")].map((e) => e.getAttribute("data-conversa-id")));
  const ligado = async () => (await botao.getAttribute("data-filtros-botao").catch(() => "")) === "ligados";
  const quantos = () => page.locator("[data-filtros-ligados]").getAttribute("data-filtros-ligados", { timeout: 1000 }).catch(() => null);
  const marcadas = () => page.evaluate(() => [...document.querySelectorAll("[data-painel-de-filtros] [data-etiqueta-da-seta]")]
    .filter((e) => e.getAttribute("aria-selected") === "true").map((e) => e.getAttribute("data-etiqueta-da-seta")).sort());
  const resumoTags = () => page.evaluate(() => {
    const s = document.querySelector('[data-filtro-secao="tags"] [data-resumo-do-filtro]');
    return s ? s.textContent.trim() : null;
  });
  const QUEREMOS = ["a13-c3", "a13-c40", "a13-c5", "a13-c700", "a13-c980", "a13-c1150"].sort();

  const antes = await ids();
  ok("(a lista começa sem filtro)", antes.length > 0 && !(await ligado()), JSON.stringify(antes.slice(0, 5)));

  // (a) sem Departamentos.
  ok("abri o painel", await abrirFiltros(page));
  const secoes = await page.locator("[data-filtro-secao]").evaluateAll((es) => es.map((e) => e.getAttribute("data-filtro-secao")));
  ok("o painel não tem Departamentos", secoes.length >= 3 && !secoes.includes("departamentos"), secoes.join(","));

  // (b) Tags: só etiquetas, com caixas, e duas marcadas.
  ok("a seção Tags abre", await abrirFiltros(page, "tags"));
  const naTags = page.locator('[data-painel-de-filtros] [data-filtro-secao="tags"]');
  ok("sem “Todas as conversas”", (await naTags.locator("[data-todas-as-tags]").count()) === 0);
  ok("sem “Com tarefa para hoje”", (await naTags.locator("[data-tarefas-opcao]").count()) === 0);
  ok("sem “Grupos”", (await naTags.locator("[data-grupos-opcao]").count()) === 0);
  const textoTags = await naTags.innerText().catch(() => "");
  ok("e nenhuma das três escrita", !/Todas as conversas|tarefa para hoje|\bGrupos\b/.test(textoTags), textoTags.slice(0, 200));
  const caixas = await page.locator("[data-painel-de-filtros] [data-etiqueta-da-seta]").evaluateAll((es) =>
    es.map((e) => Boolean(e.querySelector('input[type="checkbox"]') || e.getAttribute("role") === "checkbox"
                     || e.hasAttribute("aria-selected"))));
  ok("cada etiqueta tem a sua caixa de marcar", caixas.length >= 2 && caixas.every(Boolean), JSON.stringify(caixas));
  ok("tem “Limpar selecionadas”", (await naTags.locator("[data-limpar-tags]").count()) === 1);
  await clicar(page, '[data-painel-de-filtros] [data-etiqueta-da-seta="t-urgente"]');
  await clicar(page, '[data-painel-de-filtros] [data-etiqueta-da-seta="t-aguardando"]');
  const m1 = await marcadas();
  ok("as duas ficam marcadas, e o painel continua aberto",
     JSON.stringify(m1) === '["t-aguardando","t-urgente"]' && (await page.locator("[data-painel-de-filtros]").count()) === 1, JSON.stringify(m1));

  // (c) antes do Pronto, nada muda.
  await page.waitForTimeout(1500);
  const durante = await ids();
  ok("antes do Pronto, a lista não muda", JSON.stringify(durante) === JSON.stringify(antes), JSON.stringify(durante.slice(0, 8)));
  ok("e o botão não conta filtro nenhum", !(await ligado()), await botao.getAttribute("data-filtros-botao").catch(() => ""));

  // (d) Pronto aplica: as conversas de uma OU outra tag.
  ok("o Pronto fecha o painel", await aplicarFiltros(page));
  await page.waitForTimeout(3500);
  const depois = (await ids()).sort();
  ok("a lista tem as seis, de uma ou de outra tag", JSON.stringify(depois) === JSON.stringify(QUEREMOS), JSON.stringify(depois));
  ok("inclusive a que só tem a Aguardando, e a que só tem a Urgente", depois.includes("a13-c5") && depois.includes("a13-c40"));
  ok("o botão conta 1 filtro", (await ligado()) && (await quantos()) === "1", String(await quantos()));

  // (e) reabrir mostra as duas; "Limpar selecionadas" mexe só no rascunho.
  await abrirFiltros(page, "tags");
  const m2 = await marcadas();
  ok("reabrindo, as duas continuam marcadas", JSON.stringify(m2) === '["t-aguardando","t-urgente"]', JSON.stringify(m2));
  const resumo = await resumoTags();
  ok("o resumo da seção diz a primeira +1", Boolean(resumo) && /\+1/.test(resumo) && /(Urgente|Aguardando cliente)/.test(resumo), String(resumo));
  await clicar(page, "[data-painel-de-filtros] [data-limpar-tags]");
  ok("“Limpar selecionadas” desmarca as duas", (await marcadas()).length === 0, JSON.stringify(await marcadas()));
  await page.waitForTimeout(1200);
  ok("mas a lista continua filtrada até o Pronto", JSON.stringify((await ids()).sort()) === JSON.stringify(QUEREMOS));
  ok("e o botão continua contando 1", (await ligado()) && (await quantos()) === "1");

  // (f) o Esc descarta: a lista fica, e reabrir mostra o que está valendo.
  // Desde a gaveta (02/12), o primeiro Esc fecha a seção aberta e o segundo, o painel.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  ok("o Esc fecha o painel", (await page.locator("[data-painel-de-filtros]").count()) === 0);
  await page.waitForTimeout(1200);
  ok("e não aplica: a lista continua com as seis", JSON.stringify((await ids()).sort()) === JSON.stringify(QUEREMOS));
  await abrirFiltros(page, "tags");
  const m3 = await marcadas();
  ok("reabrindo, as duas aplicadas voltam marcadas", JSON.stringify(m3) === '["t-aguardando","t-urgente"]', JSON.stringify(m3));
  // Escolher só a Aguardando e fechar no X também descarta.
  await clicar(page, '[data-painel-de-filtros] [data-etiqueta-da-seta="t-urgente"]');
  ok("(desmarquei a Urgente no rascunho)", JSON.stringify(await marcadas()) === '["t-aguardando"]');
  const x = page.locator("[data-painel-de-filtros] [aria-label='Fechar os filtros']");
  ok("o painel tem o X", (await x.count()) === 1);
  await x.first().click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(1500);
  ok("o X fecha o painel", (await page.locator("[data-painel-de-filtros]").count()) === 0);
  ok("fechar sem Pronto não aplica a troca", JSON.stringify((await ids()).sort()) === JSON.stringify(QUEREMOS));

  // (g) Limpar filtros + Pronto limpa tudo.
  await abrirFiltros(page);
  await clicar(page, "[data-painel-de-filtros] [data-limpar-filtros]");
  ok("o Pronto depois de Limpar filtros fecha", await aplicarFiltros(page));
  await page.waitForTimeout(2500);
  const fim = await ids();
  ok("e a lista volta à de sempre", JSON.stringify(fim) === JSON.stringify(antes), JSON.stringify(fim.slice(0, 8)));
  ok("e o botão não conta mais nada", (await botao.getAttribute("data-filtros-botao").catch(() => "")) === "nenhum");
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
