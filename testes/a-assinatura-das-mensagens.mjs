// A ASSINATURA SE ESCOLHE NA TELA (30/12, script 100 da ponte).
//
// O nome de quem escreveu, na primeira linha da mensagem. Era fixo nos grupos,
// em qualquer cliente. Aqui se confere a tela: as quatro escolhas, a do
// departamento, o que vai ao banco, e que ela some onde o banco não tem o 100.
// O que sai no WhatsApp é da ponte (seção 184 da prova de lá).
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const RETRATOS = process.env.ZORVIN_RETRATOS || "";
const nav = await abrirNavegador();
const PALAVRAS = { singular: "telefone", plural: "telefones", genero: "m" };
const UM_SO = [{ id: 1, nome: "Ropelimi", slug: "ropelimi", cor: "#0f8a6a", ordem: 1, ativo: true }];

/** Abre "Departamentos e acessos". Todas as bandeiras em toda abertura. */
async function abrir({ palavras = { ...PALAVRAS, assinatura: "nenhuma" }, departamentos = null, recusar = false, largura = 1200 } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: 900 } });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript(([p, d, r]) => {
    globalThis.__PALAVRAS = p;
    globalThis.__SOU_ADMIN = true;
    globalThis.__SO_ESTES_DEPARTAMENTOS = d || undefined;
    globalThis.__ESCRITA_SEM_EFEITO = r ? ["zorvin_palavras", "departamentos"] : [];
  }, [palavras, departamentos, recusar]);
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Departamentos e acessos" }).click();
  await page.waitForTimeout(800);
  return { ctx, page, estouros };
}
const marcada = (page) => page.locator("[data-assinatura-escolha][aria-checked=true]").allInnerTexts();
const previa = (page) => page.locator("[data-assinatura-previa]").innerText();
async function retrato(page, nome) {
  if (!RETRATOS) return;
  await page.locator("[data-assinatura]").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${RETRATOS}/${nome}.jpg`, type: "jpeg", quality: 82 });
}

console.log("\nO cliente novo, com um departamento só");
{
  const { ctx, page, estouros } = await abrir({ departamentos: UM_SO });
  ok("a seção aparece, desligada", (await marcada(page)).join() === "Desligada", (await marcada(page)).join());
  ok("com as quatro escolhas", (await page.locator("[data-assinatura-escolha]").allInnerTexts()).join("|")
     === "Desligada|Só em grupos|Só nas conversas|Grupos e conversas");
  ok("a prévia não mostra o nome", !/Ana Lima/.test(await previa(page)), await previa(page));
  ok("e não pergunta de novo pelo único departamento", await page.locator("[data-assinatura-departamentos]").count() === 0);
  await retrato(page, "1-desligada");
  await page.locator("[data-assinatura-escolha=grupos]").click();
  await page.waitForTimeout(600);
  ok("tocar em “Só em grupos” grava e marca", (await marcada(page)).join() === "Só em grupos"
     && await page.locator("[data-assinatura]").getAttribute("data-assinatura") === "grupos");
  ok("a prévia passa a mostrar o nome", /Ana Lima:/.test(await previa(page)), await previa(page));
  ok("e a tela diz que salvou, e em quanto tempo vale",
     /Salvo\..*10 segundos/s.test(await page.locator("[data-assinatura-estado]").innerText()));
  await retrato(page, "2-so-em-grupos");
  await page.getByRole("button", { name: "Atendentes" }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Departamentos e telefones" }).click();
  await page.waitForTimeout(600);
  ok("fechar e voltar traz o que ficou no banco", (await marcada(page)).join() === "Só em grupos", (await marcada(page)).join());
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nVários departamentos: o do escritório, com um diferente");
{
  const { ctx, page } = await abrir({ palavras: { ...PALAVRAS, assinatura: "grupos" }, departamentos: [
    { id: 1, nome: "Interno", slug: "interno", ordem: 1, ativo: true, assinatura: null },
    { id: 5, nome: "Acordos", slug: "acordos", ordem: 2, ativo: true, assinatura: "todas" }] });
  const valor = (id) => page.locator(`[data-assinatura-departamento="${id}"]`).inputValue();
  ok("o Acordos mostra a escolha dele, e o Interno segue a de cima", await valor(5) === "todas" && await valor(1) === "", `${await valor(5)} / ${await valor(1)}`);
  await retrato(page, "3-varios-departamentos");
  await page.locator('[data-assinatura-departamento="1"]').selectOption("nenhuma");
  await page.waitForTimeout(600);
  ok("trocar um departamento grava só nele", await valor(1) === "nenhuma" && await valor(5) === "todas" && (await marcada(page)).join() === "Só em grupos");
  await page.locator('[data-assinatura-departamento="1"]').selectOption("");
  await page.waitForTimeout(600);
  ok("e “Igual ao de cima” volta a seguir a geral", await valor(1) === "", await valor(1));
  await ctx.close();
}

console.log("\nA gravação que o banco esconde não passa por sucesso");
{
  const { ctx, page } = await abrir({ departamentos: UM_SO, recusar: true });
  await page.locator("[data-assinatura-escolha=todas]").click();
  await page.waitForTimeout(700);
  ok("a tela diz que não salvou", /Não salvou/.test(await page.locator("[role=alert]").innerText()));
  ok("e continua marcando o que está no banco", (await marcada(page)).join() === "Desligada"
     && !/Salvo/.test(await page.locator("[data-assinatura-estado]").innerText()), (await marcada(page)).join());
  await ctx.close();
}

console.log("\nSem o 100 no banco, a seção não aparece; no celular, ela cabe");
{
  const { ctx, page } = await abrir({ palavras: PALAVRAS });
  ok("as palavras da casa estão lá", await page.locator("[data-palavras-da-casa]").count() === 1);
  ok("e a assinatura não", await page.locator("[data-assinatura]").count() === 0);
  await ctx.close();
  const c = await abrir({ palavras: { ...PALAVRAS, assinatura: "todas" }, departamentos: UM_SO, largura: 1200 });
  await c.page.setViewportSize({ width: 360, height: 780 });
  await c.page.waitForTimeout(400);
  const sobra = await c.page.locator("[data-assinatura]").evaluate((el) => el.scrollWidth - el.clientWidth);
  ok("a 360 de largura nada sai para o lado", sobra <= 0, String(sobra));
  await retrato(c.page, "4-celular");
  await c.ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
