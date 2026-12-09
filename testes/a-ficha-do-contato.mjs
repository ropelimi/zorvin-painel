// A FICHA DO CONTATO E O ZORVIN PADRÃO SEM VANTORO (09/12).
//
// Pedido do Rodrigo: "Onde houver a palavra Vantoro, precisa remover para a UNG
// e os próximos clientes, no nosso 'Zorvin Padrão'. E para UNG, o que seria a
// 'Ficha no Vantoro', crie uma 'Ficha do contato' que são os dados dos
// contatos mesmo, puxando da integração com o sistema da UNG."
//
// A ponte diz `configurado: false` (sem Vantoro) e `captacao: true` (com o
// sistema de alunos). A ficha pergunta `GET /captacao/ficha?conversa_id=…`.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const ALUNO = {
  id: "al-1", nome: "ALUNA DE EXEMPLO", zap: "5511988887777",
  cursos: ["Enfermagem", "Nutrição"], turno: "Noite", nota: 8.5,
  bolsa: { percentual: 40, curso: "Enfermagem", mensalidadeCheia: 1000, mensalidade: 600, matricula: 99 },
  mensagem: "Parabéns! Você ganhou 40% de bolsa.",
  envio: { situacao: "enviada", enviadaEm: new Date(Date.now() - 3600e3).toISOString() },
  ung: { codigo: 1, texto: "Mandou mensagem e a UNG não respondeu" },
};

const nav = await abrirNavegador();

async function abrir({ vantoro, captacao, ficha, largura = 1600 }) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: 900 } });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  const pedidos = [];
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const url = new URL(rota.request().url());
    const caminho = url.pathname.replace("/ponte-de-mentira", "");
    pedidos.push(caminho + url.search);
    const json = (c) => rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(c) });
    if (caminho === "/vantoro/status") return json({ ok: true, configurado: vantoro, captacao });
    if (caminho === "/captacao/ficha") {
      if (ficha === "falha") return rota.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ ok: false, erro: "O sistema da UNG não respondeu." }) });
      return json({ ok: true, ...ficha });
    }
    return json({});
  });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(900);
  await page.locator("[data-conversa-nome]").first().click();
  await page.waitForSelector("[data-topo-conversa]");
  await page.waitForTimeout(400);
  return { ctx, page, pedidos, estouros };
}

const textoVisivel = (page) => page.evaluate(() => document.body.innerText);

console.log("\nSem Vantoro e com o sistema de alunos: a Ficha do contato");
{
  const { ctx, page, pedidos, estouros } = await abrir({ vantoro: false, captacao: true, ficha: { aluno: ALUNO, de: "sistema" } });
  ok("o botão da ficha está na barra", await page.locator("[data-abrir-ficha]").count() === 1);
  if (!(await page.locator("[data-ficha-do-contato]").count())) await page.locator("[data-abrir-ficha]").click().catch(() => {});
  await page.waitForSelector("[data-ficha-do-contato-estado='aluno']", { timeout: 8000 }).catch(() => {});
  ok("a coluna é a Ficha do contato, e não a do Vantoro",
     await page.locator("[data-ficha-do-contato]").count() === 1);
  ok("pergunta à ponte pela conversa aberta",
     pedidos.some((p) => p.startsWith("/captacao/ficha?conversa_id=")), pedidos.join(" "));
  const campo = async (m) => (await page.locator(`[data-campo-da-ficha='${m}']`).innerText().catch(() => "")).replace(/\s+/g, " ");
  ok("diz o nome", (await campo("nome")).includes("ALUNA DE EXEMPLO"));
  ok("os cursos", (await campo("cursos")).includes("Enfermagem · Nutrição"));
  ok("a bolsa, com os valores", /40%.*Enfermagem/.test(await campo("bolsa")) && (await campo("bolsa")).includes("600"));
  ok("e o status na UNG", (await campo("ung")).includes("não respondeu"));
  const texto = await textoVisivel(page);
  ok("nenhum 'Vantoro' na tela", !/vantoro/i.test(texto), (texto.match(/.{0,40}vantoro.{0,40}/i) || [""])[0]);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nO menu ⋮ do celular diz 'Ficha do contato'");
{
  const { ctx, page } = await abrir({ vantoro: false, captacao: true, ficha: { aluno: ALUNO }, largura: 390 });
  await page.getByRole("button", { name: "Mais opções desta conversa" }).click().catch(() => {});
  await page.waitForTimeout(300);
  const item = page.locator("[data-menu-ficha]");
  ok("o item existe", await item.count() === 1);
  ok("e diz 'Ficha do contato'", (await item.innerText().catch(() => "")).includes("Ficha do contato"));
  await ctx.close();
}

console.log("\nO contato que não é aluno, e a falha");
{
  const { ctx, page } = await abrir({ vantoro: false, captacao: true, ficha: { aluno: null } });
  if (!(await page.locator("[data-ficha-do-contato]").count())) await page.locator("[data-abrir-ficha]").click().catch(() => {});
  await page.waitForTimeout(800);
  ok("diz que não achou", await page.locator("[data-ficha-do-contato-estado='vazia']").count() === 1);
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ vantoro: false, captacao: true, ficha: "falha" });
  if (!(await page.locator("[data-ficha-do-contato]").count())) await page.locator("[data-abrir-ficha]").click().catch(() => {});
  await page.waitForTimeout(800);
  ok("a falha é dita, e não vira 'não achei'", await page.locator("[data-ficha-do-contato-estado='falhou']").count() === 1);
  await ctx.close();
}

console.log("\nSem Vantoro e sem sistema de alunos: nenhuma ficha");
{
  const { ctx, page, pedidos } = await abrir({ vantoro: false, captacao: false, ficha: { aluno: ALUNO } });
  ok("sem o botão da ficha", await page.locator("[data-abrir-ficha]").count() === 0);
  ok("e sem perguntar pela ficha", !pedidos.some((p) => p.startsWith("/captacao/ficha")));
  await ctx.close();
}

console.log("\nCom Vantoro: a ficha é a do Vantoro, como sempre");
{
  const { ctx, page } = await abrir({ vantoro: true, captacao: true, ficha: { aluno: ALUNO } });
  ok("o botão está lá", await page.locator("[data-abrir-ficha]").count() === 1);
  ok("e a coluna não é a Ficha do contato", await page.locator("[data-ficha-do-contato]").count() === 0);
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências`);
process.exit(falhas ? 1 : 0);
