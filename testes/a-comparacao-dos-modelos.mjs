// ============================================================
//  A COMPARAÇÃO DOS MODELOS (09/12)
//
//  Pedido do Rodrigo: "Pode montar a comparação dos modelos." A ponte guarda,
//  para cada resposta do Quazar a quem espera, a do modelo de sempre e a do
//  modelo comparado (script 089). Esta tela mostra as duas sem dizer qual é
//  qual, e quem administra escolhe a melhor.
//
//    1. O ⋮ oferece a tela a quem administra, e a guia abre.
//    2. As duas respostas, na ordem sorteada, sem o nome do modelo; escolher
//       revela os modelos, conta no placar e grava a escolha.
//    3. O banco sem o 089, a leitura que falha e a lista vazia.
//    4. Quem não administra: nem o item, nem a guia.
// ============================================================
import { abrirNavegador, abrirATela, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const CENAS = (process.env.CENAS || "").split(",").map((s) => s.trim()).filter(Boolean);
const vale = (c) => !CENAS.length || CENAS.includes(c);
const TODAS = ["1", "2", "3", "4"];

const nav = await abrirNavegador();
const AGORA = Date.now();
const linha = (id, ordem, minutos, extra = {}) => ({
  id, conversa_id: null, rota: "responde", criada_em: new Date(AGORA - minutos * 60e3).toISOString(),
  modelo_a: "claude-sonnet-5-5", texto_a: `RESPOSTA-SONNET-${id}`, responder_a: true, resolveu_a: false, motivo_a: null, custo_a: 0.03,
  modelo_b: "claude-haiku-5-5", texto_b: `RESPOSTA-HAIKU-${id}`, responder_b: true, resolveu_b: true, motivo_b: null, custo_b: 0.0015,
  ordem, escolha: null, comentario: null, escolhida_por: null, escolhida_em: null, ...extra,
});
const SEMENTE = () => ({ zorvin_quazar_comparacao: [
  linha("c1", "ab", 5),
  linha("c2", "ba", 10),
  linha("c3", "ab", 15, { responder_b: false, texto_b: null, motivo_b: "O cliente só agradeceu." }),
] });

async function abrir({ admin = true, semente = SEMENTE(), sem = false, quebrar = false, menu = false } = {}) {
  const ctx = await nav.newContext({ viewport: { width: 1300, height: 900 } });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript((d) => {
    globalThis.__SEMENTE = d.semente;
    globalThis.__SOU_ADMIN = d.admin;
    globalThis.__SEM_COMPARACAO = d.sem;
    if (d.quebrar) globalThis.__QUEBRAR = ["zorvin_quazar_comparacao"];
  }, { semente, admin, sem, quebrar });
  if (menu) { await page.goto(ENDERECO); await page.waitForSelector("[data-conversa-nome]", { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(900); }
  else { await abrirATela(page, "comparacao", { prazo: 12000 }); await page.waitForTimeout(500); }
  return { ctx, page, estouros };
}

if (vale("1")) {
  console.log("\n1. O ⋮ oferece a tela a quem administra");
  const { ctx, page } = await abrir({ menu: true });
  await page.getByRole("button", { name: "Menu" }).first().click().catch(() => {});
  await page.waitForTimeout(400);
  const href = await page.locator("[data-abrir-comparacao]").getAttribute("href").catch(() => null);
  ok("o item está no ⋮", !!href, String(href));
  ok("e abre a guia da comparação", /tela=comparacao/.test(href || ""), String(href));
  ok("numa guia nova", (await page.locator("[data-abrir-comparacao]").getAttribute("target").catch(() => null)) === "_blank");
  await ctx.close();
}

if (vale("2")) {
  console.log("\n2. As duas respostas, sem dizer qual é qual");
  const { ctx, page, estouros } = await abrir();
  ok("a tela abre", (await page.locator('[data-tela="comparacao"]').count()) === 1);
  const c1 = page.locator('[data-comparacao="c1"]');
  const c2 = page.locator('[data-comparacao="c2"]');
  const txt1 = (await c1.innerText().catch(() => "")) || "";
  ok("a resposta de cada modelo aparece", /RESPOSTA-SONNET-c1/.test(txt1) && /RESPOSTA-HAIKU-c1/.test(txt1), txt1.slice(0, 200));
  ok("e nenhum nome de modelo antes de escolher", !/Sonnet|Haiku/.test(txt1), txt1.slice(0, 300));
  const r1c2 = await c2.locator('[data-resposta-da-comparacao="1"]').innerText().catch(() => "");
  ok("a ordem sorteada vale: em 'ba' a Resposta 1 é a do modelo comparado", /RESPOSTA-HAIKU-c2/.test(r1c2), r1c2);
  const c3 = await page.locator('[data-comparacao="c3"]').innerText().catch(() => "");
  ok("o que não responderia diz o porquê", /Não responderia: O cliente só agradeceu/.test(c3), c3.slice(0, 300));
  // Escolher a Resposta 1 de c2 (o Haiku).
  await c2.locator('[data-escolher="1"]').click();
  await page.waitForTimeout(500);
  const depois = await c2.innerText().catch(() => "");
  ok("escolhida, a tela revela os modelos", /Haiku/.test(depois) && /Sonnet/.test(depois), depois.slice(0, 300));
  ok("e marca a escolhida", (await c2.getAttribute("data-escolha")) === "b");
  const banco = await page.evaluate(() => (globalThis.__TABELAS.zorvin_quazar_comparacao || []).find((l) => l.id === "c2"));
  ok("a escolha vai ao banco (b, o lado do Haiku)", banco && banco.escolha === "b", JSON.stringify(banco && banco.escolha));
  const haiku = await page.locator('[data-placar-modelo="Haiku"] [data-vitorias]').innerText().catch(() => "");
  ok("o placar conta a vitória do Haiku", haiku.trim() === "1", haiku);
  const custo = await page.locator('[data-placar-modelo="Sonnet"] [data-custo]').innerText().catch(() => "");
  ok("e o custo do Sonnet nas três respostas", /0,0900/.test(custo), custo);
  // Clicar de novo desfaz.
  await c2.locator('[data-escolher="1"]').click();
  await page.waitForTimeout(400);
  ok("clicar de novo desfaz a escolha", (await c2.getAttribute("data-escolha")) === "");
  // "Falta escolher".
  await c1.locator('[data-escolher="iguais"]').click();
  await page.waitForTimeout(400);
  await page.locator('[data-filtro-comparacao="falta"]').click();
  await page.waitForTimeout(200);
  ok("'Falta escolher' tira as já escolhidas", (await page.locator('[data-comparacao="c1"]').count()) === 0
     && (await page.locator('[data-comparacao="c2"]').count()) === 1);
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

if (vale("3")) {
  console.log("\n3. Sem o 089, a falha e a lista vazia");
  { const { ctx, page } = await abrir({ sem: true });
    ok("sem a tabela, a tela diz qual atualização falta", /script 089/.test(await page.locator("[data-comparacao-sem-tabela]").innerText().catch(() => "")));
    await ctx.close(); }
  { const { ctx, page } = await abrir({ quebrar: true });
    const f = await page.locator("[data-falha-da-comparacao]").innerText().catch(() => "");
    ok("a leitura que falha é dita, com o código", /Não consegui ler/.test(f) && /\(/.test(f), f);
    ok("e não vira 'nenhuma resposta'", (await page.locator("[data-comparacao-vazia]").count()) === 0);
    await ctx.close(); }
  { const { ctx, page } = await abrir({ semente: { zorvin_quazar_comparacao: [] } });
    ok("a lista vazia é dita", (await page.locator("[data-comparacao-vazia]").count()) === 1);
    await ctx.close(); }
}

if (vale("4")) {
  console.log("\n4. Quem não administra");
  const { ctx, page } = await abrir({ admin: false });
  ok("a guia diz que é só para quem administra", (await page.locator('[data-tela="comparacao"]').count()) === 0
     && /só para quem administra/.test(await page.locator("[data-tela-da-guia]").innerText().catch(() => "")));
  await ctx.close();
}

for (const c of CENAS) if (!TODAS.includes(c)) { falhas++; feitas++; console.log(`  FALHA a cena ${c} pedida não existe`); }
await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
