// NO GRUPO, O NOME QUE FOI SALVO (02/01).
//
// Pedido do Rodrigo, para a Ropelimi: "dentro de grupo, percebi que o nome do
// contato não está aparecendo o nome que foi salvo, mas sim o nome que está no
// perfil do WhatsApp do contato".
//
// A mensagem de grupo guarda o nome do perfil e o número de quem escreveu; o
// nome salvo é buscado na hora de mostrar. Vale com o CRM e com o
// Vantoro; nas outras instalações nada muda, e a última cena guarda isso.
// `ZORVIN_RETRATOS=pasta` guarda uma foto de cada tela.
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const PASTA = process.env.ZORVIN_RETRATOS;
const retrato = (page, nome) => (PASTA ? page.screenshot({ path: `${PASTA}/${nome}.jpg`, type: "jpeg", quality: 75 }) : null);

const CONVERSA = "a7-grupo", GRUPO = "ct-grupo-perto";
const ha = (min) => new Date(Date.now() - min * 60000).toISOString();
const msg = (id, min, perfil, numero, texto, mais = {}) => ({ id: `ng-${id}`, id_uazapi: `NG-${id}`, conversa_id: CONVERSA, origem: "contato",
  tipo: "texto", texto, status: "recebida", criado_em: ha(min), enviado_por: perfil, autor_numero: numero, ...mais });
const SEMENTE = {
  zorvin_participantes_do_grupo: [
    { contato_id: GRUPO, numero: "5547900000001", lid: "77000000000001", nome: "padariaexemplo22" },
    { contato_id: GRUPO, numero: "554780000002", lid: "77000000000002", nome: "Ju 🌻" },
    { contato_id: GRUPO, numero: "5547900000003", lid: "77000000000003", nome: "Perfil Sem Cadastro" },
    { contato_id: GRUPO, numero: "5547900000004", lid: "77000000000004", nome: "Repetido" },
    { contato_id: GRUPO, numero: "5547900000005", lid: "77000000000005", nome: "Repetido" },
  ],
  contatos: [
    { id: "ng1", numero: "5547900000001", nome: "Tia Zuleica", nome_zorvin: null, vantoro_nome: null },
    // Salva com o nono dígito; o WhatsApp a manda sem ele.
    { id: "ng2", numero: "5547980000002", nome: "Juliana do Curso", nome_zorvin: null, vantoro_nome: null },
    { id: "ng4", numero: "5547900000004", nome: "Carlos Encanador", nome_zorvin: null, vantoro_nome: null },
    { id: "ng5", numero: "5547900000005", nome: "Celso Vizinho", nome_zorvin: null, vantoro_nome: null },
    { id: "ng6", numero: "5547900000006", nome: "Chegou Agora", nome_zorvin: null, vantoro_nome: null },
  ],
  mensagens: [
    // A ANTIGA: o perfil era outro no dia, e o número diz quem é.
    msg(1, 60, "perfil de antes", "5547900000001", "Quem leva o bolo no sábado?"),
    msg(2, 55, "Ju 🌻", "554780000002", "Eu levo! Alguém avisa a @padariaexemplo22 do horário?"),
    msg(3, 50, "Perfil Sem Cadastro", "5547900000003", "Combinado, @77000000000002.", { responder_id_uazapi: "NG-2", resposta_previa: "Eu levo! Alguém avisa a @padariaexemplo22 do horário?", resposta_autor: "advogado" }),
    // SEM O NÚMERO: vale o perfil, quando só um do grupo o tem.
    msg(4, 45, "padariaexemplo22", null, "Às 15h está bom para todos"),
    msg(5, 40, "Repetido", null, "Sem número e com o nome repetido"),
    msg(6, 35, "Repetido", "5547900000005", "Posso buscar as cadeiras"),
    msg(7, 20, "WhatsApp", null, "Perfeito, obrigado a todos", { origem: "advogado", status: "lida", responder_id_uazapi: "NG-6", resposta_previa: "Posso buscar as cadeiras", resposta_autor: "contato" }),
  ],
};

const nav = await abrirNavegador();
async function abrir({ crm = true, vantoro = false, largura = 1300, mais = {} } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: largura < 500 ? 844 : 860 } });
  const page = await ctx.newPage();
  const estouros = []; const idas = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  page.on("console", (m) => { if (/nomes salvos/.test(m.text())) idas.push(m.text()); });
  await page.addInitScript((s) => { globalThis.__SEMENTE = s; }, { ...SEMENTE, ...mais });
  await page.route("**/ponte-de-mentira/**", (rota) => {
    const caminho = new URL(rota.request().url()).pathname;
    const corpo = caminho.endsWith("/vantoro/status") ? { ok: true, configurado: vantoro, ...(crm ? { crm: true } : {}) } : {};
    return rota.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(corpo) });
  });
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]", { timeout: 15000 });
  await page.evaluate((id) => {
    const c = globalThis.__TABELAS.conversas.find((x) => x.id === id);
    c.ultima_mensagem = "Alguém avisa a @padariaexemplo22?";
    globalThis.__EMITIR("UPDATE", "conversas", { ...c });
  }, CONVERSA);
  await page.waitForTimeout(900);
  return { ctx, page, estouros, idas };
}
const abrirGrupo = async (page) => {
  await page.locator(`[data-conversa-id="${CONVERSA}"]`).first().click();
  await page.waitForSelector('[data-msg-id="ng-7"]', { timeout: 10000 });
  await page.waitForTimeout(700);
};
const bolha = (page, id) => page.locator(`[data-msg-id="ng-${id}"]`).first().innerText();
const citacao = (page, id) => page.locator(`[data-msg-id="ng-${id}"] [data-citacao]`).first().innerText();

console.log("\nCom os contatos salvos, no computador");
{
  const { ctx, page, estouros, idas } = await abrir();
  const linha = page.locator(`[data-conversa-id="${CONVERSA}"]`).first();
  ok("na lista, o \"@\" da prévia traz o nome salvo, antes de abrir o grupo", /@Tia Zuleica/.test(await linha.innerText()), await linha.innerText());
  await abrirGrupo(page);
  const b1 = await bolha(page, 1);
  ok("a mensagem antiga, de quando o perfil era outro, mostra o nome salvo", /Tia Zuleica/.test(b1) && !/perfil de antes/.test(b1), b1);
  ok("o número salvo com o nono dígito casa com o que vem sem ele", /Juliana do Curso/.test(await bolha(page, 2)), await bolha(page, 2));
  ok("quem foi marcado aparece com o nome salvo", /@Tia Zuleica do horário/.test(await bolha(page, 2)), await bolha(page, 2));
  const b3 = await bolha(page, 3);
  ok("sem nome salvo, fica o do perfil", /Perfil Sem Cadastro/.test(b3), b3);
  ok("o @ que veio em número vira o nome", /Combinado, @Juliana do Curso\./.test(b3), b3);
  ok("a citação diz quem escreveu a citada, e não \"Você\" nem o grupo", /^Juliana do Curso/.test(await citacao(page, 3)), await citacao(page, 3));
  ok("sem o número, o perfil basta quando é de um só", /Tia Zuleica/.test(await bolha(page, 4)), await bolha(page, 4));
  const b5 = await bolha(page, 5);
  ok("com dois de mesmo perfil e sem número, não adivinha", /Repetido/.test(b5) && !/Celso|Carlos/.test(b5), b5);
  ok("com o número, o de mesmo perfil é o certo", /Celso Vizinho/.test(await bolha(page, 6)), await bolha(page, 6));
  ok("a nossa resposta cita a pessoa", /^Celso Vizinho/.test(await citacao(page, 7)), await citacao(page, 7));
  await retrato(page, "1-computador");

  const caixa = page.locator('textarea[data-campo="mensagem"]');
  await caixa.click();
  await caixa.pressSequentially("@padaria", { delay: 15 });
  await page.waitForTimeout(300);
  const nomes = await page.locator("[data-menu-mencao] [data-participante]").allInnerTexts();
  ok("o menu do @ acha pelo perfil e mostra o nome salvo", nomes.length === 1 && /Tia Zuleica/.test(nomes[0]), JSON.stringify(nomes));
  await page.keyboard.press("Enter");
  await caixa.pressSequentially("pode ser?", { delay: 10 });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(700);
  const saiu = await page.evaluate((c) => (globalThis.__TABELAS.fila_envio || []).filter((x) => x.conversa_id === c).pop(), CONVERSA);
  ok("e a marcação sai com o número dela", saiu && saiu.texto === "@Tia Zuleica pode ser?" && JSON.stringify(saiu.mencoes) === JSON.stringify([{ numero: "5547900000001", nome: "Tia Zuleica" }]), JSON.stringify(saiu));

  await page.evaluate((c) => {
    const m = { id: "ng-9", id_uazapi: "NG-9", conversa_id: c, origem: "contato", tipo: "texto", texto: "Cheguei no grupo agora", status: "recebida",
      criado_em: new Date().toISOString(), enviado_por: "perfil novo", autor_numero: "5547900000006" };
    globalThis.__TABELAS.mensagens.push(m);
    globalThis.__EMITIR("INSERT", "mensagens", { ...m });
  }, CONVERSA);
  await page.waitForSelector('[data-msg-id="ng-9"]', { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(600);
  ok("quem escreve pela primeira vez com o grupo aberto também", /Chegou Agora/.test(await bolha(page, 9)), await bolha(page, 9));

  // A TROCA DE NOME vale nas mensagens que já estavam lá.
  await page.evaluate(() => { globalThis.__TABELAS.contatos.find((c) => c.id === "ng1").nome = "Zuleica Mudou"; });
  await page.locator(`[data-conversa-id]:not([data-conversa-id="${CONVERSA}"])`).first().click();
  await page.waitForTimeout(500);
  await abrirGrupo(page);
  ok("trocado o nome, as mensagens de antes mostram o novo", /Zuleica Mudou/.test(await bolha(page, 1)) && /@Zuleica Mudou/.test(await bolha(page, 2)), await bolha(page, 1));
  ok("sem erro na página, e sem leitura que falhou", estouros.length === 0 && idas.length === 0, [...estouros, ...idas].join(" | "));
  await ctx.close();
}

console.log("\nA citada que está fora da tela");
{
  // 200 mensagens depois dela: a conversa abre nas 120 mais recentes.
  const muitas = Array.from({ length: 200 }, (_, i) => msg(`x${i}`, 3000 - i, "Ju 🌻", "554780000002", `linha ${i}`));
  const { ctx, page } = await abrir({ mais: { mensagens: [msg("longe", 9000, "padariaexemplo22", "5547900000001", "A de muito antes"), ...muitas, ...SEMENTE.mensagens,
    msg(8, 10, "Ju 🌻", "554780000002", "Achei a mensagem", { responder_id_uazapi: "NG-longe", resposta_previa: "A de muito antes", resposta_autor: "advogado" })] } });
  await abrirGrupo(page);
  ok("a citada não está na tela", await page.locator('[data-msg-id="ng-longe"]').count() === 0);
  ok("e a citação diz de quem é", /^Tia Zuleica/.test(await citacao(page, 8)), await citacao(page, 8));
  await ctx.close();
}

console.log("\nNo celular");
{
  const { ctx, page, estouros } = await abrir({ largura: 390 });
  await abrirGrupo(page);
  ok("o nome salvo acima da mensagem", /Tia Zuleica/.test(await bolha(page, 1)) && /Juliana do Curso/.test(await bolha(page, 2)), await bolha(page, 1));
  ok("nada passa da largura da tela", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await retrato(page, "2-celular");
  await page.locator('[data-msg-id="ng-6"] [aria-label="Opções da mensagem"]').click();
  await page.getByText("Responder", { exact: true }).first().click();
  await page.waitForTimeout(300);
  ok("a faixa de responder diz a pessoa, e não o grupo", await page.getByText(/^Respondendo Celso Vizinho/).count() === 1);
  ok("sem erro na página", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nCom o Vantoro, o nome do cadastro ou o escrito no Zorvin");
{
  // `contatos.nome` ali é o do perfil, e não um nome salvo: não conta.
  const contatos = SEMENTE.contatos.map((c) => ({ ...c, nome: "nome do WhatsApp", vantoro_nome: c.id === "ng1" ? "ZULEICA DO CADASTRO" : null, nome_zorvin: c.id === "ng2" ? "Juliana da Equipe" : null }));
  const { ctx, page, estouros } = await abrir({ crm: false, vantoro: true, mais: { contatos } });
  await abrirGrupo(page);
  ok("o nome do cadastro, na mensagem e no @", /ZULEICA DO CADASTRO/.test(await bolha(page, 1)) && /@ZULEICA DO CADASTRO/.test(await bolha(page, 2)), await bolha(page, 2));
  ok("o escrito no Zorvin, na mensagem e na citação", /Juliana da Equipe/.test(await bolha(page, 2)) && /^Juliana da Equipe/.test(await citacao(page, 3)), await citacao(page, 3));
  const b6 = await bolha(page, 6);
  ok("sem nenhum dos dois, o do perfil da mensagem", /Repetido/.test(b6) && !/nome do WhatsApp/.test(b6), b6);
  ok("sem erro na página", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

console.log("\nSem o CRM e sem o Vantoro, tudo como antes");
{
  const { ctx, page, estouros } = await abrir({ crm: false });
  await abrirGrupo(page);
  const b2 = await bolha(page, 2);
  ok("o nome do perfil, como veio", /Ju 🌻/.test(b2) && /@padariaexemplo22/.test(b2) && /perfil de antes/.test(await bolha(page, 1)), b2);
  ok("a citação, como era", /^Você/.test(await citacao(page, 3)), await citacao(page, 3));
  ok("sem erro na página", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
