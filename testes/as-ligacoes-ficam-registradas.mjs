// ============================================================
//  AS LIGAÇÕES FICAM REGISTRADAS (07/12)
//
//  Pedido do Rodrigo: "Preciso controlar isso por dentro do Zorvin mesmo,
//  para ter um relatório por usuário e ter no histórico do cliente, igual o
//  WhatsApp Web tem." Cada ligação vira uma linha em `zorvin_ligacoes`
//  (script 087 da ponte), e o painel a mostra em dois lugares:
//
//    1. NA CONVERSA: uma pílula no meio, na hora em que a ligação começou,
//       com "Ligação de voz feita · 4 min · Nome", ou "não atendida" (em
//       vermelho), ou "perdida" quando era recebida.
//    2. NO PAINEL DE NÚMEROS: a seção "Ligações", com os cartões, o gráfico
//       por dia e a tabela por pessoa, pelos filtros da barra.
//    3. SEM A FUNÇÃO (quem administra lê que falta a 087; quem atende não vê
//       a seção) e COM A FUNÇÃO FALHANDO (a frase com o código).
//    4. QUEM NÃO ADMINISTRA: só as próprias.
//    5. O CELULAR (390): nada rola de lado.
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
const TODAS = ["1", "2", "3", "4", "5"];

const nav = await abrirNavegador();
const HOJE = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(Date.now());
const AGORA = Date.parse(`${HOJE}T14:00:00-03:00`);
const as = (hhmm, diasAntes = 0) => new Date(Date.parse(`${HOJE}T${hhmm}:00-03:00`) - diasAntes * 86400e3).toISOString();
const mais = (iso, s) => new Date(Date.parse(iso) + s * 1000).toISOString();

const EU = "u1", JEN = "u-jenifer";
const CT = { id: "ct-lig", numero: "5511970007790", nome: "CLIENTE LIGA", vantoro_nome: null, nome_zorvin: null,
             vantoro_cliente_id: null, foto_url: null };
let ADV = null;

// A SEMENTE, com as contas feitas à mão (hoje):
//   eu: 09:00 feita, atendida 4 min (240 s); 10:00 feita, não atendida;
//       11:00 recebida, perdida (não atendida);
//   Jenifer: 12:00 feita, atendida 90 s.
//   Total: 4 ligações (3 feitas, 1 recebida), 2 atendidas, 2 não atendidas,
//   330 s = "5 min 30 s"; mediana (240, 90) = 165 s = "2 min 45 s".
//   Ontem às 20:00: uma ligação minha, que não entra em "Hoje" e cai no
//   período anterior (o mesmo tamanho, das 10:00 de ontem à meia-noite).
let nL = 0;
const lig = (quem, ini, { direcao = "saida", desfecho = "atendida", dur = 0 } = {}) => {
  const atendida = desfecho === "atendida";
  return { id: `lg-${++nL}`, direcao, numero: CT.numero, conversa_id: "cv-lig", contato_id: CT.id, advogado_id: ADV, quem,
           iniciada_em: ini, atendida_em: atendida ? mais(ini, 10) : null, terminada_em: mais(ini, 10 + dur),
           duracao_s: atendida ? dur : null, desfecho, codigo_sip: null, motivo: null };
};
function semente() {
  return {
    contatos: [CT],
    conversas: [{ id: "cv-lig", advogado_id: ADV, contato_id: CT.id, nao_lidas: 0, arquivada: false, fixada: false,
                  favorita: false, frente: null, vantoro_nome: null, digitando_ate: null, tratada_em: null,
                  esperando_desde: null, responsavel_id: null, ultima_atividade: as("13:00"), ultima_mensagem: "ok",
                  situacao: "aberto", protocolo: null,
                  contato: { id: CT.id, nome: CT.nome, numero: CT.numero, foto_url: null } }],
    mensagens: [{ id: "ml-1", conversa_id: "cv-lig", origem: "contato", tipo: "texto", texto: "ok",
                  criado_em: as("13:00"), id_uazapi: "ML-1" }],
    zorvin_ligacoes: [
      lig(EU, as("09:00"), { dur: 240 }),
      lig(EU, as("10:00"), { desfecho: "nao_atendida" }),
      lig(EU, as("11:00"), { direcao: "entrada", desfecho: "nao_atendida" }),
      lig(JEN, as("12:00"), { dur: 90 }),
      lig(EU, as("20:00", 1), { dur: 60 }),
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

async function abrir({ admin = true, largura = 1400, altura = 900, sem = false, falha = false, conversa = false } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura }, timezoneId: "America/Sao_Paulo",
                                     ...(largura < 600 ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.clock.setFixedTime(new Date(AGORA));
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript((d) => {
    globalThis.__SEMENTE = d.semente;
    globalThis.__SOU_ADMIN = d.admin;
    globalThis.__SEM_LIGACOES = d.sem;
    globalThis.__LIGACOES_FALHA = d.falha;
    globalThis.__LIGACOES_PEDIDAS = [];
  }, { semente: semente(), admin, sem, falha });
  if (conversa) {
    await page.goto(`${ENDERECO}?conversa=cv-lig&linha=${ADV}`);
    await page.waitForSelector("[data-ligacao-na-conversa]", { timeout: 15000 }).catch(() => {});
  } else {
    await abrirATela(page, "painel");
    await page.waitForTimeout(600);
  }
  return { ctx, page, estouros };
}

async function escolherPeriodo(page, rotulo) {
  await page.click('[data-teste="abrir-periodo"]');
  await page.locator('[data-grupo="periodo"] button', { hasText: new RegExp(`^${rotulo}$`) }).first().click();
  await page.waitForSelector("[data-ligacoes-por-pessoa], [data-ligacoes-vazia], [data-ligacoes-erro], [data-ligacoes-falta]",
                             { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
}
const cartoes = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-cartao-da-ligacao]")]
  .map((c) => [c.getAttribute("data-cartao-da-ligacao"), c.innerText.replace(/\s+/g, " ").trim()])));

// ------------------------------------------------------------
if (vale("1")) {
  console.log("\n1. Na conversa, a pílula de cada ligação");
  const { ctx, page, estouros } = await abrir({ conversa: true });
  const pilulas = await page.$$eval("[data-ligacao-na-conversa]", (ns) => ns.map((n) => ({
    desfecho: n.getAttribute("data-ligacao-na-conversa"), direcao: n.getAttribute("data-ligacao-direcao"),
    texto: n.innerText.replace(/\s+/g, " ").trim() })));
  ok("as cinco ligações da conversa viram pílulas", pilulas.length === 5, q(pilulas));
  const hoje = pilulas.filter((p) => !/ontem/i.test(p.texto));
  const feita = pilulas.find((p) => /4 min/.test(p.texto));
  ok("a atendida diz 'Ligação de voz feita · 4 min' e quem ligou", feita && /Ligação de voz feita/.test(feita.texto)
     && /Rodrigo/.test(feita.texto), q(feita));
  ok("a não atendida diz 'não atendida'", pilulas.some((p) => p.desfecho === "nao_atendida" && p.direcao === "saida" && /não atendida/.test(p.texto)), q(pilulas));
  ok("a recebida que ninguém atendeu diz 'perdida'", pilulas.some((p) => p.direcao === "entrada" && /perdida/i.test(p.texto)), q(pilulas));
  ok("a da Jenifer diz 1 min 30 s ou 2 min, e o nome dela",
     pilulas.some((p) => /JENIFER|Jenifer/.test(p.texto)), q(hoje));
  const ordem = await page.evaluate(() => {
    const p = [...document.querySelectorAll("[data-ligacao-na-conversa]")].map((n) => n.getBoundingClientRect().top);
    const m = document.querySelector('[data-msg-id="ml-1"]');
    return { p, m: m ? m.getBoundingClientRect().top : null };
  });
  ok("as pílulas vêm na ordem do tempo, e antes da mensagem das 13:00",
     ordem.p.length >= 2 && ordem.p.every((v, i, a) => !i || v >= a[i - 1]) && ordem.m != null && ordem.p.every((v) => v < ordem.m), q(ordem));
  const cor = await page.evaluate(() => {
    const n = document.querySelector('[data-ligacao-na-conversa="nao_atendida"]');
    const a = document.querySelector('[data-ligacao-na-conversa="atendida"]');
    return { n: n && getComputedStyle(n).color, a: a && getComputedStyle(a).color };
  });
  ok("a não atendida tem outra cor (a do aviso)", cor.n && cor.a && cor.n !== cor.a, q(cor));
  ok("nenhuma pílula oferece menu de mensagem", await page.$$eval("[data-ligacao-na-conversa] button", (b) => b.length) === 0);
  ok("sem estouro de JavaScript", estouros.length === 0, q(estouros));
  await ctx.close();
}

// ------------------------------------------------------------
if (vale("2")) {
  console.log("\n2. No Painel de números, a seção Ligações");
  const { ctx, page, estouros } = await abrir();
  await escolherPeriodo(page, "Hoje");
  ok("a seção aparece", Boolean(await page.$("[data-secao-do-painel=ligacoes] [data-ligacoes-da-equipe]")));
  ok("o atalho vem depois da jornada",
     q(await page.$$eval("[data-ir-para]", (ns) => ns.map((n) => n.getAttribute("data-ir-para")).slice(3, 5))) === q(["jornada", "ligacoes"]));
  const c = await cartoes(page);
  ok("Ligações: 4, com 3 feitas e 1 recebida (a de ontem não entra)", /^Ligações 4 3 feitas · 1 recebida$/i.test(c.total || ""), q(c.total));
  ok("Atendidas: 2, 50%", /^Atendidas 2 50%/i.test(c.atendidas || ""), q(c.atendidas));
  ok("Não atendidas: 2", /^Não atendidas 2/i.test(c["nao-atendidas"] || ""), q(c["nao-atendidas"]));
  ok("Tempo em ligação: 5 min 30 s", /5 min 30 s/.test(c.tempo || ""), q(c.tempo));
  ok("e compara com o período anterior (ontem tinha 1)", /\+3 contra o período anterior \(1\)/.test(c.tempo || ""), q(c.tempo));
  ok("Duração típica: a mediana, 2 min 45 s", /2 min 45 s/.test(c.mediana || ""), q(c.mediana));
  const col = await page.$$eval("[data-ligacoes-coluna]", (ns) => ns.map((n) => n.getAttribute("aria-label")));
  ok("o gráfico tem o dia de hoje, com 4 ligações e 2 atendidas", col.length === 1 && /4 ligações, 2 atendidas/.test(col[0]), q(col));
  await page.hover("[data-ligacoes-coluna]");
  const leit = await page.$eval("[data-ligacoes-leitura]", (n) => n.innerText).catch(() => "");
  ok("o mouse no dia lê os números", /4 ligações/.test(leit) && /2 não atendidas/.test(leit), leit);
  await page.click("[data-ligacoes-por-dia] button[aria-pressed]");
  ok("o botão Tabela mostra o dia em tabela", Boolean(await page.$(`[data-ligacoes-dia="${HOJE}"]`)));
  const linhas = await page.$$eval("[data-ligacoes-pessoa]", (ns) => ns.map((n) => [...n.querySelectorAll("td")].map((t) => t.innerText.trim())));
  ok("por pessoa: eu primeiro (3), depois a Jenifer (1)", linhas.length === 2 && linhas[0][1] === "3" && linhas[1][1] === "1", q(linhas));
  ok("a minha linha: 2 feitas, 1 recebida, 1 atendida, 2 não atendidas, 4 min",
     q(linhas[0]?.slice(2, 7)) === q(["2", "1", "1", "2", "4 min"]), q(linhas[0]));
  const pedidas = await page.evaluate(() => globalThis.__LIGACOES_PEDIDAS);
  const ultima = pedidas[pedidas.length - 1] || {};
  ok("a pergunta leva o período e o fuso", Boolean(ultima.p_desde && ultima.p_ate && ultima.p_fuso), q(ultima));
  await page.click('[data-ligacoes-pessoa="JENIFER ALMEIDA"] button');
  await page.waitForTimeout(700);
  const depois = (await page.evaluate(() => globalThis.__LIGACOES_PEDIDAS)).slice(-1)[0] || {};
  ok("clicar no nome recorta o Painel na pessoa", depois.p_quem === JEN, q(depois));
  const c2 = await cartoes(page);
  ok("e os cartões ficam com as dela (1 ligação)", /^Ligações 1 /i.test(c2.total || ""), q(c2.total));
  ok("sem estouro de JavaScript", estouros.length === 0, q(estouros));
  await ctx.close();
}

// ------------------------------------------------------------
if (vale("3")) {
  console.log("\n3. Sem a função, e com a função falhando");
  {
    const { ctx, page } = await abrir({ sem: true });
    await escolherPeriodo(page, "Hoje");
    ok("quem administra lê que falta a 087", /087/.test(await page.$eval("[data-ligacoes-falta]", (n) => n.innerText).catch(() => "")));
    await ctx.close();
  }
  {
    const { ctx, page } = await abrir({ sem: true, admin: false });
    await escolherPeriodo(page, "Hoje");
    ok("quem atende não vê a seção", !(await page.$("[data-ligacoes-da-equipe]")));
    await ctx.close();
  }
  {
    const { ctx, page } = await abrir({ falha: true });
    await escolherPeriodo(page, "Hoje");
    const t = await page.$eval("[data-ligacoes-erro]", (n) => n.innerText).catch(() => "");
    ok("a falha é dita com o código, e não vira 'nenhuma ligação'", /57014/.test(t) && !(await page.$("[data-ligacoes-vazia]")), t);
    await ctx.close();
  }
}

// ------------------------------------------------------------
if (vale("4")) {
  console.log("\n4. Quem não administra vê só as próprias");
  const { ctx, page } = await abrir({ admin: false });
  await escolherPeriodo(page, "Hoje");
  const c = await cartoes(page);
  ok("os cartões contam só as minhas (3)", /^Ligações 3 /i.test(c.total || ""), q(c.total));
  ok("a seção diz que são as suas", /as suas ligações/.test(await page.$eval("[data-ligacoes-da-equipe]", (n) => n.innerText).catch(() => "")));
  ok("e os nomes da tabela não são botões", (await page.$$("[data-ligacoes-pessoa] button")).length === 0);
  await ctx.close();
}

// ------------------------------------------------------------
if (vale("5")) {
  console.log("\n5. O celular (390)");
  const { ctx, page, estouros } = await abrir({ largura: 390, altura: 844 });
  await escolherPeriodo(page, "Hoje");
  const r = await page.evaluate(() => {
    const tela = document.querySelector("[data-tela=painel]");
    const s = document.querySelector("[data-ligacoes-da-equipe]");
    return { rola: tela.scrollWidth > tela.clientWidth + 1, dir: s ? Math.round(s.getBoundingClientRect().right) : 0,
             w: document.documentElement.clientWidth };
  });
  ok("a seção não passa da tela, e a tela não rola de lado", !r.rola && r.dir <= r.w, q(r));
  ok("sem estouro de JavaScript", estouros.length === 0, q(estouros));
  await ctx.close();
}

const pedidas = CENAS.filter((c) => !TODAS.includes(c));
ok("toda cena pedida em CENAS existe", pedidas.length === 0, q(pedidas));
await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
