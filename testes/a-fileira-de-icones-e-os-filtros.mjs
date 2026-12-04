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
//   (04/12) O painel saiu: os três filtros são TRÊS ÍCONES na linha do
//      telefone, cada um abre a sua lista com um clique, e a escolha vale na
//      hora. As cenas 2 e 2b foram INVERTIDAS: a gaveta, o "Pronto" e o X não
//      voltam, e a ordem se escolhe em dois cliques;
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
// 2. (04/12) OS TRÊS FILTROS VIRARAM TRÊS ÍCONES. Pedido do Rodrigo: "Os
// usuários não gostaram, preferem como estava antes, então, como só temos 3
// tipos de filtros, tente colocar eles separados, talvez como ícones [...]
// precisam ser menos cliques." INVERTIDA, e não apagada: a gaveta (02/12)
// com o "Pronto" não volta, e a escolha vale na hora.
console.log("\n2. Os três ícones dos filtros, e a pesquisa em cada um");
{
  const { ctx, page, estouros } = await abrir(1366, 800);
  const icones = await page.locator("[data-atendendo-como] [data-filtro-icone]").evaluateAll((es) => es.map((e) => e.getAttribute("data-filtro-icone")));
  ok("três ícones na linha do telefone: Responsável, Tags e Ordem", JSON.stringify(icones) === '["responsavel","tags","ordem"]', JSON.stringify(icones));
  const pintados = await page.evaluate(() => [...document.querySelectorAll("[data-filtro-icone]")].map((b) => {
    const r = b.getBoundingClientRect();
    const p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return Boolean(p && p.closest("[data-filtro-icone]") === b);
  }));
  ok("cada ícone está pintado onde se clica", pintados.length === 3 && pintados.every(Boolean), JSON.stringify(pintados));
  const rotulos = await page.locator("[data-filtro-icone]").evaluateAll((es) => es.map((e) => e.getAttribute("aria-label")));
  ok("cada um diz o que vale, sem filtro ligado", JSON.stringify(rotulos) === '["Responsável: Todos","Tags: Todas","Ordem: Mais recentes primeiro"]', JSON.stringify(rotulos));
  ok("e o title diz o mesmo", JSON.stringify(await page.locator("[data-filtro-icone]").evaluateAll((es) => es.map((e) => e.title))) === JSON.stringify(rotulos));
  ok("nenhum ligado", (await page.locator('[data-filtro-icone][data-ligado="sim"]').count()) === 0);
  ok("o botão “Filtros” de antes não volta", !(await page.locator("[data-atendendo-como]").innerText().catch(() => "")).includes("Filtros"));
  // Um clique abre a lista do filtro, direto (sem gaveta, sem sanfona).
  await clicar(page, '[data-filtro-icone="tags"]');
  ok("um clique no ícone abre a lista dele", (await page.locator('[data-painel-de-filtros][data-filtro-secao="tags"]').count()) === 1);
  ok("a gaveta de antes não volta", (await page.locator("[data-gaveta-dos-filtros]").count()) === 0);
  ok("nem o “Pronto”, nem o “Limpar filtros”, nem o X da gaveta",
     (await page.locator("[data-aplicar-filtros], [data-limpar-filtros], [aria-label='Fechar os filtros']").count()) === 0);
  ok("a lista fica embaixo do ícone, dentro da janela", await page.evaluate(() => {
    const b = document.querySelector('[data-filtro-icone="tags"]').getBoundingClientRect();
    const l = document.querySelector("[data-opcoes-do-filtro]").getBoundingClientRect();
    return l.top >= b.bottom && l.right <= innerWidth + 0.5 && l.left >= 0;
  }));
  ok("e as opções estão pintadas por cima da lista de conversas", await page.evaluate(() => {
    const o = document.querySelector("[data-etiqueta-da-seta]");
    if (!o) return false;
    const r = o.getBoundingClientRect();
    const p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!(p && p.closest("[data-etiqueta-da-seta]"));
  }));
  // Outro ícone troca a lista aberta.
  await clicar(page, '[data-filtro-icone="ordem"]');
  ok("o clique noutro ícone troca a lista", (await page.locator('[data-painel-de-filtros][data-filtro-secao="ordem"]').count()) === 1
     && (await page.locator("[data-painel-de-filtros]").count()) === 1);
  await clicar(page, '[data-filtro-icone="ordem"]');
  ok("o mesmo ícone de novo fecha", (await page.locator("[data-painel-de-filtros]").count()) === 0);
  const CAMPO = { tags: "mais-filtros", ordem: "filtro-ordem", responsavel: "responsaveis" };
  for (const k of ["responsavel", "tags", "ordem"]) {
    ok(`${k}: a lista abre`, await abrirFiltros(page, k));
    const campo = page.locator(`[data-painel-de-filtros] [data-campo-de-pesquisa="${CAMPO[k]}"] input`);
    ok(`${k}: tem o campo de pesquisa`, (await campo.count()) === 1);
    if (!(await campo.count())) continue;
    await campo.fill("zzqqxx");
    await page.waitForTimeout(200);
    ok(`${k}: o que não existe diz que não achou`, (await page.locator("[data-painel-de-filtros] [data-nada-com-a-pesquisa]").count()) === 1);
    await campo.fill("");
  }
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
  // A ORDEM EM DOIS CLIQUES: o ícone e a opção, que vale e fecha a lista.
  await clicar(page, '[data-ordem-opcao="antigas"]');
  ok("escolher a ordem fecha a lista", (await page.locator("[data-painel-de-filtros]").count()) === 0);
  const io = page.locator('[data-filtro-icone="ordem"]');
  ok("e o ícone da ordem fica ligado e escreve “Antigas”", (await io.getAttribute("data-ligado")) === "sim" && /Antigas/.test(await io.innerText()));
  ok("o rótulo diz a ordem", (await io.getAttribute("aria-label")) === "Ordem: Mais antigas primeiro");
  ok("o conjunto dos filtros conta 1 ligado", (await page.locator("[data-filtros-botao]").getAttribute("data-filtros-botao")) === "ligados"
     && (await page.locator("[data-filtros-ligados]").getAttribute("data-filtros-ligados").catch(() => "")) === "1");
  await abrirFiltros(page, "ordem");
  await clicar(page, "[data-painel-de-filtros] [data-limpar-ordem]");
  ok("“Limpar selecionados” volta para Mais recentes, e fecha", (await io.getAttribute("data-ligado")) === "nao"
     && (await page.locator("[data-painel-de-filtros]").count()) === 0);
  // O Esc fecha com uma tecla; o clique fora também.
  await abrirFiltros(page, "tags");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  ok("um Esc fecha a lista", (await page.locator("[data-painel-de-filtros]").count()) === 0);
  await abrirFiltros(page, "tags");
  await page.mouse.click(900, 400);
  await page.waitForTimeout(300);
  ok("o clique fora fecha a lista", (await page.locator("[data-painel-de-filtros]").count()) === 0);
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}


// ==================================================================
// 2b. Várias tags, que valem NA HORA (04/12; de 02/12 a 04/12 valiam só no
// "Pronto", e essas conferências foram INVERTIDAS). Sem "Todas as
// conversas", "Com tarefa para hoje" e "Grupos" (02/12), e com "Limpar
// selecionados".
//
// A semente pendura "Aguardando cliente" também na a13-c5: a "Urgente" está em
// c3, c40, c700, c980 e c1150, e a "Aguardando" em c3 e c5. Com as duas, a
// lista tem de ter as SEIS — a c5 só pela Aguardando, a c40 só pela Urgente.
console.log("\n2b. Várias tags, que valem na hora");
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
  const icone = page.locator('[data-filtro-icone="tags"]');
  const ids = () => page.evaluate(() => [...document.querySelectorAll("[data-conversa-id]")].map((e) => e.getAttribute("data-conversa-id")));
  const marcadas = () => page.evaluate(() => [...document.querySelectorAll("[data-painel-de-filtros] [data-etiqueta-da-seta]")]
    .filter((e) => e.getAttribute("aria-selected") === "true").map((e) => e.getAttribute("data-etiqueta-da-seta")).sort());
  const esperarIds = async (alvo) => {
    for (let i = 0; i < 40; i++) {
      const atual = (await ids()).sort();
      if (JSON.stringify(atual) === JSON.stringify(alvo)) return atual;
      await page.waitForTimeout(150);
    }
    return (await ids()).sort();
  };
  const QUEREMOS = ["a13-c3", "a13-c40", "a13-c5", "a13-c700", "a13-c980", "a13-c1150"].sort();
  const URGENTE = ["a13-c3", "a13-c40", "a13-c700", "a13-c980", "a13-c1150"].sort();

  const antes = await ids();
  ok("(a lista começa sem filtro)", antes.length > 0 && (await icone.getAttribute("data-ligado")) === "nao", JSON.stringify(antes.slice(0, 5)));
  ok("a lista das Tags abre", await abrirFiltros(page, "tags"));
  const naTags = page.locator('[data-painel-de-filtros][data-filtro-secao="tags"]');
  ok("sem “Todas as conversas”", (await naTags.locator("[data-todas-as-tags]").count()) === 0);
  ok("sem “Com tarefa para hoje”", (await naTags.locator("[data-tarefas-opcao]").count()) === 0);
  ok("sem “Grupos”", (await naTags.locator("[data-grupos-opcao]").count()) === 0);
  const textoTags = await naTags.innerText().catch(() => "");
  ok("e nenhuma das três escrita", !/Todas as conversas|tarefa para hoje|\bGrupos\b/.test(textoTags), textoTags.slice(0, 200));
  ok("cada etiqueta tem a sua caixa de marcar", (await page.locator("[data-painel-de-filtros] [data-etiqueta-da-seta][aria-selected]").count()) >= 2);
  ok("tem “Limpar selecionados”", (await naTags.locator("[data-limpar-tags]").count()) === 1);
  // (a) a Urgente vale NA HORA, sem outro clique, e a lista fica aberta.
  await clicar(page, '[data-painel-de-filtros] [data-etiqueta-da-seta="t-urgente"]');
  const so = await esperarIds(URGENTE);
  ok("marcar a Urgente filtra na hora", JSON.stringify(so) === JSON.stringify(URGENTE), JSON.stringify(so));
  ok("e a lista das Tags continua aberta", (await page.locator('[data-painel-de-filtros][data-filtro-secao="tags"]').count()) === 1);
  ok("o ícone fica ligado e conta 1", (await icone.getAttribute("data-ligado")) === "sim"
     && (await icone.locator("[data-quantos-no-filtro]").getAttribute("data-quantos-no-filtro").catch(() => "")) === "1");
  // (b) a segunda soma: uma OU outra.
  await clicar(page, '[data-painel-de-filtros] [data-etiqueta-da-seta="t-aguardando"]');
  const depois = await esperarIds(QUEREMOS);
  ok("as duas marcadas", JSON.stringify(await marcadas()) === '["t-aguardando","t-urgente"]', JSON.stringify(await marcadas()));
  ok("a lista tem as seis, de uma ou de outra tag", JSON.stringify(depois) === JSON.stringify(QUEREMOS), JSON.stringify(depois));
  ok("inclusive a que só tem a Aguardando, e a que só tem a Urgente", depois.includes("a13-c5") && depois.includes("a13-c40"));
  ok("o ícone conta 2", (await icone.locator("[data-quantos-no-filtro]").getAttribute("data-quantos-no-filtro").catch(() => "")) === "2");
  ok("e o rótulo diz a primeira +1", /^Tags: (Urgente|Aguardando cliente) \+1$/.test(await icone.getAttribute("aria-label")), await icone.getAttribute("aria-label"));
  // (c) fechar não desfaz nada.
  await clicar(page, '[data-filtro-icone="tags"]');
  ok("o ícone fecha a lista", (await page.locator("[data-painel-de-filtros]").count()) === 0);
  await page.waitForTimeout(800);
  ok("e a lista continua com as seis", JSON.stringify((await ids()).sort()) === JSON.stringify(QUEREMOS));
  await abrirFiltros(page, "tags");
  ok("reabrindo, as duas continuam marcadas", JSON.stringify(await marcadas()) === '["t-aguardando","t-urgente"]');
  // (d) "Limpar selecionados" desliga na hora.
  await clicar(page, "[data-painel-de-filtros] [data-limpar-tags]");
  ok("“Limpar selecionados” desmarca as duas", (await marcadas()).length === 0, JSON.stringify(await marcadas()));
  const fim = await esperarIds([...antes].sort());
  ok("e a lista volta à de sempre, na hora", JSON.stringify(fim) === JSON.stringify([...antes].sort()), JSON.stringify(fim.slice(0, 8)));
  ok("e o ícone desliga", (await icone.getAttribute("data-ligado")) === "nao");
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
  ok(`${largura}: a lista das Tags cabe na tela`, p && p.dentro && !p.rola, JSON.stringify(p));
  ok(`${largura}: a tela não estourou`, !estouros.length, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
