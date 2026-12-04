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
// e do botão (sem número desligado).
// (02/12, segunda rodada) O filtro "Grupos" SAIU do painel, a pedido do
// Rodrigo: esta prova passou a conferir que a opção não volta e que os grupos
// continuam na lista e na busca.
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
console.log("\nOs ícones dos filtros existem, e a fileira de cima continua numa linha só");
{
  ok("os filtros existem (três ícones desde 04/12)", await page.locator("[data-filtros-botao]").count() === 1
     && await page.locator("[data-filtro-icone]").count() === 3);
  const f = await fita();
  ok("a fileira de ícones cabe numa linha", f && f.linhas === 1, JSON.stringify(f));
  // DESLIGADOS, os ícones não dizem número nenhum.
  ok("e desligados os ícones não gastam um número", f && f.estado === "nenhum" && f.txt === "", JSON.stringify(f));
}

// ------------------------------------------------------------------
console.log("\n(02/12) O filtro de grupos saiu do painel de Filtros");
// INVERTIDA, e não apagada. (02/12) pedido do Rodrigo: a seção Tags ficou só
// com as etiquetas (várias de uma vez, valendo no "Pronto"), e "Grupos" saiu.
// As cenas que escolhiam "Grupos", desfaziam, achavam o grupo da posição
// ~1150 pelo filtro e conferiam a frase "sem-grupo" não têm mais como ser
// alcançadas pela tela. O que fica: a opção não volta, as etiquetas
// continuam, e os grupos continuam na lista de sempre — e o grupo lá do
// fundo continua achável, agora pela busca.
{
  await abrirMenu();
  ok("a seção Tags abre", await page.locator("[data-menu-mais-filtros]").count() === 1);
  const texto = (await page.locator("[data-menu-mais-filtros]").innerText()).replace(/\s+/g, " ");
  ok("e não oferece mais Grupos", (await page.locator("[data-grupos-opcao]").count()) === 0
     && !/\bGrupos\b/.test(texto), texto.slice(0, 200));
  ok("nem o contador de grupos com não lidas", (await page.locator("[data-nao-lidas-grupos]").count()) === 0);
  // AS ETIQUETAS NÃO PODEM TER SUMIDO NO CAMINHO.
  ok("e as etiquetas continuam aqui dentro",
     (await page.locator("[data-menu-mais-filtros] [data-etiqueta-da-seta]").count()) > 0
       && /Gerenciar etiquetas/.test(texto), texto.slice(0, 300));
  // Desde a gaveta (02/12), o primeiro Esc fecha a seção e o segundo, o painel.
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
  ok("e fechar sem o Pronto não liga filtro nenhum",
     (await page.locator("[data-painel-de-filtros]").count()) === 0 && ((await fita()) || {}).estado === "nenhum");
}

// ------------------------------------------------------------------
console.log("\nOs grupos continuam na lista de sempre, misturados às conversas");
{
  const nomes = await nomesNaLista();
  ok("o grupo recente está na lista", nomes.some((n) => n.includes(GRUPO_PERTO)), JSON.stringify(nomes.slice(0, 8)));
  ok("junto de gente que não é grupo", nomes.some((n) => !/EQUIPE|MUTIRÃO/.test(n)), JSON.stringify(nomes.slice(0, 4)));
}

// ------------------------------------------------------------------
console.log("\nE o grupo que está a cinco páginas de distância continua achável, pela busca");
{
  const alvo = page.locator('[data-telefone="Arquivo"]');
  ok("achei o telefone do fundo", await alvo.count() > 0);
  await alvo.first().click();
  await page.waitForTimeout(2500);
  const carregadas = await nomesNaLista();
  // O RETRATO DE ANTES: sem ele, a conferência de baixo passaria num telefone
  // em que o grupo estava na tela desde o começo.
  ok("o grupo do fundo NÃO está entre as conversas carregadas",
     carregadas.length > 0 && !carregadas.some((n) => n.includes(GRUPO_FUNDO)), `${carregadas.length} carregadas`);
  const caixa = page.locator('input[placeholder*="Buscar por nome"]').first();
  if (await caixa.count()) {
    await caixa.fill("MUTIRÃO INSS");
    await page.waitForTimeout(2500);
  }
  const achadas = await nomesNaLista();
  ok("procurando pelo nome, ele aparece", achadas.some((n) => n.includes(GRUPO_FUNDO)), JSON.stringify(achadas));
}

console.log(`\nerros de página: ${erros.length}`);
erros.slice(0, 4).forEach((e) => console.log("   • " + e.slice(0, 160)));
ok("nenhum erro de JavaScript no caminho todo", erros.length === 0);

await ctx.close();
await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
