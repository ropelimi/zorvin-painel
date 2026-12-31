// A FOTO DE CADA NÚMERO — a do WhatsApp por padrão, ou a enviada (31/12)
//
// Pedido do Rodrigo: "A foto do contato, por padrão deve vir com a imagem de
// perfil que já existe no WhatsApp, e nas configurações precisa ter a opção de
// fazer upload de uma nova, para ser usada apenas no sistema."
//
// O QUE ESTA PROVA GUARDA
//   1. a aba da conexão mostra a foto que a ponte trouxe, e "Foto" em cada um;
//   2. a tela diz de onde a foto veio, e só a enviada oferece voltar;
//   3. escolher o arquivo mostra o corte e NÃO troca nada; "Usar esta foto"
//      manda um quadrado em JPEG, de até 512 pontos, à rota daquele número;
//   4. "Usar a do WhatsApp" pergunta antes, e volta;
//   5. a recusa da ponte é dita com a frase dela, e a foto fica;
//   6. o arquivo que não é imagem é dito aqui, sem ir à ponte;
//   7. ao fechar, a barra lateral mostra a foto nova;
//   8. com a ponte de antes (sem `foto` na resposta), o botão não aparece.
//
// A PONTE É FINGIDA; a de verdade é provada no repositório dela (seção 187).
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const nav = await abrirNavegador();
// `ZORVIN_RETRATOS=pasta` guarda as fotos das telas, para olhar o desenho.
const RETRATOS = process.env.ZORVIN_RETRATOS;
const retrato = (page, nome) => (RETRATOS ? page.screenshot({ path: `${RETRATOS}/${nome}.jpg`, type: "jpeg", quality: 80 }) : null);
async function abrir({ admin = true, saude = [], ponte, celular = false }) {
  const ctx = await nav.newContext({ viewport: celular ? { width: 390, height: 844 } : { width: 1360, height: 900 } });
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

const DO_WHATSAPP = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#0b6bcb"/></svg>');
const DO_ESCRITORIO = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#b8862b"/></svg>');

// a2 (Comercial) com a do WhatsApp, a5 (SAC) com uma enviada, as outras sem.
function ponteComFotos({ recusar = false, antiga = false } = {}) {
  const fotos = { a2: { foto_url: DO_WHATSAPP, enviada: false, tem_do_whatsapp: true },
                  a5: { foto_url: DO_ESCRITORIO, enviada: true, tem_do_whatsapp: true } };
  return (metodo, caminho, corpo) => {
    const m = caminho.match(/^\/linha\/([^/]+)\/(conexao|foto)$/);
    if (!m) return null;
    const [, id, acao] = m;
    const foto = fotos[id] || { foto_url: null, enviada: false, tem_do_whatsapp: false };
    if (acao === "conexao") return { corpo: { ok: true, estado: "conectado", ...(antiga ? {} : { foto }) } };
    if (recusar) return { status: 502, corpo: { ok: false, erro: "Não consegui guardar a foto agora. Tente de novo em um minuto." } };
    if (metodo === "POST") fotos[id] = { foto_url: corpo.arquivo, enviada: true, tem_do_whatsapp: true };
    if (metodo === "DELETE") fotos[id] = { foto_url: DO_WHATSAPP, enviada: false, tem_do_whatsapp: true };
    return { corpo: { ok: true, foto: fotos[id] } };
  };
}
const naLinha = (page, id) => page.locator(`[data-linha-da-conexao="${id}"]`);
const rostos = (page, id) => naLinha(page, id).locator("img").evaluateAll((l) => l.map((i) => i.getAttribute("src")));
// Uma foto DEITADA (1200×600), desenhada pelo próprio navegador: metade azul,
// metade vermelha. O quadrado do meio tem as duas.
async function fotoDeitada(page) {
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 1200; c.height = 600;
    const p = c.getContext("2d"); p.fillStyle = "#0000ff"; p.fillRect(0, 0, 600, 600); p.fillStyle = "#ff0000"; p.fillRect(600, 0, 600, 600);
    return c.toDataURL("image/png").split(",")[1];
  });
  return { name: "logo.png", mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
}
const medidas = (page, src) => page.evaluate((s) => new Promise((r) => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = s; }), src);

// ==================================================================
console.log("\nA foto de cada número, e a troca");
{
  const { ctx, page, estouros, pedidos } = await abrir({ ponte: ponteComFotos() });
  page.on("dialog", (d) => d.accept());
  ok("a aba abre", await abrirAAba(page));
  ok("o Comercial mostra a foto que a ponte trouxe do WhatsApp", await esperar(async () => (await rostos(page, "a2"))[0] === DO_WHATSAPP), JSON.stringify(await rostos(page, "a2")));
  ok("o número sem foto continua com a inicial", (await rostos(page, "a3")).length === 0 && (await naLinha(page, "a3").locator("[data-avatar-inicial]").count()) === 1);

  ok("o botão Foto abre", await clicar(page.locator('[data-foto-da-linha="a2"]')));
  const quadro = page.locator('[data-foto-do-numero="a2"]');
  ok("diz que é a do WhatsApp, e que enviar não muda a de lá", /perfil deste número no WhatsApp/.test(await quadro.innerText().catch(() => "")) && /não muda a do WhatsApp/.test(await quadro.innerText().catch(() => "")), await quadro.innerText().catch(() => ""));
  ok("e a do WhatsApp não oferece voltar para ela mesma", (await quadro.count()) === 1 && (await quadro.locator("[data-voltar-a-do-whatsapp]").count()) === 0);

  await retrato(page, "1-do-whatsapp");
  await quadro.locator("[data-arquivo-da-foto]").setInputFiles(await fotoDeitada(page));
  ok("escolhido o arquivo, a tela mostra como vai ficar", await esperar(async () => (await quadro.locator("[data-usar-a-foto]").count()) === 1));
  await retrato(page, "2-antes-de-valer");
  ok("e nada foi à ponte ainda", pedidos.filter((p) => /\/foto$/.test(p.caminho)).length === 0);
  ok("Usar esta foto envia", await clicar(quadro.locator("[data-usar-a-foto]")));
  await esperar(async () => pedidos.some((p) => p.metodo === "POST" && p.caminho === "/linha/a2/foto"));
  const envio = pedidos.find((p) => p.metodo === "POST" && p.caminho === "/linha/a2/foto");
  const enviado = (envio && envio.corpo && envio.corpo.arquivo) || "";
  ok("vai um JPEG, para o número certo", /^data:image\/jpeg;base64,/.test(enviado), enviado.slice(0, 40));
  ok("quadrado, e com 512 pontos no lugar dos 1200", JSON.stringify(await medidas(page, enviado)) === "[512,512]", JSON.stringify(await medidas(page, enviado)));
  ok("a tela passa a dizer que a foto é a enviada", await esperar(async () => /só no Zorvin/.test(await quadro.locator("[data-frase-da-foto]").innerText().catch(() => ""))));
  await retrato(page, "3-enviada");
  ok("e a linha mostra a foto nova", (await rostos(page, "a2"))[0] === enviado);

  ok("Usar a do WhatsApp volta", (await clicar(quadro.locator("[data-voltar-a-do-whatsapp]"))) && await esperar(async () => (await rostos(page, "a2"))[0] === DO_WHATSAPP));
  ok("pela rota de tirar", pedidos.some((p) => p.metodo === "DELETE" && p.caminho === "/linha/a2/foto"));
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ==================================================================
console.log("\nA enviada que já existia, e a pergunta antes de tirar");
{
  const { ctx, page, pedidos } = await abrir({ ponte: ponteComFotos() });
  let perguntou = "";
  page.on("dialog", (d) => { perguntou = d.message(); d.dismiss(); });
  await abrirAAba(page);
  await esperar(async () => (await rostos(page, "a5"))[0] === DO_ESCRITORIO);
  ok("o SAC mostra a que foi enviada", (await rostos(page, "a5"))[0] === DO_ESCRITORIO);
  await clicar(page.locator('[data-foto-da-linha="a5"]'));
  await clicar(page.locator('[data-foto-do-numero="a5"] [data-voltar-a-do-whatsapp]'));
  await page.waitForTimeout(400);
  ok("tirar pergunta antes, com o nome do número", /SAC/.test(perguntou), perguntou);
  ok("e o não deixa tudo como estava", !pedidos.some((p) => p.metodo === "DELETE") && (await rostos(page, "a5"))[0] === DO_ESCRITORIO);
  await ctx.close();
}

// ==================================================================
console.log("\nO que dá errado é dito, e a foto fica");
{
  const { ctx, page, pedidos } = await abrir({ ponte: ponteComFotos({ recusar: true }) });
  await abrirAAba(page);
  await esperar(async () => (await rostos(page, "a2"))[0] === DO_WHATSAPP);
  await clicar(page.locator('[data-foto-da-linha="a2"]'));
  const quadro = page.locator('[data-foto-do-numero="a2"]');
  await quadro.locator("[data-arquivo-da-foto]").setInputFiles({ name: "contrato.jpg", mimeType: "image/jpeg", buffer: Buffer.from("isto não é uma foto") });
  ok("o arquivo que não abre como imagem é dito", await esperar(async () => /JPG ou PNG/.test(await quadro.locator('[role="alert"]').innerText().catch(() => ""))));
  ok("sem ir à ponte", !pedidos.some((p) => /\/foto$/.test(p.caminho)));
  await quadro.locator("[data-arquivo-da-foto]").setInputFiles(await fotoDeitada(page));
  await esperar(async () => (await quadro.locator("[data-usar-a-foto]").count()) === 1);
  await clicar(quadro.locator("[data-usar-a-foto]"));
  ok("a recusa da ponte aparece com a frase dela", await esperar(async () => /guardar a foto agora/.test(await quadro.locator('[role="alert"]').innerText().catch(() => ""))));
  ok("e a foto da linha continua a de antes", (await rostos(page, "a2"))[0] === DO_WHATSAPP);
  await ctx.close();
}

// ==================================================================
console.log("\nA barra lateral, ao fechar");
{
  const { ctx, page } = await abrir({ ponte: ponteComFotos() });
  await abrirAAba(page);
  await esperar(async () => (await rostos(page, "a2"))[0] === DO_WHATSAPP);
  // A PONTE GRAVA NO BANCO, e o painel relê ao fechar. Aqui, a ponte é fingida:
  // a gravação é feita direto na bancada. É o Acordos 1, que está na barra ao
  // abrir (ela mostra um departamento por vez).
  await page.evaluate(async (foto) => {
    const { supabase } = await import("/src/supabase.js");
    await supabase.from("advogados").update({ foto_url: foto }).eq("id", "a7").select("id");
  }, DO_WHATSAPP);
  await clicar(page.getByRole("button", { name: "Fechar" }));
  ok("a foto aparece na barra sem recarregar", await esperar(async () =>
    (await page.locator("img").evaluateAll((l) => l.map((i) => i.getAttribute("src")))).includes(DO_WHATSAPP)));
  await ctx.close();
}

// ==================================================================
console.log("\nA ponte de antes, e o celular");
{
  const { ctx, page } = await abrir({ ponte: ponteComFotos({ antiga: true }) });
  await abrirAAba(page);
  ok("a lista aparece", await esperar(async () => (await estadoDe(page, "a5")) === "conectado"));
  ok("sem a foto na resposta, o botão não aparece", (await page.locator("[data-foto-da-linha]").count()) === 0);
  await ctx.close();

  const c = await abrir({ ponte: ponteComFotos(), celular: true });
  ok("no celular a aba abre", await abrirAAba(c.page));
  await esperar(async () => (await rostos(c.page, "a2"))[0] === DO_WHATSAPP);
  await clicar(c.page.locator('[data-foto-da-linha="a2"]'));
  ok("e o quadro da foto cabe na largura", await esperar(async () => {
    const r = await c.page.locator('[data-foto-do-numero="a2"]').boundingBox().catch(() => null);
    return Boolean(r) && r.x >= 0 && r.x + r.width <= 390;
  }));
  await retrato(c.page, "4-celular");
  await c.ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas} de ${feitas} conferências passaram.`);
process.exit(falhas ? 1 : 0);
