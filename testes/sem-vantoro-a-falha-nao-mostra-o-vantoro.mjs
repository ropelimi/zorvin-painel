// SEM VANTORO NA MONTAGEM, A PONTE QUE FALHA NÃO MOSTRA O VANTORO (29/12).
//
// Pedido do Rodrigo, com a foto da UNG: a ponte não respondia, e a coluna dizia
// "Ficha no Vantoro" num cliente que nunca teve Vantoro. Roda no servidor
// próprio com `VITE_VANTORO=desligado` (ver `SEM_VANTORO` em `rodar.mjs`). O
// outro lado (o escritório, onde a falha MOSTRA) está em `esconder-o-vantoro`.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();

async function abrir(status) {
  const ctx = await nav.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript(() => { globalThis.__PERGUNTAR_DE_NOVO_EM = 400; });
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const caminho = new URL(rota.request().url()).pathname.replace("/ponte-de-mentira", "");
    if (caminho === "/vantoro/status") {
      if (status === "fora") return rota.abort("connectionrefused");
      if (status === "500") return rota.fulfill({ status: 500, body: "erro" });
      return rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(status) });
    }
    if (caminho === "/captacao/ficha") return rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, aluno: null }) });
    return rota.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 20000 });
  await page.locator("[data-conversa-nome]").first().click();
  await page.waitForSelector("[data-topo-conversa]");
  await page.waitForTimeout(2500);
  return { ctx, page, estouros };
}

const temVantoroNaTela = async (page) => /vantoro/i.test(await page.evaluate(() => document.body.innerText));

for (const [nome, status] of [["a ponte fora do ar", "fora"], ["a ponte respondendo 500", "500"],
                              ["a ponte dizendo que tem Vantoro", { ok: true, configurado: true, captacao: false }]]) {
  console.log(`\n${nome}`);
  const { ctx, page, estouros } = await abrir(status);
  ok("nenhum 'Vantoro' na tela", !(await temVantoroNaTela(page)));
  ok("nem a ficha do Vantoro", (await page.locator("[data-abrir-ficha]").count()) === 0
     || (await page.locator("[data-ficha-do-contato]").count()) > 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nO contraste: com o sistema de alunos, a Ficha do contato");
{
  const { ctx, page, estouros } = await abrir({ ok: true, configurado: false, captacao: true });
  ok("o botão da ficha está na barra", (await page.locator("[data-abrir-ficha]").count()) === 1);
  if (!(await page.locator("[data-ficha-do-contato]").count())) await page.locator("[data-abrir-ficha]").click().catch(() => {});
  await page.waitForSelector("[data-ficha-do-contato]", { timeout: 8000 }).catch(() => {});
  ok("a coluna é a Ficha do contato", (await page.locator("[data-ficha-do-contato]").count()) === 1);
  ok("e não diz Vantoro", !(await temVantoroNaTela(page)));
  // A UNG É ESTA INSTALAÇÃO: sem Vantoro, e com o telefone. Quem o tira é outra
  // variável (`VITE_LIGACOES`, 30/12, prova `sem-ligacoes-na-montagem`).
  ok("e o telefone de ligar continua", (await page.locator("[data-ligar-na-conversa]").count()) === 1);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
process.exit(falhas ? 1 : 0);
