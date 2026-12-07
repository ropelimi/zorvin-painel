// ============================================================
//  A JORNADA DA EQUIPE, NO PAINEL DE NÚMEROS (07/12)
//
//  Pedido do Rodrigo: "Sobre o novo relatório, eu preciso dos dados em tempo
//  real, e poder fazer filtros de datas específicas, departamentos,
//  telefones, usuários, etc." A jornada (o que cada pessoa fez a cada 30
//  minutos) virou uma seção do Painel de números, ao vivo, com os filtros da
//  barra. A conta é do banco (`zorvin_relatorio_jornada`, script 085 da
//  ponte); a bancada a faz pela mesma régua.
//
//  Cenas:
//    1. HOJE: os números da Jenifer, a mais ativa primeiro; o gráfico (as
//       barras, a finalização, a faixa abaixo do normal); o resumo com o
//       ponto de atenção; a tabela.
//    2. AO VIVO: a seção pergunta de novo sozinha, com o fim do período em
//       "agora", e a mensagem nova aparece sem a seção piscar.
//    3. OS FILTROS: a pessoa (pelo nome), e os argumentos que vão ao banco.
//    4. ONTEM: sem "ao vivo", e sem perguntar de novo.
//    5. SEM A FUNÇÃO E COM A FUNÇÃO FALHANDO.
//    6. QUEM NÃO ADMINISTRA: só os números dela.
//    7. O CELULAR (390): nada rola de lado.
//
//  O RELÓGIO FICA PARADO às 14h de hoje em São Paulo (`setFixedTime`): a
//  semente e a tela concordam a qualquer hora em que a prova rodar (a lição
//  de `o-painel-de-gestao`).
// ============================================================
import { abrirNavegador, abrirATela } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const q = (x) => JSON.stringify(x);
const CENAS = (process.env.CENAS || "").split(",").map((s) => s.trim()).filter(Boolean);
const vale = (cena) => !CENAS.length || CENAS.includes(cena);
const TODAS = ["1", "2", "3", "4", "5", "6", "7"];

const nav = await abrirNavegador();

const HOJE = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(Date.now());
const AGORA = Date.parse(`${HOJE}T14:00:00-03:00`);
const as = (hhmm, diasAntes = 0) => new Date(Date.parse(`${HOJE}T${hhmm}:00-03:00`) - diasAntes * 86400e3).toISOString();

const EU = "u1", JEN = "u-jenifer";
const NOMES = { [EU]: "Rodrigo Sousa", [JEN]: "JENIFER ALMEIDA" };
const contato = (k, i) => ({ id: `ct-${k}`, numero: `55119700077${String(i + 1).padStart(2, "0")}`, nome: `CLIENTE ${k}`,
  vantoro_nome: null, nome_zorvin: null, vantoro_cliente_id: null, foto_url: null });
const CLI = ["J1", "J2", "J3", "R1"];
const CT = Object.fromEntries(CLI.map((k, i) => [k, contato(k, i)]));
let ADV = null;
const conversa = (k, campos = {}) => ({
  id: `cv-${k}`, advogado_id: ADV, contato_id: CT[k].id, nao_lidas: 0, arquivada: false, fixada: false, favorita: false,
  frente: null, vantoro_nome: null, digitando_ate: null, tratada_em: null, esperando_desde: null,
  responsavel_id: null, responsavel_em: null, responsavel_por: null,
  ultima_atividade: as("13:30"), ultima_mensagem: "olá", situacao: "aberto", protocolo: null,
  contato: { id: CT[k].id, nome: CT[k].nome, numero: CT[k].numero, foto_url: null }, ...campos,
});
let nMsg = 0;
const msg = (k, quando, por, campos = {}) => ({
  id: `mj-${k}-${++nMsg}`, conversa_id: `cv-${k}`, origem: "advogado", tipo: "texto", texto: "olá",
  criado_em: quando, id_uazapi: `JJ-${k}-${nMsg}`, enviado_por: NOMES[por], enviado_por_id: por, ...campos,
});

// A SEMENTE, com as contas feitas à mão:
//   Jenifer, hoje: 09:00, 09:10, 09:20 (J1), 10:00 (J2), finalizou J2 às
//   10:05, 13:30 (J1) → 2 conversas, 5 mensagens, 1 finalizada; tempo ativo
//   10+10+5 = 25 min; a maior pausa 10:05→13:30 = 205 min (3 h 25 min);
//   das 09:00 às 13:30.
//   A média dela é a do PERÍODO ANTERIOR (o 086): hoje é um dia, e um dia se
//   compara com o mesmo dia da semana anterior (há 7 dias). Nele, 3
//   mensagens às 11:00 → às 11:00 ela costuma mandar 3, e hoje mandou 0:
//   abaixo do normal. Há 3 dias ela mandou 10 às 11:00, e esse dia NÃO entra
//   na comparação de hoje (a régua de antes, 30 dias, o contaria).
//   E 3 às 07:00, antes de ela chegar hoje: abaixo do normal também, mas
//   fora do horário dela, e por isso NÃO é o ponto de atenção. A média de
//   mensagens por dia é 6, e hoje foram 5: abaixo da média.
//   Uma mensagem automática e uma numa conversa arquivada não contam.
//   Eu: uma mensagem às 08:30 (R1).
function semente() {
  return {
    contatos: Object.values(CT),
    conversas: [conversa("J1"), conversa("J2"), conversa("J3", { arquivada: true }), conversa("R1")],
    mensagens: [
      msg("J1", as("09:00"), JEN), msg("J1", as("09:10"), JEN), msg("J1", as("09:20"), JEN),
      msg("J2", as("10:00"), JEN), msg("J1", as("13:30"), JEN),
      msg("J1", as("12:00"), JEN, { automatica: true }),
      msg("J3", as("12:10"), JEN),
      ...[7].flatMap((d) => [msg("J1", as("07:00", d), JEN), msg("J1", as("07:05", d), JEN), msg("J1", as("07:10", d), JEN),
                             msg("J1", as("11:00", d), JEN), msg("J1", as("11:05", d), JEN), msg("J1", as("11:10", d), JEN)]),
      ...Array.from({ length: 10 }, (_, i) => msg("J1", as(`11:${String(i * 3).padStart(2, "0")}`, 3), JEN)),
      msg("R1", as("08:30"), EU),
    ],
    zorvin_tratamentos: [
      { id: "trj-1", conversa_id: "cv-J2", assunto_id: "as-1", quem: JEN, quando: as("10:05"), esperava_desde: null },
      { id: "trj-2", conversa_id: "cv-J2", assunto_id: "as-2", quem: JEN, quando: as("10:05"), esperava_desde: null },
    ],
  };
}

async function aprenderTelefone() {
  const ctx = await nav.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await ctx.newPage();
  await abrirATela(page, "painel");
  const adv = await page.evaluate(() => (globalThis.__TABELAS?.advogados || globalThis.__ADVOGADOS || []).find((a) => a.ativo !== false)?.id
    ?? (globalThis.__TABELAS?.conversas || [])[0]?.advogado_id ?? null);
  await ctx.close();
  return adv;
}
ADV = await aprenderTelefone();
ok("aprendi um telefone da bancada", ADV != null, String(ADV));

async function abrirPainel({ admin = true, largura = 1400, altura = 900, semJornada = false, falha = false, aCada = 0 } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura }, timezoneId: "America/Sao_Paulo",
                                     ...(largura < 600 ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.clock.setFixedTime(new Date(AGORA));
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript((d) => {
    globalThis.__SEMENTE = d.semente;
    globalThis.__SOU_ADMIN = d.admin;
    globalThis.__SEM_JORNADA = d.semJornada;
    globalThis.__JORNADA_FALHA = d.falha;
    globalThis.__JORNADA_A_CADA_MS = d.aCada || 0;
    globalThis.__JORNADAS_PEDIDAS = [];
  }, { semente: semente(), admin, semJornada, falha, aCada });
  await abrirATela(page, "painel");
  // SÓ O QUE A SEMENTE DESTA PROVA PLANTOU: a bancada tem mensagens e
  // cliques de Finalizar de outras provas, e as contas feitas à mão são
  // sobre estes. Tirados no lugar (a bancada lê as mesmas listas), antes de
  // escolher o período, que é o que pergunta de novo.
  await page.evaluate(() => {
    const T = globalThis.__TABELAS;
    const so = (lista, pref) => { const fica = lista.filter((x) => String(x.id).startsWith(pref)); lista.splice(0, lista.length, ...fica); };
    so(T.mensagens, "mj-");
    so(T.zorvin_tratamentos || (T.zorvin_tratamentos = []), "trj-");
  });
  await page.waitForTimeout(800);
  return { ctx, page, estouros };
}

async function escolherPeriodo(page, rotulo) {
  await page.click('[data-teste="abrir-periodo"]');
  await page.locator('[data-grupo="periodo"] button', { hasText: new RegExp(`^${rotulo}$`) }).first().click();
  await page.waitForSelector("[data-jornada-pessoa], [data-jornada-vazia], [data-jornada-erro], [data-jornada-falta]", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
}

const cartao = (page, id) => page.evaluate((id) => {
  const el = document.querySelector(`[data-jornada-pessoa="${id}"]`);
  if (!el) return null;
  const kpi = {};
  el.querySelectorAll("[data-jornada-kpi]").forEach((k) => {
    kpi[k.getAttribute("data-jornada-kpi")] = {
      valor: k.querySelector("[data-valor]")?.textContent.trim(),
      cmp: k.querySelector("[data-comparacao]")?.getAttribute("data-comparacao") || null,
    };
  });
  return {
    kpi,
    barras: [...el.querySelectorAll("[data-jornada-barra]")].map((b) => b.getAttribute("data-jornada-barra")),
    abaixo: [...el.querySelectorAll("[data-jornada-abaixo]")].map((b) => b.getAttribute("data-jornada-abaixo")),
    fin: [...el.querySelectorAll("[data-jornada-fin]")].map((b) => b.getAttribute("data-jornada-fin")),
    media: Boolean(el.querySelector("[data-jornada-media]")),
    resumo: el.querySelector("[data-jornada-resumo]")?.innerText.replace(/\s+/g, " ").trim() || "",
  };
}, id);
const ordem = (page) => page.$$eval("[data-jornada-pessoa]", (ns) => ns.map((n) => n.getAttribute("data-jornada-pessoa")));

// ------------------------------------------------------------
if (vale("1")) {
  console.log("\n1. Hoje: os números, o gráfico e o resumo");
  const { ctx, page, estouros } = await abrirPainel();
  await escolherPeriodo(page, "Hoje");
  ok("a seção da jornada aparece", Boolean(await page.$("[data-secao-do-painel=jornada] [data-jornada]")));
  ok("o atalho da jornada está na barra, depois da equipe",
     q(await page.$$eval("[data-ir-para]", (ns) => ns.map((n) => n.getAttribute("data-ir-para")).slice(2, 4))) === q(["equipe", "jornada"]));
  ok("a Jenifer vem primeiro (mais conversas), depois eu", q(await ordem(page)) === q([JEN, EU]), q(await ordem(page)));
  const c = await cartao(page, JEN);
  ok("conversas: 2 (a arquivada não conta)", c?.kpi.conv?.valor === "2", q(c?.kpi.conv));
  ok("mensagens: 5 (a automática não conta)", c?.kpi.msgs?.valor === "5", q(c?.kpi.msgs));
  ok("finalizou: 1 (um clique de dois assuntos é um)", c?.kpi.fin?.valor === "1", q(c?.kpi.fin));
  ok("tempo ativo: 25 min", c?.kpi.ativo?.valor === "25 min", q(c?.kpi.ativo));
  ok("primeira e última: 09:00 · 13:30", c?.kpi.horario?.valor === "09:00 · 13:30", q(c?.kpi.horario));
  ok("maior pausa: 3 h 25 min", c?.kpi.pausa?.valor === "3 h 25 min", q(c?.kpi.pausa));
  ok("as mensagens se comparam com a média (5 contra 6: abaixo)", c?.kpi.msgs?.cmp === "atencao", q(c?.kpi.msgs));
  ok("as conversas também (2 contra 1: acima)", c?.kpi.conv?.cmp === "bom", q(c?.kpi.conv));
  ok("as barras: 09:00, 10:00 e 13:30", q(c?.barras) === q(["18", "20", "27"]), q(c?.barras));
  ok("a finalização é um ponto às 10:00", q(c?.fin) === q(["20"]), q(c?.fin));
  ok("às 07:00 e às 11:00 está abaixo do normal (a média é 3, hoje 0)", q(c?.abaixo) === q(["14", "22"]), q(c?.abaixo));
  ok("a linha da média está desenhada", c?.media === true);
  const dm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  const semanaPassada = dm(new Date(Date.parse(`${HOJE}T12:00:00-03:00`) - 7 * 86400e3).toISOString());
  const comp = await page.$eval("[data-jornada-comparacao]", (n) => n.innerText).catch(() => "");
  ok("a comparação é com o mesmo dia da semana anterior, e a tela diz qual", comp === semanaPassada, `${comp} / ${semanaPassada}`);
  const leg = await page.$eval(`[data-jornada-pessoa="${JEN}"]`, (n) => n.innerText).catch(() => "");
  ok("a legenda da média diz o período", leg.includes(`Média dela (${semanaPassada})`), leg.slice(0, 300));
  ok("o resumo diz o horário e o ponto de atenção",
     c?.resumo.includes("das 09:00 às 13:30") && c.resumo.includes("Ponto de atenção: das 11:00 às 11:30"), c?.resumo);
  // O PASSE DO MOUSE NUMA BARRA lê a meia hora.
  await page.locator(`[data-jornada-pessoa="${JEN}"] [data-jornada-grafico]`).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const box = await page.locator(`[data-jornada-pessoa="${JEN}"] [data-jornada-grafico]`).boundingBox();
  const meio = await page.evaluate((id) => {
    const svg = document.querySelector(`[data-jornada-pessoa="${id}"] [data-jornada-grafico]`);
    const b = svg.querySelector('[data-jornada-barra="18"]'); const vb = svg.viewBox.baseVal;
    return (Number(b.getAttribute("x")) + Number(b.getAttribute("width")) / 2) / vb.width;
  }, JEN);
  await page.mouse.move(box.x + box.width * meio, box.y + box.height - 10);
  await page.waitForTimeout(200);
  const leitura = await page.$eval(`[data-jornada-pessoa="${JEN}"] [data-jornada-leitura]`, (n) => n.innerText);
  ok("o mouse na barra das 09:00 lê a meia hora", leitura.includes("09:00–09:30") && leitura.includes("3 mensagens"), leitura);
  await page.click(`[data-jornada-pessoa="${JEN}"] [data-jornada-tabela]`);
  await page.waitForTimeout(200);
  const linhas = await page.$$eval(`[data-jornada-pessoa="${JEN}"] [data-jornada-linha]`, (ns) => ns.map((n) => n.getAttribute("data-jornada-linha")));
  ok("a tabela traz as meias horas com alguma coisa", q(linhas) === q(["14", "18", "20", "22", "27"]), q(linhas));
  ok("um dia só: sem a tabela de dias", !(await page.$("[data-jornada-dias]")));
  ok("sem estouro de JavaScript", estouros.length === 0, q(estouros));
  await ctx.close();
}

// ------------------------------------------------------------
if (vale("2")) {
  console.log("\n2. Ao vivo");
  const { ctx, page, estouros } = await abrirPainel({ aCada: 1200 });
  await escolherPeriodo(page, "Hoje");
  const rotulo = await page.$eval("[data-jornada-ao-vivo]", (n) => n.innerText).catch(() => "");
  ok("diz que é ao vivo, com a hora da leitura", /Ao vivo · atualizado às 14:00/.test(rotulo), rotulo);
  const antes = await page.evaluate(() => globalThis.__JORNADAS_PEDIDAS.length);
  // UMA MENSAGEM NOVA chega ao banco (13:45, antes do "agora" das 14h).
  await page.evaluate((m) => { globalThis.__TABELAS.mensagens.push(m); }, msg("J2", as("13:45"), JEN));
  // Vigia: a seção não pode passar por "Lendo…" na releitura.
  await page.evaluate(() => {
    globalThis.__PISCOU = false;
    new MutationObserver(() => { if (document.querySelector("[data-jornada-carregando]")) globalThis.__PISCOU = true; })
      .observe(document.body, { childList: true, subtree: true });
  });
  await page.waitForTimeout(3200);
  const depois = await page.evaluate(() => globalThis.__JORNADAS_PEDIDAS);
  ok("perguntou de novo sozinha", depois.length > antes, `${antes} → ${depois.length}`);
  const ultima = depois[depois.length - 1] || {};
  ok("com o fim do período em agora", ultima.p_ate === new Date(AGORA).toISOString(), ultima.p_ate);
  const c = await cartao(page, JEN);
  ok("a mensagem nova aparece (6)", c?.kpi.msgs?.valor === "6", q(c?.kpi.msgs));
  ok("sem piscar \"Lendo…\" na releitura", !(await page.evaluate(() => globalThis.__PISCOU)));
  ok("sem estouro de JavaScript", estouros.length === 0, q(estouros));
  await ctx.close();
}

// ------------------------------------------------------------
if (vale("3")) {
  console.log("\n3. Os filtros");
  const { ctx, page, estouros } = await abrirPainel();
  await escolherPeriodo(page, "Hoje");
  const ped = await page.evaluate(() => globalThis.__JORNADAS_PEDIDAS.at(-1));
  ok("vai ao banco com o período, o fuso e os filtros", ped && ped.p_desde === new Date(Date.parse(`${HOJE}T00:00:00-03:00`)).toISOString()
     && ped.p_fuso === "America/Sao_Paulo" && "p_telefone" in ped && "p_departamento" in ped && ped.p_quem == null, q(ped));
  await page.click(`[data-jornada-escolher="${JEN}"]`);
  await page.waitForTimeout(1200);
  const ped2 = await page.evaluate(() => globalThis.__JORNADAS_PEDIDAS.at(-1));
  ok("clicar no nome recorta a tela na pessoa (p_quem)", ped2?.p_quem === JEN, q(ped2));
  ok("e a jornada mostra só ela", q(await ordem(page)) === q([JEN]), q(await ordem(page)));
  await escolherPeriodo(page, "7 dias");
  ok("num período de vários dias, uma pessoa só: a tabela de dias", Boolean(await page.$("[data-jornada-dias]")));
  const kpi = (await cartao(page, JEN))?.kpi || {};
  ok("e os números são por dia", /\d/.test(kpi.msgs?.valor || "") && (await page.$eval(`[data-jornada-kpi="msgs"]`, (n) => n.innerText)).includes("por dia"));
  ok("sem estouro de JavaScript", estouros.length === 0, q(estouros));
  await ctx.close();
}

// ------------------------------------------------------------
if (vale("4")) {
  console.log("\n4. Ontem: sem ao vivo");
  const { ctx, page, estouros } = await abrirPainel({ aCada: 1000 });
  await escolherPeriodo(page, "Ontem");
  ok("sem o selo de ao vivo", !(await page.$("[data-jornada-ao-vivo]")));
  const antes = await page.evaluate(() => globalThis.__JORNADAS_PEDIDAS.length);
  await page.waitForTimeout(2500);
  const depois = await page.evaluate(() => globalThis.__JORNADAS_PEDIDAS.length);
  ok("e não pergunta de novo sozinha", depois === antes, `${antes} → ${depois}`);
  ok("ontem ninguém trabalhou: diz isso", Boolean(await page.$("[data-jornada-vazia]")));
  ok("sem estouro de JavaScript", estouros.length === 0, q(estouros));
  await ctx.close();
}

// ------------------------------------------------------------
if (vale("5")) {
  console.log("\n5. Sem a função, e a função falhando");
  {
    const { ctx, page } = await abrirPainel({ semJornada: true });
    await escolherPeriodo(page, "Hoje");
    ok("quem administra lê que falta a atualização 085", (await page.$eval("[data-jornada-falta]", (n) => n.innerText).catch(() => "")).includes("085"));
    await ctx.close();
  }
  {
    const { ctx, page } = await abrirPainel({ semJornada: true, admin: false });
    await escolherPeriodo(page, "Hoje");
    ok("quem atende não vê a seção", !(await page.$("[data-jornada]")));
    await ctx.close();
  }
  {
    const { ctx, page } = await abrirPainel({ falha: true });
    await escolherPeriodo(page, "Hoje");
    const t = await page.$eval("[data-jornada-erro]", (n) => n.innerText).catch(() => "");
    ok("a falha é dita, com o código", t.includes("57014"), t);
    ok("e não vira \"ninguém trabalhou\"", !(await page.$("[data-jornada-vazia]")));
    await ctx.close();
  }
}

// ------------------------------------------------------------
if (vale("6")) {
  console.log("\n6. Quem não administra");
  const { ctx, page, estouros } = await abrirPainel({ admin: false });
  await escolherPeriodo(page, "Hoje");
  ok("vê só a si mesmo", q(await ordem(page)) === q([EU]), q(await ordem(page)));
  ok("e a frase diz que são os seus números", (await page.$eval("[data-jornada]", (n) => n.innerText)).includes("os seus números"));
  ok("o nome não é botão", !(await page.$("[data-jornada-escolher]")));
  ok("sem estouro de JavaScript", estouros.length === 0, q(estouros));
  await ctx.close();
}

// ------------------------------------------------------------
if (vale("7")) {
  console.log("\n7. O celular (390)");
  const { ctx, page, estouros } = await abrirPainel({ largura: 390, altura: 844 });
  await escolherPeriodo(page, "Hoje");
  const r = await page.evaluate(() => {
    const tela = document.querySelector("[data-tela=painel]");
    const sec = document.querySelector("[data-jornada]");
    const w = document.documentElement.clientWidth;
    const fora = [...(sec ? sec.querySelectorAll("*") : [])].filter((el) => {
      const b = el.getBoundingClientRect();
      if (!b.width) return false;
      let p = el.parentElement; while (p && p !== sec) { if (getComputedStyle(p).overflowX !== "visible") return false; p = p.parentElement; }
      return b.right > w + 1 || b.left < -1;
    }).length;
    return { rola: tela.scrollWidth > tela.clientWidth + 1, fora, tem: Boolean(sec) };
  });
  ok("a seção aparece no celular", r.tem);
  ok("a tela não rola de lado", !r.rola);
  ok("nada da jornada sai da tela", r.fora === 0, String(r.fora));
  // UMA PESSOA E VÁRIOS DIAS: a tabela dos dias rola dentro do cartão, e não
  // alarga o cartão (foi o que `o-painel-de-gestao` pegou na primeira escrita).
  await page.click(`[data-jornada-escolher="${JEN}"]`);
  await page.waitForTimeout(800);
  await escolherPeriodo(page, "7 dias");
  const r2 = await page.evaluate(() => {
    const tela = document.querySelector("[data-tela=painel]");
    const c = document.querySelector("[data-jornada-pessoa]");
    return { dias: Boolean(document.querySelector("[data-jornada-dias]")), rola: tela.scrollWidth > tela.clientWidth + 1,
             cartao: c ? Math.round(c.getBoundingClientRect().right) : 0, w: document.documentElement.clientWidth };
  });
  ok("com uma pessoa e 7 dias, a tabela dos dias aparece", r2.dias);
  ok("e o cartão não passa da tela (a tela não rola de lado)", !r2.rola && r2.cartao <= r2.w, q(r2));
  ok("sem estouro de JavaScript", estouros.length === 0, q(estouros));
  await ctx.close();
}

const pedidas = CENAS.filter((c) => !TODAS.includes(c));
ok("toda cena pedida em CENAS existe", pedidas.length === 0, q(pedidas));

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
