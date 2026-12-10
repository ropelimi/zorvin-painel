// TODAS AS CONVERSAS DO CLIENTE NUMA CONVERSA SÓ (01/12)
//
// Pedido do Rodrigo: "Dá para mostrar todo o histórico de todas as conversas
// do cliente com vários números em uma única conversa?", "com o botão ligado
// sempre".
//
// Esta prova confere:
//   - a conversa aberta mostra também as mensagens do mesmo cliente noutro
//     telefone e as do outro número dele ligado à mesma ficha, na ordem do
//     tempo, cada uma com o selo do telefone (e do número, quando é outro);
//   - as de fora não têm o menu (são só para ler);
//   - a faixa diz por qual telefone a resposta sai, e o botão desliga e
//     religa; desligado fica guardado no navegador;
//   - a mensagem nova de outra conversa do cliente entra pelo tempo real;
//   - o cliente sem outra conversa não ganha faixa nem selo;
//   - clicar no selo abre a conversa de onde a mensagem veio, no telefone dela;
//   - as notas internas e as ligações das outras conversas também entram
//     (10/12), com o selo, sem editar nem apagar, e a nota apagada não vem.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();
const AGORA = Date.now();
const em = (min) => new Date(AGORA - min * 60 * 1000).toISOString();

const SEMENTE = {
  contatos: [
    { id: "ct-um", numero: "5571988881111", nome: "CLIENTE DE DOIS TELEFONES", foto_url: null, vantoro_cliente_id: 9901 },
    { id: "ct-um-b", numero: "5571977772222", nome: "CLIENTE DE DOIS TELEFONES", foto_url: null, vantoro_cliente_id: 9901 },
    { id: "ct-so", numero: "5571966663333", nome: "CLIENTE DE UM TELEFONE", foto_url: null },
  ],
  conversas: [
    { id: "cv-aqui", advogado_id: "a7", contato_id: "ct-um", ultima_mensagem: "e então?",
      ultima_atividade: em(1), nao_lidas: 0, arquivada: false, fixada: false, situacao: "aberto" },
    { id: "cv-la", advogado_id: "a1", contato_id: "ct-um", ultima_mensagem: "mandei o RG",
      ultima_atividade: em(30), nao_lidas: 0, arquivada: false, fixada: false, situacao: "aberto" },
    { id: "cv-outro-numero", advogado_id: "a1", contato_id: "ct-um-b", ultima_mensagem: "troquei de celular",
      ultima_atividade: em(20), nao_lidas: 0, arquivada: false, fixada: false, situacao: "aberto" },
    { id: "cv-so", advogado_id: "a7", contato_id: "ct-so", ultima_mensagem: "oi",
      ultima_atividade: em(2), nao_lidas: 0, arquivada: false, fixada: false, situacao: "aberto" },
  ],
  mensagens: [
    { id: "m-la-1", conversa_id: "cv-la", origem: "contato", tipo: "texto", texto: "MENSAGEM-LA mandei o RG", criado_em: em(40), id_uazapi: "la-1" },
    { id: "m-aqui-1", conversa_id: "cv-aqui", origem: "contato", tipo: "texto", texto: "MENSAGEM-AQUI-1 bom dia", criado_em: em(35), id_uazapi: "aqui-1" },
    { id: "m-outro-1", conversa_id: "cv-outro-numero", origem: "contato", tipo: "texto", texto: "MENSAGEM-OUTRO-NUMERO troquei de celular", criado_em: em(20), id_uazapi: "outro-1" },
    { id: "m-aqui-2", conversa_id: "cv-aqui", origem: "contato", tipo: "texto", texto: "MENSAGEM-AQUI-2 e então?", criado_em: em(1), id_uazapi: "aqui-2" },
    { id: "m-so-1", conversa_id: "cv-so", origem: "contato", tipo: "texto", texto: "MENSAGEM-SO oi", criado_em: em(2), id_uazapi: "so-1" },
  ],
  // AS NOTAS E AS LIGAÇÕES DAS OUTRAS CONVERSAS (10/12).
  notas: [
    { id: "n-la-1", conversa_id: "cv-la", texto: "NOTA-DE-LA cliente vai mandar o comprovante", autor: "Rodrigo Sousa",
      autor_id: null, criado_em: em(38) },
    { id: "n-la-apagada", conversa_id: "cv-la", texto: "NOTA-APAGADA", autor: "Rodrigo Sousa", autor_id: null,
      criado_em: em(37), apagada_em: em(36), apagada_por: "Rodrigo Sousa" },
  ],
  zorvin_ligacoes: [
    { id: "lg-la-1", direcao: "saida", numero: "5571988881111", conversa_id: "cv-la", contato_id: "ct-um", advogado_id: "a1",
      quem: null, iniciada_em: em(25), atendida_em: em(25), terminada_em: em(21), duracao_s: 240, desfecho: "atendida",
      codigo_sip: null, motivo: null },
  ],
};

async function abrir({ preferencia = null } = {}) {
  const ctx = await nav.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(60000);
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript(([s, p]) => {
    globalThis.__SEMENTE = s;
    try { if (p && !sessionStorage.getItem("__pref")) { localStorage.setItem("zorvin-todas-do-cliente", p); sessionStorage.setItem("__pref", "1"); } } catch (_) { /* sem armário */ }
  }, [SEMENTE, preferencia]);
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return { ctx, page, estouros };
}
const abrirConversa = async (page, id) => {
  await page.locator(`[data-conversa-id="${id}"]`).first().click().catch(() => {});
  await page.waitForTimeout(1500);
};
const textosNaOrdem = (page) => page.evaluate(() =>
  [...document.querySelectorAll("[data-msg-id]")].map((el) => (el.innerText.match(/MENSAGEM-[A-Z-]+\d?/) || [""])[0]).filter(Boolean));
const seloDe = (page, texto) => page.evaluate((t) => {
  const el = [...document.querySelectorAll("[data-msg-id]")].find((x) => x.innerText.includes(t));
  if (!el) return null;
  const s = el.querySelector("[data-selo-de-outra-conversa]");
  return { selo: s ? s.innerText.trim() : "", menu: Boolean(el.querySelector("[data-menu-msg]")), id: el.getAttribute("data-msg-id") };
}, texto);

// ── Cena 1: a conversa com o cliente em outros telefones ──────────────────
{
  console.log("\n1) a conversa aberta mostra as outras conversas do cliente");
  const { ctx, page, estouros } = await abrir();
  await abrirConversa(page, "cv-aqui");
  await page.waitForSelector("[data-todas-do-cliente]", { timeout: 8000 }).catch(() => {});
  const ordem = await textosNaOrdem(page);
  ok("as quatro mensagens, na ordem do tempo", JSON.stringify(ordem) === JSON.stringify(
    ["MENSAGEM-LA", "MENSAGEM-AQUI-1", "MENSAGEM-OUTRO-NUMERO", "MENSAGEM-AQUI-2"]), JSON.stringify(ordem));
  const la = await seloDe(page, "MENSAGEM-LA");
  ok("a de outro telefone tem o selo do telefone", Boolean(la && la.selo.startsWith("Dr. Jorge Mesquita")), JSON.stringify(la));
  ok("com o número do telefone do escritório junto do nome", Boolean(la && la.selo.includes("Dr. Jorge Mesquita (11) 97637-8160")), JSON.stringify(la));
  ok("e sem o número do cliente (é o mesmo número desta conversa)", Boolean(la && !la.selo.includes("·")), JSON.stringify(la));
  ok("e sem o menu", Boolean(la && !la.menu), JSON.stringify(la));
  const outro = await seloDe(page, "MENSAGEM-OUTRO-NUMERO");
  ok("a do outro número da mesma ficha tem o número do cliente no selo", Boolean(outro && outro.selo.includes("cliente (71) 97777-2222")
    && outro.selo.includes("(11) 97637-8160")), JSON.stringify(outro));
  const aqui = await seloDe(page, "MENSAGEM-AQUI-1");
  ok("a desta conversa não tem selo e tem o menu", Boolean(aqui && !aqui.selo && aqui.menu), JSON.stringify(aqui));
  const faixa = await page.locator("[data-todas-do-cliente]").first().innerText().catch(() => "");
  ok("a faixa diz por qual telefone a resposta sai", /As respostas saem pelo telefone desta conversa/.test(faixa)
    && (await page.locator("[data-responde-pelo]").count()) === 1, faixa);
  ok("a faixa começa ligada", (await page.locator('[data-todas-do-cliente="ligado"]').count()) === 1);

  // O tempo real: uma mensagem nova na conversa do outro telefone.
  await page.evaluate(() => globalThis.__MENSAGEM_PELA_PONTE?.("cv-la", "contato", "MENSAGEM-LA-NOVA chegou agora")).catch(() => {});
  await page.waitForTimeout(1500);
  const depois = await textosNaOrdem(page);
  ok("a mensagem nova do outro telefone entra pelo tempo real, no fim", depois[depois.length - 1] === "MENSAGEM-LA-NOVA", JSON.stringify(depois));

  // Desligar.
  await page.locator("[data-alternar-todas-do-cliente]").first().click().catch(() => {});
  await page.waitForTimeout(500);
  const so = await textosNaOrdem(page);
  ok("desligado, só as desta conversa", JSON.stringify(so) === JSON.stringify(["MENSAGEM-AQUI-1", "MENSAGEM-AQUI-2"]), JSON.stringify(so));
  ok("e a faixa continua, oferecendo religar", (await page.locator('[data-todas-do-cliente="desligado"]').count()) === 1);
  ok("e a escolha fica guardada", (await page.evaluate(() => localStorage.getItem("zorvin-todas-do-cliente"))) === "nao");
  ok("e o botão do alto acompanha", (await page.locator('[data-alternar-todas-do-cliente-alto="desligado"]').count()) === 1);
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ── Cena 2: desligado no navegador, abre desligado ────────────────────────
{
  console.log("\n2) a escolha guardada vale na próxima abertura");
  const { ctx, page } = await abrir({ preferencia: "nao" });
  await abrirConversa(page, "cv-aqui");
  await page.waitForSelector("[data-todas-do-cliente]", { timeout: 8000 }).catch(() => {});
  ok("abre desligado", (await page.locator('[data-todas-do-cliente="desligado"]').count()) === 1);
  const so = await textosNaOrdem(page);
  ok("com só as desta conversa", JSON.stringify(so) === JSON.stringify(["MENSAGEM-AQUI-1", "MENSAGEM-AQUI-2"]), JSON.stringify(so));
  // O BOTÃO DO ALTO (01/12): numa conversa longa, a faixa fica lá no começo.
  // Rolada a lista até o fim, o botão do alto continua pintado e religa.
  await page.evaluate(() => { for (const el of document.querySelectorAll("*")) if (el.scrollHeight > el.clientHeight + 20) el.scrollTop = el.scrollHeight; });
  const alto = page.locator('[data-alternar-todas-do-cliente-alto]').first();
  const pintado = await alto.evaluate((b) => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.width > 0 && r.top >= 0 && r.top < 140 && (b === e || b.contains(e)); }).catch(() => false);
  ok("o botão do alto está no cabeçalho, pintado", pintado);
  ok("e diz que está desligado", (await alto.getAttribute("data-alternar-todas-do-cliente-alto").catch(() => "")) === "desligado");
  await alto.click().catch(() => {});
  await page.waitForTimeout(500);
  ok("e religa", (await textosNaOrdem(page)).length === 4);
  ok("a faixa acompanha", (await page.locator('[data-todas-do-cliente="ligado"]').count()) === 1);
  ok("e a escolha fica guardada", (await page.evaluate(() => localStorage.getItem("zorvin-todas-do-cliente"))) !== "nao");
  await ctx.close();
}

// ── Cena 4: clicar no selo abre a outra conversa (09/12) ──────────────────
// Pedido do Rodrigo: "quero que de alguma forma eu possa clicar e ir para o
// outro número, para facilitar quando o usuário quiser responder pelo outro
// número".
{
  console.log("\n4) o selo abre a conversa de onde a mensagem veio");
  const { ctx, page, estouros } = await abrir();
  await abrirConversa(page, "cv-aqui");
  await page.waitForSelector("[data-abrir-outra-conversa]", { timeout: 8000 }).catch(() => {});
  const selo = page.locator('[data-abrir-outra-conversa="cv-outro-numero"]').first();
  // DISCRETO (09/12): uma pílula baixa e de letra pequena, sem sublinhado.
  const forma = await selo.evaluate((el) => { const c = getComputedStyle(el); const r = el.getBoundingClientRect();
    return { altura: r.height, letra: parseFloat(c.fontSize), sublinhado: c.textDecorationLine, raio: parseFloat(c.borderTopLeftRadius) }; }).catch(() => null);
  ok("o selo é discreto: até 18 pontos de altura, letra de 11 ou menos, sem sublinhado, arredondado",
     Boolean(forma && forma.altura <= 18 && forma.letra <= 11 && !/underline/.test(forma.sublinhado) && forma.raio >= 8), JSON.stringify(forma));
  if (process.env.FOTO_DO_SELO) await page.locator('[data-msg-id]', { hasText: "MENSAGEM-OUTRO-NUMERO" }).first().screenshot({ path: process.env.FOTO_DO_SELO }).catch(() => {});
  ok("o selo é um botão", (await selo.evaluate((el) => el.tagName).catch(() => "")) === "BUTTON");
  const rotulo = await selo.getAttribute("aria-label").catch(() => "");
  ok("e diz para onde leva", /Abrir esta conversa no telefone Dr\. Jorge Mesquita/.test(rotulo || "") && /97777-2222/.test(rotulo || ""), rotulo);
  await selo.click().catch(() => {});
  await page.waitForFunction(() => /Jorge/.test(document.querySelector("[data-responde-pelo]")?.textContent || ""), null, { timeout: 10000 }).catch(() => {});
  const pelo = await page.evaluate(() => document.querySelector("[data-responde-pelo]")?.textContent || "");
  ok("abriu a conversa no telefone dela (a resposta agora sai pelo Dr. Jorge Mesquita)", /Jorge Mesquita/.test(pelo), pelo);
  const agora = await seloDe(page, "MENSAGEM-OUTRO-NUMERO");
  ok("a mensagem de lá agora é desta conversa (sem selo, com o menu)", Boolean(agora && !agora.selo && agora.menu), JSON.stringify(agora));
  const antes = await seloDe(page, "MENSAGEM-AQUI-1");
  ok("e a da conversa de antes ganhou o selo", Boolean(antes && antes.selo), JSON.stringify(antes));
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ── Cena 5: as notas e as ligações das outras conversas (10/12) ─────────
// Pedido do Rodrigo: "Não está constando nota e ligação realizada no Zorvin,
// no histórico referente a outros telefones".
{
  console.log("\n5) as notas e as ligações das outras conversas do cliente");
  const { ctx, page, estouros } = await abrir();
  await abrirConversa(page, "cv-aqui");
  await page.waitForSelector("[data-todas-do-cliente]", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  const nota = await page.evaluate(() => {
    const el = [...document.querySelectorAll("[data-msg-id]")].find((x) => x.innerText.includes("NOTA-DE-LA"));
    if (!el) return null;
    const s = el.querySelector("[data-selo-de-outra-conversa]");
    return { selo: s ? s.innerText.trim() : "", editar: Boolean(el.querySelector("[data-acoes-da-nota]")),
             interna: /Mensagem interna/.test(el.innerText) };
  });
  ok("a nota interna da outra conversa aparece", Boolean(nota && nota.interna), JSON.stringify(nota));
  ok("com o selo do telefone dela", Boolean(nota && nota.selo.startsWith("Dr. Jorge Mesquita")), JSON.stringify(nota));
  ok("e sem editar nem apagar (só para ler)", Boolean(nota && !nota.editar), JSON.stringify(nota));
  ok("a nota apagada da outra conversa não vem", !(await page.evaluate(() => document.body.innerText.includes("NOTA-APAGADA"))));
  const lig = await page.evaluate(() => {
    const el = document.querySelector('[data-ligacao-na-conversa="atendida"]');
    if (!el) return null;
    const caixa = el.parentElement;
    const s = caixa.querySelector("[data-selo-de-outra-conversa]");
    return { texto: el.innerText, selo: s ? s.innerText.trim() : "" };
  });
  ok("a ligação da outra conversa aparece", Boolean(lig && /4 min/.test(lig.texto)), JSON.stringify(lig));
  ok("com o selo do telefone dela", Boolean(lig && lig.selo.startsWith("Dr. Jorge Mesquita")), JSON.stringify(lig));
  const ordem = await page.evaluate(() => [...document.querySelectorAll("[data-msg-id], [data-ligacao-na-conversa]")]
    .map((el) => el.hasAttribute("data-ligacao-na-conversa") ? "LIGACAO" : (el.innerText.match(/MENSAGEM-[A-Z-]+\d?|NOTA-DE-LA/) || [""])[0]).filter(Boolean));
  ok("na ordem do tempo, entre as mensagens", JSON.stringify(ordem) === JSON.stringify(
    ["MENSAGEM-LA", "NOTA-DE-LA", "MENSAGEM-AQUI-1", "LIGACAO", "MENSAGEM-OUTRO-NUMERO", "MENSAGEM-AQUI-2"]), JSON.stringify(ordem));
  await page.locator("[data-alternar-todas-do-cliente]").first().click().catch(() => {});
  await page.waitForTimeout(500);
  ok("desligado, a nota e a ligação de lá saem", (await page.locator('[data-ligacao-na-conversa]').count()) === 0
    && !(await page.evaluate(() => document.body.innerText.includes("NOTA-DE-LA"))));
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ── Cena 3: o cliente sem outra conversa ──────────────────────────────────
{
  console.log("\n3) o cliente que só conversa neste telefone");
  const { ctx, page, estouros } = await abrir();
  await abrirConversa(page, "cv-so");
  await page.waitForTimeout(800);
  ok("sem faixa", (await page.locator("[data-todas-do-cliente]").count()) === 0);
  ok("e sem selo", (await page.locator("[data-selo-de-outra-conversa]").count()) === 0);
  ok("e sem o botão do alto", (await page.locator("[data-alternar-todas-do-cliente-alto]").count()) === 0);
  ok("com a mensagem dele", (await textosNaOrdem(page)).includes("MENSAGEM-SO"));
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
if (falhas) process.exit(1);
