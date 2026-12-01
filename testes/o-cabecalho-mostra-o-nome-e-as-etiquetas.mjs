// O CABEÇALHO MOSTRA O NOME E AS ETIQUETAS INTEIROS (01/12)
//
// Pedido do Rodrigo, com a foto do alto da conversa ("FRANCISCA ELISANGELA
// TA…", a etiqueta "Bli…"): "deixe a linha onde tem as etiquetas sem cortar o
// nome inteiro da etiqueta. Tem espaço o suficiente para isso", "E o nome
// completo do contato, dá para fazer também? E aproveita e deixa um ícone
// pequeno de copiar o nome do contato."
//
// Esta prova confere, no computador (1280 e 1000) e no celular (390):
//   - a linha das etiquetas ocupa a largura do cabeçalho, embaixo dos botões,
//     começando onde começa o nome, e nenhuma etiqueta é cortada;
//   - no computador o nome longo aparece inteiro, em até duas linhas;
//   - o botão de copiar põe o nome na área de transferência;
//   - nada se sobrepõe: as etiquetas ficam abaixo da linha do número.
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
const NOME = "FRANCISCA ELISANGELA TAVARES DE OLIVEIRA SANTOS";
const ETIQUETAS = [
  { id: "t-cab-1", nome: "Blindagem pendente", cor: "#d99a1e" },
  { id: "t-cab-2", nome: "SAC", cor: "#2a78d6" },
  { id: "t-cab-3", nome: "Subsídio condenação", cor: "#7b4fd6" },
  { id: "t-cab-4", nome: "Repasse em aberto", cor: "#e07a2f" },
];
const CONTATO = { id: "ct-cab", numero: "5511930709523", nome: NOME, nome_zorvin: null, vantoro_nome: null,
                  vantoro_cliente_id: null, foto_url: null };
const SEMENTE = {
  contatos: [CONTATO],
  conversas: [{ id: "cv-cab", advogado_id: "a7", contato_id: "ct-cab", contato: CONTATO, ultima_mensagem: "oi", ultima_atividade: em(1),
                nao_lidas: 0, arquivada: false, fixada: false, situacao: "aberto" }],
  mensagens: [{ id: "m-cab-1", conversa_id: "cv-cab", origem: "contato", tipo: "texto", texto: "oi", criado_em: em(1), id_uazapi: "cab-1" }],
  tags: ETIQUETAS,
  conversa_tags: ETIQUETAS.map((t, i) => ({ id: `ct-cab-${i}`, conversa_id: "cv-cab", tag_id: t.id })),
};

async function abrir(largura, celular = false) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: 860 }, permissions: ["clipboard-read", "clipboard-write"],
                                     ...(celular ? { isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : {}) });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(60000);
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript((s) => { globalThis.__SEMENTE = s; }, SEMENTE);
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1200);
  await page.locator('[data-conversa-id="cv-cab"]').first().click().catch(() => {});
  await page.waitForSelector("[data-linha-das-etiquetas]", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);
  return { ctx, page, estouros };
}
const medir = (page) => page.evaluate(() => {
  const topo = document.querySelector("[data-topo-conversa]");
  const linha = document.querySelector("[data-linha-das-etiquetas]");
  const nome = document.querySelector("[data-nome-do-contato]");
  const num = document.querySelector("[data-linha-do-numero]");
  if (!topo || !linha || !nome || !num) return null;
  const r = (e) => e.getBoundingClientRect();
  const chips = [...linha.querySelectorAll("[data-etiquetas-do-alto] > span")];
  return {
    topo: r(topo), linha: r(linha), nome: r(nome), num: r(num),
    nomeTexto: nome.innerText.replace(/\s+/g, " ").trim(),
    nomeCortado: nome.scrollHeight > nome.clientHeight + 1 || nome.scrollWidth > nome.clientWidth + 1,
    chips: chips.map((c) => ({ texto: c.innerText.trim(), cortado: c.scrollWidth > c.clientWidth + 1,
                               pintado: (() => { const b = r(c); const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!e && c.contains(e); })() })),
  };
});

for (const largura of [1280, 1000]) {
  console.log(`\n${largura === 1280 ? "1" : "2"}. No computador, a ${largura}`);
  const { ctx, page, estouros } = await abrir(largura);
  const m = await medir(page);
  ok("o cabeçalho, o nome, o número e a linha das etiquetas estão na tela", !!m);
  if (m) {
    ok("as quatro etiquetas aparecem", m.chips.length === 4, JSON.stringify(m.chips));
    ok("nenhuma etiqueta é cortada", m.chips.length === 4 && m.chips.every((c) => !c.cortado), JSON.stringify(m.chips));
    ok("todas pintadas", m.chips.length === 4 && m.chips.every((c) => c.pintado), JSON.stringify(m.chips));
    ok("os nomes inteiros", m.chips.map((c) => c.texto).sort().join("|") === ETIQUETAS.map((t) => t.nome).sort().join("|"), JSON.stringify(m.chips));
    ok("a linha começa onde começa o nome", Math.abs(m.linha.left - m.nome.left) <= 2, `${m.linha.left} × ${m.nome.left}`);
    ok("e vai além do bloco do nome (a largura do cabeçalho)", m.linha.right > m.nome.right + 100, `${m.linha.right} × ${m.nome.right}`);
    ok("abaixo da linha do número, sem sobrepor", m.linha.top >= m.num.bottom - 1, `${m.linha.top} × ${m.num.bottom}`);
    ok("o nome aparece inteiro", m.nomeTexto === NOME && !m.nomeCortado, JSON.stringify({ t: m.nomeTexto, c: m.nomeCortado }));
    ok("em no máximo duas linhas", m.nome.height <= 2 * 15 * 1.25 + 2, String(m.nome.height));
  }
  const copiar = page.locator("[data-copiar-nome-do-contato]");
  ok("há o botão de copiar o nome", (await copiar.count()) === 1);
  await copiar.click().catch(() => {});
  await page.waitForTimeout(400);
  const area = await page.evaluate(() => navigator.clipboard.readText()).catch(() => "");
  ok("copiar põe o nome na área de transferência", area === NOME, JSON.stringify(area));
  const aviso = await page.locator("[data-aviso]").innerText().catch(() => "");
  ok("e diz que copiou", /Nome copiado/.test(aviso), JSON.stringify(aviso));
  ok("nenhum estouro", estouros.length === 0, JSON.stringify(estouros));
  await ctx.close();
}

console.log("\n3. No celular, a 390");
{
  const { ctx, page, estouros } = await abrir(390, true);
  const m = await medir(page);
  ok("a linha das etiquetas está na tela", !!m);
  if (m) {
    ok("nenhuma etiqueta é cortada", m.chips.length === 4 && m.chips.every((c) => !c.cortado), JSON.stringify(m.chips));
    ok("abaixo da linha do número", m.linha.top >= m.num.bottom - 1, `${m.linha.top} × ${m.num.bottom}`);
    ok("dentro da tela", m.linha.right <= document_largura(390) && m.linha.left >= 0, `${m.linha.left}–${m.linha.right}`);
  }
  ok("a página não rola de lado", await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  ok("nenhum estouro", estouros.length === 0, JSON.stringify(estouros));
  await ctx.close();
}
function document_largura(l) { return l; }

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
if (falhas) process.exit(1);
