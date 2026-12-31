// O CRM DO ZORVIN (30/12).
//
// Pedido do Rodrigo, para a Ropelimi: "ter uma forma de puxar os dados dos meus
// contatos salvos do Google (ou iCloud, não sei), para que apareçam com o mesmo
// nome que eu os salvei no meu iPhone. […] Um CRM dentro do Zorvin."
//
// A ponte diz `crm: true` só onde ele foi ligado. Nas outras instalações nada
// muda: sem botão na barra, sem ficha, sem pergunta ao banco. O que o banco e a
// ponte decidem (quem casa com quem, qual nome fica) é provado no repo da ponte;
// aqui é a tela. `ZORVIN_RETRATOS=pasta` guarda uma foto de cada tela.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";
import { lerVCard, frasesDaConferencia } from "../src/crm-do-arquivo.js";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};

const RESUMO = { ok: true, pessoas: 1284, numeros: 1301, novos: 1101, trocam: 37, mantidos: 2, iguais: 3, repetidos: 1, sem_numero: 0,
  amostra: [{ antes: "Perfil de exemplo", depois: "Nome salvo de exemplo" }, { antes: "+55 11 90000-0000", depois: "Outro nome salvo" }] };

console.log("\nO arquivo do iPhone");
{
  const lido = lerVCard([
    "BEGIN:VCARD", "VERSION:3.0", "N:Exemplo;Maria;;;", "FN:Maria Exemplo", "ORG:Padaria\\, Exemplo;Loja 2",
    "item1.TEL;type=pref:+55 11 90000-0001", "TEL;type=HOME:(11) 3000-0001", "EMAIL;type=INTERNET:maria@exemplo.com",
    "PHOTO;ENCODING=b;TYPE=JPEG:AAAA", " BBBBTEL:123", "END:VCARD",
    "BEGIN:VCARD", "VERSION:2.1", "FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Jo=C3=A3o Ex=", "emplo", "TEL;CELL:11900000002", "END:VCARD",
    "BEGIN:VCARD", "VERSION:3.0", "FN:Sem telefone", "END:VCARD",
  ].join("\r\n"));
  ok("lê quem tem telefone, e só", lido.length === 2, JSON.stringify(lido.map((c) => c.telefones.length)));
  ok("o nome, os dois números, a empresa e o e-mail", lido[0].nome === "Maria Exemplo" && lido[0].telefones.length === 2
     && lido[0].empresa === "Padaria, Exemplo" && lido[0].email === "maria@exemplo.com", JSON.stringify(lido[0]));
  ok("e o formato antigo, com acento", lido[1].nome === "João Exemplo", lido[1].nome);
  ok("a conferência não fala do que não houve", frasesDaConferencia({ mantidos: 0, repetidos: 0, sem_numero: 0 }).length === 0);
}

const nav = await abrirNavegador();
const PASTA = process.env.ZORVIN_RETRATOS;
const retrato = (page, nome) => (PASTA ? page.screenshot({ path: `${PASTA}/${nome}.jpg`, type: "jpeg", quality: 70 }) : null);

async function abrir({ crm = true, vantoro = false, captacao = false, largura = 1400, admin = true, agenda = RESUMO, semente } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: 860 } });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  const pedidos = [];
  await page.addInitScript(({ souAdmin, linhas }) => { globalThis.__SOU_ADMIN = souAdmin; globalThis.__SEMENTE = linhas; },
    { souAdmin: admin,
      // Quem não administra só entra com um telefone liberado.
      linhas: { ...(admin ? {} : { permissoes: [{ id: 951, usuario_id: "u1", departamento_id: null, telefone_id: null }] }), ...(semente || {}) } });
  await page.route("**/ponte-de-mentira/**", async (rota) => {
    const caminho = new URL(rota.request().url()).pathname.replace("/ponte-de-mentira", "");
    const json = (c, status = 200) => rota.fulfill({ status, contentType: "application/json", body: JSON.stringify(c) });
    if (caminho === "/vantoro/status") return json({ ok: true, configurado: vantoro, captacao, ...(crm ? { crm: true } : {}) });
    if (caminho === "/crm/agenda") {
      const corpo = rota.request().postDataJSON();
      pedidos.push(corpo);
      if (agenda === "falha") return json({ ok: false, erro: "O WhatsApp não respondeu agora. Tente de novo em alguns minutos." }, 502);
      return json({ ...agenda, aplicado: corpo.aplicar });
    }
    return json({});
  });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(900);
  return { ctx, page, pedidos, estouros };
}
const contatos = (page) => page.locator("[data-abrir-contatos]");
const espera = (page, s) => page.waitForSelector(s, { timeout: 8000 }).catch(() => {});

console.log("\nOnde o CRM não foi ligado, nada muda");
for (const [nome, opcoes, fichas] of [["sem o CRM", { crm: false }, 0], ["com o Vantoro", { vantoro: true }, 1], ["com o sistema de alunos", { captacao: true }, 1]]) {
  // A 1600, onde o botão da ficha cabe na barra: mais estreito, ele mora no menu.
  const { ctx, page, estouros } = await abrir({ ...opcoes, largura: 1600 });
  ok(`${nome}: sem o botão Contatos`, await contatos(page).count() === 0);
  await page.locator("[data-conversa-nome]").first().click();
  await espera(page, "[data-topo-conversa]");
  await page.waitForTimeout(400);
  ok(`${nome}: a ficha é a de antes, e não a do CRM`, await page.locator("[data-abrir-ficha]").count() === fichas
     && await page.locator("[data-ficha-do-crm]").count() === 0);
  ok(`${nome}: sem erro de JavaScript`, estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nTrazer pelo WhatsApp: confere primeiro, muda depois");
{
  const { ctx, page, pedidos, estouros } = await abrir();
  await contatos(page).click();
  await espera(page, "[data-contato]");
  ok("a tela Contatos abre no lugar da lista", await page.locator("[data-tela-contatos]").isVisible() && !(await page.locator("[data-coluna-da-lista]").isVisible()));
  ok("os grupos não são contatos", !(await page.locator("[data-lista-de-contatos]").innerText()).includes("MUTIRÃO"));
  await retrato(page, "1-contatos");
  await page.locator("[data-convite-para-trazer] [data-trazer='whatsapp']").click();
  await espera(page, "[data-trazer-contatos='conferir']");
  ok("a conferência diz quantos", (await page.locator("[data-conferencia='pessoas']").innerText()).includes("1.284")
     && (await page.locator("[data-conferencia='trocam']").innerText()).includes("37"));
  ok("e mostra o de hoje e o que vai ficar", (await page.locator("[data-troca]").first().innerText()).includes("Nome salvo de exemplo"));
  ok("até aqui nada foi pedido para mudar", pedidos.length > 0 && pedidos.every((p) => p.aplicar === false), JSON.stringify(pedidos));
  await retrato(page, "2-conferencia");
  await page.locator("[data-confirmar-trazer]").click();
  await espera(page, "[data-trazer-contatos='pronto']");
  ok("só o Trazer aplica, uma vez", pedidos.filter((p) => p.aplicar === true && p.origem === "whatsapp").length === 1);
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nO WhatsApp que não respondeu, e o arquivo");
{
  const { ctx, page, pedidos } = await abrir({ agenda: "falha" });
  await contatos(page).click();
  await espera(page, "[data-contato]");
  await page.locator("[data-convite-para-trazer] [data-trazer='whatsapp']").click();
  await espera(page, "[data-trazer-contatos='falhou']");
  ok("a falha é dita com a frase da ponte", (await page.locator("[data-trazer-contatos]").innerText()).includes("O WhatsApp não respondeu agora"));
  await page.keyboard.press("Escape");
  ok("Esc fecha a janela, e não a tela", await page.locator("[data-trazer-contatos]").count() === 0 && await page.locator("[data-tela-contatos]").count() === 1);
  await page.locator("[data-trazer='arquivo']").click();
  await page.locator("[data-arquivo-dos-contatos]").setInputFiles({ name: "contatos.vcf", mimeType: "text/vcard",
    buffer: Buffer.from("BEGIN:VCARD\nFN:Exemplo\nTEL:11900000003\nEND:VCARD\n") });
  await page.waitForTimeout(500);
  const doArquivo = pedidos.find((p) => p.origem === "arquivo");
  ok("do arquivo vai o nome e o número, sem aplicar", doArquivo && doArquivo.aplicar === false && doArquivo.contatos[0].nome === "Exemplo", JSON.stringify(doArquivo));
  await ctx.close();
}

console.log("\nA ficha, na tela e ao lado da conversa");
{
  const { ctx, page, estouros } = await abrir();
  await contatos(page).click();
  await espera(page, "[data-contato]");
  await page.locator("[data-contato]").first().click();
  await espera(page, "[data-ficha-do-crm='tela']");
  await page.locator("[data-ficha-tipo='cliente']").click();
  await espera(page, "[data-ficha-aviso='salvo']");
  ok("o tipo fica marcado, e a conta do filtro anda", /1$/.test((await page.locator("[data-filtro-tipo='cliente']").innerText()).trim()));
  await page.locator("[data-ficha-campo='empresa']").fill("Oficina de exemplo");
  await page.locator("[data-ficha-campo='observacoes']").fill("Prefere falar de manhã.");
  await page.locator("[data-ficha-campo='nome']").fill("Zilda de Exemplo");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  await page.locator("[data-tela-contatos] input").first().fill("zilda exemplo");
  await page.waitForTimeout(300);
  ok("a busca acha pelo nome novo", await page.locator("[data-contato]").count() === 1);
  await retrato(page, "3-ficha");
  await page.locator("[data-conversar]").first().click();
  await espera(page, "[data-topo-conversa]");
  ok("Conversar abre a conversa e fecha a tela", await page.locator("[data-topo-conversa]").isVisible() && await page.locator("[data-tela-contatos]").count() === 0);
  ok("com o nome novo no alto", /Zilda de Exemplo/i.test(await page.locator("[data-topo-conversa]").innerText()));
  if (!(await page.locator("[data-ficha-do-crm='coluna']").count())) await page.locator("[data-abrir-ficha]").click();
  await espera(page, "[data-ficha-do-crm='coluna'] [data-ficha-campo='empresa']");
  ok("a ficha ao lado traz o que foi escrito na tela", await page.locator("[data-ficha-campo='empresa']").inputValue() === "Oficina de exemplo"
     && await page.locator("[data-ficha-campo='observacoes']").inputValue() === "Prefere falar de manhã.");
  await retrato(page, "4-ficha-na-conversa");
  await page.locator("[data-ficha-campo='nome']").fill("Zilda Mudou");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  ok("o nome mudado na ficha muda no alto e na lista", /Zilda Mudou/i.test(await page.locator("[data-topo-conversa]").innerText())
     && /Zilda Mudou/i.test(await page.locator("[data-coluna-da-lista]").innerText()));
  await page.evaluate(() => { globalThis.__QUEBRAR = ["zorvin_crm_pessoas"]; });
  await page.locator("[data-ficha-campo='empresa']").fill("Não vai gravar");
  await page.keyboard.press("Tab");
  await page.waitForTimeout(400);
  ok("o que o banco recusou é dito, e o texto não some", await page.locator("[data-ficha-do-crm] [role='alert']").count() === 1
     && await page.locator("[data-ficha-campo='empresa']").inputValue() === "Não vai gravar");
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nContato novo, e quem não administra");
{
  const { ctx, page } = await abrir();
  await contatos(page).click();
  await espera(page, "[data-contato]");
  await page.locator("[data-novo-contato]").click();
  await page.locator("[data-novo-salvar]").click();
  await page.waitForTimeout(200);
  ok("sem nome, não salva e diz", (await page.locator("[data-form-novo-contato]").innerText()).includes("Digite o nome"));
  await page.locator("[data-novo='nome']").fill("Contato de Exemplo");
  await page.locator("[data-novo='numero']").fill("(11) 90000-0009");
  await page.keyboard.press("Enter");
  await espera(page, "[data-ficha-do-crm='tela']");
  ok("o contato novo abre na ficha", /Contato de Exemplo/i.test(await page.locator("[data-ficha-do-crm]").innerText()));
  await ctx.close();

  const outro = await abrir({ admin: false });
  await contatos(outro.page).click();
  await espera(outro.page, "[data-contato]");
  ok("quem não administra vê os contatos, e não o botão de trazer", await outro.page.locator("[data-contato]").count() > 0 && await outro.page.locator("[data-trazer]").count() === 0);
  await outro.ctx.close();
}

console.log("\nNo celular, um de cada vez");
{
  const { ctx, page, estouros } = await abrir({ largura: 390 });
  await contatos(page).click();
  await espera(page, "[data-contato]");
  ok("a lista cabe na tela", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await retrato(page, "5-celular-lista");
  await page.locator("[data-convite-para-trazer] [data-trazer='whatsapp']").click();
  await espera(page, "[data-trazer-contatos='conferir']");
  await retrato(page, "6-celular-conferencia");
  await page.keyboard.press("Escape");
  await page.locator("[data-contato]").first().click();
  ok("a ficha toma o lugar da lista", await page.locator("[data-ficha-do-crm]").isVisible() && await page.locator("[data-lista-de-contatos]").count() === 0);
  ok("e cabe na tela", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await retrato(page, "7-celular-ficha");
  await page.locator("[data-voltar-aos-contatos]").click();
  ok("voltar devolve a lista", await page.locator("[data-lista-de-contatos]").isVisible());
  await page.locator("[data-voltar-as-conversas]").click();
  ok("e outro voltar, as conversas", await page.locator("[data-coluna-da-lista]").isVisible());
  ok("sem erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências`);
process.exit(falhas ? 1 : 0);
