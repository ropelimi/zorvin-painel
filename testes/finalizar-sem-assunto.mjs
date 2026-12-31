// FINALIZAR SEM ASSUNTO, SÓ ONDE O BANCO DISPENSA (31/12, script 101 da ponte).
//
// Na Ropelimi, "Finalizar" e "Reabrir" são um clique, sem janela. O que se
// guarda aqui:
//   1. com a chave desligada: finaliza e reabre no clique, com o registro sem
//      assunto; o clique duplo não desfaz o que fez; a recusa do banco é dita;
//   2. o que sobra da lista de assuntos some (configuração, relatório) e o
//      histórico diz "finalizou";
//   3. com a chave ligada, sem a coluna ou sem conseguir ler: a janela de sempre
//      (a Canaverde e a UNG).
import { abrirATela, abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const RETRATOS = process.env.ZORVIN_RETRATOS || "";
const nav = await abrirNavegador();
const AGORA = Date.now();
const H = (n) => new Date(AGORA - n * 3600e3).toISOString();
const PALAVRAS = { singular: "telefone", plural: "telefones", genero: "m" };
const NOME = "CLIENTE DO CLIQUE";
const PROTOCOLO = "2026-000911";

async function telefoneQueAbre() {
  const ctx = await nav.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(1200);
  const id = await page.evaluate(() => {
    const cid = document.querySelector("[data-conversa-id]")?.getAttribute("data-conversa-id");
    return ((globalThis.__TABELAS.conversas || []).find((x) => String(x.id) === String(cid)) || {}).advogado_id || null;
  });
  await ctx.close();
  return id;
}
const ADV = await telefoneQueAbre();
ok("aprendi qual telefone o painel abre", Boolean(ADV));

const CT = { id: "ct-clique", numero: "5511970002911", nome: NOME, vantoro_nome: null, nome_zorvin: null, vantoro_cliente_id: null, foto_url: null };
const semente = () => ({
  contatos: [CT],
  conversas: [{ id: "cv-clique", advogado_id: ADV, contato_id: CT.id, nao_lidas: 0, arquivada: false, fixada: false, favorita: false,
    frente: null, vantoro_nome: null, digitando_ate: null, tratada_em: null, situacao: "aberto", protocolo: PROTOCOLO,
    esperando_desde: H(3), ultima_atividade: H(3), ultima_mensagem: "e o site?",
    contato: { id: CT.id, nome: CT.nome, numero: CT.numero, foto_url: null } }],
  mensagens: [
    { id: "cl1", conversa_id: "cv-clique", origem: "contato", tipo: "texto", texto: "Bom dia", criado_em: H(5), id_uazapi: "CL1" },
    { id: "cl2", conversa_id: "cv-clique", origem: "advogado", tipo: "texto", texto: "Bom dia! Já vejo.", criado_em: H(4), id_uazapi: "CL2",
      enviado_por: "Rodrigo Sousa", enviado_por_id: "u1" },
    { id: "cl3", conversa_id: "cv-clique", origem: "contato", tipo: "texto", texto: "e o site?", criado_em: H(3), id_uazapi: "CL3" }],
  zorvin_atendimentos: [{ id: "at-clique", protocolo: PROTOCOLO, conversa_id: "cv-clique", aberto_em: H(5), origem: "cliente",
    aberto_por: null, primeira_resposta_em: H(4), finalizado_em: null, finalizado_por: null }],
});

/** Todas as bandeiras em toda abertura. */
async function abrir({ palavras = { ...PALAVRAS, finalizar_pede_assunto: false }, erro = {}, semEfeito = [], atraso = {}, rapido = false,
                       largura = 1600, altura = 900 } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura } });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript((d) => {
    globalThis.__PALAVRAS = d.palavras; globalThis.__SOU_ADMIN = true; globalThis.__SEMENTE = d.semente;
    globalThis.__ERRO_NA_GRAVACAO = d.erro; globalThis.__ESCRITA_SEM_EFEITO = d.semEfeito; globalThis.__ATRASO_POR_TABELA = d.atraso;
    if (d.rapido) globalThis.__ATRASO_UNIFORME = 20;
  }, { palavras, erro, semEfeito, atraso, rapido, semente: semente() });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.locator(`[data-conversa-nome="${NOME}"]`).first().click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return { ctx, page, estouros };
}
const banco = (page) => page.evaluate(() => {
  const T = globalThis.__TABELAS; const c = T.conversas.find((x) => x.id === "cv-clique") || {};
  return { situacao: c.situacao, protocolo: c.protocolo, espera: c.esperando_desde || null,
    registros: (T.zorvin_tratamentos || []).filter((t) => t.conversa_id === "cv-clique").map((t) => ({ assunto: t.assunto_id ?? null, desfeito: Boolean(t.desfeito_em) })) };
});
const janelas = (page) => page.locator("[data-ja-tratei-janela], [data-reabrir-janela]").count();
const diz = (page, re) => page.evaluate(() => document.body.innerText).then((t) => re.test(t));
const retrato = (page, nome) => (RETRATOS ? page.screenshot({ path: `${RETRATOS}/${nome}.jpg`, type: "jpeg", quality: 82 }) : null);
const FINALIZAR = '[data-ja-tratei="tratar"]', REABRIR = '[data-ja-tratei="reabrir"]';

console.log("\nCom a chave desligada, finalizar e reabrir são um clique");
{
  const { ctx, page, estouros } = await abrir();
  await retrato(page, "1-antes");
  await page.locator(FINALIZAR).first().click();
  await page.waitForSelector(REABRIR, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  let b = await banco(page);
  ok("um clique finaliza, sem janela", b.situacao === "finalizado" && await janelas(page) === 0, JSON.stringify(b));
  ok("com um registro, sem assunto, e fora da fila de espera", b.registros.length === 1 && b.registros[0].assunto === null && !b.espera, JSON.stringify(b));
  ok("o aviso diz que finalizou, com o protocolo", await diz(page, new RegExp(`Finalizada — protocolo ${PROTOCOLO}`)));
  ok("e o botão virou “Reabrir”", await page.locator(REABRIR).count() > 0 && await page.locator(FINALIZAR).count() === 0);
  await retrato(page, "2-finalizada");
  await page.locator(REABRIR).first().click();
  await page.waitForSelector(FINALIZAR, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  b = await banco(page);
  ok("um clique reabre, sem janela, com protocolo novo", b.situacao === "aberto" && b.protocolo !== PROTOCOLO && await janelas(page) === 0, JSON.stringify(b));
  ok("e a finalização de antes continua registrada", b.registros.length === 1 && !b.registros[0].desfeito, JSON.stringify(b));
  ok("o aviso diz que reabriu", await diz(page, /Reaberta, com o protocolo/));
  await retrato(page, "3-reaberta");

  // O HISTÓRICO e O RELATÓRIO, com o que acabou de ser gravado.
  const veio = await abrirATela(page, "painel", { levar: ["zorvin_tratamentos", "conversas", "zorvin_atendimentos"] });
  await page.waitForSelector("[data-relatorio-por-pessoa]", { timeout: 20000 }).catch(() => {});
  ok("o relatório conta a finalização sem assunto", veio && await page.locator("[data-relatorio-por-pessoa] [data-tratamentos]").count() > 0);
  ok("e não mostra um “Por assunto” vazio", await page.locator("[data-relatorio-por-assunto]").count() === 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nO clique duplo não desfaz o que acabou de fazer");
{
  // O BANCO RÁPIDO: o "Reabrir" já está no lugar quando o segundo clique chega.
  const { ctx, page } = await abrir({ rapido: true });
  const caixa = await page.locator(FINALIZAR).first().boundingBox();
  const [x, y] = [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2];
  const comecou = Date.now();
  await page.mouse.click(x, y);
  await page.waitForSelector(REABRIR, { timeout: 5000 }).catch(() => {});
  const passou = Date.now() - comecou;
  await page.mouse.click(x, y);
  ok("(o segundo clique caiu no “Reabrir”, dentro do tempo de um clique duplo)", passou < 650, `${passou} ms`);
  await page.waitForTimeout(1800);
  const b = await banco(page);
  ok("continua finalizada, com um registro só", b.situacao === "finalizado" && b.registros.length === 1, JSON.stringify(b));
  await ctx.close();
  const d = await abrir({ atraso: { zorvin_tratamentos: 700 } });
  await d.page.locator(FINALIZAR).first().click();
  await d.page.waitForTimeout(150);
  await d.page.locator(FINALIZAR).first().click({ timeout: 1000 }).catch(() => {});
  await d.page.waitForTimeout(2500);
  const e = await banco(d.page);
  ok("e com o banco devagar, o segundo clique não grava outro", e.situacao === "finalizado" && e.registros.length === 1, JSON.stringify(e));
  await d.ctx.close();
}

console.log("\nA recusa do banco é dita, mesmo sem janela");
{
  let t = await abrir({ erro: { zorvin_tratamentos: { code: "42501", message: "não pode" } } });
  await t.page.locator(FINALIZAR).first().click();
  await t.page.waitForTimeout(900);
  ok("finalizar recusado com erro", await diz(t.page, /Não consegui finalizar\. A conversa continua onde estava/) && await janelas(t.page) === 0);
  await t.ctx.close();
  t = await abrir({ semEfeito: ["conversas"] });
  await t.page.locator(FINALIZAR).first().click();
  await t.page.waitForSelector(REABRIR, { timeout: 5000 }).catch(() => {});
  await t.page.waitForTimeout(500);
  await t.page.locator(REABRIR).first().click({ timeout: 3000 }).catch(() => {});
  await t.page.waitForTimeout(2500);
  ok("reabrir recusado", await diz(t.page, /O banco não deixou reabrir/) && await janelas(t.page) === 0);
  ok("e ela continua finalizada", (await banco(t.page)).situacao === "finalizado");
  await t.ctx.close();
}

console.log("\nNo celular, pelo menu ⋮");
{
  const { ctx, page } = await abrir({ largura: 390, altura: 800 });
  await page.locator('[aria-label="Mais opções desta conversa"]').first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(400);
  const havia = await page.locator(FINALIZAR).count() > 0;
  await page.locator(FINALIZAR).first().click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(900);
  ok("um toque finaliza e o menu fecha", havia && (await banco(page)).situacao === "finalizado" && await janelas(page) === 0
     && await page.locator(REABRIR).count() === 0, JSON.stringify([havia, await banco(page)]));
  await retrato(page, "4-celular");
  await ctx.close();
}

console.log("\nA lista de assuntos sai das configurações só onde não é usada");
for (const [nome, palavras, aparece] of [["desligada", { ...PALAVRAS, finalizar_pede_assunto: false }, 0], ["ligada", { ...PALAVRAS, finalizar_pede_assunto: true }, 1], ["sem o 101", PALAVRAS, 1]]) {
  const { ctx, page } = await abrir({ palavras });
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Departamentos e acessos" }).click();
  await page.waitForTimeout(900);
  ok(`${nome}: ${aparece ? "aparece" : "não aparece"}`, await page.locator("[data-palavras-da-casa]").count() === 1
     && await page.locator("[data-assuntos-do-ja-tratei]").count() === aparece);
  await ctx.close();
}

console.log("\nNos outros clientes, a janela de sempre");
for (const [nome, palavras] of [["com a chave ligada", { ...PALAVRAS, finalizar_pede_assunto: true }], ["sem o 101 no banco", PALAVRAS], ["sem a linha das palavras", null]]) {
  const { ctx, page } = await abrir({ palavras });
  await page.locator(FINALIZAR).first().click();
  await page.waitForTimeout(500);
  const b = await banco(page);
  ok(`${nome}: abre a janela e não finaliza sozinha`, await page.locator('[data-ja-tratei-modo="finalizar"]').count() === 1
     && b.situacao === "aberto" && b.registros.length === 0, JSON.stringify(b));
  ok("…com o botão desligado até marcar um assunto", await page.locator("[data-ja-tratei-confirmar]").isDisabled());
  await page.locator("[data-assunto-do-ja-tratei] input").first().check();
  await page.locator("[data-ja-tratei-confirmar]").click();
  await page.waitForTimeout(1500);
  const f = await banco(page);
  ok("…marcado, finaliza com o assunto", f.situacao === "finalizado" && f.registros.length === 1 && Boolean(f.registros[0].assunto), JSON.stringify(f));
  await page.locator(REABRIR).first().click();
  await page.waitForTimeout(500);
  ok("…e “Reabrir” continua oferecendo os dois sentidos", await page.locator("[data-reabrir-opcao]").count() === 2);
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
