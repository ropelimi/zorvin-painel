// ============================================================
//  O HISTÓRICO MOSTRA AS LIGAÇÕES, E CADA PARTE SE RECOLHE (08/12)
//
//  Pedido do Rodrigo: "O histórico das ligações precisa aparecer em
//  'Histórico de atendimento', e aproveita para deixar minimizado cada parte,
//  com a possibilidade de maximizar igual funciona a tela da Ficha no
//  Vantoro."
//
//    1. As seções do Histórico (Ligações, Mensagens enviadas, Por telefone e,
//       quando há, Alterações e Já tratei) nascem RECOLHIDAS: a setinha, o
//       título e o número ao lado; o conteúdo só aparece com a seção aberta.
//    2. Ligações: as do cliente em todos os telefones, a mais recente
//       primeiro, com o texto da pílula da conversa ("Ligação de voz feita ·
//       4 min · Nome"), a data e o telefone. A que não completou em vermelho.
//    3. A seção aberta continua aberta ao fechar e abrir o histórico (como as
//       seções da ficha), e fecha no mesmo cabeçalho.
//    4. Sem a tabela (o 087 não rodou), a seção não aparece. A leitura que
//       falha é dita, com o código, e não vira "nenhuma ligação".
//    5. O cliente sem ligação: "Nenhuma ligação".
//    6. O celular (390): nada rola de lado, e o cabeçalho tem o alvo de dedo.
//
//  O RELÓGIO FICA PARADO às 14h de hoje em São Paulo.
// ============================================================
import { abrirNavegador, abrirATela, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const q = (x) => JSON.stringify(x);
const CENAS = (process.env.CENAS || "").split(",").map((s) => s.trim()).filter(Boolean);
const vale = (cena) => !CENAS.length || CENAS.includes(cena);
const TODAS = ["1", "2", "3", "4", "5", "6"];

const nav = await abrirNavegador();
const HOJE = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(Date.now());
const AGORA = Date.parse(`${HOJE}T14:00:00-03:00`);
const as = (hhmm, diasAntes = 0) => new Date(Date.parse(`${HOJE}T${hhmm}:00-03:00`) - diasAntes * 86400e3).toISOString();
const mais = (iso, s) => new Date(Date.parse(iso) + s * 1000).toISOString();

const EU = "u1", JEN = "u-jenifer";
const CT = { id: "ct-hl", numero: "5511970007791", nome: "CLIENTE HISTORICO", vantoro_nome: null, nome_zorvin: null,
             vantoro_cliente_id: null, foto_url: null };
const CT2 = { id: "ct-hl2", numero: "5511970007792", nome: "CLIENTE SEM LIGACAO", vantoro_nome: null, nome_zorvin: null,
              vantoro_cliente_id: null, foto_url: null };
let ADV = null;

// A SEMENTE: quatro ligações do cliente, e uma de outro cliente (que não
// pode aparecer no histórico deste):
//   ontem 20:00 — eu, feita, atendida 60 s ("1 min");
//   hoje 09:00 — eu, feita, atendida 240 s ("4 min");
//   hoje 10:00 — eu, feita, não atendida;
//   hoje 11:00 — recebida, perdida (não atendida);
// Mais recente primeiro: 11:00, 10:00, 09:00, ontem.
let nL = 0;
const lig = (quem, ini, { direcao = "saida", desfecho = "atendida", dur = 0, contato = CT.id, conversa = "cv-hl" } = {}) => {
  const atendida = desfecho === "atendida";
  return { id: `hl-${++nL}`, direcao, numero: CT.numero, conversa_id: conversa, contato_id: contato, advogado_id: ADV,
           quem, iniciada_em: ini, atendida_em: atendida ? mais(ini, 10) : null, terminada_em: mais(ini, 10 + dur),
           duracao_s: atendida ? dur : null, desfecho, codigo_sip: null, motivo: null };
};
const conversa = (id, ct, ult) => ({ id, advogado_id: ADV, contato_id: ct.id, nao_lidas: 0, arquivada: false, fixada: false,
  favorita: false, frente: null, vantoro_nome: null, digitando_ate: null, tratada_em: null, esperando_desde: null,
  responsavel_id: null, ultima_atividade: ult, ultima_mensagem: "ok", situacao: "aberto", protocolo: null,
  contato: { id: ct.id, nome: ct.nome, numero: ct.numero, foto_url: null } });
function semente() {
  return {
    contatos: [CT, CT2],
    conversas: [conversa("cv-hl", CT, as("13:00")), conversa("cv-hl2", CT2, as("12:30"))],
    mensagens: [
      { id: "mh-1", conversa_id: "cv-hl", origem: "contato", tipo: "texto", texto: "ok", criado_em: as("13:00"), id_uazapi: "MH-1" },
      { id: "mh-2", conversa_id: "cv-hl", origem: "advogado", tipo: "texto", texto: "Bom dia", criado_em: as("08:00"),
        id_uazapi: "MH-2", enviado_por: "Rodrigo Sousa", enviado_por_id: EU },
      { id: "mh-3", conversa_id: "cv-hl2", origem: "contato", tipo: "texto", texto: "oi", criado_em: as("12:30"), id_uazapi: "MH-3" },
    ],
    zorvin_ligacoes: [
      lig(EU, as("20:00", 1), { dur: 60 }),
      lig(EU, as("09:00"), { dur: 240 }),
      lig(EU, as("10:00"), { desfecho: "nao_atendida" }),
      lig(null, as("11:00"), { direcao: "entrada", desfecho: "nao_atendida" }),
      lig(JEN, as("12:00"), { dur: 90, contato: CT2.id, conversa: "cv-hl2" }),
    ],
  };
}

async function aprenderTelefone() {
  const ctx = await nav.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await ctx.newPage();
  await abrirATela(page, "painel");
  const adv = await page.evaluate(() => (globalThis.__TABELAS?.conversas || [])[0]?.advogado_id ?? null);
  await ctx.close();
  return adv;
}
ADV = await aprenderTelefone();
ok("aprendi um telefone da bancada", ADV != null, String(ADV));

async function abrir({ largura = 1600, altura = 900, sem = false, recusar = false, cv = "cv-hl" } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura }, timezoneId: "America/Sao_Paulo",
                                     ...(largura < 600 ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.clock.setFixedTime(new Date(AGORA));
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript((d) => {
    globalThis.__SEMENTE = d.semente;
    globalThis.__SEM_LIGACOES = d.sem;
    globalThis.__RECUSAR_LEITURA = d.recusar ? ["zorvin_ligacoes"] : [];
  }, { semente: semente(), sem, recusar });
  await ponteDeMentira(ctx);
  await page.goto(`${ENDERECO}?conversa=${cv}&linha=${ADV}`);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  return { ctx, page, estouros };
}

/** A PONTE DE MENTIRA responde a lista de telefones do histórico: uma linha
 *  por conversa do cliente, com a mensagem das 08:00 como primeira e última. */
async function ponteDeMentira(ctx) {
  await ctx.route("**/ponte-de-mentira/**", async (rota) => {
    const url = new URL(rota.request().url());
    const m = url.pathname.match(/\/historico\/contato\/([^/]+)(\/quantas)?$/);
    if (m) {
      const convs = semente().conversas.filter((c) => c.contato_id === decodeURIComponent(m[1]));
      if (m[2]) return rota.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify({ ok: true, conversas: convs.length, telefones: 1 }) });
      const envio = { enviado_por: "Rodrigo Sousa", enviado_por_id: EU, criado_em: as("08:00") };
      const linhas = convs.map((c) => ({ conversa_id: c.id, advogado_id: c.advogado_id,
        advogado_nome: "Telefone", advogado_numero: "5511900000000",
        primeira: c.id === "cv-hl" ? envio : null, ultima: c.id === "cv-hl" ? envio : null }));
      return rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, linhas }) });
    }
    rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
  });
}

/** Abre o Histórico: pelo botão do cabeçalho, ou pelo ⋮ quando ele foi para lá. */
async function abrirHistorico(page) {
  const botao = page.locator('button[title^="Histórico de atendimento"]');
  if (await botao.count()) await botao.first().click({ timeout: 5000 }).catch(() => {});
  else {
    const menu = page.getByRole("button", { name: "Mais opções desta conversa" });
    if (await menu.count()) {
      await menu.first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(300);
      await page.locator("[data-menu-conversa] button", { hasText: "Histórico de atendimento" }).first()
        .click({ timeout: 5000 }).catch(() => {});
    }
  }
  for (let i = 0; i < 40; i++) {
    const pronto = await page.evaluate(() => {
      const t = [...document.querySelectorAll("span")].find((s) => s.textContent === "Histórico de atendimento");
      const p = t?.parentElement?.parentElement;
      return !!p && !/Levantando…/.test(p.innerText);
    }).catch(() => false);
    if (pronto) break;
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(200);
}
const secoes = (page) => page.$$eval("[data-secao-historico]", (ns) => ns.map((n) => ({
  id: n.getAttribute("data-secao-historico"), aberta: n.getAttribute("data-aberta"),
  contagem: (n.querySelector("[data-secao-historico-contagem]")?.textContent || "").trim(),
  expandido: n.querySelector("[data-secao-historico-botao]")?.getAttribute("aria-expanded"),
})));
const ligacoes = (page) => page.$$eval("[data-ligacao-no-historico]", (ns) => ns.map((n) => ({
  desfecho: n.getAttribute("data-ligacao-no-historico"), direcao: n.getAttribute("data-ligacao-direcao"),
  texto: n.innerText.replace(/\s+/g, " ").trim(),
  cor: getComputedStyle(n.querySelector("div > div")).color,
})));
const clicarSecao = async (page, id) => {
  await page.locator(`[data-secao-historico-botao="${id}"]`).first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(200);
};

// ------------------------------------------------------------------
if (vale("1")) {
  console.log("\n1. As seções nascem recolhidas, com o número ao lado");
  const { ctx, page, estouros } = await abrir();
  await abrirHistorico(page);
  const s = await secoes(page);
  const ids = s.map((x) => x.id);
  ok("há a seção das ligações", ids.includes("ligacoes"), q(ids));
  ok("e a das mensagens enviadas e a por telefone", ids.includes("mensagens") && ids.includes("telefones"), q(ids));
  ok("todas nascem recolhidas", s.length >= 3 && s.every((x) => x.aberta === "nao" && x.expandido === "false"), q(s));
  ok("a das ligações diz 4 (as deste cliente, sem a do outro)", s.find((x) => x.id === "ligacoes")?.contagem === "4", q(s));
  ok("a por telefone diz 1", s.find((x) => x.id === "telefones")?.contagem === "1", q(s));
  ok("recolhida, nenhuma ligação está à vista", (await page.locator("[data-ligacao-no-historico]").count()) === 0);
  ok("nem o botão de abrir a conversa (fica dentro de Por telefone)",
     (await page.locator("[data-abrir-do-historico]").count()) === 0);
  ok("nem a primeira e a última mensagem",
     !/Primeira mensagem enviada/i.test(await page.locator("body").innerText()));
  // A ordem: as ligações antes das mensagens, e o telefone por último.
  ok("a ordem: ligações, mensagens enviadas, por telefone",
     ids.indexOf("ligacoes") < ids.indexOf("mensagens") && ids.indexOf("mensagens") < ids.indexOf("telefones"), q(ids));
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

if (vale("2")) {
  console.log("\n2. Abrir as ligações: a mais recente primeiro, com o texto e o telefone");
  const { ctx, page } = await abrir();
  await abrirHistorico(page);
  await clicarSecao(page, "ligacoes");
  const s = await secoes(page);
  ok("a seção abre", s.find((x) => x.id === "ligacoes")?.aberta === "sim" && s.find((x) => x.id === "ligacoes")?.expandido === "true", q(s));
  ok("só ela abre", s.filter((x) => x.aberta === "sim").length === 1, q(s));
  const l = await ligacoes(page);
  ok("quatro ligações", l.length === 4, q(l));
  ok("a mais recente primeiro: a recebida perdida das 11:00",
     l[0]?.direcao === "entrada" && /Ligação de voz perdida/.test(l[0]?.texto || "") && /11:00/.test(l[0]?.texto || ""), q(l[0]));
  ok("depois a não atendida das 10:00, com quem ligou",
     /Ligação de voz não atendida · Rodrigo/.test(l[1]?.texto || "") && /10:00/.test(l[1]?.texto || ""), q(l[1]));
  ok("depois a atendida das 09:00, com a duração",
     /Ligação de voz feita · 4 min · Rodrigo/.test(l[2]?.texto || "") && /09:00/.test(l[2]?.texto || ""), q(l[2]));
  ok("e a de ontem por último, com 1 min", /Ligação de voz feita · 1 min/.test(l[3]?.texto || ""), q(l[3]));
  ok("cada uma diz o telefone", l.length === 4 && l.every((x) => / · por /.test(x.texto)), q(l.map((x) => x.texto)));
  ok("a que não completou vem em outra cor que a atendida", l.length === 4 && l[1].cor !== l[2].cor, q(l.map((x) => x.cor)));
  ok("a do outro cliente não aparece", l.length === 4 && !l.some((x) => /Jenifer/i.test(x.texto)), q(l));
  // Fecha no mesmo cabeçalho.
  await clicarSecao(page, "ligacoes");
  ok("o mesmo cabeçalho fecha", (await page.locator("[data-ligacao-no-historico]").count()) === 0);
  await clicarSecao(page, "telefones");
  ok("a por telefone abre e mostra o botão da conversa", (await page.locator("[data-abrir-do-historico]").count()) === 1);
  await clicarSecao(page, "mensagens");
  ok("a de mensagens enviadas mostra a primeira e a última",
     /Primeira mensagem enviada/i.test(await page.locator("body").innerText()));
  await ctx.close();
}

if (vale("3")) {
  console.log("\n3. A seção aberta continua aberta ao fechar e abrir o histórico");
  const { ctx, page } = await abrir();
  await abrirHistorico(page);
  await clicarSecao(page, "ligacoes");
  await page.locator('button[title="Fechar"]').first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300);
  ok("o histórico fechou", (await page.locator("[data-secao-historico]").count()) === 0);
  await abrirHistorico(page);
  const s = await secoes(page);
  ok("reaberto, as ligações continuam abertas", s.find((x) => x.id === "ligacoes")?.aberta === "sim", q(s));
  const outras = s.filter((x) => x.id !== "ligacoes");
  ok("e as outras continuam recolhidas", outras.length >= 2 && outras.every((x) => x.aberta === "nao"), q(s));
  ok("e as ligações estão à vista", (await page.locator("[data-ligacao-no-historico]").count()) === 4);
  await ctx.close();
}

if (vale("4")) {
  console.log("\n4. Sem a tabela, sem a seção; a leitura que falha é dita");
  {
    const { ctx, page, estouros } = await abrir({ sem: true });
    await abrirHistorico(page);
    const ids = (await secoes(page)).map((x) => x.id);
    ok("sem o 087, a seção das ligações não aparece", !ids.includes("ligacoes") && ids.includes("telefones"), q(ids));
    ok("e nada quebra", estouros.length === 0, estouros.join(" | "));
    await ctx.close();
  }
  {
    const { ctx, page } = await abrir({ recusar: true });
    await abrirHistorico(page);
    const s = await secoes(page);
    ok("com a leitura falhando, a seção aparece com o sinal de falha", s.find((x) => x.id === "ligacoes")?.contagem === "!", q(s));
    await clicarSecao(page, "ligacoes");
    const erro = await page.locator("[data-historico-ligacoes-erro]").innerText().catch(() => "");
    ok("e diz que não conseguiu ler, com o código", /Não consegui ler as ligações/.test(erro) && /PGRST301/.test(erro), erro);
    ok("e não diz 'nenhuma ligação'", (await page.locator("[data-historico-sem-ligacoes]").count()) === 0);
    await ctx.close();
  }
}

if (vale("5")) {
  console.log("\n5. O cliente sem ligação");
  const { ctx, page } = await abrir({ cv: "cv-hl2" });
  await abrirHistorico(page);
  const s = await secoes(page);
  // CT2 tem a ligação da Jenifer; aqui conferimos o cliente que tem uma só.
  ok("a seção diz 1", s.find((x) => x.id === "ligacoes")?.contagem === "1", q(s));
  await clicarSecao(page, "ligacoes");
  const l = await ligacoes(page);
  ok("e mostra a da Jenifer", l.length === 1 && /1 min|2 min|Jenifer|feita/.test(l[0].texto), q(l));
  await ctx.close();
  // E um cliente sem nenhuma: a semente sem ligações.
  const ctx2 = await nav.newContext({ viewport: { width: 1600, height: 900 }, timezoneId: "America/Sao_Paulo" });
  await ctx2.clock.setFixedTime(new Date(AGORA));
  const p2 = await ctx2.newPage();
  const sem = semente(); sem.zorvin_ligacoes = [];
  await p2.addInitScript((d) => { globalThis.__SEMENTE = d; }, sem);
  await ponteDeMentira(ctx2);
  await p2.goto(`${ENDERECO}?conversa=cv-hl&linha=${ADV}`);
  await p2.waitForSelector("[data-conversa-nome]", { timeout: 15000 }).catch(() => {});
  await p2.waitForTimeout(800);
  await abrirHistorico(p2);
  const s2 = await secoes(p2);
  ok("sem nenhuma ligação, a seção diz 0", s2.find((x) => x.id === "ligacoes")?.contagem === "0", q(s2));
  await clicarSecao(p2, "ligacoes");
  ok("e diz que não houve ligação", /Nenhuma ligação/.test(await p2.locator("[data-historico-sem-ligacoes]").innerText().catch(() => "")));
  await ctx2.close();
}

if (vale("6")) {
  console.log("\n6. O celular (390)");
  const { ctx, page, estouros } = await abrir({ largura: 390, altura: 844 });
  await abrirHistorico(page);
  const s = await secoes(page);
  ok("o histórico abre com as seções", s.length >= 3, q(s));
  await clicarSecao(page, "ligacoes");
  ok("as ligações abrem", (await page.locator("[data-ligacao-no-historico]").count()) === 4);
  const larg = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, tela: document.documentElement.clientWidth }));
  ok("nada rola de lado", larg.doc <= larg.tela, q(larg));
  const alto = await page.locator('[data-secao-historico-botao="ligacoes"]').boundingBox().catch(() => null);
  ok("o cabeçalho tem o alvo de dedo (40 pontos)", !!alto && alto.height >= 40, q(alto));
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

const pedidas = CENAS.filter((c) => !TODAS.includes(c));
ok("as cenas pedidas existem", pedidas.length === 0, pedidas.join(", "));
await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
if (falhas) process.exit(1);
