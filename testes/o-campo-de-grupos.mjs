// O CAMPO DE GRUPOS — a setinha do fim da fita, como no WhatsApp Web.
//
// PEDIDO DO RODRIGO, 16/09, com a tela do WhatsApp Web ao lado: lá a fita de
// filtros termina numa seta que abre "Grupos". A equipe já conhece o gesto.
//
// ------------------------------------------------------------
// O QUE É UM GRUPO, AQUI DENTRO
//
// O WhatsApp entrega grupo com um identificador no lugar do telefone, e a
// ponte grava isso em `contatos.numero` com o prefixo `grupo:`. Não existe
// coluna dizendo "isto é um grupo" — o prefixo É a marca, e por isso este
// recurso não precisou de nenhum SQL para existir.
//
// ------------------------------------------------------------
// A CONFERÊNCIA QUE MAIS IMPORTA É A DO GRUPO LÁ NO FUNDO
//
// A lista vem do banco em páginas de 200 conversas, das mais recentes para as
// mais antigas. Um grupo parado há dois meses está a cinco páginas de
// distância — e filtrar só o que já está na tela mostraria "os grupos entre as
// 200 conversas mais recentes" com cara de "os grupos".
//
// Essa é a armadilha nº 2 com outra roupa: uma lista curta que se lê como
// completa. Quem procura o grupo do mutirão e não o encontra conclui que ele
// não existe no Zorvin — e vai procurá-lo no celular.
//
// ------------------------------------------------------------
// E A FITA NÃO PODE QUEBRAR EM DUAS LINHAS
//
// Medido ontem: a fita tem 356px de vão e comporta QUATRO pílulas. Medido hoje,
// com a seta ao lado da pílula de etiquetas: 379px, e ela quebrou. É por isso
// que a seta ABSORVEU as etiquetas em vez de ficar ao lado delas — e é também
// o que o WhatsApp Web faz, onde aquela seta é a gaveta dos filtros que não
// cabem na linha.
// DESDE 02/12 a seta e a fita saíram: os grupos moram na seção Tags do painel
// de Filtros, e é o botão "Filtros" que diz quando há filtro ligado. As
// conferências da fita viraram conferências da fileira de ícones (uma linha)
// e do botão (sem número desligado, "Grupos" no título ligado).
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
page.on("pageerror", (e) => erros.push("pageerror: " + e.message));

await page.goto(ENDERECO);
await page.waitForSelector("[data-conversa-nome]");
await page.waitForTimeout(1600);

const GRUPO_PERTO = "ACORDOS — EQUIPE";
const GRUPO_FUNDO = "MUTIRÃO INSS 2024";

const nomesNaLista = () => page.evaluate(() =>
  [...document.querySelectorAll("[data-conversa-nome]")]
    .map((e) => e.getAttribute("data-conversa-nome") || e.textContent.trim()));

/** A fileira de ícones (quantas linhas) e o botão Filtros (estado e título). */
const fita = () => page.evaluate(() => {
  const f = document.querySelector("[data-icones-da-lista]");
  const b = document.querySelector("[data-filtros-botao]");
  if (!f || !b) return null;
  const linhas = new Set([...f.children].map((c) => Math.round(c.getBoundingClientRect().top))).size;
  return { linhas, estado: b.getAttribute("data-filtros-botao"), txt: (b.innerText || "").trim(),
           titulo: b.getAttribute("title") || "" };
});

const abrirMenu = async () => {
  await abrirFiltros(page, "tags");
  await page.waitForTimeout(250);
};

// ------------------------------------------------------------------
console.log("\nOs grupos estão no painel de Filtros, e a fileira de cima continua numa linha só");
{
  ok("o botão Filtros existe", await page.locator("[data-filtros-botao]").count() === 1);
  const f = await fita();
  ok("a fileira de ícones cabe numa linha", f && f.linhas === 1, JSON.stringify(f));
  // DESLIGADO, o botão não diz número nenhum: só "Filtros".
  ok("e desligado o botão não gasta um número", f && f.estado === "nenhum" && f.txt === "Filtros", JSON.stringify(f));
}

// ------------------------------------------------------------------
console.log("\nA setinha abre o menu, com Grupos e com as etiquetas");
{
  await abrirMenu();
  ok("o menu abre", await page.locator("[data-menu-mais-filtros]").count() === 1);
  const texto = (await page.locator("[data-menu-mais-filtros]").innerText()).replace(/\s+/g, " ");
  ok("e oferece Grupos", /Grupos/.test(texto), texto.slice(0, 200));
  // AS ETIQUETAS NÃO PODEM TER SUMIDO NO CAMINHO. Elas tinham pílula própria
  // antes desta mudança; se a seta as engoliu sem levá-las junto, um recurso
  // inteiro do painel desapareceu sem ninguém pedir.
  ok("e as etiquetas continuam aqui dentro",
     /Todas as conversas/.test(texto) && /Gerenciar etiquetas/.test(texto),
     texto.slice(0, 300));
  // O CONTADOR, como no WhatsApp Web: responde "vale a pena entrar agora?"
  // antes do clique.
  const selo = page.locator("[data-nao-lidas-grupos]");
  ok("e diz quantos grupos têm mensagem não lida",
     await selo.count() === 1 && Number(await selo.innerText()) > 0,
     `achei ${await selo.count()}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
}

// ------------------------------------------------------------------
console.log("\nEscolhendo Grupos, a lista mostra só os grupos");
{
  const antes = await nomesNaLista();
  ok("antes, a lista tem gente que não é grupo",
     antes.length > 1 && antes.some((n) => !/EQUIPE|MUTIRÃO/.test(n)),
     JSON.stringify(antes.slice(0, 4)));

  await abrirMenu();
  await page.locator("[data-grupos-opcao]").click();
  await page.waitForTimeout(1600);

  const depois = await nomesNaLista();
  ok("o grupo está na lista", depois.some((n) => n.includes(GRUPO_PERTO)),
     JSON.stringify(depois));
  // E NADA ALÉM DELE. Sem esta, "mostrar os grupos" passaria numa tela que não
  // filtrou nada e só por acaso tinha o grupo no alto.
  //
  // O TAMANHO VAI NA MESMA CONDIÇÃO, e isto não é enfeite: `[].every(...)` é
  // `true` — verdade vazia. Sem ele, uma tela que filtrou até não sobrar NADA
  // passaria nesta conferência, e ela é justamente a que existe para dizer que
  // a lista está certa. Foi a vigia `provas-que-reprovam` que pegou, no CI: eu
  // a tinha rodado ANTES de escrever esta prova, e não depois.
  ok("e mais ninguém",
     depois.length > 0 && depois.every((n) => /EQUIPE|MUTIRÃO/.test(n)),
     JSON.stringify(depois));

  // LIGADA, A SETA ESCREVE O QUE ESTÁ VALENDO. Uma lista que ficou curta sem
  // nada na tela dizendo por quê é a lista que parece quebrada.
  const f = await fita();
  ok("o botão Filtros diz que há um filtro, e o título diz Grupos",
     f && f.estado === "ligados" && /1/.test(f.txt) && /Grupos/.test(f.titulo), JSON.stringify(f));
  ok("e a fileira CONTINUA numa linha só", f && f.linhas === 1, JSON.stringify(f));
}

// ------------------------------------------------------------------
console.log("\nE dá para desfazer, pelo mesmo caminho por onde se ligou");
{
  // O DESFAZER MORA NO MENU, e não num "×" na pílula. A pílula é o gatilho do
  // menu desde sempre — é assim que ela se comporta com uma etiqueta escolhida
  // —, e dar a ela dois significados conforme o filtro que está ligado faria o
  // mesmo clique abrir um menu num caso e apagar o filtro no outro.
  //
  // Escrevi a prova esperando o "×" primeiro, e ela reprovou com a lista
  // filtrada na mão: era a prova descrevendo um desenho que o painel não tem.
  await abrirMenu();
  ok("o item de grupos está marcado", await page.evaluate(() =>
       document.querySelector("[data-grupos-opcao]")?.getAttribute("aria-selected") === "true"));
  await page.locator("[data-grupos-opcao]").click();
  await page.waitForTimeout(1600);
  const voltou = await nomesNaLista();
  ok("desmarcando, a lista inteira volta",
     voltou.length > 1 && voltou.some((n) => !/EQUIPE|MUTIRÃO/.test(n)),
     JSON.stringify(voltou.slice(0, 4)));
  // E A PÍLULA VOLTA A SER SETA — senão a tela continuaria dizendo que filtra
  // alguma coisa depois de ter parado.
  const f = await fita();
  ok("e o botão volta a não dizer filtro nenhum", f && f.estado === "nenhum" && f.txt === "Filtros", JSON.stringify(f));
}

// ------------------------------------------------------------------
console.log("\nE o grupo que está a cinco páginas de distância também aparece");
{
  // O TELEFONE DE 1200 CONVERSAS. O grupo dele está na posição ~1150, muito
  // além das 200 que a primeira página traz: filtrar só o que está carregado
  // não o alcança nunca.
  const alvo = page.locator('[data-telefone="Arquivo"]');
  ok("achei o telefone do fundo", await alvo.count() > 0);
  await alvo.first().click();
  await page.waitForTimeout(2500);

  const carregadas = await nomesNaLista();
  // O RETRATO DE ANTES, e é ele que dá sentido ao resto: o grupo NÃO está na
  // lista carregada. Sem esta conferência, a de baixo passaria num telefone em
  // que ele estava na tela desde o começo.
  ok("o grupo do fundo NÃO está entre as conversas carregadas",
     !carregadas.some((n) => n.includes(GRUPO_FUNDO)),
     `${carregadas.length} carregadas`);

  await abrirMenu();
  await page.locator("[data-grupos-opcao]").click();
  await page.waitForTimeout(2500);

  const comFiltro = await nomesNaLista();
  ok("e mesmo assim ele aparece quando se filtra por grupos",
     comFiltro.some((n) => n.includes(GRUPO_FUNDO)), JSON.stringify(comFiltro));
}

// ------------------------------------------------------------------
console.log("\nE um telefone sem grupo nenhum diz isso, em vez de mentir");
{
  // "NENHUMA CONVERSA AINDA" COM O FILTRO LIGADO seria sobre o telefone, e a
  // pessoa acabou de ver a lista cheia dois cliques atrás. A frase tem de
  // falar do que ela pediu.
  const outro = page.locator('[data-telefone="Acordos 2"]');
  if (await outro.count()) {
    await outro.first().click();
    await page.waitForTimeout(2000);
    await abrirMenu();
    await page.locator("[data-grupos-opcao]").click();
    await page.waitForTimeout(2000);
    const recado = page.locator("[data-recado-da-lista]");
    const marca = await recado.count() ? await recado.getAttribute("data-recado-da-lista") : null;
    ok("a tela diz que não há grupo NESTE telefone", marca === "sem-grupo",
       `a marca era "${marca}"`);
  } else {
    ok("achei o segundo telefone para a conferência do vazio", false,
       'não achei [data-telefone="Acordos 2"]');
  }
}

console.log(`\nerros de página: ${erros.length}`);
erros.slice(0, 4).forEach((e) => console.log("   • " + e.slice(0, 160)));
ok("nenhum erro de JavaScript no caminho todo", erros.length === 0);

await ctx.close();
await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
