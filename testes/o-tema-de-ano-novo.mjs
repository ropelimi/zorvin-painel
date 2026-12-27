// O TEMA DE ANO-NOVO (27/12), no lugar do natalino.
//
// Pedido do Rodrigo: "O tema de Natal já pode ser descontinuado. No lugar,
// quero um tema de 'Feliz 2027', para celebrar o novo ano." Ver "O tema de
// Ano-Novo (27/12)" no CLAUDE.md.
//
// A ÉPOCA É DITA PELA PROVA (`__ANO_NOVO` e `__NATAL`): "sempre" e "nunca".
// Sem as bandeiras, a bancada desliga os dois temas, para as outras provas
// não medirem a tela de dezembro. A conta das datas é conferida direto na
// função (cena 0), com o relógio que a prova escolhe.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";
import { epocaDeNatal, epocaDeAnoNovo, anoQueChega } from "../src/natal.js";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

// 0. A conta das datas, direto na função
console.log("\n0. As datas: o Natal vai até o dia 25, o Ano-Novo de 26/12 a 15/01");
{
  const d = (a, m, dia) => new Date(a, m - 1, dia, 12, 0, 0);
  ok("01/12: Natal", epocaDeNatal(d(2026, 12, 1)) && !epocaDeAnoNovo(d(2026, 12, 1)));
  ok("25/12: ainda Natal", epocaDeNatal(d(2026, 12, 25)) && !epocaDeAnoNovo(d(2026, 12, 25)));
  ok("26/12: Ano-Novo, e não mais Natal", !epocaDeNatal(d(2026, 12, 26)) && epocaDeAnoNovo(d(2026, 12, 26)));
  ok("31/12 e 01/01: Ano-Novo", epocaDeAnoNovo(d(2026, 12, 31)) && epocaDeAnoNovo(d(2027, 1, 1)));
  ok("06/01: não é mais Natal (era até o Dia de Reis)", !epocaDeNatal(d(2027, 1, 6)) && epocaDeAnoNovo(d(2027, 1, 6)));
  ok("15/01: o último dia", epocaDeAnoNovo(d(2027, 1, 15)));
  ok("16/01: acabou", !epocaDeAnoNovo(d(2027, 1, 16)) && !epocaDeNatal(d(2027, 1, 16)));
  ok("novembro e março: nada", !epocaDeAnoNovo(d(2026, 11, 30)) && !epocaDeAnoNovo(d(2027, 3, 10)));
  ok("o ano que chega: em dezembro, o seguinte", anoQueChega(d(2026, 12, 27)) === 2027);
  ok("em janeiro, o de agora", anoQueChega(d(2027, 1, 10)) === 2027);
  ok("em dezembro de 2027, 2028, sem ninguém mexer", anoQueChega(d(2027, 12, 30)) === 2028);
}

const nav = await abrirNavegador();

async function abrir({ anoNovo, natal = "nunca", guardado = null, largura = 1366, altura = 800, celular = false, reduzir = false }) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura }, isMobile: celular, hasTouch: celular,
                                     reducedMotion: reduzir ? "reduce" : "no-preference" });
  await ctx.addInitScript(([a, n, g]) => {
    if (a != null) globalThis.__ANO_NOVO = a;
    if (n != null) globalThis.__NATAL = n;
    try { if (g !== null && !sessionStorage.getItem("ja-guardei")) { localStorage.setItem("zorvin-tema-ano-novo", g); sessionStorage.setItem("ja-guardei", "1"); } } catch (_) {}
  }, [anoNovo, natal, guardado]);
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(String(e)));
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(600);
  return { ctx, page, estouros };
}

// pelo FUNDO DESENHADO, e não só pela marca: a taça está no desenho de Ano-Novo
const papel = (page) => page.evaluate(() => {
  const el = document.querySelector("[data-papel-de-parede]"); if (!el) return null;
  const desenho = getComputedStyle(el).backgroundImage;
  const taca = desenho.includes(encodeURIComponent("M78 10h16"));
  const pinheiro = desenho.includes(encodeURIComponent("M84 12l-10 14"));
  const marca = el.getAttribute("data-papel-de-parede");
  if (taca && !pinheiro && marca === "ano-novo") return "ano-novo";
  if (pinheiro && !taca && marca === "natal") return "natal";
  if (!taca && !pinheiro && marca === "sempre") return "sempre";
  return `desencontro: ${marca}/${taca}/${pinheiro}`;
});
const rostos = (page) => page.evaluate(() => ({
  quazar: [...document.querySelectorAll("[data-rosto-do-assistente], [data-quazar-corpo-inteiro]")].map((s) => ({
    anoNovo: s.hasAttribute("data-ano-novo"), chapeu: !!s.querySelector("[data-chapeu-de-ano-novo]"), gorro: !!s.querySelector("[data-gorro-de-natal]"),
    caixa: ({ "0 -50 480 610": "-20 -36 280 280", "0 0 480 560": "0 0 240 240" })[s.getAttribute("viewBox")] || s.getAttribute("viewBox") })),
  vanda: [...document.querySelectorAll("[data-rosto-da-vanda]")].map((i) => ({ src: i.getAttribute("src"), carregou: i.complete && i.naturalWidth > 0 })),
}));

async function irParaAparencia(page) {
  await page.locator('[aria-label="Menu"]').first().click({ timeout: 4000 }).catch(() => {});
  await page.getByRole("button", { name: "Configurações" }).first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Aparência", exact: true }).first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(400);
}

const NATAL_NA_TELA = "[data-boas-festas-frase], [data-neve-de-natal], [data-cena-de-natal], [data-gorro-na-foto], [data-bengala-de-natal], [data-gorro-de-natal]";
const ANO_NOVO_NA_TELA = "[data-feliz-ano-novo-frase], [data-confete-de-ano-novo], [data-cena-de-ano-novo], [data-chapeu-na-foto], [data-faixa-de-ano-novo], [data-chapeu-de-ano-novo]";

// 1. Na época, sem ninguém ter escolhido: ligado
console.log("\n1. Na época, sem escolha guardada, o tema de Ano-Novo vem ligado");
{
  const { ctx, page, estouros } = await abrir({ anoNovo: "sempre" });
  ok("o fundo da tela é o de Ano-Novo", (await papel(page)) === "ano-novo", await papel(page));
  const frase = (await page.locator("[data-feliz-ano-novo-frase]").innerText().catch(() => "")) || "";
  const ano = new Date().getMonth() === 11 ? new Date().getFullYear() + 1 : new Date().getFullYear();
  ok(`a tela inicial diz "Feliz ${ano}!"`, frase.includes(`Feliz ${ano}!`), frase);
  ok("e deseja um ano novo, com o Quazar e a Vanda", /um ano novo de muitas conquistas/.test(frase) && /Vanda/.test(frase), frase);
  ok("os confetes", await page.locator("[data-confete-de-ano-novo] [data-confete]").count() > 10);
  const conf = await page.evaluate(() => {
    const n = document.querySelector("[data-confete-de-ano-novo]"); if (!n) return null;
    const cs = getComputedStyle(n); return { eventos: cs.pointerEvents, z: cs.zIndex };
  });
  ok("os confetes não pegam clique e ficam atrás do texto", conf && conf.eventos === "none" && conf.z === "-1", JSON.stringify(conf));
  const pintado = await page.evaluate(() => {
    const f = document.querySelector("[data-feliz-ano-novo-frase]"); if (!f) return false;
    const r = f.getBoundingClientRect();
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!el && f.contains(el);
  });
  ok("a frase está pintada por cima de tudo", pintado);
  await page.waitForTimeout(800);
  const r = await rostos(page);
  ok("o Quazar está de chapéu de festa (e sem gorro)", r.quazar.length > 0 && r.quazar.every((q) => q.anoNovo && q.chapeu && !q.gorro && q.caixa === "-20 -36 280 280"), JSON.stringify(r.quazar));
  ok("a Vanda está de chapéu, e a imagem carregou", r.vanda.length > 0 && r.vanda.every((v) => /vanda-ano-novo\.svg$/.test(v.src) && v.carregou), JSON.stringify(r.vanda));
  const enf = await page.evaluate(() => {
    const luz = [...document.querySelectorAll("[data-luzinhas]")];
    const aba = document.querySelector('[data-icone-da-lista][data-icone-ativo="sim"]');
    const chapeu = document.querySelector("[data-chapeu-na-foto]");
    return {
      luzinhas: luz.length, luzSemClique: luz.every((l) => getComputedStyle(l).pointerEvents === "none"),
      luzAltura: Math.max(0, ...luz.map((l) => l.getBoundingClientRect().height)),
      corDaLuz: luz[0] ? getComputedStyle(luz[0].querySelector("span") || luz[0]).backgroundColor : null,
      cena: !!document.querySelector("[data-cena-de-ano-novo]"),
      cenaComRostos: !!document.querySelector("[data-cena-de-ano-novo] [data-quazar-corpo-inteiro] [data-chapeu-de-ano-novo]") && !!document.querySelector("[data-cena-de-ano-novo] [data-rosto-da-vanda]"),
      fogos: document.querySelectorAll("[data-cena-de-ano-novo] [data-fogos]").length,
      chapeuNaFoto: chapeu ? getComputedStyle(chapeu).pointerEvents : null,
      faixa: aba && aba.querySelector("[data-faixa-de-ano-novo]") ? getComputedStyle(aba.querySelector("[data-faixa-de-ano-novo]")).backgroundImage : null,
    };
  });
  ok("as luzinhas no alto da lista e da conversa", enf.luzinhas === 2, JSON.stringify(enf));
  ok("as luzinhas não pegam clique e têm no máximo 12 pontos", enf.luzSemClique && enf.luzAltura <= 12);
  ok("as luzinhas são douradas (a primeira)", enf.corDaLuz === "rgb(242, 182, 50)", String(enf.corDaLuz));
  ok("a cena de Ano-Novo, com fogos, o Quazar e a Vanda dentro", enf.cena && enf.cenaComRostos && enf.fogos >= 4, JSON.stringify(enf));
  ok("a sua foto de chapéu de festa, que não pega clique", enf.chapeuNaFoto === "none", String(enf.chapeuNaFoto));
  ok("o ícone escolhido com a faixa listrada", !!enf.faixa && enf.faixa.includes("repeating-linear-gradient"), String(enf.faixa));
  ok("e nada de Natal na tela", await page.locator(NATAL_NA_TELA).count() === 0);
  const cobertos = await page.evaluate(() => [...document.querySelectorAll("button, a")].filter((b) => {
    const r = b.getBoundingClientRect(); if (r.width < 4 || r.top > 40 || r.bottom < 0) return false;
    const el = document.elementFromPoint(r.left + r.width / 2, Math.max(r.top + 2, r.top + r.height / 2));
    return el && el.closest("[data-luzinhas]");
  }).length);
  ok("nenhum botão do alto fica debaixo das luzinhas", cobertos === 0, String(cobertos));
  await page.locator("[data-conversa-id]").first().click();
  await page.waitForTimeout(1200);
  ok("na conversa aberta, o fundo continua o de Ano-Novo", (await papel(page)) === "ano-novo");
  const botao = await page.evaluate(() => {
    const b = document.querySelector("[data-copiloto-botao] [data-rosto-do-assistente], button [data-rosto-do-assistente]");
    return b ? Math.round(b.getBoundingClientRect().width) : null;
  });
  ok("o rosto do Quazar no botão não mudou de tamanho (28)", botao === 28, String(botao));
  ok("os confetes não aparecem na conversa aberta", await page.locator("[data-confete-de-ano-novo]").count() === 0);
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}

// 2. Desligar em Configurações > Aparência
console.log("\n2. Configurações > Aparência desliga, e a escolha fica");
{
  const { ctx, page, estouros } = await abrir({ anoNovo: "sempre" });
  await page.locator("[data-conversa-id]").first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(1000);
  await irParaAparencia(page);
  const chave = page.locator("[data-chave-tema-ano-novo]");
  ok("a chave do tema de Ano-Novo aparece", await chave.count() === 1);
  ok("a do natalino, não", await page.locator("[data-chave-tema-natal]").count() === 0);
  const texto = (await chave.innerText().catch(() => "")) || "";
  ok("e diz que está ativado, e até quando", texto.includes("Ativado") && texto.includes("15/01"), texto);
  await chave.locator("button").first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300);
  ok("desligada, diz que está desativado", ((await chave.innerText().catch(() => "")) || "").includes("Desativado"));
  ok("a escolha fica guardada no navegador", (await page.evaluate(() => localStorage.getItem("zorvin-tema-ano-novo"))) === "nao");
  ok("e não mexe na do Natal", (await page.evaluate(() => localStorage.getItem("zorvin-tema-natal"))) === null);
  const sem = (await rostos(page)).quazar;
  ok("os rostos tiram o chapéu na hora", sem.length > 0 && sem.every((q) => !q.chapeu && q.caixa === "0 0 240 240"), JSON.stringify(sem));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  ok("o fundo volta ao de sempre", (await papel(page)) === "sempre", await papel(page));
  ok("e sem os enfeites de Ano-Novo", await page.locator(ANO_NOVO_NA_TELA).count() === 0);
  await page.reload();
  await page.waitForSelector("[data-conversa-nome]", { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(500);
  ok("depois de recarregar, continua desligado", (await papel(page)) === "sempre");
  ok("e a Vanda de chapéu não está em lugar nenhum", await page.locator('img[src*="vanda-ano-novo"]').count() === 0);
  await irParaAparencia(page);
  await page.locator("[data-chave-tema-ano-novo] button").first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  ok("religado, o fundo de Ano-Novo volta", (await papel(page)) === "ano-novo");
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}

// 3. Os dois na época ao mesmo tempo (só na bancada): o Natal vence, e nunca os dois juntos
console.log("\n3. Nunca os dois temas juntos");
{
  const { ctx, page } = await abrir({ anoNovo: "sempre", natal: "sempre" });
  ok("o fundo é o de Natal", (await papel(page)) === "natal", await papel(page));
  ok("e nada do Ano-Novo na tela", await page.locator(ANO_NOVO_NA_TELA).count() === 0);
  await ctx.close();
}

// 4. Fora da época: nada, nem a chave, mesmo com "sim" guardado
console.log("\n4. Fora da época, nada de Ano-Novo, nem a chave");
{
  const { ctx, page } = await abrir({ anoNovo: "nunca", guardado: "sim" });
  ok("o fundo é o de sempre", (await papel(page)) === "sempre");
  ok("nenhum enfeite de Ano-Novo", await page.locator(ANO_NOVO_NA_TELA).count() === 0);
  await irParaAparencia(page);
  ok("a aba Aparência abriu", await page.getByText("Modo escuro").count() > 0);
  ok("e não oferece o tema de Ano-Novo", await page.locator("[data-chave-tema-ano-novo]").count() === 0);
  await ctx.close();
}

// 5. A bancada sem bandeira: desligado
console.log("\n5. A bancada sem a bandeira desliga o tema");
{
  const { ctx, page } = await abrir({ anoNovo: undefined, natal: undefined });
  ok("o fundo é o de sempre", (await papel(page)) === "sempre");
  await ctx.close();
}

// 6. No celular, e com menos movimento
console.log("\n6. No celular (390), e com o computador pedindo menos movimento");
{
  const { ctx, page, estouros } = await abrir({ anoNovo: "sempre", largura: 390, altura: 844, celular: true, reduzir: true });
  await irParaAparencia(page);
  const caixa = await page.locator("[data-chave-tema-ano-novo]").boundingBox().catch(() => null);
  const tela = await page.evaluate(() => document.documentElement.clientWidth);
  ok("a chave cabe na tela do celular", !!caixa && caixa.x >= 0 && caixa.x + caixa.width <= tela + 0.5, JSON.stringify(caixa));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  await page.locator("[data-conversa-id]").first().click();
  await page.waitForTimeout(1200);
  ok("na conversa do celular, o fundo é o de Ano-Novo", (await papel(page)) === "ano-novo");
  const rola = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  ok("a tela não rola de lado", !rola);
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}

// 7. Os confetes parados para quem pediu menos movimento, na tela inicial do computador
console.log("\n7. Menos movimento: os confetes ficam parados");
{
  const { ctx, page } = await abrir({ anoNovo: "sempre", reduzir: true });
  const anima = await page.evaluate(() => { const c = document.querySelector("[data-confete]"); return c ? getComputedStyle(c).animationName : null; });
  ok("sem animação", anima === "none", String(anima));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
if (falhas) process.exit(1);
