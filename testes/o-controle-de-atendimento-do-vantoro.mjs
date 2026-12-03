// O ÍCONE DO CONTROLE DE ATENDIMENTO DO VANTORO SAIU DA BARRA (01/12).
//
// Ele entrou em 23/10, a pedido do Rodrigo: um link na barra lateral para a
// tela "Controle de atendimento" do Vantoro. Em 01/12, com a foto da barra:
// "Remova esse ícone, quase não utilizamos."
//
// Esta prova foi INVERTIDA, e não apagada: escrita ao contrário, é ela que
// impede o ícone de voltar numa limpeza futura. Ela confere que:
//
//   1. com Vantoro, o ícone não está na barra, e nada na tela leva ao
//      Controle de atendimento;
//   2. nem quando a pergunta à ponte falha (o estado em que ele aparecia);
//   3. nem no celular;
//   4. o resto da barra continua (as Mídias, a ampulheta; o sino das Tarefas
//      saiu em 02/12);
//   5. e a ficha completa do cliente continua saindo do endereço do Vantoro
//      (`enderecoNoVantoro`, que o ícone também usava).
//
// O Vantoro de verdade não é tocado: a rede para ele é respondida aqui.

import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const TELA_PEDIDA = "https://app.vantoro.com.br/cadastro/atendimento/";
const CLIENTE = { id: "v-100", nome: "ANDREIA CRISTINA MARTINS", cpf: "111.111.111-11",
                  telefone: "5567992183107", telefone2: "", ocupacao: "Costureira",
                  observacoes: "", documentos: 0, processos: [], ordem_servico: null };

const nav = await abrirNavegador();

/** Abre o painel com a ponte respondendo sobre o Vantoro do jeito pedido.
 *
 *  `status`: "tem", "nao-tem", "quebrada" (500), "sem-rede" (a chamada nem
 *  completa) ou "demora" (responde "tem" depois de `demoraMs`). */
async function abrirPainel(status, { largura = 1500, altura = 900, demoraMs = 0 } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura } });
  // O VANTORO DE MENTIRA: a aba nova cai aqui, e não na internet.
  await ctx.route("https://app.vantoro.com.br/**", (rota) => rota.fulfill({
    status: 200, contentType: "text/html; charset=utf-8",
    body: "<!doctype html><title>Vantoro</title><p>Controle de atendimento (de mentira)</p>" }));
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const url = new URL(rota.request().url());
    const caminho = url.pathname.replace("/ponte-de-mentira", "");
    if (caminho === "/vantoro/status") {
      if (status === "quebrada") return rota.fulfill({ status: 500, body: "erro" });
      if (status === "sem-rede") return rota.abort("failed");
      if (status === "demora") await new Promise((r) => setTimeout(r, demoraMs));
      return rota.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify({ ok: true, configurado: status !== "nao-tem" }) });
    }
    if (caminho === "/vantoro/cliente" && rota.request().method() === "GET") {
      return rota.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify({ clientes: [CLIENTE], opcoes: {} }) });
    }
    return rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
  });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  return { ctx, page, estouros };
}

const icone = (page) => page.locator("[data-controle-de-atendimento]");
// A BARRA DESENHOU? O ícone das mídias mora ao lado, e existe com e sem
// Vantoro. Sem esta conferência, "o ícone não está lá" passaria numa tela que
// nem chegou a desenhar a barra.
const barraDesenhou = async (page) => (await page.locator('[title="Mídias, documentos e links"]').count()) === 1;

// ------------------------------------------------------------------
const nadaLevaAoControle = (page) => page.evaluate(() =>
  ![...document.querySelectorAll("a[href]")].some((a) => a.getAttribute("href").includes("/cadastro/atendimento")));

for (const [titulo, status, larg, alt] of [
  ["Com Vantoro, no computador", "tem", 1500, 900],
  ["A ponte respondendo 500", "quebrada", 1500, 900],
  ["A ponte sem rede", "sem-rede", 1500, 900],
  ["Com Vantoro, no celular", "tem", 390, 844],
]) {
  console.log(`\n${titulo}: o ícone não está na barra`);
  const { ctx, page, estouros } = await abrirPainel(status, { largura: larg, altura: alt });
  await page.waitForTimeout(900);
  ok("a barra lateral desenhou", await barraDesenhou(page));
  ok("o ícone do Controle de atendimento não está nela", await icone(page).count() === 0);
  ok("e nenhum link leva ao Controle de atendimento", await nadaLevaAoControle(page));
  // O SINO DAS TAREFAS SAIU EM 02/12, a pedido do Rodrigo (as tarefas moram no
  // Vantoro): quem confere que o resto da barra continua é a ampulheta.
  ok("a ampulheta (Esperando resposta) continua na barra", await page.locator("[data-abrir-esperando]").count() === 1);
  ok("e o sino das Tarefas não voltou", await page.locator("[data-abrir-tarefas]").count() === 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ------------------------------------------------------------------
console.log("\nA ficha completa sai do mesmo endereço do Vantoro");
{
  const { ctx, page } = await abrirPainel("tem");
  await page.waitForTimeout(900);
  const linha = page.locator('[data-conversa-nome*="Deus"]');
  const achou = await linha.count() > 0;
  ok("a conversa da cliente está na lista", achou);
  if (achou) {
    await linha.first().click();
    await page.waitForSelector("[data-ficha-completa]", { timeout: 8000 }).catch(() => {});
  }
  const link = await page.locator("[data-ficha-completa]").getAttribute("href").catch(() => null);
  ok("o link da ficha completa aponta para o cadastro dela no Vantoro",
     link === "https://app.vantoro.com.br/cadastro/clientes/v-100/", String(link));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
