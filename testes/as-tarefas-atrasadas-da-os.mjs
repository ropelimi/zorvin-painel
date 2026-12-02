// AS TAREFAS ATRASADAS DA OS, AO ABRIR A CONVERSA (02/12)
//
// Pedido do Rodrigo: as tarefas do Zorvin saíram (todas apagadas pelo script
// 081 da ponte; o "Lembrar", a tela de Tarefas e o sino também), e o lembrete
// passou a vir do Vantoro: "O Zorvin puxar a OS, que é algo que já faz e
// mostra na 'Ficha no Vantoro' mas também aparecer se caso houver tarefas
// atrasadas um lembrete, vinculado a essa opção."
//
// O QUE ESTA PROVA GUARDA
//   0. a conta, direto na função (`tarefasDaOs.js`);
//   1. o cliente com tarefas atrasadas: o aviso, pintado, com quantas e a mais
//      antiga; o clique abre a ficha na caixa da OS, com o prazo de cada uma e
//      a atrasada escrita;
//   2. sem atrasada, o Vantoro de antes (sem `atrasada`), sem OS e sem ficha:
//      sem aviso;
//   3. o "Lembrar", o sino e a tela de Tarefas não voltam (`?tela=tarefas`
//      abre as conversas);
//   4. o celular (390): o aviso dentro da tela;
//   5. sem Vantoro, nada.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";
import { lembreteDaOs, atrasadasDaOs, dataDoPrazo } from "../src/tarefasDaOs.js";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const q = (v) => JSON.stringify(v);

const OS = (pend) => ({ id: 77, status: "ABERTA", pendencias: pend });
const P = (id, titulo, prazo, atrasada) => ({ id, titulo, responsavel: "Jenifer", prazo, atrasada });

console.log("\n0. A conta");
ok("sem ficha: nada", lembreteDaOs(null) === null);
ok("sem OS: nada", lembreteDaOs({}) === null);
ok("sem atrasada: nada", lembreteDaOs({ ordem_servico: OS([P(1, "A", "2026-12-20", false)]) }) === null);
ok("o Vantoro de antes (sem `atrasada`): nada",
   lembreteDaOs({ ordem_servico: OS([{ id: 1, titulo: "A", responsavel: null }]) }) === null);
const l2 = lembreteDaOs({ ordem_servico: OS([P(1, "Juntar procuração", "2026-11-28", true),
  P(2, "Ligar ao cliente", "2026-11-20", true), P(3, "Futura", "2026-12-30", false)]) });
ok("duas atrasadas: o título no plural", l2?.titulo === "2 tarefas atrasadas na OS", q(l2));
ok("e a mais antiga primeiro", (l2?.detalhe || "").includes("Ligar ao cliente") && l2.detalhe.includes("20/11/2026"), q(l2));
const l1 = lembreteDaOs({ ordem_servico: OS([P(1, "Juntar procuração", "2026-11-28", true)]) });
ok("uma atrasada: no singular, com o prazo", l1?.titulo === "1 tarefa atrasada na OS" && l1.detalhe.includes("28/11/2026"), q(l1));
ok("a ordem é pelo prazo", q(atrasadasDaOs({ ordem_servico: OS([P(1, "B", "2026-11-28", true), P(2, "A", "2026-11-01", true)]) }).map((p) => p.id)) === "[2,1]");
ok("a data por extenso", dataDoPrazo("2026-11-05") === "05/11/2026");

const nav = await abrirNavegador();
const AGORA = Date.now();
const iso = (min) => new Date(AGORA - min * 60000).toISOString();

const FICHAS = {
  "v-atras": OS([P(11, "Juntar procuração", "2026-11-28", true), P(12, "Ligar ao cliente", "2026-11-20", true),
                 P(13, "Conferir cálculo", "2099-01-10", false)]),
  "v-emdia": OS([P(21, "Conferir cálculo", "2099-01-10", false)]),
  "v-antigo": OS([{ id: 31, titulo: "Sem prazo", responsavel: null }]),
  "v-semos": null,
};
const contato = (id, numero, nome, cliente) => ({ id, numero, nome, vantoro_nome: cliente ? nome : null,
  nome_zorvin: null, vantoro_cliente_id: cliente, foto_url: null });
const CONTATOS = [
  contato("ct-os-a", "5511944460001", "CLIENTE COM ATRASO", "v-atras"),
  contato("ct-os-d", "5511944460002", "CLIENTE EM DIA", "v-emdia"),
  contato("ct-os-v", "5511944460003", "CLIENTE VANTORO ANTIGO", "v-antigo"),
  contato("ct-os-n", "5511944460004", "CLIENTE SEM OS", "v-semos"),
  contato("ct-os-s", "5511944460005", "Lead Sem Ficha Os", null),
];

async function abrir({ adv = null, largura = 1500, celular = false, comVantoro = true, caminho = "" } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: celular ? 844 : 900 },
                                     ...(celular ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(60000);
  const estouros = [], fichas = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  const semente = adv ? {
    contatos: CONTATOS,
    conversas: CONTATOS.map((c, i) => ({ id: "cv-" + c.id, advogado_id: adv, contato_id: c.id, nao_lidas: 0,
      arquivada: false, fixada: false, ultima_atividade: iso(i + 1), esperando_desde: null, tratada_em: null,
      ultima_mensagem: "Oi", digitando_ate: null, vantoro_nome: null, contato: c })),
    mensagens: CONTATOS.map((c, i) => ({ id: "m-" + c.id, conversa_id: "cv-" + c.id, origem: "contato",
      tipo: "texto", texto: "Oi", id_uazapi: "uz-" + c.id, criado_em: iso(i + 1) })),
  } : null;
  await page.addInitScript((b) => { globalThis.__SEMENTE = b.semente; globalThis.__QUEBRAR = null; }, { semente });
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const url = new URL(rota.request().url());
    const json = (corpo) => rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(corpo) });
    if (url.pathname.endsWith("/vantoro/status")) return json({ ligado: comVantoro, configurado: comVantoro });
    if (url.pathname.endsWith("/vantoro/cliente")) {
      const tel = url.searchParams.get("telefone") || "";
      if (tel.endsWith("944460001"))
        return json({ clientes: [{ id: "v-atras", nome: "CLIENTE COM ATRASO", telefone: "(11) 94446-0001",
          telefones: [], processos: [], ordem_servico: FICHAS["v-atras"] }], opcoes: {} });
      return json({ clientes: [], opcoes: {} });
    }
    const m = url.pathname.match(/\/vantoro\/cliente\/([^/]+)$/);
    if (m) {
      const id = decodeURIComponent(m[1]);
      fichas.push(id);
      return json({ ok: true, cliente: { id, nome: "X", processos: [], repasse: null,
        ordem_servico: FICHAS[id] ?? null } });
    }
    return json({ ok: true });
  });
  await page.goto(ENDERECO + caminho);
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(1200);
  return { ctx, page, estouros, fichas };
}

async function abrirConversa(page, nome) {
  const linha = page.locator(`[data-conversa-nome="${nome}"]`);
  if (!(await linha.count())) return false;
  try { await linha.first().click({ timeout: 3000 }); } catch (_) { return false; }
  await page.waitForTimeout(1200);
  return true;
}

async function aviso(page) {
  return page.evaluate(() => {
    const f = document.querySelector("[data-aviso-da-os]");
    if (!f) return null;
    const r = f.getBoundingClientRect();
    const t = f.querySelector("[data-titulo-da-os]");
    const tr = t ? t.getBoundingClientRect() : null;
    const quem = tr ? document.elementFromPoint(tr.x + tr.width / 2, tr.y + tr.height / 2) : null;
    return { texto: f.textContent.replace(/\s+/g, " ").trim(), titulo: t ? t.textContent.trim() : "",
             pintado: !!quem && (quem === t || t.contains(quem)),
             dentro: r.left >= 0 && r.right <= document.documentElement.clientWidth + 1,
             rola: document.documentElement.scrollWidth > document.documentElement.clientWidth };
  });
}

const desc = await abrir();
const ADV = await desc.page.evaluate(() => {
  const cid = document.querySelector("[data-conversa-id]")?.getAttribute("data-conversa-id");
  const c = (globalThis.__TABELAS.conversas || []).find((x) => String(x.id) === String(cid));
  return c ? c.advogado_id : null;
});
await desc.ctx.close();
ok("aprendi qual telefone o painel abre", Boolean(ADV));

console.log("\n1. O cliente com tarefas atrasadas");
{
  // 1100: a ficha fica numa gaveta, e começa recolhida — o clique a abre.
  const { ctx, page, estouros, fichas } = await abrir({ adv: ADV, largura: 1100 });
  ok("abre a conversa", await abrirConversa(page, "CLIENTE COM ATRASO"));
  const a = await aviso(page);
  ok("o aviso aparece", !!a);
  ok("diz quantas", a?.titulo === "2 tarefas atrasadas na OS", q(a?.titulo));
  ok("e a mais antiga, com o prazo", !!a && a.texto.includes("Ligar ao cliente") && a.texto.includes("20/11/2026"), q(a?.texto));
  ok("o título está pintado", !!a && a.pintado);
  ok("perguntou a ficha inteira", fichas.includes("v-atras"), q(fichas));
  ok("a ficha não está aberta antes do clique", !(await page.locator("[data-os-na-ficha]").isVisible().catch(() => false)));
  try { await page.locator("[data-aviso-da-os]").click({ timeout: 3000 }); } catch (_) {}
  await page.waitForSelector("[data-os-na-ficha]", { state: "visible", timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(900);
  const os = await page.evaluate(() => {
    const k = document.querySelector("[data-os-na-ficha]");
    if (!k) return null;
    const r = k.getBoundingClientRect();
    const linhas = [...k.querySelectorAll("[data-pendencia-da-os]")].map((e) => ({
      atrasada: e.getAttribute("data-atrasada"), prazo: e.querySelector("[data-prazo-da-pendencia]")?.textContent || "" }));
    return { visivel: r.height > 0 && r.top < window.innerHeight && r.bottom > 0, linhas };
  });
  ok("o clique abre a ficha na caixa da OS", !!os && os.visivel, q(os));
  ok("cada pendência com o prazo", !!os && os.linhas.length === 3 && os.linhas.every((l) => /\d\d\/\d\d\/\d{4}/.test(l.prazo)), q(os?.linhas));
  ok("a atrasada diz que está atrasada", !!os && os.linhas.filter((l) => l.atrasada === "sim").length === 2
     && os.linhas.filter((l) => l.atrasada === "sim").every((l) => l.prazo.includes("atrasada")), q(os?.linhas));
  ok("a do futuro não diz atrasada", !!os && os.linhas.some((l) => l.atrasada !== "sim" && !l.prazo.includes("atrasada")), q(os?.linhas));

  console.log("\n2. Sem atrasada, Vantoro de antes, sem OS, sem ficha");
  for (const nome of ["CLIENTE EM DIA", "CLIENTE VANTORO ANTIGO", "CLIENTE SEM OS"]) {
    ok(`abre ${nome}`, await abrirConversa(page, nome));
    ok(`${nome}: sem aviso`, (await aviso(page)) === null);
  }
  const antes = fichas.length;
  ok("abre o contato sem ficha", await abrirConversa(page, "Lead Sem Ficha Os"));
  ok("sem ficha: sem aviso", (await aviso(page)) === null);
  ok("e sem pergunta ao Vantoro", fichas.length === antes, q(fichas));

  console.log("\n3. As tarefas do Zorvin não voltam");
  ok("sem o sino na barra", (await page.locator("[data-abrir-tarefas]").count()) === 0);
  ok("sem o Lembrar na conversa", (await page.locator("[data-nova-tarefa]").count()) === 0);
  ok("nenhum erro de JavaScript", estouros.length === 0, q(estouros));
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ adv: ADV, caminho: "?tela=tarefas" });
  ok("?tela=tarefas abre as conversas", (await page.locator("[data-conversa-nome]").count()) > 0
     && (await page.locator("[data-guia-abrindo]").count()) === 0);
  await ctx.close();
}

console.log("\n4. No celular (390)");
{
  const { ctx, page } = await abrir({ adv: ADV, largura: 390, celular: true });
  ok("abre a conversa", await abrirConversa(page, "CLIENTE COM ATRASO"));
  const a = await aviso(page);
  ok("o aviso aparece", !!a);
  ok("dentro da tela", !!a && a.dentro);
  ok("a tela não rola de lado", !!a && !a.rola);
  await ctx.close();
}

console.log("\n5. Sem Vantoro");
{
  const { ctx, page, fichas } = await abrir({ adv: ADV, comVantoro: false });
  ok("abre a conversa", await abrirConversa(page, "CLIENTE COM ATRASO"));
  ok("sem aviso", (await aviso(page)) === null);
  ok("e sem pergunta ao Vantoro", fichas.length === 0, q(fichas));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
process.exit(falhas ? 1 : 0);
