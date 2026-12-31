// ============================================================
//  O CLIENTE NOVO NÃO TEM AS LIGAÇÕES (30/12)
//
//  Pedido do Rodrigo: "para todos os novos clientes, não deve ter o botão de
//  ligação, pois não é uma função que vamos comercializar".
//
//  Roda no servidor próprio, montado como o do cliente novo
//  (`VITE_VANTORO=desligado` e `VITE_LIGACOES=desligado`; ver `SEM_LIGACOES` em
//  `rodar.mjs`). O banco da bancada TEM ligações registradas, de propósito: o
//  que some é a tela, e não por falta de dado.
//
//  O OUTRO LADO está nas provas de sempre: `ligar-de-dentro-da-conversa` (o
//  escritório, sem variável nenhuma) e a última cena de
//  `sem-vantoro-a-falha-nao-mostra-o-vantoro` (a UNG, sem Vantoro e com o
//  telefone).
// ============================================================
import { abrirNavegador, abrirATela, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();
const CT = { id: "ct-sl", numero: "5511970008801", nome: "CLIENTE NOVO", vantoro_nome: null, nome_zorvin: null,
             vantoro_cliente_id: null, foto_url: null };
const haMin = (n) => new Date(Date.now() - n * 60000).toISOString();

const semente = (adv) => ({
  contatos: [CT],
  conversas: [{ id: "cv-sl", advogado_id: adv, contato_id: CT.id, nao_lidas: 0, arquivada: false, fixada: false,
    favorita: false, frente: null, vantoro_nome: null, digitando_ate: null, tratada_em: null, esperando_desde: null,
    responsavel_id: null, ultima_atividade: haMin(5), ultima_mensagem: "ok", situacao: "aberto", protocolo: null,
    contato: { id: CT.id, nome: CT.nome, numero: CT.numero, foto_url: null } }],
  mensagens: [
    { id: "ms-1", conversa_id: "cv-sl", origem: "advogado", tipo: "texto", texto: "Bom dia", criado_em: haMin(60),
      id_uazapi: "MS-1", enviado_por: "Rodrigo Sousa", enviado_por_id: "u1" },
    { id: "ms-2", conversa_id: "cv-sl", origem: "contato", tipo: "texto", texto: "ok", criado_em: haMin(5), id_uazapi: "MS-2" },
  ],
  zorvin_ligacoes: [{ id: "lg-1", direcao: "saida", numero: CT.numero, conversa_id: "cv-sl", contato_id: CT.id,
    advogado_id: adv, quem: "u1", iniciada_em: haMin(30), atendida_em: haMin(29), terminada_em: haMin(26),
    duracao_s: 180, desfecho: "atendida", codigo_sip: null, motivo: null }],
});

async function novaPagina({ largura = 1600, altura = 900, adv = null } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura },
                                     ...(largura < 600 ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript((d) => {
    globalThis.__SOU_ADMIN = true;
    if (d) globalThis.__SEMENTE = d;
  }, adv != null ? semente(adv) : null);
  await ctx.route("**/ponte-de-mentira/**", async (rota) => {
    const caminho = new URL(rota.request().url()).pathname.replace("/ponte-de-mentira", "");
    let corpo = { ok: true };
    if (caminho === "/vantoro/status") corpo = { ok: true, configurado: false, captacao: false };
    else if (/\/historico\/contato\/[^/]+\/quantas$/.test(caminho)) corpo = { ok: true, conversas: 1, telefones: 1 };
    else if (/\/historico\/contato\//.test(caminho)) {
      const envio = { enviado_por: "Rodrigo Sousa", enviado_por_id: "u1", criado_em: haMin(60) };
      corpo = { ok: true, linhas: [{ conversa_id: "cv-sl", advogado_id: adv, advogado_nome: "Telefone",
                                     advogado_numero: "5511900000000", primeira: envio, ultima: envio }] };
    }
    return rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(corpo) });
  });
  return { ctx, page, estouros };
}
const quantos = (page, seletor) => page.locator(seletor).count();
const chegou = (page, seletor, prazo = 15000) =>
  page.waitForSelector(seletor, { timeout: prazo }).then(() => true).catch(() => false);

// O telefone da bancada, para a conversa da prova morar nele.
let ADV = null;
console.log("\n1. O Painel de números");
{
  const { ctx, page, estouros } = await novaPagina();
  ok("o Painel abre", await abrirATela(page, "painel"));
  await chegou(page, '[data-secao-do-painel="jornada"]');
  ADV = await page.evaluate(() => (globalThis.__TABELAS?.conversas || [])[0]?.advogado_id ?? null);
  const secoes = await page.$$eval("[data-secao-do-painel]", (ns) => ns.map((n) => n.getAttribute("data-secao-do-painel")));
  ok("com as outras seções", secoes.includes("visao") && secoes.includes("equipe") && secoes.includes("jornada")
     && secoes.includes("protocolos"), secoes.join(", "));
  ok("sem a das ligações", !secoes.includes("ligacoes"), secoes.join(", "));
  await page.locator("[data-imprimir-relatorio]").first().click({ timeout: 5000 }).catch(() => {});
  ok("o menu de imprimir abre", await chegou(page, "[data-imprimir-agora]", 5000));
  const texto = await page.evaluate(() => document.body.innerText);
  ok("…com a Jornada, e sem as Ligações", /Jornada da equipe/.test(texto) && !/Ligaç(ões|ão)/i.test(texto),
     (texto.match(/.{0,30}Ligaç.{0,30}/i) || [""])[0]);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}
ok("aprendi um telefone da bancada", ADV != null);

console.log("\n2. A conversa, no computador");
{
  const { ctx, page, estouros } = await novaPagina({ adv: ADV });
  await page.goto(`${ENDERECO}?conversa=cv-sl&linha=${ADV}`);
  ok("a conversa abre", await chegou(page, "[data-topo-conversa]"));
  await page.waitForTimeout(1500);
  ok("com as mensagens dela", /Bom dia/.test(await page.evaluate(() => document.body.innerText)));
  ok("sem o telefone de ligar", (await quantos(page, "[data-ligar-na-conversa]")) === 0);
  ok("sem a janela da ligação", (await quantos(page, "[data-ligacao], [data-ligacao-conta], [data-ligacao-pilula]")) === 0);
  ok("a ligação registrada no banco não vira pílula", (await quantos(page, "[data-ligacao-na-conversa]")) === 0);

  const botao = page.locator('button[title^="Histórico de atendimento"]');
  if (await botao.count()) await botao.first().click({ timeout: 5000 }).catch(() => {});
  else {
    await page.locator('[aria-label="Mais opções desta conversa"]').first().click({ timeout: 5000 }).catch(() => {});
    await page.locator("[data-menu-conversa] button", { hasText: "Histórico de atendimento" }).first().click({ timeout: 5000 }).catch(() => {});
  }
  ok("o Histórico de atendimento abre", await chegou(page, '[data-secao-historico="telefones"]'));
  ok("…sem a seção Ligações", (await quantos(page, '[data-secao-historico="ligacoes"]')) === 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\n3. O menu ⋮ do topo e o endereço da tela de teste");
{
  const { ctx, page, estouros } = await novaPagina();
  await page.goto(ENDERECO);
  await chegou(page, 'button[aria-label="Menu"]', 20000);
  await page.locator('button[aria-label="Menu"]').first().click({ timeout: 5000 }).catch(() => {});
  ok("o menu de quem administra abre (a Comparação dos modelos está lá)", await chegou(page, "[data-abrir-comparacao]", 5000));
  ok("…sem \"Ligações (teste)\"", (await quantos(page, "[data-abrir-ligacoes]")) === 0);
  await page.goto(`${ENDERECO}?tela=ligacoes`);
  ok("o endereço aberto à mão diz que este Zorvin não tem a tela",
     await chegou(page, '[data-guia-abrindo="indisponivel"]') && /não tem a tela/.test(await page.locator("[data-guia-abrindo]").innerText().catch(() => "")));
  ok("…e a tela não é desenhada", (await quantos(page, '[data-tela="ligacoes"]')) === 0);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\n4. No celular (390)");
{
  const { ctx, page, estouros } = await novaPagina({ largura: 390, altura: 844, adv: ADV });
  await page.goto(`${ENDERECO}?conversa=cv-sl&linha=${ADV}`);
  await chegou(page, "[data-topo-conversa]");
  await page.waitForTimeout(800);
  await page.locator('[aria-label="Mais opções desta conversa"]').first().click({ timeout: 5000 }).catch(() => {});
  ok("o ⋮ da conversa abre", await chegou(page, "[data-menu-conversa]", 5000));
  ok("…sem \"Ligar (voz)\"", (await quantos(page, "[data-ligar-item]")) === 0
     && !/Ligar \(voz\)/.test(await page.evaluate(() => document.body.innerText)));
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
process.exit(falhas ? 1 : 0);
