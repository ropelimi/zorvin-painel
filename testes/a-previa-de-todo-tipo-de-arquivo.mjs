// A PRÉVIA DE CADA TIPO DE ARQUIVO (15/12).
//
// Relato do Rodrigo: "Arquivos em .png não está dando para ter a
// pré-visualização, está pedindo para salvar direto. Preciso da
// pré-visualização, igual acontece com .pdf. Aproveita e revisa se todos os
// tipos de arquivo estão funcionando com a pré-visualização."
//
// A imagem mandada COMO DOCUMENTO pelo WhatsApp chegava como cartão: uma faixa
// de 150px DENTRO do link que baixa, e o clique salvava o arquivo. Hoje:
//
//   - a imagem aparece do tamanho da imagem da conversa, FORA do link, e o
//     clique a abre em tela cheia — a mesma tela da foto, com o "Baixar" que
//     leva o nome do arquivo. A linha do nome continua baixando;
//   - a imagem que não carrega some, e fica o cartão de sempre;
//   - o vídeo e o áudio mandados como documento ganham o tocador;
//   - Word, Excel e zip continuam só cartão, por decisão;
//   - na aba Documentos das Mídias, a imagem e o PDF ganham um botão "ver".
//
// Os anexos são plantados pela prova (`__SEMENTE`), numa conversa da bancada.
import zlib from "node:zlib";
import { abrirNavegador, ENDERECO } from "./navegador.mjs";
import { tocadorDoArquivo, comoPrever } from "../src/arquivos.js";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

/** Um PNG de verdade, de uma cor só: o navegador tem de conseguir desenhá-lo. */
function png(largura, altura, [r, g, b]) {
  const crcTabela = Array.from({ length: 256 }, (_, n) => {
    let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0;
  });
  const crc = (buf) => { let c = 0xffffffff; for (const x of buf) c = crcTabela[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const pedaco = (tipo, dados) => {
    const t = Buffer.from(tipo); const len = Buffer.alloc(4); len.writeUInt32BE(dados.length);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(Buffer.concat([t, dados])));
    return Buffer.concat([len, t, dados, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0); ihdr.writeUInt32BE(altura, 4); ihdr[8] = 8; ihdr[9] = 2;
  const linhas = Buffer.alloc((largura * 3 + 1) * altura);
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) {
    const i = y * (largura * 3 + 1) + 1 + x * 3; linhas[i] = r; linhas[i + 1] = g; linhas[i + 2] = b;
  }
  const corpo = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pedaco("IHDR", ihdr),
    pedaco("IDAT", zlib.deflateSync(linhas)), pedaco("IEND", Buffer.alloc(0))]);
  return "data:image/png;base64," + corpo.toString("base64");
}
function silencioWav() {
  const n = 4000, b = Buffer.alloc(44 + n);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVE", 8);
  b.write("fmt ", 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34);
  b.write("data", 36); b.writeUInt32LE(n, 40); b.fill(128, 44);
  return "data:application/octet-stream;base64," + b.toString("base64");
}

console.log("\n0. A conta, direto na função");
{
  ok("o .png é imagem", comoPrever("application/octet-stream", "RG.png") === "imagem");
  ok("o .mp4 ganha tocador de vídeo", tocadorDoArquivo("video/mp4", "x.mp4") === "video");
  ok("o .mp3 sem tipo ganha tocador de áudio, pelo nome", tocadorDoArquivo("application/octet-stream", "a.mp3") === "audio");
  ok("o .avi não ganha tocador (o navegador não toca)", tocadorDoArquivo("", "a.avi") === null);
  ok("o .xlsx não ganha nada", tocadorDoArquivo("", "a.xlsx") === null && comoPrever("", "a.xlsx") === null);
}

const IMAGEM = png(300, 200, [20, 140, 90]);
const OUTRA = png(120, 120, [200, 60, 40]);
const nav = await abrirNavegador();
const ctx = await nav.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
const erros = [];
page.on("pageerror", (e) => erros.push("pageerror: " + e.message));
const baixados = [];
page.on("download", (d) => baixados.push(d.suggestedFilename()));

await page.goto(ENDERECO);
await page.waitForSelector("[data-conversa-nome]");
await page.waitForTimeout(1200);
const alvo = await page.evaluate(() =>
  document.querySelector("[data-conversa-id]").getAttribute("data-conversa-id"));
ok("achei uma conversa para plantar os arquivos", !!alvo);

const agora = Date.now();
await page.addInitScript((d) => {
  const doc = (id, min, url, mime, nome, tipo = "documento") => ({
    id, conversa_id: d.alvo, origem: "contato", tipo, texto: null, midia_url: url,
    midia_mime: mime, midia_nome: nome, status: "entregue",
    criado_em: new Date(d.agora - min * 1000).toISOString(),
  });
  globalThis.__SEMENTE = { mensagens: [
    doc("prev-foto", 60, d.outra, "image/png", null, "imagem"),
    doc("prev-png", 50, d.imagem, "image/png", "RG frente.png"),
    doc("prev-quebrada", 40, "data:image/png;base64,AAAA", "image/png", "quebrada.png"),
    doc("prev-wav", 30, d.wav, "application/octet-stream", "recado.wav"),
    doc("prev-mp4", 20, "data:video/mp4;base64,AAAA", "video/mp4", "video da tela.mp4"),
    doc("prev-docx", 10, "data:application/octet-stream;base64,UEsDBAo=",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "contrato.docx"),
  ] };
}, { alvo, imagem: IMAGEM, outra: OUTRA, wav: silencioWav(), agora });

await page.reload();
await page.waitForSelector("[data-conversa-nome]");
await page.waitForTimeout(1200);
await page.locator(`[data-conversa-id="${alvo}"]`).first().click();
await page.waitForTimeout(2000);
for (const sel of ["[data-previa-da-imagem]", "[data-tocador-do-documento]", "[data-doc-tipo]"]) {
  const l = page.locator(sel);
  for (let i = 0; i < await l.count(); i++) await l.nth(i).scrollIntoViewIfNeeded().catch(() => {});
}
await page.waitForTimeout(800);

const cena = () => page.evaluate(() => {
  const bolha = (id) => document.querySelector(`[data-msg-id="${id}"]`);
  const b = bolha("prev-png");
  const bt = b && b.querySelector("[data-previa-da-imagem]");
  const img = bt && bt.querySelector("img");
  const r = img && img.getBoundingClientRect();
  return {
    png: { tem: !!bt, noLink: !!(bt && bt.closest("a")), carregou: !!(img && img.naturalWidth > 0),
           alto: r ? Math.round(r.height) : 0, largo: r ? Math.round(r.width) : 0,
           linha: !!(b && b.querySelector("a[data-documento-da-conversa]")) },
    quebrada: { tem: !!bolha("prev-quebrada")?.querySelector("[data-previa-da-imagem]"),
                cartao: !!bolha("prev-quebrada")?.querySelector("[data-doc-tipo]") },
    wav: bolha("prev-wav")?.querySelector("[data-tocador-do-documento]")?.getAttribute("data-tocador-do-documento") || null,
    mp4: bolha("prev-mp4")?.querySelector("[data-tocador-do-documento]")?.getAttribute("data-tocador-do-documento") || null,
    docx: { previa: !!bolha("prev-docx")?.querySelector("[data-previa-arquivo],[data-previa-da-imagem],[data-tocador-do-documento]"),
            cartao: !!bolha("prev-docx")?.querySelector("[data-doc-tipo]") },
  };
});

console.log("\n1. O .png mandado como documento");
const v = await cena();
ok("ganha a imagem, num botão", v.png.tem, JSON.stringify(v.png));
ok("fora do link que baixa", v.png.tem && v.png.noLink === false, JSON.stringify(v.png));
ok("e a imagem carregou", v.png.carregou, JSON.stringify(v.png));
ok("do tamanho da imagem da conversa (nada de faixa de 150px cortada)",
   v.png.largo >= 240 && v.png.largo <= 262 && v.png.alto >= 150, JSON.stringify(v.png));
ok("e a linha do nome continua sendo o link que baixa", v.png.linha);
ok("abrir a conversa não baixou nada", baixados.length === 0, JSON.stringify(baixados));

console.log("\n2. O clique ABRE em tela cheia, e não baixa");
{
  const bt = page.locator('[data-msg-id="prev-png"] [data-previa-da-imagem]');
  if (await bt.count()) await bt.click();
  await page.waitForTimeout(700);
  const aberta = await page.evaluate((u) =>
    [...document.querySelectorAll("img")].some((i) => i.src === u && i.getBoundingClientRect().width > 280
      && getComputedStyle(i.closest("div[style*='position: fixed']") || document.body).position === "fixed"), IMAGEM);
  ok("a imagem abriu em tela cheia", aberta);
  ok("e nada foi baixado", baixados.length === 0, JSON.stringify(baixados));
  const contador = await page.evaluate(() => [...document.querySelectorAll("span")].map((s) => s.innerText).find((t) => /^\d+ de \d+$/.test(t)) || null);
  // A galeria da conversa a conta junto das fotos (a bancada já tem outras).
  ok("e ela entra na galeria da conversa, ao lado das fotos", /^\d+ de \d+$/.test(contador || ""), String(contador));
  const baixar = page.locator('button[title="Baixar imagem"]');
  if (await baixar.count()) {
    const espera = page.waitForEvent("download", { timeout: 6000 }).catch(() => null);
    await baixar.click();
    const d = await espera;
    ok("o Baixar da tela cheia salva com o nome do arquivo", d && d.suggestedFilename() === "RG frente.png",
       d ? d.suggestedFilename() : "nenhum download");
  } else ok("o Baixar da tela cheia salva com o nome do arquivo", false, "sem o botão");
  baixados.length = 0;
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(400);
}

console.log("\n3. A linha do nome continua baixando");
{
  const linha = page.locator('[data-msg-id="prev-png"] a[data-documento-da-conversa]');
  const espera = page.waitForEvent("download", { timeout: 6000 }).catch(() => null);
  if (await linha.count()) await linha.click();
  const d = await espera;
  ok("o clique no nome baixa, com o nome", d && d.suggestedFilename() === "RG frente.png",
     d ? d.suggestedFilename() : "nenhum download");
  baixados.length = 0;
}

console.log("\n4. Os outros tipos");
ok("a imagem que não carrega some, e fica o cartão", !v.quebrada.tem && v.quebrada.cartao, JSON.stringify(v.quebrada));
ok("o áudio mandado como documento ganha o tocador", v.wav === "audio", String(v.wav));
ok("o vídeo mandado como documento ganha o tocador", v.mp4 === "video", String(v.mp4));
ok("o Word continua só cartão (por decisão)", !v.docx.previa && v.docx.cartao, JSON.stringify(v.docx));

console.log("\n5. Na seleção, o clique é da seleção");
{
  // A régua do cartão: quem marca o que apagar não quer a tela cheia aberta.
  const abriu = await page.evaluate(() => {
    const b = document.querySelector('[data-msg-id="prev-png"] [data-previa-da-imagem]');
    return b ? getComputedStyle(b).cursor : null;
  });
  ok("fora da seleção, o cursor diz que amplia", abriu === "zoom-in", String(abriu));
}

console.log("\n6. As Mídias → Documentos");
{
  await page.locator('button[title="Mídias, documentos e links"]').first().click().catch(() => {});
  await page.waitForTimeout(800);
  await page.locator('[data-aba-das-midias="documentos"]').first().click().catch(() => {});
  await page.waitForTimeout(1500);
  const ver = await page.evaluate(() => [...document.querySelectorAll("[data-ver-do-acervo]")].map((b) => ({
    como: b.getAttribute("data-ver-do-acervo"), noLink: !!b.closest("a") })));
  ok("a imagem tem o botão de ver", ver.some((x) => x.como === "imagem"), JSON.stringify(ver));
  ok("e o PDF também", ver.some((x) => x.como === "pdf"), JSON.stringify(ver));
  ok("e nenhum botão de ver mora dentro do link que baixa", ver.length > 0 && ver.every((x) => !x.noLink));
  const bt = page.locator('[data-ver-do-acervo="imagem"][title*="RG frente"]').first();
  if (await bt.count()) await bt.click();
  await page.waitForTimeout(700);
  const aberta = await page.evaluate(() =>
    [...document.querySelectorAll("img")].some((i) => i.src.startsWith("data:image/png") && i.getBoundingClientRect().width > 280));
  ok("e o botão abre a imagem em tela cheia", aberta);
  ok("sem baixar nada", baixados.length === 0, JSON.stringify(baixados));
}

console.log(`\nerros de página: ${erros.length}`);
erros.slice(0, 4).forEach((e) => console.log("   • " + e.slice(0, 160)));
if (erros.length) falhas += 1;

await ctx.close();
await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
