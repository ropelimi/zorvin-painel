// A ORDEM DA LISTA — mais recentes ou mais antigas primeiro.
//
// Pedida por quem administra. O uso é achar o que ficou para trás: com a lista
// sempre pela mais recente, uma conversa parada há três semanas fica no fim de
// tudo e ninguém rola até lá.
//
// O QUE ESTA PROVA VIGIA DE VERDADE: que a ordem vá para a CONSULTA, e não
// para uma reordenação da lista já carregada. A lista vem do banco em páginas;
// virar o que já está na tela mostraria "a mais antiga das 200 que vieram", que
// numa conta com mil conversas não é a mais antiga de nada — uma resposta
// errada com cara de certa, e justamente para essa pergunta que o filtro serve.
import { abrirNavegador, ENDERECO, abrirFiltros, aplicarFiltros } from "./navegador.mjs";
//
// DESDE 02/12 A ORDEM MORA NO PAINEL DE FILTROS (pedido do Rodrigo: o
// "Responsável" virou "Filtros", com Departamentos, Responsável, Tags e
// Ordem). A pílula saiu; quem diz a ordem que está valendo é o resumo da
// seção Ordem, e o botão Filtros quando ela não é a de sempre.

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();
const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
const erros = [];
page.on("pageerror", (e) => erros.push("pageerror: " + e.message));

await page.goto(ENDERECO);
await page.waitForSelector("[data-conversa-nome]");
await page.waitForTimeout(1200);

/** O que a seção Ordem do painel diz que está valendo (abre o painel). */
async function oQueDiz() {
  await abrirFiltros(page, "ordem");
  return (await page.locator('[data-filtro-secao="ordem"] [data-resumo-do-filtro]').innerText().catch(() => "")).trim();
}
async function fecharFiltros() {
  if (await page.locator("[data-painel-de-filtros]").count()) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
  }
}

/** As datas de atividade da lista, na ordem em que estão na tela. */
async function datasDaLista() {
  return page.evaluate(() => {
    const t = globalThis.__TABELAS && globalThis.__TABELAS.conversas;
    if (!t) return null;
    return [...document.querySelectorAll("[data-conversa-nome]")]
      .map((el) => {
        const linha = t.find((c) => String(c.id) === el.getAttribute("data-conversa-id"));
        return linha ? { fixada: !!linha.fixada, quando: linha.ultima_atividade } : null;
      })
      .filter(Boolean);
  });
}

/** A lista está ordenada no sentido pedido? Fixadas ficam de fora: elas moram
 *  no alto nos dois casos, por escolha de quem atende. */
function estaOrdenada(linhas, crescente) {
  const soltas = linhas.filter((l) => !l.fixada).map((l) => new Date(l.quando).getTime());
  for (let i = 1; i < soltas.length; i++) {
    if (crescente ? soltas[i] < soltas[i - 1] : soltas[i] > soltas[i - 1]) {
      return `quebrou na posição ${i}: ${soltas[i - 1]} depois ${soltas[i]}`;
    }
  }
  return null;
}

console.log("\nA seção Ordem está lá e diz qual ordem está valendo");
{
  ok("a pílula de antes saiu", await page.locator("[data-ordem]").count() === 0);
  ok("existe a seção Ordem no painel de Filtros", await abrirFiltros(page, "ordem"));
  const texto = await oQueDiz();
  await fecharFiltros();
  ok("e ele começa nas mais recentes", /recentes/i.test(texto), `dizia: "${texto}"`);
  // UM BOTÃO QUE SÓ TROCA E NÃO CONTA EM QUE ESTADO ESTÁ transforma "achei
  // estranho" em "está quebrado". Por isso ele escreve a ordem, e não é só
  // uma setinha.
  ok("com a ordem escrita, e não só um desenho", texto.length > 6, `dizia: "${texto}"`);
}

console.log("\nAs mais recentes primeiro — a ordem de sempre");
{
  const linhas = await datasDaLista();
  ok("consegui ler as datas da lista", !!linhas && linhas.length > 3,
     `vieram ${linhas && linhas.length}`);
  const quebra = estaOrdenada(linhas, false);
  ok("a lista está da mais recente para a mais antiga", quebra === null, quebra || "");
}

console.log("\nTrocar para as mais antigas vira a lista");
{
  await abrirFiltros(page, "ordem");
  const menu = page.locator("[data-menu-ordem]");
  ok("o menu abre", await menu.count() === 1);
  const texto = (await menu.innerText()).replace(/\s+/g, " ");
  // AS DUAS FRASES DE APOIO. "Mais antigas" é ambíguo para quem lê rápido:
  // antiga é a conversa que começou faz tempo, ou a que ninguém responde faz
  // tempo? Dizer qual das duas evita a pergunta.
  ok("e explica o que cada uma faz",
     /esperando há mais tempo/i.test(texto) && /falou por último/i.test(texto),
     `dizia: "${texto}"`);

  const antesDoPronto = await datasDaLista();
  await page.locator('[data-ordem-opcao="antigas"]').click();
  await page.waitForTimeout(1200);
  // (02/12) PEDIDO DO RODRIGO: nada do que se escolhe no painel vale antes do
  // "Pronto". Escolher a ordem não fecha o painel nem vira a lista.
  ok("escolher NÃO fecha o painel (só o Pronto aplica)",
     await page.locator("[data-painel-de-filtros]").count() === 1);
  ok("e antes do Pronto a lista continua na ordem de antes",
     estaOrdenada(await datasDaLista(), false) === null
       && JSON.stringify(await datasDaLista()) === JSON.stringify(antesDoPronto));
  ok("e o botão Filtros ainda não diz nada ligado",
     (await page.locator("[data-filtros-botao]").getAttribute("data-filtros-botao")) === "nenhum");
  ok("o Pronto aplica e fecha o painel", await aplicarFiltros(page));
  await page.waitForTimeout(1500);
  const titulo = await page.locator("[data-filtros-botao]").getAttribute("title").catch(() => "");
  ok("o botão Filtros diz que a ordem está ligada", /antigas/i.test(titulo || "")
     && (await page.locator("[data-filtros-botao]").getAttribute("data-filtros-botao")) === "ligados", titulo);
  const t2 = await oQueDiz();
  await fecharFiltros();
  ok("a seção passa a dizer 'Mais antigas'", /antigas/i.test(t2), `dizia: "${t2}"`);

  const linhas = await datasDaLista();
  const quebra = estaOrdenada(linhas, true);
  ok("e a lista está da mais antiga para a mais recente", quebra === null, quebra || "");
}

console.log("\nE a escolha veio do BANCO, não de uma virada na tela");
{
  // A prova disto: a primeira conversa da lista invertida tem de ser a mais
  // antiga de TODAS as que existem, e não a mais antiga das que já estavam
  // carregadas. Numa base paginada, essas duas são conversas diferentes.
  const conferencia = await page.evaluate(() => {
    const t = globalThis.__TABELAS && globalThis.__TABELAS.conversas;
    const primeira = document.querySelector("[data-conversa-nome]");
    if (!t || !primeira) return null;
    const naTela = t.find((c) => String(c.id) === primeira.getAttribute("data-conversa-id"));
    // Do mesmo telefone que a tela está mostrando, e sem as fixadas.
    //
    // E SEM AS QUE A TELA ESCONDE DE PROPÓSITO. O painel tem uma regra:
    // "conversa sem nenhuma mensagem não é conversa" — abrir um contato cria a
    // linha na hora, e sem essa regra a lista encheria de conversas vazias com
    // o horário do clique.
    //
    // Comparar a tela contra a tabela CRUA ignorava essa regra, e a prova
    // reprovava assim que alguém pusesse na bancada uma conversa sem mensagem:
    // ela apontaria para a ordenação, que está certa, em vez de para a
    // montagem. Aconteceu. Uma prova que acusa o lugar errado custa mais caro
    // do que uma que não existe.
    const comMensagem = new Set(
      (globalThis.__TABELAS.mensagens || []).map((m) => String(m.conversa_id)));
    const doMesmo = t.filter((c) => c.advogado_id === naTela.advogado_id && !c.fixada
                                    && comMensagem.has(String(c.id)));
    const maisAntiga = doMesmo.reduce((a, c) =>
      new Date(c.ultima_atividade) < new Date(a.ultima_atividade) ? c : a, doMesmo[0]);
    return { naTela: naTela.ultima_atividade, maisAntiga: maisAntiga.ultima_atividade,
             quantas: doMesmo.length };
  });
  ok("consegui comparar com a base inteira", !!conferencia, JSON.stringify(conferencia));
  if (conferencia) {
    ok("a primeira da lista é a mais antiga DE TODAS",
       conferencia.naTela === conferencia.maisAntiga,
       `na tela ${conferencia.naTela}, mas a mais antiga das ${conferencia.quantas} é ${conferencia.maisAntiga}`);
  }
}

console.log("\nA escolha sobrevive a recarregar a página");
{
  // Quem escolheu "mais antigas" está no meio de uma varredura do que ficou
  // para trás. Voltar para o padrão a cada F5 desfaria o trabalho no meio.
  await page.reload();
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(1500);
  const texto = await oQueDiz();
  await fecharFiltros();
  ok("depois de recarregar, continua nas mais antigas", /antigas/i.test(texto),
     `dizia: "${texto}"`);
  const linhas = await datasDaLista();
  const quebra = estaOrdenada(linhas, true);
  ok("e a lista continua virada", quebra === null, quebra || "");
}

console.log("\nE dá para voltar");
{
  await abrirFiltros(page, "ordem");
  await page.locator('[data-ordem-opcao="recentes"]').click();
  await aplicarFiltros(page);
  await page.waitForTimeout(1500);
  const linhas = await datasDaLista();
  const quebra = estaOrdenada(linhas, false);
  ok("volta para as mais recentes", quebra === null, quebra || "");
  const texto = await oQueDiz();
  await fecharFiltros();
  ok("e a seção acompanha", /recentes/i.test(texto), `dizia: "${texto}"`);
  ok("e o botão Filtros volta a não ter nada ligado",
     (await page.locator("[data-filtros-botao]").getAttribute("data-filtros-botao")) === "nenhum");
}

// ------------------------------------------------------------------
console.log("\nA ordem escolhida PARECE escolhida nas três ordens");
{
  // RELATO DO RODRIGO, 29/09: "'Recentes' e 'Esperando' quando estão
  // selecionados, não parece que estão selecionados". Desde 02/12 não há
  // pílula: a ordem é uma lista no painel de Filtros, e a régua continua a
  // mesma — as TRÊS, escolhidas, têm o MESMO jeito de escolhida (fundo e
  // `aria-selected`), e nenhuma das não escolhidas o tem.
  const escolher = async (regra) => {
    await abrirFiltros(page, "ordem");
    const op = page.locator("[data-menu-ordem] [data-ordem-opcao]").filter({ hasText: regra });
    if (await op.count() === 0) return null;
    await op.first().click();
    await aplicarFiltros(page);
    await page.waitForTimeout(600);
    await abrirFiltros(page, "ordem");
    const v = await page.evaluate(() => {
      const ops = [...document.querySelectorAll("[data-menu-ordem] [data-ordem-opcao]")];
      const sel = ops.filter((b) => b.getAttribute("aria-selected") === "true");
      const outras = ops.filter((b) => b.getAttribute("aria-selected") !== "true");
      return { escolhidas: sel.length, fundo: sel[0] ? getComputedStyle(sel[0]).backgroundColor : null,
               fundosDasOutras: outras.map((b) => getComputedStyle(b).backgroundColor) };
    });
    v.diz = (await page.locator('[data-filtro-secao="ordem"] [data-resumo-do-filtro]').innerText().catch(() => "")).trim();
    await fecharFiltros();
    return v;
  };

  const vistas = [];
  for (const [nome, regra] of [["Recentes", /Mais recentes/], ["Antigas", /Mais antigas/],
                               ["Esperando", /Esperando/]]) {
    const v = await escolher(regra);
    if (!v) { console.log(`     ${nome}: não é oferecida nesta bancada`); continue; }
    vistas.push({ nome, ...v });
    console.log(`     ${nome.padEnd(10)} fundo ${v.fundo} | diz "${v.diz}"`);
  }

  // O TAMANHO VAI JUNTO: `.every` numa lista vazia devolve `true`.
  ok("as três ordens foram exercitadas", vistas.length === 3,
     JSON.stringify(vistas.map((v) => v.nome)));
  ok("nas três há uma escolhida só, com cor de fundo, e é a mesma",
     vistas.length === 3 && vistas.every((v) => v.escolhidas === 1 && v.fundo && v.fundo !== "rgba(0, 0, 0, 0)"
       && v.fundo === vistas[0].fundo), JSON.stringify(vistas));
  ok("e as não escolhidas não têm esse fundo",
     vistas.length === 3 && vistas.every((v) => v.fundosDasOutras.every((f) => f !== v.fundo)), JSON.stringify(vistas));
  ok("e cada uma continua escrevendo a ordem",
     vistas.length === 3 && vistas.every((v) => v.diz.length > 5),
     JSON.stringify(vistas.map((v) => v.diz)));
}

console.log(`\nerros de página: ${erros.length}`);
erros.slice(0, 4).forEach((e) => console.log("   • " + e.slice(0, 160)));
ok("nenhum erro de JavaScript no caminho todo", erros.length === 0);

await ctx.close();
await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
