// O TEMA NATALINO (01/12), e os pontinhos da linha do número.
//
// Pedido do Rodrigo: um tema natalino ligado por padrão para todo o
// escritório, que quem quiser desliga em Configurações > Aparência, e o
// Quazar e a Vanda "no espírito natalino". Ver "O tema natalino" no
// CLAUDE.md.
//
// A ÉPOCA É DITA PELA PROVA (`__NATAL`): "sempre" é dezembro, "nunca" é
// março. Sem a bandeira, a bancada desliga o tema, para as outras provas não
// medirem a tela de dezembro.
//
// (02/12) AS TAREFAS DO ZORVIN SAÍRAM, a pedido do Rodrigo, e com elas o
// sino da barra: a conferência "o sino das Tarefas virou o sino de Natal" foi
// INVERTIDA (o sino não volta), e a dos pontinhos passou a medir o único que
// ficou na linha do número (o selo da tarefa, que tinha o segundo, saiu).
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();

async function abrir({ natal, guardado = null, largura = 1366, altura = 800, celular = false, reduzir = false }) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura }, isMobile: celular, hasTouch: celular,
                                     reducedMotion: reduzir ? "reduce" : "no-preference" });
  await ctx.addInitScript(([n, g]) => {
    if (n != null) globalThis.__NATAL = n;
    try { if (g !== null && !sessionStorage.getItem("ja-guardei")) { localStorage.setItem("zorvin-tema-natal", g); sessionStorage.setItem("ja-guardei", "1"); } } catch (_) {}
  }, [natal, guardado]);
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(String(e)));
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(600);
  return { ctx, page, estouros };
}

// pelo FUNDO DESENHADO, e não só pela marca: o pinheirinho está no desenho de Natal, e não nos pontinhos
const papel = (page) => page.evaluate(() => {
  const el = document.querySelector("[data-papel-de-parede]"); if (!el) return null;
  const desenho = getComputedStyle(el).backgroundImage;
  const natal = desenho.includes(encodeURIComponent("M84 12l-10 14"));
  const marca = el.getAttribute("data-papel-de-parede");
  return natal && marca === "natal" ? "natal" : (!natal && marca === "sempre" ? "sempre" : `desencontro: ${marca}/${natal}`);
});
const rostos = (page) => page.evaluate(() => ({
  // o rosto e o Quazar de corpo inteiro; a moldura do corpo é dita na mesma régua do rosto
  quazar: [...document.querySelectorAll("[data-rosto-do-assistente], [data-quazar-corpo-inteiro]")].map((s) => ({
    natal: s.hasAttribute("data-natal"), gorro: !!s.querySelector("[data-gorro-de-natal]"),
    caixa: ({ "0 -50 480 610": "-20 -36 280 280", "0 0 480 560": "0 0 240 240" })[s.getAttribute("viewBox")] || s.getAttribute("viewBox"),
    largura: Math.round(s.getBoundingClientRect().width) })),
  vanda: [...document.querySelectorAll("[data-rosto-da-vanda]")].map((i) => ({ src: i.getAttribute("src"), carregou: i.complete && i.naturalWidth > 0 })),
}));

async function irParaAparencia(page) {
  await page.locator('[aria-label="Menu"]').first().click({ timeout: 4000 }).catch(() => {});
  await page.getByRole("button", { name: "Configurações" }).first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Aparência", exact: true }).first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(400);
}

// 1. Em dezembro, sem ninguém ter escolhido: ligado
console.log("\n1. Em dezembro, sem escolha guardada, o tema vem ligado");
{
  const { ctx, page, estouros } = await abrir({ natal: "sempre" });
  ok("o fundo da tela é o de Natal", (await papel(page)) === "natal", await papel(page));
  ok("a tela inicial deseja boas festas", await page.locator("[data-boas-festas-frase]").count() === 1);
  ok("e tem a neve", await page.locator("[data-neve-de-natal] [data-floco]").count() > 10);
  const neve = await page.evaluate(() => {
    const n = document.querySelector("[data-neve-de-natal]"); if (!n) return null;
    const cs = getComputedStyle(n); return { eventos: cs.pointerEvents, z: cs.zIndex };
  });
  ok("a neve não pega clique e fica atrás do texto", neve && neve.eventos === "none" && neve.z === "-1", JSON.stringify(neve));
  // o texto continua pintado por cima da neve
  const pintado = await page.evaluate(() => {
    const f = document.querySelector("[data-boas-festas-frase]"); if (!f) return false;
    const r = f.getBoundingClientRect();
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!el && f.contains(el);
  });
  ok("a frase de boas festas está pintada por cima de tudo", pintado);
  await page.waitForTimeout(800);
  const r = await rostos(page);
  ok("o Quazar está de gorro", r.quazar.length > 0 && r.quazar.every((q) => q.natal && q.gorro && q.caixa === "-20 -36 280 280"), JSON.stringify(r.quazar));
  ok("a Vanda está de gorro, e a imagem carregou", r.vanda.length > 0 && r.vanda.every((v) => /vanda-natal\.svg$/.test(v.src) && v.carregou), JSON.stringify(r.vanda));
  // OS ENFEITES (segundo pedido): verdes, e nenhum pega clique nem cobre texto
  const enf = await page.evaluate(() => {
    const luz = [...document.querySelectorAll("[data-luzinhas]")];
    const gorro = document.querySelector("[data-rosto-do-assistente] [data-gorro-de-natal] path, [data-cabeca-do-quazar] [data-gorro-de-natal] path");
    // Desde 02/12 as abas são ícones da fileira: o enfeite vai no ícone escolhido.
    const aba = document.querySelector('[data-icone-da-lista][data-icone-ativo="sim"]');
    return {
      luzinhas: luz.length, luzSemClique: luz.every((l) => getComputedStyle(l).pointerEvents === "none"),
      luzAltura: Math.max(0, ...luz.map((l) => l.getBoundingClientRect().height)),
      cena: !!document.querySelector("[data-cena-de-natal]"),
      cenaComRostos: !!document.querySelector("[data-cena-de-natal] [data-quazar-corpo-inteiro] [data-cabeca-do-quazar]") && !!document.querySelector("[data-cena-de-natal] [data-rosto-da-vanda]"),
      // fiel à apresentação: o colete, a joia, e o gorro verde na cabeça
      corpoFiel: !!document.querySelector("[data-quazar-corpo-inteiro] [data-colete-do-quazar]") && !!document.querySelector("[data-quazar-corpo-inteiro] [data-joia-do-quazar]")
        && !!document.querySelector("[data-quazar-corpo-inteiro] [data-cabeca-do-quazar] [data-gorro-de-natal]"),
      // As tarefas do Zorvin saíram em 02/12: o sino das Tarefas, com ele.
      sinoDasTarefas: document.querySelectorAll("[data-abrir-tarefas]").length,
      sinoDeNatal: document.querySelectorAll("[data-sino-de-natal]").length,
      gorroNaFoto: document.querySelector("[data-gorro-na-foto]") ? getComputedStyle(document.querySelector("[data-gorro-na-foto]")).pointerEvents : null,
      corDoGorro: gorro ? gorro.getAttribute("fill") : null,
      bengala: aba && aba.querySelector("[data-bengala-de-natal]") ? getComputedStyle(aba.querySelector("[data-bengala-de-natal]")).backgroundImage : null,
    };
  });
  ok("as luzinhas no alto da lista e da conversa", enf.luzinhas === 2, JSON.stringify(enf));
  ok("as luzinhas não pegam clique e têm no máximo 12 pontos", enf.luzSemClique && enf.luzAltura <= 12);
  ok("a cena de Natal, com o Quazar e a Vanda dentro", enf.cena && enf.cenaComRostos);
  ok("o Quazar de corpo inteiro é o da apresentação (colete, joia) e está de gorro", enf.corpoFiel);
  // INVERTIDA, e não apagada (02/12): as tarefas do Zorvin saíram, a pedido do
  // Rodrigo, e o sino da barra saiu junto. O enfeite dele não pode voltar
  // sozinho, pendurado em outro lugar.
  ok("o sino das Tarefas não volta, nem o sino de Natal dele", enf.sinoDasTarefas === 0 && enf.sinoDeNatal === 0,
     JSON.stringify({ sino: enf.sinoDasTarefas, natal: enf.sinoDeNatal }));
  ok("a sua foto de gorrinho, que não pega clique", enf.gorroNaFoto === "none", String(enf.gorroNaFoto));
  ok("o gorro do Quazar é verde, e não vermelho", enf.corDoGorro === "#1F9D55", String(enf.corDoGorro));
  ok("o ícone escolhido com o risco de bengala verde", !!enf.bengala && enf.bengala.includes("repeating-linear-gradient"), String(enf.bengala));
  // as luzinhas não cobrem nenhum botão: no meio de cada botão do alto, o que está pintado é o botão
  const cobertos = await page.evaluate(() => [...document.querySelectorAll("button, a")].filter((b) => {
    const r = b.getBoundingClientRect(); if (r.width < 4 || r.top > 40 || r.bottom < 0) return false;
    const el = document.elementFromPoint(r.left + r.width / 2, Math.max(r.top + 2, r.top + r.height / 2));
    return el && el.closest("[data-luzinhas]");
  }).length);
  ok("nenhum botão do alto fica debaixo das luzinhas", cobertos === 0, String(cobertos));
  // o rosto não muda de tamanho com o gorro: o do botão da caixa continua 28
  await page.locator("[data-conversa-id]").first().click();
  await page.waitForTimeout(1200);
  ok("na conversa aberta, o fundo continua o de Natal", (await papel(page)) === "natal");
  const botao = await page.evaluate(() => {
    const b = document.querySelector("[data-copiloto-botao] [data-rosto-do-assistente], button [data-rosto-do-assistente]");
    return b ? Math.round(b.getBoundingClientRect().width) : null;
  });
  ok("o rosto do Quazar no botão não mudou de tamanho (28)", botao === 28, String(botao));
  ok("a neve não aparece na conversa aberta", await page.locator("[data-neve-de-natal]").count() === 0);
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}

// 2. Desligar em Configurações > Aparência
console.log("\n2. Configurações > Aparência desliga, e a escolha fica");
{
  const { ctx, page, estouros } = await abrir({ natal: "sempre" });
  // uma conversa aberta atrás das Configurações: é ela que mostra o rosto do Quazar no botão da caixa
  await page.locator("[data-conversa-id]").first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(1000);
  const comGorro = (await rostos(page)).quazar;
  ok("com a conversa aberta, o Quazar do botão está de gorro", comGorro.length > 0 && comGorro.every((q) => q.gorro), JSON.stringify(comGorro));
  await irParaAparencia(page);
  const chave = page.locator("[data-chave-tema-natal]");
  ok("a chave do tema natalino aparece", await chave.count() === 1);
  ok("e diz que está ativado", ((await chave.innerText().catch(() => "")) || "").includes("Ativado"));
  const botao = chave.locator("button").first();
  ok("a chave diz que está ligada", (await botao.getAttribute("aria-checked").catch(() => null)) === "true"
     || (await botao.getAttribute("aria-pressed").catch(() => null)) === "true");
  await botao.click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300);
  ok("desligada, diz que está desativado", ((await chave.innerText().catch(() => "")) || "").includes("Desativado"));
  ok("a escolha fica guardada no navegador", (await page.evaluate(() => localStorage.getItem("zorvin-tema-natal"))) === "nao");
  const semGorro = (await rostos(page)).quazar;
  ok("os rostos tiram o gorro na hora", semGorro.length > 0 && semGorro.every((q) => !q.gorro && q.caixa === "0 0 240 240"), JSON.stringify(semGorro));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape"); // fecha a conversa: volta à tela inicial
  await page.waitForTimeout(300);
  ok("o fundo volta ao de sempre", (await papel(page)) === "sempre", await papel(page));
  ok("a tela inicial sem boas festas", await page.locator("[data-boas-festas-frase]").count() === 0);
  ok("e sem os enfeites (luzinhas, cena, sino, gorro na foto)", await page.locator("[data-luzinhas], [data-cena-de-natal], [data-sino-de-natal], [data-gorro-na-foto]").count() === 0);
  await page.reload();
  await page.waitForSelector("[data-conversa-nome]", { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(500);
  ok("depois de recarregar, continua desligado", (await papel(page)) === "sempre");
  ok("e a Vanda de gorro não está em lugar nenhum", await page.locator('img[src*="vanda-natal"]').count() === 0);
  // religar
  await irParaAparencia(page);
  await page.locator("[data-chave-tema-natal] button").first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  ok("religado, o fundo de Natal volta", (await papel(page)) === "natal");
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}

// 3. Fora da época: nada, nem a chave, mesmo com "sim" guardado
console.log("\n3. Fora da época, nada de Natal, nem a chave");
{
  const { ctx, page } = await abrir({ natal: "nunca", guardado: "sim" });
  ok("o fundo é o de sempre", (await papel(page)) === "sempre");
  await page.locator("[data-conversa-id]").first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(1000);
  const foraDaEpoca = (await rostos(page)).quazar;
  ok("sem gorro", foraDaEpoca.length > 0 && foraDaEpoca.every((q) => !q.gorro), JSON.stringify(foraDaEpoca));
  await irParaAparencia(page);
  ok("a aba Aparência abriu", await page.getByText("Modo escuro").count() > 0);
  ok("e não oferece o tema natalino", await page.locator("[data-chave-tema-natal]").count() === 0);
  await ctx.close();
}

// 4. A bancada sem bandeira: desligado (as outras provas não veem o Natal)
console.log("\n4. A bancada sem a bandeira desliga o tema");
{
  const { ctx, page } = await abrir({ natal: undefined });
  ok("o fundo é o de sempre", (await papel(page)) === "sempre");
  await ctx.close();
}

// 5. No celular, e com menos movimento
console.log("\n5. No celular (390), e com o computador pedindo menos movimento");
{
  const { ctx, page, estouros } = await abrir({ natal: "sempre", largura: 390, altura: 844, celular: true, reduzir: true });
  await irParaAparencia(page);
  const caixa = await page.locator("[data-chave-tema-natal]").boundingBox().catch(() => null);
  const tela = await page.evaluate(() => document.documentElement.clientWidth);
  ok("a chave cabe na tela do celular", !!caixa && caixa.x >= 0 && caixa.x + caixa.width <= tela + 0.5, JSON.stringify(caixa));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  await page.locator("[data-conversa-id]").first().click();
  await page.waitForTimeout(1200);
  ok("na conversa do celular, o fundo é o de Natal", (await papel(page)) === "natal");
  const rola = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  ok("a tela não rola de lado", !rola);
  ok("a tela não estourou", !estouros.length, estouros.join(" | "));
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ natal: "sempre", reduzir: true });
  const anima = await page.evaluate(() => {
    const f = document.querySelector("[data-floco]"); return f ? getComputedStyle(f).animationName : null;
  });
  ok("com menos movimento, a neve fica parada", anima === "none", String(anima));
  await ctx.close();
}

// 6. Os pontinhos da linha do número, centralizados
console.log("\n6. Os pontinhos (·) da linha do número ficam no meio da linha");
{
  const { ctx, page } = await abrir({ natal: undefined, largura: 1920, altura: 900 });
  await page.locator("[data-conversa-id]").first().click();
  await page.waitForTimeout(1200);
  const medidas = await page.evaluate(() => {
    const topo = document.querySelector("[data-topo-conversa]"); if (!topo) return null;
    const pontos = [...topo.querySelectorAll("span")].filter((s) => s.children.length === 0 && s.textContent.trim() === "·");
    return pontos.map((p) => {
      // onde o CARACTERE está desenhado, e não a caixa: esticada pelo flex, a
      // caixa tem a altura do selo, e o pontinho fica no alto dela
      const faixa = document.createRange(); faixa.selectNodeContents(p);
      const r = faixa.getBoundingClientRect();
      const vizinho = p.nextElementSibling || p.parentElement;
      const v = vizinho.getBoundingClientRect();
      return { meioDoPonto: r.top + r.height / 2, meioDoVizinho: v.top + v.height / 2,
               alturaDoPonto: Math.round(r.height), alturaDoVizinho: Math.round(v.height) };
    });
  });
  // DESDE 02/12 É UM PONTINHO SÓ: o selo da tarefa saiu da linha (as tarefas
  // do Zorvin saíram), e ficou o pontinho entre o número e o responsável. A
  // conferência continua medindo o que existe — e só vale se o selo ao lado
  // for mais alto que o caractere: com os dois da mesma altura, o pontinho
  // esticado no alto e o centralizado dariam o mesmo meio, e ela não mediria
  // nada.
  ok("há o pontinho na linha do número", !!medidas && medidas.length >= 1, JSON.stringify(medidas));
  ok("e o selo ao lado é mais alto que o caractere (senão a medida não separa o alto do meio)",
     !!medidas && medidas.length >= 1 && medidas.every((m) => m.alturaDoVizinho >= m.alturaDoPonto + 4), JSON.stringify(medidas));
  ok("cada pontinho está no meio da altura do selo ao lado (até 2 pontos)",
     !!medidas && medidas.length >= 1 && medidas.every((m) => Math.abs(m.meioDoPonto - m.meioDoVizinho) <= 2), JSON.stringify(medidas));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
