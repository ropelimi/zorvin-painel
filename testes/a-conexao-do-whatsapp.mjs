// A CONEXÃO DO WHATSAPP — ler o QR Code sem sair do Zorvin (11/12)
//
// Pedido do Rodrigo: "Para a leitura do QRCode, da Uazapi, dá para colocar
// essa opção dentro do Zorvin, para não precisarmos sair do Zorvin para fazer
// a conexão."
//
// O QUE ESTA PROVA GUARDA
//   1. a aba "Conexão do WhatsApp" lista os telefones ativos com o estado de
//      cada um (perguntado à ponte), e só o que não está conectado oferece
//      "Conectar";
//   2. conectar mostra o QR Code que a ponte devolveu, pergunta o estado
//      sozinha e diz "conectou" quando o celular lê;
//   3. o QR que vem como TEXTO (o "2@…" do WhatsApp) vira imagem aqui;
//   4. o código de pareamento, sem câmera, manda o telefone à ponte e mostra
//      o código;
//   5. a falha da ponte é dita com a frase dela, e não vira "desconectado";
//   6. a faixa vermelha da linha caída ganha "Reconectar" — só para quem
//      administra —, que abre a administração JÁ nesta aba.
//
// A PONTE É FINGIDA (`page.route`); a de verdade, com uma Uazapi de mentira,
// é provada no repositório dela (seção 177).
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();
// Um PNG de 1×1 — o que importa é ele chegar ao <img> como veio.
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

async function abrir({ admin = true, saude = [], ponte }) {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  await page.addInitScript((a) => {
    globalThis.__SOU_ADMIN = a.admin;
    globalThis.__SEMENTE = a.admin ? undefined
      : { permissoes: [{ id: 903, usuario_id: "u1", departamento_id: null, telefone_id: null }] };
    globalThis.__SAUDE = a.saude;
    globalThis.__RECUSAR_LEITURA = [];
    globalThis.__ESCRITA_SEM_EFEITO = [];
    globalThis.__ERRO_NA_GRAVACAO = {};
  }, { admin, saude });
  const pedidos = [];
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const req = rota.request();
    const caminho = new URL(req.url()).pathname.replace("/ponte-de-mentira", "");
    let corpo = null;
    try { corpo = req.postDataJSON(); } catch (_) { corpo = null; }
    pedidos.push({ metodo: req.method(), caminho, corpo });
    const r = ponte ? ponte(req.method(), caminho, corpo, pedidos) : null;
    if (r) return rota.fulfill({ status: r.status || 200, contentType: "application/json", body: JSON.stringify(r.corpo) });
    return rota.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  return { ctx, page, estouros, pedidos };
}

async function clicar(loc) {
  if (!(await loc.count())) return false;
  try { await loc.first().click({ timeout: 3000 }); } catch (_) { return false; }
  return true;
}
async function abrirAAba(page) {
  if (!(await clicar(page.getByRole("button", { name: "Menu" })))) return false;
  if (!(await clicar(page.getByRole("button", { name: "Departamentos e acessos" })))) return false;
  await page.waitForTimeout(400);
  if (!(await clicar(page.locator("[data-aba-conexao]")))) return false;
  await page.waitForTimeout(800);
  return true;
}
async function esperar(fn, ms = 8000) {
  for (let t = 0; t < ms; t += 150) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 150)); }
  return false;
}
const estadoDe = (page, id) => page.locator(`[data-linha-da-conexao="${id}"]`).getAttribute("data-estado-da-linha").catch(() => null);

// A ponte de mentira: a2 (Comercial) caída, as outras conectadas. Conectar a2
// devolve o QR, e a segunda pergunta de estado depois disso diz "conectado".
function ponteComercialCaido({ qrTexto = false, falhaNaA9 = false } = {}) {
  let conectarPedido = false, perguntasDepois = 0;
  return (metodo, caminho, corpo) => {
    const m = caminho.match(/^\/linha\/([^/]+)\/(conexao|conectar)$/);
    if (!m) return null;
    const [, id, acao] = m;
    if (falhaNaA9 && id === "a9") return { status: 502, corpo: { ok: false, erro: "A Uazapi recusou a chave do telefone Subsidio Emenda." } };
    if (acao === "conectar") {
      conectarPedido = true;
      if (corpo && corpo.telefone) return { corpo: { ok: true, estado: "conectando", paircode: "ABCD-1234" } };
      return { corpo: qrTexto ? { ok: true, estado: "conectando", qr_texto: "2@abcdefghijklmnop,xyz" }
                              : { ok: true, estado: "conectando", qrcode: PNG } };
    }
    if (id === "a2") {
      if (conectarPedido && ++perguntasDepois >= 2) return { corpo: { ok: true, estado: "conectado", conectado_como: "5511993289441" } };
      return { corpo: { ok: true, estado: conectarPedido ? "conectando" : "desconectado" } };
    }
    return { corpo: { ok: true, estado: "conectado" } };
  };
}

// ==================================================================
console.log("\nA aba lista os telefones, e só o caído oferece Conectar");
{
  const { ctx, page, estouros, pedidos } = await abrir({ ponte: ponteComercialCaido({ falhaNaA9: true }) });
  ok("a aba abre", await abrirAAba(page));
  ok("a aba aparece", (await page.locator("[data-conexao-do-whatsapp]").count()) === 1);
  ok("o estado de cada linha é perguntado à ponte",
     await esperar(async () => pedidos.filter((p) => p.metodo === "GET" && /\/conexao$/.test(p.caminho)).length >= 11),
     String(pedidos.length));
  ok("o Comercial aparece desconectado", await esperar(async () => (await estadoDe(page, "a2")) === "desconectado"), await estadoDe(page, "a2"));
  ok("o SAC aparece conectado", (await estadoDe(page, "a5")) === "conectado");
  ok("só o caído oferece Conectar (e a linha que falhou também)",
     (await page.locator('[data-conectar-linha="a2"]').count()) === 1
     && (await page.locator('[data-conectar-linha="a5"]').count()) === 0);
  // A FALHA NÃO VIRA "DESCONECTADO": a frase da ponte, como veio.
  const a9 = page.locator('[data-linha-da-conexao="a9"]');
  ok("a linha cuja pergunta falhou diz a frase da ponte, e não 'desconectado'",
     (await estadoDe(page, "a9")) === "erro" && /recusou a chave/.test(await a9.innerText().catch(() => "")),
     await a9.innerText().catch(() => ""));
  ok("nenhum pedido manda chave nenhuma", pedidos.every((p) => !JSON.stringify(p.corpo || {}).includes("token")));

  console.log("\nConectar mostra o QR Code e diz quando conectou");
  ok("o botão Conectar abre", await clicar(page.locator('[data-conectar-linha="a2"]')));
  ok("a ponte recebe o pedido de conectar, sem telefone",
     await esperar(async () => pedidos.some((p) => p.metodo === "POST" && p.caminho === "/linha/a2/conectar")),
     JSON.stringify(pedidos.filter((p) => p.metodo === "POST")));
  ok("o QR Code aparece, como a ponte o mandou",
     await esperar(async () => (await page.locator("[data-qr-code-da-linha]").getAttribute("src").catch(() => null)) === PNG));
  ok("a tela pergunta o estado sozinha, e diz que conectou",
     await esperar(async () => (await page.locator("[data-linha-conectou]").count()) === 1, 15000));
  // UM PEDIDO SÓ: cada resposta de estado das outras linhas redesenha a lista,
  // e não pode pedir um QR novo nem apagar o "Conectado!" (o defeito da
  // primeira escrita).
  ok("o QR é pedido uma vez só, e não a cada linha que responde",
     pedidos.filter((p) => p.metodo === "POST" && p.caminho === "/linha/a2/conectar").length === 1,
     String(pedidos.filter((p) => p.metodo === "POST").length));
  ok("e o Comercial passa a constar como conectado",
     await esperar(async () => (await estadoDe(page, "a2")) === "conectado", 6000), await estadoDe(page, "a2"));
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ==================================================================
console.log("\nO QR que vem como texto vira imagem aqui");
{
  const { ctx, page, estouros } = await abrir({ ponte: ponteComercialCaido({ qrTexto: true }) });
  await abrirAAba(page);
  await esperar(async () => (await page.locator('[data-conectar-linha="a2"]').count()) === 1);
  await clicar(page.locator('[data-conectar-linha="a2"]'));
  ok("vira uma imagem PNG desenhada na hora",
     await esperar(async () => /^data:image\/png;base64,/.test((await page.locator("[data-qr-code-da-linha]").getAttribute("src").catch(() => "")) || "")
       && (await page.locator("[data-qr-code-da-linha]").getAttribute("src")) !== PNG));
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ==================================================================
console.log("\nSem câmera: o código de pareamento");
{
  const { ctx, page, pedidos } = await abrir({ ponte: ponteComercialCaido() });
  await abrirAAba(page);
  await esperar(async () => (await page.locator('[data-conectar-linha="a2"]').count()) === 1);
  await clicar(page.locator('[data-conectar-linha="a2"]'));
  await esperar(async () => (await page.locator("[data-qr-code-da-linha]").count()) === 1);
  ok("oferece conectar com código", await clicar(page.locator("[data-usar-codigo]")));
  const campo = page.locator("[data-telefone-do-codigo]");
  ok("o campo já vem com o número da linha", (await campo.inputValue().catch(() => "")).replace(/\D/g, "") === "5511993289441",
     await campo.inputValue().catch(() => "(sem campo)"));
  ok("gerar o código manda o telefone à ponte",
     (await clicar(page.getByRole("button", { name: "Gerar o código" })))
     && await esperar(async () => pedidos.some((p) => p.metodo === "POST" && p.corpo && p.corpo.telefone === "5511993289441")));
  ok("e mostra o código", await esperar(async () => /ABCD-1234/.test(await page.locator("[data-codigo-de-pareamento]").innerText().catch(() => ""))));
  await ctx.close();
}

// ==================================================================
console.log("\nA faixa da linha caída ganha Reconectar, só para quem administra");
{
  const saude = [{ sinal: "linhas_caidas", quantas: 1, desde: new Date(Date.now() - 600e3).toISOString(), detalhe: "Comercial" }];
  const { ctx, page } = await abrir({ saude, ponte: ponteComercialCaido() });
  const botao = page.locator("[data-reconectar-a-linha]");
  ok("a faixa diz a linha caída", await esperar(async () => /Comercial está desconectada/.test(await page.locator("[data-aviso-de-saude]").innerText().catch(() => ""))));
  ok("e tem o botão Reconectar", await esperar(async () => (await botao.count()) === 1));
  ok("que abre a administração já na aba da conexão",
     (await clicar(botao)) && await esperar(async () => (await page.locator("[data-conexao-do-whatsapp]").count()) === 1));
  await ctx.close();

  const quem = await abrir({ admin: false, saude, ponte: ponteComercialCaido() });
  await esperar(async () => /desconectada/.test(await quem.page.locator("[data-aviso-de-saude]").innerText().catch(() => "")));
  ok("quem atende vê a frase", /desconectada/.test(await quem.page.locator("[data-aviso-de-saude]").innerText().catch(() => "")));
  ok("mas não o botão", (await quem.page.locator("[data-reconectar-a-linha]").count()) === 0);
  await quem.ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
process.exit(falhas ? 1 : 0);
