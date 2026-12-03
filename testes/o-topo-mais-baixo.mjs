// O TOPO DA COLUNA DAS CONVERSAS — mais baixo, e sem perder nada.
//
// PEDIDO DO RODRIGO, 16/09, com as duas telas lado a lado: o topo do Zorvin
// ocupava quase o dobro do topo do WhatsApp Web, e a equipe conhece o segundo.
//
// MEDIDO ANTES, nesta bancada, a 1360x900: do alto da coluna até a primeira
// conversa iam 283px. No WhatsApp Web são ~147, em três faixas — título,
// busca, filtros. O Zorvin tinha SEIS: marca, departamento, "ATENDENDO COMO",
// nome e número, busca, e a fita de filtros QUEBRADA EM DUAS LINHAS.
//
// A conta de onde saíam os 283: a fita quebrada custava 38px só porque cinco
// pílulas não cabem em 357px; o rótulo "ATENDENDO COMO" empilhado sobre o nome
// custava uma linha inteira para dizer o que o valor ao lado já dizia; e havia
// dois traços horizontais em sessenta pixels de tela.
//
// HOJE SÃO 188px no computador e 281 no celular (eram 283 e 315).
//
// E DESDE 02/12 SÃO 175 E 205, JÁ CONTANDO A FILEIRA: as abas, a fita "Tudo ·
// Não lidas · ⌄" e a linha "Arquivadas" viraram UMA fileira de ícones, e a
// ordem foi para o painel de Filtros. Antes disso eram 188 + 37 da fileira das
// abas no computador (225) e 281 + 45 no celular (326).
//
// O CONTROLE DA ORDEM PASSOU A TER DOIS ENDEREÇOS, um por layout, e por isso
// esta prova roda em DUAS larguras. No computador ele fica na linha da marca,
// e é isso que tira a quinta pílula da fita. No celular ele fica na fita, e é
// isso que deixa a marca caber — lá em cima os botões têm 40px de alvo de dedo
// por regra, e com quatro deles sobravam 100px para um nome que pede 134.
//
// ------------------------------------------------------------
// ESTA PROVA TEM DUAS METADES, E A SEGUNDA É A QUE IMPORTA MAIS
//
// A primeira mede que encolheu. Sozinha, ela aprovaria a tela que encolheu
// APAGANDO coisa — e o jeito mais fácil de baixar um cabeçalho é jogar fora o
// que ele diz. A segunda confere que cada informação continua lá: qual número
// vai aparecer para o cliente, em que departamento se está, e em que ordem a
// lista está.
//
// O NÚMERO é o caso mais grave dos três: é ele que o cliente vê chegar no
// WhatsApp dele, e responder pelo número errado não tem desfazer.
import { abrirNavegador, ENDERECO, abrirFiltros } from "./navegador.mjs";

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
page.on("pageerror", (e) => erros.push(e.message));

await page.goto(ENDERECO);
await page.waitForSelector("[data-conversa-nome]");
await page.waitForTimeout(1200);

// ------------------------------------------------------------------
console.log("\nO topo cabe na altura do WhatsApp Web, e não no dobro dela");
{
  // DESDE 02/12 A FILEIRA NÃO É MAIS DESCONTADA: ela é a única faixa de
  // filtros (os ícones), e entra na conta inteira. O teto desceu de 205 (sem a
  // fileira) para 190 (com ela): o topo de antes, com as abas e a fita, media
  // 225, e um teto que não reprova o de antes é decoração.
  const alturas = await page.evaluate(() => {
    const topo = document.querySelector("[data-topo-da-coluna]");
    const primeira = document.querySelector("[data-conversa-nome]");
    if (!topo || !primeira) return null;
    const fileira = document.querySelector("[data-icones-da-lista]");
    return {
      doAltoAteAPrimeiraConversa: Math.round(primeira.getBoundingClientRect().top - topo.getBoundingClientRect().top),
      daFileira: fileira ? Math.round(fileira.getBoundingClientRect().height) : null,
    };
  });
  ok("consegui medir a coluna", !!alturas, "não achei o topo ou a primeira conversa");
  // A FILEIRA TEM TETO PRÓPRIO: uma linha de ícones, com o número embaixo.
  // Medida em 02/12: 56px, com o vão de baixo.
  ok("a fileira de ícones existe e cabe numa linha (menos de 60px)",
     alturas && alturas.daFileira != null && alturas.daFileira < 60, JSON.stringify(alturas));
  const h = alturas && alturas.doAltoAteAPrimeiraConversa;
  ok("do alto até a primeira conversa, com a fileira, cabem menos de 190px", h != null && h < 190,
     `medi ${h}px`);
}

// ------------------------------------------------------------------
console.log("\nA fita de filtros saiu, e a fileira de ícones cabe numa linha só");
{
  // ISTO É O QUE MAIS REGRIDE. A fita "Tudo · Não lidas · ⌄" quebrava em
  // duas linhas com uma pílula a mais. Desde 02/12 ela não existe (conferência
  // invertida: não volta), e o que pode quebrar agora é a fileira de ícones.
  ok("a fita de filtros não existe mais", (await page.locator("[data-fita-de-filtros]").count()) === 0);
  const linhas = await page.evaluate(() => {
    const f = document.querySelector("[data-icones-da-lista]");
    if (!f) return null;
    const topos = [...f.children].map((c) => Math.round(c.getBoundingClientRect().top));
    return { quantasLinhas: new Set(topos).size, quantos: topos.length };
  });
  ok("achei a fileira de ícones", !!linhas && linhas.quantos >= 6, JSON.stringify(linhas));
  ok("os ícones estão todos na mesma linha", linhas && linhas.quantasLinhas === 1,
     linhas && `${linhas.quantos} ícones em ${linhas.quantasLinhas} linhas`);

  // E COM O NÚMERO GRANDE TAMBÉM. O escritório passa de mil conversas: o
  // número encurta ("1,2k"), mas o pior caso é quatro caracteres embaixo de
  // cada ícone. Nenhum ícone pode transbordar nem ir para outra linha.
  const comNumeroGrande = await page.evaluate(() => {
    const f = document.querySelector("[data-icones-da-lista]");
    if (!f) return null;
    for (const b of f.children) { const n = b.children[1]; if (n) n.textContent = "1,2k"; }
    const topos = [...f.children].map((c) => Math.round(c.getBoundingClientRect().top));
    const transborda = [...f.children].filter((b) => b.scrollWidth > b.clientWidth + 1).length;
    return { linhas: new Set(topos).size, transborda };
  });
  ok("e continuam numa linha só, sem transbordar, com o número de quatro caracteres",
     comNumeroGrande && comNumeroGrande.linhas === 1 && comNumeroGrande.transborda === 0,
     JSON.stringify(comNumeroGrande));
  // O texto dos números foi trocado à mão: a página é recarregada.
  await page.reload();
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(1200);
}

// ------------------------------------------------------------------
console.log("\nE a linha de cima não escondeu nenhum botão para fora");
{
  // A ORDEM SUBIU PARA ESTA LINHA. Se ela não couber, o navegador não avisa:
  // o botão fica fora da vista, à direita, e a tela parece inteira.
  const linha = await page.evaluate(() => {
    const topo = document.querySelector("[data-topo-da-coluna]");
    const primeira = topo && topo.children[0];
    if (!primeira) return null;
    return { escondido: primeira.scrollWidth - primeira.clientWidth };
  });
  ok("nada transbordou da linha dos ícones",
     linha && linha.escondido <= 1, JSON.stringify(linha));
}

// ------------------------------------------------------------------
console.log("\nE a marca não ficou cortada para caber");
{
  // ISTO ACONTECEU DE VERDADE, nesta mesma mudança. Com a ordem subindo para a
  // linha da marca, sobraram 105px para um nome que pede ~156, e a tela passou
  // a dizer "Ropelimi Zo" — cortado no meio da palavra, sem nem as reticências
  // que avisariam que faltou pedaço. Ninguém teria reclamado; teria só ficado
  // com cara de programa mal feito, que é pior num sistema que se quer vender.
  //
  // Medir a LARGURA DA CAIXA não pegaria: a caixa tinha 105px e estava "certa".
  // O que denuncia é o conteúdo ser mais largo do que a caixa que o guarda.
  const marca = await page.evaluate(() => {
    const linha = document.querySelector("[data-linha-da-marca]");
    if (!linha) return null;
    const caixa = linha.children[0];
    const dentro = caixa.querySelector("span, b") ? caixa.firstElementChild : caixa;
    return { caixa: Math.round(caixa.getBoundingClientRect().width),
             conteudo: Math.round(dentro.scrollWidth),
             diz: caixa.innerText.replace(/\s+/g, " ").trim() };
  });
  ok("achei a linha da marca", !!marca);
  ok("a marca cabe inteira na caixa dela",
     marca && marca.conteudo <= marca.caixa + 1, JSON.stringify(marca));
  ok("e ela continua escrevendo o nome todo",
     marca && /Ropelimi/.test(marca.diz) && /Zorvin/.test(marca.diz),
     marca && marca.diz);

  // A ORDEM SAIU DA LINHA DA MARCA EM 02/12 (foi para o painel de Filtros).
  // A conta do "pior caso" — a pílula mais larga, "Esperando", apertando a
  // marca — deixou de existir; invertida: a pílula não volta para cá.
  ok("a ordem não mora mais na linha da marca",
     (await page.locator("[data-linha-da-marca] [data-ordem]").count()) === 0
     && (await page.locator("[data-ordem]").count()) === 0);
}

// ------------------------------------------------------------------
console.log("\nE NADA do que o topo dizia deixou de ser dito");
{
  const topo = page.locator("[data-topo-da-coluna]");
  const texto = (await topo.innerText()).replace(/\s+/g, " ");

  // 1. O NÚMERO QUE O CLIENTE VÊ. O mais grave dos três: responder pelo
  //    número errado não tem desfazer, e a tela é o único lugar que diz qual é.
  const linhaDoTelefone = page.locator("[data-atendendo-como]");
  ok("a linha do telefone existe", await linhaDoTelefone.count() === 1);
  const doTelefone = (await linhaDoTelefone.innerText()).replace(/\s+/g, " ");
  // O RÓTULO SAIU EM 04/11, a pedido do Rodrigo, e o lugar dele virou o
  // seletor de responsáveis (desde 02/12, o botão Filtros) (prova `o-seletor-de-responsaveis`). A
  // conferência foi INVERTIDA, e não apagada: é ela que impede o rótulo de
  // voltar numa limpeza futura. O que ela protegia — a linha dizer qual
  // telefone está aberto — continua conferido logo abaixo, pelo nome e pelo
  // número, sem contar o que o seletor escreve.
  ok("e ela não diz mais ATENDENDO COMO", !/ATENDENDO COMO/i.test(doTelefone), doTelefone);
  const semOSeletor = await linhaDoTelefone.evaluate((el) => {
    const copia = el.cloneNode(true);
    copia.querySelectorAll("[data-filtros-da-lista]").forEach((s) => s.remove());
    return (copia.textContent || "").replace(/\s+/g, " ").trim();
  });
  ok("e o nome do telefone continua escrito",
     semOSeletor.replace(/\(\d{2}\)[\d\s-]*$/, "").trim().length > 2, semOSeletor);
  ok("e o número continua escrito, com DDD",
     /\(\d{2}\)\s*\d/.test(doTelefone), doTelefone);

  // 2. O DEPARTAMENTO. Ele decide quais telefones a pessoa alcança.
  //    DESDE 02/12 ELE MORA NO ALTO DA BARRA LATERAL, como um ícone (pedido do
  //    Rodrigo: a linha do topo da lista saiu para ganhar espaço). Invertida, e
  //    não apagada: a linha não volta ao topo, e o departamento continua dito,
  //    no rótulo do ícone.
  ok("o departamento não ocupa mais uma linha no topo da lista", !/deptos?\./i.test(texto), texto.slice(0, 200));
  const rotuloDoDepto = await page.locator("[data-barra-lateral] [data-trocar-departamento]").first().getAttribute("aria-label").catch(() => null);
  ok("e o ícone da barra lateral diz o departamento de agora", /Agora: \S/.test(rotuloDoDepto || "") && !/Agora: nenhum/.test(rotuloDoDepto || ""), rotuloDoDepto);

  // 3. A ORDEM DA LISTA. Desde 02/12 ela mora no painel de Filtros, numa
  //    seção própria, e mudar de lugar é onde um controle se perde.
  ok("o painel de Filtros abre na seção Ordem", await abrirFiltros(page, "ordem"));
  const dizOrdem = await page.locator('[data-filtro-secao="ordem"] [data-resumo-do-filtro]').innerText().catch(() => "");
  // UM CONTROLE QUE NÃO CONTA EM QUE ESTADO ESTÁ transforma "achei estranho"
  // em "está quebrado": a seção escreve a ordem que está valendo.
  ok("e a seção ESCREVE qual ordem está valendo, não só um desenho",
     /recentes|antigas/i.test(dizOrdem) && dizOrdem.length >= 7, `dizia: "${dizOrdem}"`);
  ok("com as opções da ordem", (await page.locator("[data-menu-ordem] [data-ordem-opcao]").count()) >= 2);

  // E O PAINEL ABRE DENTRO DA COLUNA, sem derramar por cima da conversa. A
  // régua é a COLUNA, e não a janela (a lição do menu da ordem de 16/09).
  const cabe = await page.evaluate(() => {
    const m = document.querySelector("[data-painel-de-filtros]");
    const col = document.querySelector("[data-topo-da-coluna]");
    if (!m || !col) return null;
    const b = m.getBoundingClientRect(), c = col.getBoundingClientRect();
    return { menuDe: Math.round(b.left), a: Math.round(b.right),
             colunaDe: Math.round(c.left), ate: Math.round(c.right) };
  });
  // INVERTIDA (02/12, a gaveta): "faça ele aparecer na direita". O painel é
  // uma gaveta encostada na borda direita da coluna, por cima da conversa.
  ok("e ele abre encostado à direita da coluna (02/12)",
     cabe && Math.abs(cabe.menuDe - cabe.ate) <= 1,
     JSON.stringify(cabe));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
}

// ------------------------------------------------------------------
console.log("\nE no CELULAR, onde a régua é outra");
{
  // ESTA SEÇÃO EXISTE PORQUE A PROVA SEM ELA ME DEIXOU QUEBRAR O CELULAR.
  //
  // Abaixo de 768px uma regra desta tela força todo botão a 40px de alvo de
  // dedo, e ela está certa em forçar. Com a ordem subindo para a linha da
  // marca, os 40px comeram o espaço do nome e a tela passou a dizer "Ropelimi
  // Zorv" — só no telefone. A conferência a 1360px passava feliz.
  //
  // 390x844 é um iPhone comum, e é a largura em que a conta fecha mais
  // apertada entre as que a equipe usa de verdade.
  const cel = await ctx.browser().newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await cel.newPage();
  const errosCel = [];
  p2.on("pageerror", (e) => errosCel.push(e.message));
  await p2.goto(ENDERECO);
  await p2.waitForSelector("[data-conversa-nome]");
  await p2.waitForTimeout(1200);

  const m = await p2.evaluate(() => {
    const linha = document.querySelector("[data-linha-da-marca]");
    const fileira = document.querySelector("[data-icones-da-lista]");
    const topo = document.querySelector("[data-topo-da-coluna]");
    const prim = document.querySelector("[data-conversa-nome]");
    if (!linha || !fileira || !topo || !prim) return null;
    const caixa = linha.children[0];
    // O ALVO DE DEDO: o menor dos botões desta linha não pode ter encolhido.
    const botoes = [...linha.querySelectorAll("button")]
      .map((b) => Math.round(Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)));
    return {
      caixa: Math.round(caixa.getBoundingClientRect().width),
      conteudo: Math.round(caixa.firstElementChild.scrollWidth),
      diz: caixa.innerText.replace(/\s+/g, " ").trim(),
      menorBotao: Math.min(...botoes),
      linhasDaFileira: new Set([...fileira.children].map((c) => Math.round(c.getBoundingClientRect().top))).size,
      daFileira: Math.round(fileira.getBoundingClientRect().height),
      altura: Math.round(prim.getBoundingClientRect().top - topo.getBoundingClientRect().top),
      fita: !!document.querySelector("[data-fita-de-filtros]"),
    };
  });
  ok("consegui medir o topo no celular", !!m);
  ok("a fileira de ícones existe no celular e cabe numa linha (menos de 60px)",
     m && m.linhasDaFileira === 1 && m.daFileira < 60, m && JSON.stringify({ daFileira: m.daFileira, linhas: m.linhasDaFileira }));
  ok("a marca cabe inteira também no celular",
     m && m.conteudo <= m.caixa + 1, JSON.stringify(m));
  ok("e continua escrevendo o nome todo",
     m && /Ropelimi/.test(m.diz) && /Zorvin/.test(m.diz), m && m.diz);
  ok("e os botões continuam com 40px de alvo de dedo",
     m && m.menorBotao >= 40, m && `o menor tinha ${m.menorBotao}px`);
  // A FITA DO CELULAR (duas linhas até 24/11, uma depois) SAIU EM 02/12.
  ok("a fita de filtros não existe mais no celular", m && !m.fita);
  // E O TOPO ENCOLHEU AQUI TAMBÉM: 326px com as abas e a fita (281 + 45),
  // 205 agora, já com a fileira. O teto em 225 cabe o que é e reprova o que era.
  ok("e o topo do celular, com a fileira, cabe em menos de 225px", m && m.altura < 225,
     m && `medi ${m.altura}px`);

  // A ORDEM EXISTE NO CELULAR TAMBÉM, no mesmo painel de Filtros: um controle
  // que some num tamanho de tela é um recurso que metade da equipe não tem.
  ok("o painel de Filtros abre na seção Ordem no celular", await abrirFiltros(p2, "ordem"));
  const resumoCel = () => p2.locator('[data-filtro-secao="ordem"] [data-resumo-do-filtro]').innerText().catch(() => "");
  ok("e escreve a ordem aqui também", /recentes|antigas/i.test(await resumoCel()), `dizia: "${await resumoCel()}"`);
  const painelCel = await p2.evaluate(() => {
    const b = document.querySelector("[data-painel-de-filtros]")?.getBoundingClientRect();
    return b ? { l: Math.round(b.left), r: Math.round(b.right), tela: document.documentElement.clientWidth } : null;
  });
  ok("e o painel cabe na tela do celular", painelCel && painelCel.l >= 0 && painelCel.r <= painelCel.tela + 1, JSON.stringify(painelCel));
  await p2.locator('[data-ordem-opcao="antigas"]').click({ timeout: 5000 }).catch(() => {});
  await p2.waitForTimeout(1200);
  await abrirFiltros(p2, "ordem");
  ok("e trocar por ele funciona no celular", /antigas/i.test(await resumoCel()), `dizia: "${await resumoCel()}"`);

  ok("sem erro de JavaScript no celular", errosCel.length === 0, errosCel.join(" | "));
  await cel.close();
}

console.log(`\nerros de página: ${erros.length}`);
erros.slice(0, 4).forEach((e) => console.log("   • " + e.slice(0, 160)));
ok("nenhum erro de JavaScript no caminho todo", erros.length === 0);

await ctx.close();
await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
