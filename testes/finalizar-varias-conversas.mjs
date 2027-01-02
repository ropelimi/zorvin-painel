// FINALIZAR VÁRIAS CONVERSAS DE UMA VEZ (02/01).
//
// Pedido do Rodrigo: "Aproveita e inclui a opção de finalizar em massa também".
// Onde o banco pede o assunto, ele é escolhido uma vez; onde não pede, a barra
// pergunta. O que mais importa: o cliente que escreveu enquanto alguém escolhia
// NÃO é finalizado, e nenhuma mensagem sai.
//
// Com `ZORVIN_RETRATOS=pasta`, guarda as fotos das telas (nomes inventados).
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const NOMES = ["Aurora Campos", "Benício Duarte", "Cecília Esteves", "Dalila Farias", "Elói Galvão", "Fabíola Hora", "Gaspar Iório", "Helena Justo",
  "Ícaro Klein", "Jussara Lemos", "Kléber Matos", "Lorena Neri"];
const RECADOS = ["Obrigada, resolvido!", "Ok, combinado", "Recebi o documento", "Valeu!"];
const nav = await abrirNavegador();
const PASTA = process.env.ZORVIN_RETRATOS || "";

let TEL = null;
{
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-id]", { timeout: 40000 }).catch(() => {});
  TEL = await page.evaluate(() => {
    const e = document.querySelector("[data-conversa-id]");
    const c = e && globalThis.__TABELAS.conversas.find((x) => String(x.id) === e.getAttribute("data-conversa-id"));
    return c ? c.advogado_id : null;
  });
  await ctx.close();
}
ok("aprendi o telefone que abre", Boolean(TEL));
if (!TEL) { await nav.close(); process.exit(1); }

function semente() {
  const contatos = [], conversas = [], mensagens = [];
  for (let i = 0; i < 24; i += 1) {
    const nome = i < 12 ? NOMES[i] : `${NOMES[i - 12]} Filho`;
    const numero = `55110001${String(i).padStart(5, "0")}`;
    const quando = new Date(Date.now() - (i + 1) * 60000).toISOString();
    contatos.push({ id: `fv-ct${i}`, nome, numero });
    conversas.push({ id: `fv-${i}`, advogado_id: TEL, contato_id: `fv-ct${i}`, nao_lidas: i % 3 === 0 ? 1 : 0, arquivada: false, fixada: false,
      situacao: "aberto", protocolo: null, tratada_em: null, esperando_desde: null, ultima_atividade: quando, ultima_mensagem: RECADOS[i % 4],
      contato: { nome, numero, foto_url: null } });
    mensagens.push({ id: `fv-m${i}`, conversa_id: `fv-${i}`, origem: "contato", tipo: "texto", texto: RECADOS[i % 4], criado_em: quando });
  }
  return { contatos, conversas, mensagens };
}

async function abrir({ pede = true, celular = false } = {}) {
  const ctx = await nav.newContext(celular
    ? { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true } : { viewport: { width: 1360, height: 900 } });
  await ctx.addInitScript((d) => {
    globalThis.__SEMENTE = d.semente;
    globalThis.__PALAVRAS = { singular: "telefone", plural: "telefones", genero: "m", ...(d.pede ? {} : { finalizar_pede_assunto: false }) };
    try { localStorage.setItem("zorvin_ficha_fixa", "nao"); } catch (_) { /* anônima */ }
  }, { semente: semente(), pede });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const t = { ctx, page, estouros: [] };
  page.on("pageerror", (e) => t.estouros.push(e.message));
  await page.route("**/ponte-de-mentira/**", (rota) => rota.fulfill({ status: 200, contentType: "application/json",
    body: JSON.stringify(rota.request().url().includes("/vantoro/status") ? { ok: true, configurado: false, lida_no_whatsapp: true } : {}) }));
  t.linha = (n) => page.locator(`[data-conversa-id="fv-${n}"]`);
  t.banco = () => page.evaluate(() => {
    const T = globalThis.__TABELAS;
    return { finalizadas: T.conversas.filter((c) => /^fv-/.test(c.id) && c.situacao === "finalizado").map((c) => c.id),
      registros: (T.zorvin_tratamentos || []).filter((r) => /^fv-/.test(String(r.conversa_id))).map((r) => ({ c: r.conversa_id, a: r.assunto_id ?? null })),
      lidas: T.conversas.filter((c) => /^fv-/.test(c.id) && c.nao_lidas > 0).length, fila: (T.fila_envio || []).length };
  });
  t.ate = async (pergunta, prazo = 20000) => {
    for (let i = 0; i < prazo / 100; i += 1) { if (await pergunta()) return true; await page.waitForTimeout(100); }
    return false;
  };
  t.saiu = () => t.ate(async () => (await page.locator("[data-barra-da-selecao]").count()) === 0);
  t.aviso = async () => (await page.locator("[data-aviso]").allInnerTexts()).join(" ");
  t.escolher = async (ns) => {
    await page.getByRole("button", { name: "Menu", exact: true }).first().click();
    await page.locator("[data-selecionar-conversas]").click();
    for (const n of ns) await t.linha(n).click();
  };
  t.foto = async (nome) => { if (PASTA) await page.screenshot({ path: `${PASTA}/${nome}.jpg`, type: "jpeg", quality: 82 }); };
  await page.goto(ENDERECO);
  await page.waitForSelector('[data-conversa-id="fv-0"]', { timeout: 30000 });
  await page.waitForTimeout(1500);
  return t;
}
const DOZE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

console.log("\n1. Onde se pede o assunto: uma escolha para todas");
{
  const t = await abrir();
  const antes = await t.banco();
  await t.escolher(DOZE);
  const botao = t.page.locator("[data-finalizar-selecionadas]");
  ok("o botão diz quantas", /Finalizar 12/.test(await botao.innerText()), await botao.innerText());
  await t.foto("Finalizar no computador");
  await botao.click();
  const janela = t.page.locator("[data-ja-tratei-janela]");
  ok("a janela dos assuntos abre, com a quantidade", /Finalizar 12 conversas/.test(await janela.innerText()));
  ok("e diz que o assunto vale para todas, sem mandar mensagem", /vale para todas/.test(await janela.innerText()) && /sem mandar mensagem/.test(await janela.innerText()));
  const confirmar = t.page.locator("[data-ja-tratei-confirmar]");
  ok("sem assunto, não deixa", await confirmar.isDisabled());
  await t.page.keyboard.press("Escape");
  ok("o Esc fecha só a janela", (await janela.count()) === 0 && (await t.page.locator('[data-quantas-selecionadas="12"]').count()) === 1);
  await botao.click();
  await t.page.locator("[data-assunto-do-ja-tratei]").first().click();
  await t.foto("O assunto vale para todas");
  await confirmar.click();
  ok("a seleção se fecha no fim", await t.saiu());
  ok("a tela diz quantas", /12 conversas finalizadas/.test(await t.aviso()), await t.aviso());
  const b = await t.banco();
  ok("o banco finalizou as doze, e só elas", b.finalizadas.length === 12 && !b.finalizadas.includes("fv-12"), b.finalizadas.join());
  ok("um registro por conversa, todos com o assunto", b.registros.length === 12 && new Set(b.registros.map((r) => r.c)).size === 12
     && b.registros.filter((r) => r.a).length === 12, JSON.stringify(b.registros));
  ok("nenhuma mensagem entrou na fila, e o selo de não lida não mudou", b.fila === antes.fila && b.lidas === antes.lidas, JSON.stringify([antes, b.fila, b.lidas]));
  ok("elas saem da lista de Em Atendimento", await t.ate(async () => (await t.linha(0).count()) === 0 && (await t.linha(12).count()) === 1));
  ok("sem erro de JavaScript", t.estouros.length === 0, t.estouros.join(" | "));
  await t.ctx.close();
}

console.log("\n2. Onde não se pede, no celular: só a pergunta");
{
  const t = await abrir({ pede: false, celular: true });
  await t.escolher([0, 1, 2]);
  const largos = await t.page.evaluate(() => [...document.querySelectorAll("[data-marcar-selecionadas], [data-finalizar-selecionadas]")]
    .map((b) => ({ cabe: b.scrollWidth <= b.clientWidth + 1, alto: b.getBoundingClientRect().height })));
  ok("os dois botões cabem num celular de 360", largos.length === 2 && largos.filter((b) => b.cabe && b.alto >= 40).length === 2, JSON.stringify(largos));
  await t.foto("Finalizar no celular");
  await t.page.locator("[data-finalizar-selecionadas]").click();
  ok("a pergunta vem na barra, sem janela", /Finalizar 3 conversas, sem mandar mensagem\?/.test(await t.page.locator("[data-confirmar-finalizar]").innerText())
     && (await t.page.locator("[data-ja-tratei-janela]").count()) === 0);
  ok("nada é finalizado antes do sim", (await t.banco()).finalizadas.length === 0);
  await t.foto("A confirmação na Ropelimi");
  await t.page.locator("[data-desistir-de-finalizar]").click();
  ok("Cancelar volta aos dois botões, com as três", (await t.page.locator('[data-quantas-selecionadas="3"]').count()) === 1 && (await t.page.locator("[data-marcar-selecionadas]").count()) === 1);
  await t.page.locator("[data-finalizar-selecionadas]").click();
  await t.page.locator("[data-finalizar-de-vez]").click();
  ok("o sim finaliza", await t.saiu());
  const b = await t.banco();
  ok("as três, com o registro sem assunto", b.finalizadas.length === 3 && b.registros.length === 3 && b.registros.filter((r) => r.a === null).length === 3, JSON.stringify(b));
  ok("sem erro de JavaScript", t.estouros.length === 0, t.estouros.join(" | "));
  await t.ctx.close();
}

console.log("\n3. O cliente escreveu, e o colega finalizou, no meio");
{
  const t = await abrir({ pede: false });
  await t.escolher([0, 1, 2]);
  await t.page.locator("[data-finalizar-selecionadas]").click();
  await t.page.evaluate(() => {
    const acha = (id) => globalThis.__TABELAS.conversas.find((c) => c.id === id);
    acha("fv-0").ultima_atividade = new Date().toISOString();
    acha("fv-1").situacao = "finalizado";
  });
  await t.page.locator("[data-finalizar-de-vez]").click();
  const erro = t.page.locator("[data-erro-da-selecao]");
  ok("a tela diz quem escreveu", (await t.ate(async () => (await erro.count()) === 1)) && /mensagem nova, e não finalizei: Aurora Campos\./.test(await erro.innerText()), (await erro.allInnerTexts()).join());
  const b = await t.banco();
  ok("a de quem escreveu continua aberta", !b.finalizadas.includes("fv-0") && b.finalizadas.includes("fv-2"), b.finalizadas.join());
  ok("a do colega não ganha outro registro", b.registros.length === 1 && b.registros[0].c === "fv-2", JSON.stringify(b.registros));
  ok("e só a que ficou continua selecionada", (await t.page.locator('[data-quantas-selecionadas="1"]').count()) === 1);
  await t.ctx.close();
}

console.log("\n4. O banco recusou, e o gatilho que não finaliza");
{
  const t = await abrir({ pede: false });
  await t.escolher([0, 1]);
  await t.page.evaluate(() => { globalThis.__ERRO_NA_GRAVACAO = { zorvin_tratamentos: { code: "42501", message: "recusado" } }; });
  await t.page.locator("[data-finalizar-selecionadas]").click();
  await t.page.locator("[data-finalizar-de-vez]").click();
  const erro = t.page.locator("[data-erro-da-selecao]");
  ok("a recusa é dita, com os nomes", (await t.ate(async () => (await erro.count()) === 1)) && /Não consegui finalizar: Aurora Campos, Benício Duarte/.test(await erro.innerText()), (await erro.allInnerTexts()).join());
  ok("nada foi finalizado", (await t.banco()).finalizadas.length === 0);
  await t.page.evaluate(() => { globalThis.__ERRO_NA_GRAVACAO = {}; globalThis.__CLIQUE_NAO_FINALIZA = true; });
  await t.page.locator("[data-finalizar-selecionadas]").click();
  await t.page.locator("[data-finalizar-de-vez]").click();
  await t.page.waitForTimeout(500);
  ok("o registro que não finalizou não vira “finalizadas”", (await t.ate(async () => (await erro.count()) === 1)) && !/finalizadas?\./.test(await t.aviso()), await t.aviso());
  await t.ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
