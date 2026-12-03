// TAREFAS E LEMBRETES — AS TAREFAS DO ZORVIN SAÍRAM (02/12)
//
// Esta prova nasceu em 06/10 com as tarefas e lembretes do Zorvin (o terceiro
// passo para CRM). Em 02/12, a pedido do Rodrigo, as tarefas do Zorvin
// saíram: o script 081 da ponte apagou todas, e o painel tirou o sino da
// barra, o "Lembrar" e o selo da tarefa na linha do número, os itens do menu
// e a tela de Tarefas (`?tela=tarefas` abre as conversas). O lembrete passou
// a vir da OS do Vantoro (`as-tarefas-atrasadas-da-os`).
//
// As conferências foram INVERTIDAS, e não apagadas: o que provava que as
// tarefas existiam prova agora que elas NÃO voltam — com a tabela das tarefas
// plantada com tarefas abertas, vencidas e de hoje, que é o caso em que o
// painel de antes desenharia tudo. E a linha do número, que dividia espaço
// com o selo da tarefa, continua sem nada por cima do responsável.
//
// O QUE ESTA PROVA GUARDA:
//   1. no computador, com tarefas no banco: sem o sino, sem o item no menu do
//      topo, sem a opção "Com tarefa para hoje" nos Filtros, sem o selo nem o
//      "Lembrar" na conversa, e sem aviso de lembrete;
//   2. `?tela=tarefas` abre as conversas, e não uma tela de tarefas;
//   3. a linha do número: só o responsável, inteiro e pintado, em várias
//      larguras;
//   4. no celular (390): sem o selo, sem o item no ⋮ da conversa.
import { abrirNavegador, ENDERECO, abrirFiltros } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();

async function telefoneQueAbre() {
  const ctx = await nav.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(1200);
  const r = await page.evaluate(() => {
    const cid = document.querySelector("[data-conversa-id]")?.getAttribute("data-conversa-id");
    const c = (globalThis.__TABELAS.conversas || []).find((x) => String(x.id) === String(cid));
    const a = c && (globalThis.__TABELAS.advogados || []).find((x) => String(x.id) === String(c.advogado_id));
    return a ? { adv: a.id, dep: a.departamento_id } : null;
  });
  await ctx.close();
  return r;
}

const ABRE = await telefoneQueAbre();
ok("aprendi qual telefone o painel abre", Boolean(ABRE), JSON.stringify(ABRE));
if (!ABRE) { await nav.close(); process.exit(1); }
const { adv: ADV, dep: DEP } = ABRE;

const agora = Date.now();
const iso = (ms) => new Date(ms).toISOString();
const NOMES = { a: "TAREFA ANA ATRASADA", b: "TAREFA BRUNO AMANHA", c: "TAREFA CARLA LIVRE", d: "TAREFA DIEGO COLEGA" };
const contato = (k, n) => ({ id: `ct-t${k}`, numero: `55119700055${n}`, nome: NOMES[k], vantoro_nome: null,
                              nome_zorvin: null, vantoro_cliente_id: null, foto_url: null });
const conversa = (k, n) => ({
  id: `cv-t${k}`, advogado_id: ADV, contato_id: `ct-t${k}`, nao_lidas: 0,
  arquivada: false, fixada: false, favorita: false, ultima_atividade: iso(agora - n * 60e3), ultima_mensagem: "oi",
  frente: null, vantoro_nome: null, digitando_ate: null,
  contato: { id: `ct-t${k}`, nome: NOMES[k], numero: `55119700055${n}`, foto_url: null },
});
const tarefa = (id, k, texto, vence, para, extra = {}) => ({
  id, conversa_id: `cv-t${k}`, texto, vence_em: iso(vence), para_quem: para,
  criada_por: "u1", criada_em: iso(agora - 86400e3), feita_em: null, feita_por: null, ...extra,
});
// A DE HOJE QUE AINDA NÃO VENCEU só existe se ainda houver dia: perto da
// meia-noite ela cairia amanhã e a conta de "hoje" mediria outra coisa.
const fimDoDia = new Date(agora); fimDoDia.setHours(23, 59, 0, 0);
const TEM_HOJE = fimDoDia.getTime() - agora > 10 * 60e3;
const SEMENTE = {
  contatos: ["a", "b", "c", "d"].map((k, i) => contato(k, `0${i + 1}`)),
  conversas: ["a", "b", "c", "d"].map((k, i) => conversa(k, i + 1)),
  mensagens: ["a", "b", "c", "d"].map((k) => ({ id: `m-t${k}`, conversa_id: `cv-t${k}`, origem: "contato",
                                               tipo: "texto", texto: "oi", criado_em: iso(agora - 3600e3) })),
  zorvin_tarefas: [
    // MINHA, venceu há 40 min: atrasada, e toca ao abrir (dentro das 12h).
    tarefa("tf-1", "a", "Ligar para a Ana confirmar o acordo", agora - 40 * 60e3, "u1"),
    // MINHA, vence amanhã: não conta no número, não toca.
    tarefa("tf-2", "b", "Cobrar o comprovante do Bruno", agora + 26 * 3600e3, "u1"),
    // DA COLEGA, venceu há 20 min: atrasada para ela, e NÃO toca para mim.
    tarefa("tf-3", "d", "Mandar a minuta para o Diego", agora - 20 * 60e3, "u-jenifer"),
    // MINHA, venceu há 30 horas: atrasada, conta, mas NÃO toca (fora da janela).
    tarefa("tf-4", "a", "Tarefa velha de ontem", agora - 30 * 3600e3, "u1"),
    // MINHA E JÁ FEITA: não conta em lugar nenhum.
    tarefa("tf-5", "c", "Já resolvido com a Carla", agora - 2 * 3600e3, "u1",
           { feita_em: iso(agora - 3600e3), feita_por: "u1" }),
    ...(TEM_HOJE ? [tarefa("tf-6", "c", "Retornar para a Carla hoje", agora + 5 * 60e3, "u1")] : []),
  ],
};

async function abrirPainel({ semTarefas = false, semEfeito = [], erroNaGravacao = {}, recusarLeitura = [],
                             largura = 1920, altura = 900, avisadas = null, semente = SEMENTE,
                             ficha = "nao" } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura } });
  const estouros = [];
  // EM TODA GUIA DO CONTEXTO: desde 02/11 a tela de tarefas, o funil e a
  // conversa aberta por eles são guias novas, e nascem com a semente.
  ctx.on("page", (p) => {
    p.on("pageerror", (e) => estouros.push(e.message));
    p.on("dialog", (d) => d.accept());
  });
  // TODAS AS BANDEIRAS EM TODA ABERTURA — `addInitScript` acumula.
  await ctx.addInitScript((d) => {
    globalThis.__SEMENTE = d.semente;
    globalThis.__SEM_TAREFAS = d.semTarefas;
    globalThis.__ESCRITA_SEM_EFEITO = d.semEfeito;
    globalThis.__ERRO_NA_GRAVACAO = d.erroNaGravacao;
    globalThis.__RECUSAR_LEITURA = d.recusarLeitura;
    try {
      localStorage.setItem("zorvin_ficha_fixa", d.ficha);
      // SÓ NA GUIA DAS CONVERSAS: a guia nova (`?tela=`, `?conversa=`) tem um
      // `sessionStorage` só dela, e apagaria as marcas do que já tocou — que
      // o armazenamento divide entre as guias.
      if (!/[?&](tela|conversa)=/.test(location.search)) {
        if (d.avisadas) localStorage.setItem("zorvin-tarefas-avisadas", JSON.stringify(d.avisadas));
        else if (!sessionStorage.getItem("ja-abri")) localStorage.removeItem("zorvin-tarefas-avisadas");
        sessionStorage.setItem("ja-abri", "1");
      }
    } catch (_) { /* sem armazenamento */ }
    // A NOTIFICAÇÃO É ESPIONADA, e não desligada: uma bancada que a calasse
    // aprovaria um painel que nunca avisa ninguém.
    globalThis.__NOTIFICACOES = [];
    globalThis.Notification = class {
      constructor(titulo, opc) { globalThis.__NOTIFICACOES.push({ titulo, corpo: opc && opc.body }); }
      static get permission() { return "granted"; }
      static requestPermission() { return Promise.resolve("granted"); }
    };
    globalThis.__AVISOS_VISTOS = [];
    setInterval(() => {
      const el = document.querySelector("[data-aviso]");
      const t = el && el.innerText.trim();
      const v = globalThis.__AVISOS_VISTOS;
      if (t && v[v.length - 1] !== t) v.push(t);
    }, 50);
  }, { semente, semTarefas, semEfeito, erroNaGravacao, recusarLeitura, avisadas, ficha });
  const page = await ctx.newPage();
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(1500);
  return { ctx, page, estouros };
}

/** Clique GUARDADO: num elemento que não existe, `click()` estoura a prova. */
async function clicar(loc) {
  if (!(await loc.count())) return false;
  try { await loc.first().click({ timeout: 3000 }); } catch (_) { return false; }
  return true;
}
async function abrirConversa(page, nome) {
  await clicar(page.locator(`[data-conversa-nome="${nome}"]`));
  await page.waitForTimeout(1200);
}

const avisosVistos = (page) => page.evaluate(() => (globalThis.__AVISOS_VISTOS || []).join(" | "));
const notificacoes = (page) => page.evaluate(() => (globalThis.__NOTIFICACOES || []).map((n) => n.titulo));

// ------------------------------------------------------------------
console.log("\n1. No computador, com tarefas no banco, nada das tarefas aparece");
{
  const { ctx, page, estouros } = await abrirPainel();
  ok("as tarefas estão plantadas no banco",
     (await page.evaluate(() => (globalThis.__TABELAS.zorvin_tarefas || []).length)) >= 5);
  ok("sem o sino na barra", (await page.locator("[data-abrir-tarefas]").count()) === 0);
  ok("sem o número do sino", (await page.locator("[data-selo-tarefas]").count()) === 0);
  ok("a ampulheta continua na barra", (await page.locator("[data-abrir-esperando]").count()) === 1);
  ok("abri o menu do topo", await clicar(page.getByRole("button", { name: "Menu", exact: true })));
  await page.waitForTimeout(300);
  ok("sem o item no menu do topo", (await page.locator("[data-abrir-tarefas-menu]").count()) === 0);
  ok("e o Esperando resposta continua no menu", (await page.locator("[data-abrir-esperando-menu]").count()) === 1);
  await page.keyboard.press("Escape");
  ok("abri a seção Tags dos Filtros", await abrirFiltros(page, "tags"));
  const texto = await page.locator("[data-painel-de-filtros]").innerText().catch(() => "");
  ok("sem 'Com tarefa para hoje' nos Filtros",
     (await page.locator("[data-tarefas-opcao]").count()) === 0 && !/tarefa para hoje/i.test(texto), texto.slice(0, 200));
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await abrirConversa(page, NOMES.a);
  ok("a conversa abriu", (await page.locator("[data-linha-do-numero]").count()) === 1);
  ok("sem o selo da tarefa na conversa", (await page.locator("[data-tarefa-da-conversa]").count()) === 0);
  ok("sem o Lembrar", (await page.locator("[data-nova-tarefa]").count()) === 0);
  ok("sem o menu das tarefas", (await page.locator("[data-menu-tarefas]").count()) === 0);
  // A tarefa da Ana venceu há 40 min: no painel de antes ela tocava ao abrir.
  await page.waitForTimeout(1500);
  ok("sem aviso de lembrete", !/Lembrete/i.test(await avisosVistos(page)), await avisosVistos(page));
  const notif = await notificacoes(page);
  ok("sem notificação de lembrete", !notif.some((t) => /lembrete|tarefa/i.test(t || "")), JSON.stringify(notif));
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ------------------------------------------------------------------
console.log("\n2. ?tela=tarefas abre as conversas");
{
  const ctx = await nav.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript((s) => { globalThis.__SEMENTE = s; }, SEMENTE);
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.goto(ENDERECO + "?tela=tarefas");
  await page.waitForSelector("[data-conversa-nome]", { timeout: 20000 }).catch(() => {});
  ok("abre a lista de conversas", (await page.locator("[data-conversa-nome]").count()) > 0);
  ok("e não a tela de tarefas", (await page.locator('[data-tela="tarefas"]').count()) === 0
     && (await page.locator("[data-guia-abrindo]").count()) === 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ------------------------------------------------------------------
console.log("\n3. A linha do número: só o responsável, inteiro");
// O selo da tarefa dividia esta linha com o responsável (e, até 02/12, com a
// etapa), e a prova de 06/10 conferia que nenhum se sobrepunha. Sem a tarefa,
// o que fica é o responsável: ele tem de estar lá, inteiro e pintado.
for (const [largura, ficha] of [[1280, "nao"], [1366, "nao"], [1400, "sim"], [1920, "sim"]]) {
  const { ctx, page } = await abrirPainel({ largura, ficha });
  await abrirConversa(page, NOMES.a);
  const m = await page.evaluate(() => {
    const linha = document.querySelector("[data-linha-do-numero]");
    if (!linha) return null;
    const l = linha.getBoundingClientRect();
    const e = document.querySelector("[data-responsavel-da-conversa]");
    if (!e) return { responsavel: false, tarefa: document.querySelectorAll("[data-tarefa-da-conversa]").length };
    const r = e.getBoundingClientRect();
    const no = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { responsavel: true, tarefa: document.querySelectorAll("[data-tarefa-da-conversa]").length,
             pintado: Boolean(no && (e === no || e.contains(no))),
             cortado: e.scrollWidth > e.clientWidth + 1, fora: r.right > l.right + 0.5 };
  });
  ok(`${largura} (ficha ${ficha}): o responsável está na linha, e o selo da tarefa não`,
     m && m.responsavel && m.tarefa === 0, JSON.stringify(m));
  ok(`${largura} (ficha ${ficha}): pintado, sem corte e dentro da linha`,
     m && m.pintado && !m.cortado && !m.fora, JSON.stringify(m));
  await ctx.close();
}

// ------------------------------------------------------------------
console.log("\n4. No celular (390), as tarefas também não voltam");
{
  const { ctx, page, estouros } = await abrirPainel({ largura: 390, altura: 844 });
  ok("sem o sino na barra", (await page.locator("[data-abrir-tarefas]").count()) === 0);
  await abrirConversa(page, NOMES.a);
  ok("a conversa abriu", (await page.locator("[data-linha-do-numero]").count()) === 1);
  ok("sem o selo da tarefa na linha", (await page.locator("[data-tarefa-da-conversa]").count()) === 0);
  ok("abri o ⋮ da conversa", await clicar(page.locator('[aria-label="Mais opções desta conversa"]')));
  await page.waitForTimeout(300);
  ok("e ele não tem o item das tarefas", (await page.locator("[data-menu-tarefa-item]").count()) === 0);
  ok("sem o menu das tarefas", (await page.locator("[data-menu-tarefas]").count()) === 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
