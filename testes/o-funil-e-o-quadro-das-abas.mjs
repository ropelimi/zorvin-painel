// O FUNIL É O QUADRO DAS TRÊS ABAS (02/12)
//
// Pedido do Rodrigo, com a foto das abas: "Hoje temos 'Novas', 'Em
// Atendimento' e 'Finalizadas'. Quero que isso seja o funil também, que um
// esteja vinculado ao outro para podermos ter um outro tipo de visualização,
// que é o funil estilo Kanban." Respostas dele: o funil de etapas antigo SAI;
// o quadro é só para ver; e ele mora na tela das conversas (o ⋮ da lista
// alterna entre a lista e o quadro).
//
// Esta prova confere:
//   1. o quadro: quatro colunas, os lugares (10/12: uma conversa, uma coluna;
//      Não lidas e Falha são avisos no cartão e destaques na faixa), cada
//      conversa na coluna da situação dela, sem a arquivada e sem a conversa que nunca teve
//      mensagem; o número de cada coluna é o da aba;
//   2. o clique num cartão abre a conversa, levando a lista à aba dela, e o
//      Esc volta ao quadro; "Lista" volta à lista, e a escolha fica guardada;
//   3. o quadro segue os responsáveis escolhidos no alto da lista;
//   4. o quadro acompanha uma conversa que muda de aba (o tempo real);
//   5. no celular, o quadro toma a tela, e as colunas rolam de lado;
//   6. o funil de etapas antigo NÃO VOLTA (esta prova ficou no lugar das sete
//      que conferiam o funil de etapas: o-funil-de-etapas,
//      o-funil-de-cada-telefone, a-ia-move-o-funil, o-relatorio-do-funil,
//      o-caminho-no-funil, o-acompanhamento-por-etapa e
//      o-funil-nao-se-desmancha-sozinho): nenhum selo de etapa na conversa,
//      nenhuma seção de etapas em Departamentos e acessos, nenhum relatório do
//      funil no Painel, e ?tela=funil abre as conversas.
import { abrirNavegador, ENDERECO, abrirFiltros, aplicarFiltros } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const nav = await abrirNavegador();
const AGORA = Date.now();
const em = (min) => new Date(AGORA - min * 60 * 1000).toISOString();
const TEL = "a7";

const contato = (k, nome, n) => ({ id: `ct-q-${k}`, numero: `55119300${n}`, nome, nome_zorvin: null, vantoro_nome: null,
                                    vantoro_cliente_id: null, foto_url: null });
const C = {
  novo: contato("novo", "CLIENTE QUADRO NOVO", "1001"),
  aberto: contato("aberto", "CLIENTE QUADRO ATENDIMENTO", "1002"),
  fim: contato("fim", "CLIENTE QUADRO FINALIZADO", "1003"),
  arq: contato("arq", "CLIENTE QUADRO ARQUIVADO", "1004"),
  vazio: contato("vazio", "CLIENTE QUADRO SEM MENSAGEM", "1005"),
  outro: contato("outro", "CLIENTE QUADRO DA COLEGA", "1006"),
  nlida: contato("nlida", "CLIENTE QUADRO NAO LIDA", "1007"),
  falha: contato("falha", "CLIENTE QUADRO FALHA", "1008"),
};
const conversa = (k, situacao, extra = {}) => ({
  id: `cv-q-${k}`, advogado_id: TEL, contato_id: C[k].id, contato: C[k], ultima_mensagem: `mensagem de ${k}`,
  ultima_atividade: em(5), nao_lidas: 0, arquivada: false, fixada: false, situacao, protocolo: null,
  esperando_desde: null, responsavel_id: null, ...extra,
});
const msg = (k) => ({ id: `m-q-${k}`, conversa_id: `cv-q-${k}`, origem: "contato", tipo: "texto", texto: `mensagem de ${k}`,
                      criado_em: em(5), id_uazapi: `q-${k}` });
const SEMENTE = {
  contatos: Object.values(C),
  conversas: [
    conversa("novo", "aguardando", { esperando_desde: em(3 * 24 * 60), nao_lidas: 2 }),
    conversa("aberto", "aberto", { responsavel_id: "u1" }),
    conversa("fim", "finalizado"),
    conversa("arq", "finalizado", { arquivada: true }),
    conversa("vazio", "aguardando"),
    conversa("outro", "aberto", { responsavel_id: "u-colega" }),
    conversa("nlida", "aberto", { nao_lidas: 1 }),
    conversa("falha", "aberto"),
  ],
  mensagens: ["novo", "aberto", "fim", "arq", "outro", "nlida", "falha"].map(msg),
  fila_envio: [{ id: "fq-1", conversa_id: "cv-q-falha", texto: "não saiu", status: "erro", erro_detalhe: "Uazapi respondeu 503", criado_em: em(10) }],
};

async function abrir({ largura = 1366, altura = 860, celular = false, quadro = true, endereco = ENDERECO } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura },
                                     ...(celular ? { isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : {}) });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(60000);
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript(({ s, q }) => {
    globalThis.__SEMENTE = s;
    try { localStorage.setItem("zorvin-vista-das-conversas", q ? "quadro" : "lista"); } catch { /* */ }
  }, { s: SEMENTE, q: quadro });
  await page.goto(endereco);
  await page.waitForSelector(quadro ? "[data-quadro-kanban]" : "[data-conversa-nome]", { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  return { ctx, page, estouros };
}
const naColuna = (page, k) => page.$$eval(`[data-coluna-do-quadro="${k}"] [data-cartao-do-quadro]`, (ns) => ns.map((n) => n.getAttribute("data-cartao-do-quadro")));
const numeroDaColuna = (page, k) => page.$eval(`[data-coluna-do-quadro="${k}"] [data-numero-da-coluna]`, (n) => n.getAttribute("data-numero-da-coluna")).catch(() => null);
const numeroDaAba = (page, k) => page.$eval(`[data-aba-da-situacao="${k}"] [data-numero-da-aba]`, (n) => n.getAttribute("data-numero-da-aba")).catch(() => null);
const clicar = async (page, sel) => { try { await page.locator(sel).first().click({ timeout: 5000 }); return true; } catch { return false; } };

// ------------------------------------------------------------------
console.log("\n1. As colunas são as abas");
{
  const { ctx, page, estouros } = await abrir();
  const colunas = await page.$$eval("[data-coluna-do-quadro]", (ns) => ns.map((n) => n.getAttribute("data-coluna-do-quadro")));
  ok("quatro colunas, os lugares (10/12: uma conversa, uma coluna)", JSON.stringify(colunas) === JSON.stringify(["aguardando", "aberto", "finalizado", "arquivadas"]), JSON.stringify(colunas));
  const titulos = await page.$$eval("[data-coluna-do-quadro] [data-titulo-da-coluna]", (ns) => ns.map((n) => n.innerText.trim()));
  ok("com os nomes das etapas", JSON.stringify(titulos) === JSON.stringify(["Novas", "Em Atendimento", "Finalizadas", "Arquivadas"]), JSON.stringify(titulos));
  const faixa = await page.$$eval("[data-etapa-da-faixa]", (ns) => ns.map((n) => n.getAttribute("data-etapa-da-faixa")));
  ok("a faixa do alto continua com as seis etapas", faixa.length === 6, JSON.stringify(faixa));
  ok("…e Não lidas e Falha são avisos, e não colunas", (await page.locator("[data-aviso-da-faixa='sim']").count()) === 2);
  await page.waitForSelector('[data-cartao-do-quadro="cv-q-falha"] [data-falha-no-cartao]', { timeout: 10000 }).catch(() => {});
  const novos = await naColuna(page, "aguardando"), abertos = await naColuna(page, "aberto"), fins = await naColuna(page, "finalizado");
  const arqs = await naColuna(page, "arquivadas");
  ok("o cliente novo está em Novas", novos.includes("cv-q-novo"), JSON.stringify(novos));
  ok("o em atendimento está em Em Atendimento", abertos.includes("cv-q-aberto"), JSON.stringify(abertos));
  ok("o finalizado está em Finalizadas", fins.includes("cv-q-fim"), JSON.stringify(fins));
  const todos = [...novos, ...abertos, ...fins, ...arqs];
  ok("cada conversa em uma coluna só", todos.length === new Set(todos).size, JSON.stringify(todos));
  ok("a não lida e a da falha moram em Em Atendimento", abertos.includes("cv-q-nlida") && abertos.includes("cv-q-falha"), JSON.stringify(abertos));
  {
    const i = (id) => abertos.indexOf(id);
    ok("no alto: a da falha, depois a não lida, depois as outras", i("cv-q-falha") >= 0 && i("cv-q-falha") < i("cv-q-nlida") && i("cv-q-nlida") < i("cv-q-aberto"), JSON.stringify(abertos));
  }
  ok("a da falha tem a marca de que não saiu", (await page.locator('[data-coluna-do-quadro="aberto"] [data-cartao-do-quadro="cv-q-falha"] [data-falha-no-cartao]').count()) === 1);
  ok("a não lida tem o número das não lidas", (await page.locator('[data-cartao-do-quadro="cv-q-nlida"] [data-nao-lidas-no-cartao="1"]').count()) === 1);
  ok("a arquivada fica só em Arquivadas", arqs.includes("cv-q-arq"), JSON.stringify(arqs));
  ok("nem a conversa que nunca teve mensagem", !novos.includes("cv-q-vazio"));
  for (const [etapa, icone] of [["naolidas", "naolidas"], ["falha", "falha"], ["arquivadas", "arquivadas"]]) {
    const nc = await page.$eval(`[data-etapa-da-faixa="${etapa}"] [data-numero-da-etapa]`, (n) => n.getAttribute("data-numero-da-etapa")).catch(() => null);
    const ni = await page.$eval(`[data-icone-da-lista="${icone}"]`, (n) => (n.getAttribute("title") || "").match(/:\s*(\d+)/)?.[1] || null).catch(() => null);
    ok(`o número de ${etapa} na faixa é o do ícone`, nc != null && nc === ni, `faixa ${nc}, ícone ${ni}`);
  }
  // O destaque: o clique no aviso destaca, sem tirar do lugar.
  ok("o clique em Falha destaca", await clicar(page, '[data-etapa-da-faixa="falha"]'));
  await page.waitForTimeout(400);
  ok("…o botão diz que está ligado", (await page.getAttribute('[data-etapa-da-faixa="falha"]', "aria-pressed")) === "true");
  ok("…a da falha destacada", (await page.getAttribute('[data-cartao-do-quadro="cv-q-falha"]', "data-destacado")) === "sim");
  ok("…as outras esmaecidas", (await page.getAttribute('[data-cartao-do-quadro="cv-q-fim"]', "data-destacado")) === "nao"
     && (await page.$eval('[data-cartao-do-quadro="cv-q-fim"]', (n) => Number(getComputedStyle(n).opacity))) < 0.5);
  ok("…e ninguém sai do lugar", JSON.stringify(await naColuna(page, "aberto")) === JSON.stringify(abertos));
  ok("…com a frase do destaque", (await page.locator('[data-destaque-ativo="falha"]').count()) === 1);
  await clicar(page, '[data-etapa-da-faixa="naolidas"]');
  await page.waitForTimeout(400);
  ok("trocar para Não lidas destaca a não lida", (await page.getAttribute('[data-cartao-do-quadro="cv-q-nlida"]', "data-destacado")) === "sim");
  ok("…e não a nova com mensagem por ler (Não lidas é de Em Atendimento)", (await page.getAttribute('[data-cartao-do-quadro="cv-q-novo"]', "data-destacado")) === "nao");
  await clicar(page, '[data-etapa-da-faixa="naolidas"]');
  await page.waitForTimeout(400);
  ok("o segundo clique desfaz", (await page.locator("[data-destacado]").count()) === 0 && (await page.locator("[data-destaque-ativo]").count()) === 0);
  await clicar(page, '[data-etapa-da-faixa="falha"]');
  ok("“Ver todas” também desfaz", (await clicar(page, "[data-limpar-destaque]")) && (await page.locator("[data-destacado]").count()) === 0);
  const nf = await page.$eval('[data-etapa-da-faixa="aberto"] [data-numero-da-etapa]', (n) => n.getAttribute("data-numero-da-etapa")).catch(() => null);
  ok("a faixa diz o mesmo número da coluna", nf != null && nf === (await numeroDaColuna(page, "aberto")), String(nf));
  ok("a barra das etapas mostra a parte de cada lugar", (await page.locator("[data-barra-das-etapas] [data-parte-da-etapa]").count()) >= 3);
  for (const k of ["aguardando", "aberto", "finalizado"]) {
    const nc = await numeroDaColuna(page, k), na = await numeroDaAba(page, k);
    ok(`o número de ${k} é o da aba`, nc != null && nc === na, `coluna ${nc}, aba ${na}`);
  }
  const espera = await page.$eval('[data-cartao-do-quadro="cv-q-novo"] [data-espera-no-cartao]', (n) => n.getAttribute("data-espera-no-cartao")).catch(() => null);
  ok("o cartão diz há quantos dias o cliente espera", espera === "3", String(espera));
  ok("e as não lidas", (await page.locator('[data-cartao-do-quadro="cv-q-novo"] [data-nao-lidas-no-cartao="2"]').count()) === 1);
  ok("o cartão diz quem é o responsável", /Você/.test(await page.locator('[data-cartao-do-quadro="cv-q-aberto"] [data-dono-no-cartao]').innerText().catch(() => "")));
  await clicar(page, '[data-etapa-da-faixa="arquivadas"]');
  await page.waitForTimeout(900);
  const visivel = await page.$eval('[data-coluna-do-quadro="arquivadas"]', (el) => { const r = el.getBoundingClientRect(); const p = el.parentElement.getBoundingClientRect(); return r.left >= p.left - 2 && r.right <= p.right + 2; }).catch(() => false);
  ok("o clique na etapa da faixa leva à coluna", visivel);
  // A TELA PRÓPRIA (10/12): o quadro no lugar da lista e da conversa.
  ok("a lista some: o quadro é uma tela própria", !(await page.locator("[data-coluna-da-lista]").isVisible().catch(() => true)));
  ok("a barra dos telefones fica, para trocar de telefone", await page.locator("[data-barra-lateral]").isVisible().catch(() => false));
  const larg = await page.$eval("[data-quadro-kanban]", (n) => Math.round(n.getBoundingClientRect().width)).catch(() => 0);
  ok("o quadro ocupa a largura toda, menos a barra", larg >= 1366 - 70, String(larg));
  ok("o botão de voltar diz “Ver em lista”", /Ver em lista/.test(await page.locator("[data-voltar-a-lista]").innerText().catch(() => "")));
  ok("o quadro não rola a página de lado", !(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)));
  ok("o quadro não tem como arrastar (é só para ver)", (await page.locator("[data-cartao-do-quadro][draggable='true']").count()) === 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ------------------------------------------------------------------
console.log("\n2. O cartão abre a conversa, e o Esc volta ao quadro");
{
  const { ctx, page } = await abrir();
  ok("o clique no cartão do finalizado", await clicar(page, '[data-cartao-do-quadro="cv-q-fim"]'));
  await page.waitForTimeout(2000);
  ok("abre a conversa", /CLIENTE QUADRO FINALIZADO/.test(await page.locator("[data-nome-do-contato]").first().innerText().catch(() => "")));
  ok("e leva a lista à aba dela (Finalizadas)", (await page.locator('[data-aba-da-situacao="finalizado"][data-aba-ativa="sim"]').count()) === 1);
  ok("o quadro sai do lugar da conversa", (await page.locator("[data-quadro-kanban]").count()) === 0);
  await page.locator("textarea[data-campo]").first().blur().catch(() => {});
  await page.keyboard.press("Escape");
  await page.waitForTimeout(800);
  ok("o Esc fecha a conversa e o quadro volta", (await page.locator("[data-quadro-kanban]").count()) === 1);
  ok("“Ver em lista” volta à lista", (await clicar(page, "[data-voltar-a-lista]")) && (await page.locator("[data-quadro-kanban]").count()) === 0
     && (await page.locator("[data-coluna-da-lista]").isVisible().catch(() => false)));
  ok("e guarda a escolha", (await page.evaluate(() => localStorage.getItem("zorvin-vista-das-conversas"))) === "lista");
  ok("o ⋮ da lista oferece o Funil", (await clicar(page, '[aria-label="Menu"]')) && /Funil/.test(await page.locator("[data-abrir-funil]").innerText().catch(() => "")));
  ok("e ele volta ao quadro, nesta guia", (await clicar(page, "[data-abrir-funil]")) && (await page.waitForSelector("[data-quadro-kanban]", { timeout: 5000 }).catch(() => null)) != null);
  ok("guardando a escolha", (await page.evaluate(() => localStorage.getItem("zorvin-vista-das-conversas"))) === "quadro");
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ quadro: false });
  ok("com a lista escolhida, o Zorvin abre na lista", (await page.locator("[data-quadro-kanban]").count()) === 0
     && (await page.locator("[data-conversa-nome]").count()) > 0);
  await ctx.close();
}

// ------------------------------------------------------------------
console.log("\n3. O quadro segue os responsáveis escolhidos");
{
  const { ctx, page } = await abrir();
  ok("os quatro em atendimento estão lá", (await naColuna(page, "aberto")).filter((id) => id.startsWith("cv-q-")).length === 4);
  // Desde 10/12 o quadro é uma tela própria, sem a coluna da lista: o filtro
  // se escolhe na lista, e o quadro o segue ao voltar.
  await clicar(page, "[data-voltar-a-lista]");
  await page.waitForTimeout(600);
  await abrirFiltros(page, "responsavel");
  await page.waitForTimeout(300);
  await clicar(page, '[data-menu-responsaveis] [data-responsavel-opcao="u1"]');
  // Desde 02/12 a escolha só vale com o "Pronto" (o Esc a descartaria).
  await aplicarFiltros(page);
  await page.waitForTimeout(800);
  await clicar(page, '[aria-label="Menu"]');
  await clicar(page, "[data-abrir-funil]");
  await page.waitForSelector("[data-quadro-kanban]", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const ab = await naColuna(page, "aberto");
  ok("o alto do quadro diz o filtro da lista", /só as conversas em que o responsável é você/.test(await page.locator("[data-subtitulo-do-funil]").innerText().catch(() => "")),
     await page.locator("[data-subtitulo-do-funil]").innerText().catch(() => ""));
  ok("escolhido “Você”, só a minha fica", ab.includes("cv-q-aberto") && !ab.includes("cv-q-outro"), JSON.stringify(ab));
  ok("e o número da coluna continua o da aba", (await numeroDaColuna(page, "aberto")) === (await numeroDaAba(page, "aberto")));
  await ctx.close();
}

// ------------------------------------------------------------------
console.log("\n4. A conversa que muda de aba muda de coluna");
{
  const { ctx, page } = await abrir();
  ok("o finalizado começa em Finalizadas", (await naColuna(page, "finalizado")).includes("cv-q-fim"));
  await page.evaluate(() => {
    const c = globalThis.__TABELAS.conversas.find((x) => x.id === "cv-q-fim");
    c.situacao = "aberto";
    globalThis.__EMITIR("UPDATE", "conversas", { ...c });
  });
  let mudou = false;
  for (let i = 0; i < 20 && !mudou; i++) { await page.waitForTimeout(500); mudou = (await naColuna(page, "aberto")).includes("cv-q-fim"); }
  ok("reaberta, ela passa para Em Atendimento sem recarregar", mudou);
  ok("e sai de Finalizadas", !(await naColuna(page, "finalizado")).includes("cv-q-fim"));
  await ctx.close();
}

// ------------------------------------------------------------------
console.log("\n5. No celular, o quadro toma a tela");
for (const L of [390, 360]) {
  const { ctx, page, estouros } = await abrir({ largura: L, altura: 800, celular: true });
  ok(`(${L}) o quadro está na tela`, (await page.locator("[data-quadro-kanban]").count()) === 1);
  ok(`(${L}) no lugar da lista`, !(await page.locator("[data-lista-de-conversas]").isVisible().catch(() => false)));
  const m = await page.evaluate(() => {
    const cols = document.querySelector("[data-colunas-do-quadro]");
    const card = document.querySelector('[data-cartao-do-quadro="cv-q-novo"]');
    return { rola: cols ? cols.scrollWidth > cols.clientWidth : false,
             pagina: document.documentElement.scrollWidth > document.documentElement.clientWidth,
             cartao: card ? Math.round(card.getBoundingClientRect().height) : 0 };
  });
  ok(`(${L}) as colunas rolam de lado por dentro`, m.rola, JSON.stringify(m));
  ok(`(${L}) e a página não`, !m.pagina, JSON.stringify(m));
  ok(`(${L}) o cartão não é espremido`, m.cartao >= 60, JSON.stringify(m));
  ok(`(${L}) o cartão abre a conversa`, (await clicar(page, '[data-cartao-do-quadro="cv-q-novo"]'))
     && (await page.waitForSelector("textarea[data-campo]", { timeout: 6000 }).catch(() => null)) != null);
  ok(`(${L}) sem erro de JavaScript`, estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ------------------------------------------------------------------
console.log("\n6. O funil de etapas antigo não volta");
{
  const { ctx, page, estouros } = await abrir({ quadro: false });
  await clicar(page, '[data-conversa-id="cv-q-aberto"]');
  await page.waitForTimeout(2000);
  ok("a conversa não tem selo de etapa", (await page.locator("[data-etapa-da-conversa]").count()) === 0);
  ok("o ⋮ da conversa não oferece a etapa", (await page.locator("[data-menu-etapa]").count()) === 0);
  await page.keyboard.press("Escape");
  await clicar(page, '[aria-label="Menu"]');
  ok("o Funil do ⋮ não é mais um link para outra guia", (await page.locator("a[data-abrir-funil]").count()) === 0);
  await page.keyboard.press("Escape");
  await clicar(page, '[aria-label="Menu"]');
  await clicar(page, 'button:has-text("Departamentos e acessos")');
  await page.waitForTimeout(1500);
  ok("Departamentos e acessos não tem as etapas do funil", !/Etapas do funil/i.test(await page.locator("body").innerText()));
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ quadro: false, endereco: `${ENDERECO}?tela=funil&linha=${TEL}` });
  ok("?tela=funil abre as conversas", (await page.locator("[data-conversa-nome]").count()) > 0
     && (await page.locator("[data-tela-da-guia]").count()) === 0);
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ quadro: false, endereco: `${ENDERECO}?tela=painel` });
  await page.waitForSelector('[data-tela="painel"]', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  ok("o Painel não tem mais o relatório do funil", (await page.locator("[data-relatorio-funil], [data-secao-do-painel='funil']").count()) === 0);
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
