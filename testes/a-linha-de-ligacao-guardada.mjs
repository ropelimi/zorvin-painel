// A LINHA DE LIGAÇÃO GUARDADA NO ZORVIN (03/12)
//
// Pedido do Rodrigo: "Pode fazer para guardar a senha SIP no Zorvin". Quem
// administra guarda a conta da Nvoip uma vez (Ligações (teste) → "Guardar para
// a equipe", tabela `zorvin_linha_de_ligacao` do script 082 da ponte), e o
// telefone de cada conversa conecta sozinho com ela, sem pedir a senha.
//
// A biblioteca SIP é a de mentira de `ligar-de-dentro-da-conversa`, com um
// caso a mais: a senha "errada" é recusada com 401.
//
// O que se confere:
//   1. com a conta guardada, quem atende liga sem a janela da conta, com a
//      senha guardada indo à biblioteca, e nada no navegador;
//   2. sem conta guardada, a janela de sempre, dizendo onde guardar;
//   3. a conta guardada que a Nvoip recusa abre a janela, com o motivo;
//   4. o banco sem o 082: a janela de sempre, sem faixa de falha;
//   5. a tela de teste: guardar, os campos nascendo com a conta, e apagar;
//   6. a tela de teste num banco sem o 082 diz qual atualização falta;
//   7. a frase da conexão que abriu e a Nvoip encerrou (a bina de 03/12).
import { abrirNavegador, ENDERECO } from "./navegador.mjs";

let falhas = 0, feitas = 0;
const ok = (nome, cond, det = "") => {
  feitas++;
  if (cond) console.log(`  ok   ${nome}`);
  else { falhas++; console.log(`  FALHA ${nome}${det ? " — " + det : ""}`); }
};
const SENHA = "Senha#Secreta-9";
const USUARIO = "123456001";
const nav = await abrirNavegador();
const FOTOS = process.env.FOTOS_DA_LIGACAO || "";

const attr = async (page, sel, nome) => (await page.locator(sel).count()) ? page.locator(sel).first().getAttribute(nome) : null;
const texto = async (page, sel) => (await page.locator(sel).count())
  ? (await page.locator(sel).first().innerText().catch(() => "")).replace(/\s+/g, " ").trim() : "";
const clicar = async (page, sel) => {
  if (!(await page.locator(sel).count())) return false;
  return page.locator(sel).first().click({ timeout: 5000 }).then(() => true).catch(() => false);
};
const preencher = async (page, sel, valor) => {
  if (!(await page.locator(sel).count())) return false;
  return page.locator(sel).first().fill(valor, { timeout: 5000 }).then(() => true).catch(() => false);
};
const valor = async (page, sel) => (await page.locator(sel).count()) ? page.locator(sel).first().inputValue() : null;
async function esperarAttr(page, sel, nome, alvo, prazo = 8000) {
  const ate = Date.now() + prazo;
  let v = null;
  while (Date.now() < ate) {
    v = await attr(page, sel, nome);
    if (v === alvo) return v;
    await page.waitForTimeout(80);
  }
  return v;
}
// A BIBLIOTECA DE MENTIRA, PERGUNTADA SEM ESTOURAR: num painel que não ligou
// (ou que ligou errado), a sessão que a prova procura não existe, e a pergunta
// estouraria a prova inteira em vez de deixar as conferências dizerem o nome.
const sip = (page, f) => page.evaluate(f).catch((e) => {
  console.log(`  (a biblioteca de mentira não respondeu: ${String(e.message).split("\n")[0]})`);
  return null;
});
const existe = async (page, sel, prazo = 5000) =>
  page.waitForSelector(sel, { timeout: prazo }).then(() => true).catch(() => false);
const sumiu = async (page, sel, prazo = 5000) =>
  page.waitForSelector(sel, { state: "detached", timeout: prazo }).then(() => true).catch(() => false);
/** O elemento está PINTADO no centro dele (nada por cima). */
const pintado = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return false;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return Boolean(topo && (topo === el || el.contains(topo)));
}, sel);
const foto = async (page, nome) => { if (FOTOS) await page.screenshot({ path: `${FOTOS}/${nome}.png` }).catch(() => {}); };

// A BIBLIOTECA DE MENTIRA — a da prova `as-ligacoes-de-teste`.
const SIP_DE_MENTIRA = () => {
  class Emissor {
    constructor() { this.h = {}; }
    on(n, f) { (this.h[n] = this.h[n] || []).push(f); return this; }
    emit(n, e) { for (const f of this.h[n] || []) f(e); }
  }
  const S = globalThis.__SIP = { uas: [], sessoes: [], cenario: { microfone: true } };
  class Sessao extends Emissor {
    constructor(direcao, de) {
      super();
      this.direcao = direcao; this.atendida = false; this.fim = false; this.gestos = [];
      this.remote_identity = { uri: `sip:${de}@app.nvoip.com.br`, display_name: "" };
      this.connection = { addEventListener() {}, getReceivers: () => [] };
      S.sessoes.push(this);
    }
    _acabar(tipo, causa, originator) { if (this.fim) return; this.fim = true; this.emit(tipo, { cause: causa, originator }); }
    terminate(o) { this.gestos.push(["terminate", o || null]); if (this.atendida) this._acabar("ended", "Bye", "local"); else this._acabar("failed", this.direcao === "chegando" ? "Rejected" : "Canceled", "local"); }
    answer(o) { this.gestos.push(["answer", o]); setTimeout(() => { this.atendida = true; this.emit("accepted", {}); this.emit("confirmed", {}); }, 40); }
    mute(o) { this.gestos.push(["mute", o]); }
    unmute(o) { this.gestos.push(["unmute", o]); }
    sendDTMF(t) { this.gestos.push(["dtmf", t]); }
  }
  S.atenderDoOutroLado = () => { const s = S.sessoes[S.sessoes.length - 1]; s.atendida = true; s.emit("accepted", {}); s.emit("confirmed", {}); };
  S.desligarDoOutroLado = () => { const s = S.sessoes.find((x) => !x.fim); if (s) s._acabar("ended", "Bye", "remote"); };
  S.naoAtende = () => { const s = S.sessoes.find((x) => !x.fim); if (s) s._acabar("failed", "Unavailable", "remote"); };
  S.chegaLigacao = (de) => { const s = new Sessao("chegando", de); S.uas[S.uas.length - 1].emit("newRTCSession", { originator: "remote", session: s }); return S.sessoes.length - 1; };
  globalThis.__SIP_DE_MENTIRA = {
    WebSocketInterface: class { constructor(url) { this.url = url; } },
    UA: class extends Emissor {
      constructor(cfg) { super(); this.cfg = cfg; this.chamadas = []; this.parou = false; S.uas.push(this); }
      start() { setTimeout(() => this.emit("connecting", {}), 10); setTimeout(() => this.emit("connected", {}), 20); setTimeout(() => (this.cfg.password === "errada" ? this.emit("registrationFailed", { cause: "Authentication Error", response: { status_code: 401 } }) : this.emit("registered", {})), 40); }
      stop() { this.parou = true; }
      call(alvo, opcoes) {
        this.chamadas.push({ alvo, opcoes });
        const s = new Sessao("saindo", alvo);
        setTimeout(() => {
          if (!S.cenario.microfone) { s._acabar("failed", "User Denied Media Access", "local"); return; }
          s.emit("peerconnection", { peerconnection: s.connection });
          s.emit("progress", { response: { status_code: 180 } });
        }, 30);
        return s;
      }
    },
  };
};

// TRÊS CONVERSAS PLANTADAS no telefone que o painel abre: a da cliente com o
// celular na forma antiga (sem o nono dígito), a de um fixo, e um grupo.
async function telefoneQueAbre() {
  const ctx = await nav.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(ENDERECO);
  await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(1200);
  const id = await page.evaluate(() => {
    const cid = document.querySelector("[data-conversa-id]")?.getAttribute("data-conversa-id");
    const c = (globalThis.__TABELAS.conversas || []).find((x) => String(x.id) === String(cid));
    return c ? c.advogado_id : null;
  });
  await ctx.close();
  return id;
}
const ADV = await telefoneQueAbre();
ok("aprendi qual telefone o painel abre", Boolean(ADV));
if (!ADV) { await nav.close(); process.exit(1); }

const AGORA = Date.now();
const antes = (min) => new Date(AGORA - min * 60000).toISOString();
const contato = (id, numero, nome) => ({ id, numero, nome, vantoro_nome: null, nome_zorvin: null, vantoro_cliente_id: null, foto_url: null });
const CONTATOS = [
  contato("ct-lig-1", "557190012345", "MARIA LIGAÇÃO TESTE"),
  contato("ct-lig-2", "551133334444", "Escritório Fixo Teste"),
  contato("ct-lig-3", "grupo:120363000000000001", "Grupo Ligação Teste"),
];
const conversa = (n) => ({
  id: `cv-lig-${n}`, advogado_id: ADV, contato_id: `ct-lig-${n}`,
  nao_lidas: 0, arquivada: false, fixada: false, favorita: false,
  ultima_atividade: antes(n), esperando_desde: null, tratada_em: null,
  ultima_mensagem: "…", frente: null, digitando_ate: null, contato: CONTATOS[n - 1],
});
const SEMENTE = {
  contatos: CONTATOS,
  conversas: [1, 2, 3].map(conversa),
  mensagens: [1, 2, 3].map((n) => ({ id: `m-lig-${n}`, conversa_id: `cv-lig-${n}`, origem: "contato", tipo: "texto",
                                    texto: `Olá ${n}`, criado_em: antes(n) })),
};

async function abrir({ admin = true, largura = 1400, altura = 900, linha = null, semLinha = false, tela = "" } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largura, height: altura } });
  const page = await ctx.newPage();
  const estouros = [];
  page.on("pageerror", (e) => estouros.push(e.message));
  // QUEM NÃO ADMINISTRA PRECISA DE PERMISSÃO NO TELEFONE: sem nenhuma linha
  // em `permissoes`, a bancada não deixa ver telefone nenhum.
  const base = admin ? SEMENTE
    : { ...SEMENTE, permissoes: [{ id: 951, usuario_id: "u1", departamento_id: null, telefone_id: ADV }] };
  const semente = linha ? { ...base, zorvin_linha_de_ligacao: [linha] } : base;
  // TODAS AS BANDEIRAS, SEMPRE: `addInitScript` acumula (a armadilha das provas).
  await page.addInitScript((b) => { globalThis.__SEMENTE = b.semente; globalThis.__SOU_ADMIN = b.admin;
                                    globalThis.__SEM_LINHA_GUARDADA = b.semLinha; },
                           { semente, admin, semLinha });
  // SEM VANTORO: a ficha fixa estreitaria a conversa, e a fila do cabeçalho
  // recolheria no ⋮ sem nada a ver com o telefone.
  await page.route("**/ponte-de-mentira/**", (rota) => {
    const url = new URL(rota.request().url());
    const json = (status, corpo) => rota.fulfill({ status, contentType: "application/json", body: JSON.stringify(corpo) });
    if (url.pathname.endsWith("/vantoro/status")) return json(200, { ok: true, configurado: false });
    return json(404, {});
  });
  await page.addInitScript(SIP_DE_MENTIRA);
  await page.goto(tela ? `${ENDERECO}?tela=${tela}` : ENDERECO);
  if (tela) await page.waitForSelector(`[data-tela="${tela}"]`, { timeout: 15000 }).catch(() => {});
  else await page.waitForSelector("[data-conversa-nome]");
  await page.waitForTimeout(1200);
  return { ctx, page, estouros };
}
async function abrirConversa(page, id) {
  const ok_ = await clicar(page, `[data-conversa-id="${id}"]`);
  if (!ok_) return false;
  return existe(page, "[data-nome-do-contato]", 8000);
}
const nomeAberto = (page) => texto(page, "[data-nome-do-contato]");
const SEM = (c) => `[data-ligacao-campo="${c}"]`;

const GUARDADA = { id: true, wss: null, usuario: USUARIO, senha: SENHA, dominio: null, atualizado_em: "2026-12-03T18:00:00Z", atualizado_por: "u1" };
const guardadoNoNavegador = (page) => page.evaluate((s) => {
  const tudo = [];
  for (const area of [localStorage, sessionStorage]) for (let i = 0; i < area.length; i++) tudo.push(area.getItem(area.key(i)) || "");
  return tudo.some((v) => v.includes(s));
}, SENHA).catch(() => null);

// ============================================================
console.log("\n1. Com a conta guardada, quem atende liga sem digitar nada");
{
  const { ctx, page, estouros } = await abrir({ admin: false, linha: GUARDADA });
  ok("a conversa da cliente abre", await abrirConversa(page, "cv-lig-1"));
  await clicar(page, "[data-ligar-na-conversa]");
  ok("a ligação sai sozinha", await existe(page, "[data-ligacao]", 8000));
  ok("…sem a janela da conta", (await page.locator("[data-ligacao-conta]").count()) === 0);
  const cfg = await sip(page, () => { const u = globalThis.__SIP.uas[0]; return u ? { uri: u.cfg.uri, senha: u.cfg.password, url: u.cfg.sockets[0].url } : null; });
  ok("a conta guardada vai à biblioteca (usuário, senha e o endereço padrão)",
     cfg && cfg.uri === `sip:${USUARIO}@app.nvoip.com.br` && cfg.senha === SENHA && cfg.url === "wss://app.nvoip.com.br:7443",
     JSON.stringify(cfg && { ...cfg, senha: cfg.senha === SENHA ? "(a guardada)" : "(outra)" }));
  const alvo = await sip(page, () => (globalThis.__SIP.uas[0] && globalThis.__SIP.uas[0].chamadas[0] || {}).alvo);
  ok("o número sai com o 55 e o nono dígito", alvo === "5571990012345", alvo);
  ok("a senha guardada não vai para o navegador", (await guardadoNoNavegador(page)) === false);
  await clicar(page, "[data-ligacao-desligar]");
  await page.waitForTimeout(300);
  await clicar(page, "[data-ligacao-fechar-baixo]");
  await abrirConversa(page, "cv-lig-2");
  await clicar(page, "[data-ligar-na-conversa]");
  ok("a segunda ligação usa a mesma conexão (uma conta só na biblioteca)", await existe(page, "[data-ligacao]", 8000)
     && (await sip(page, () => globalThis.__SIP.uas.length)) === 1, String(await sip(page, () => globalThis.__SIP.uas.length)));
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ============================================================
console.log("\n2. Sem conta guardada, a janela de sempre");
{
  const { ctx, page, estouros } = await abrir({ admin: false });
  await abrirConversa(page, "cv-lig-1");
  await clicar(page, "[data-ligar-na-conversa]");
  ok("o clique pede a conta da Nvoip", await existe(page, "[data-ligacao-conta]"));
  ok("…e diz onde guardar para não precisar digitar", (await texto(page, "[data-ligacao-conta]")).includes("Ligações (teste)"));
  ok("…sem a frase da conta guardada que falhou", (await page.locator("[data-ligacao-guardada-falhou]").count()) === 0);
  ok("…e nada foi discado", (await sip(page, () => globalThis.__SIP.uas.length)) === 0);
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ============================================================
console.log("\n3. A conta guardada que a Nvoip recusa");
{
  const { ctx, page, estouros } = await abrir({ admin: false, linha: { ...GUARDADA, senha: "errada" } });
  await abrirConversa(page, "cv-lig-1");
  await clicar(page, "[data-ligar-na-conversa]");
  ok("a janela da conta abre", await existe(page, "[data-ligacao-conta]", 8000));
  ok("…dizendo que a conta guardada não conectou", await existe(page, "[data-ligacao-guardada-falhou]"));
  ok("…com o motivo da Nvoip (401)", (await texto(page, "[data-ligacao-erro-da-conta]")).includes("401"), await texto(page, "[data-ligacao-erro-da-conta]"));
  ok("…com o usuário guardado já no campo", (await valor(page, SEM("usuario"))) === USUARIO, String(await valor(page, SEM("usuario"))));
  ok("…e nada foi discado", (await sip(page, () => globalThis.__SIP.uas[0] ? globalThis.__SIP.uas[0].chamadas.length : 0)) === 0);
  await preencher(page, SEM("senha"), SENHA);
  await clicar(page, "[data-ligacao-conectar]");
  ok("digitando a senha certa, a ligação sai", await existe(page, "[data-ligacao]", 8000));
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ============================================================
console.log("\n4. O banco sem o 082");
{
  const { ctx, page, estouros } = await abrir({ admin: false, semLinha: true });
  await abrirConversa(page, "cv-lig-1");
  await clicar(page, "[data-ligar-na-conversa]");
  ok("a janela de sempre", await existe(page, "[data-ligacao-conta]"));
  ok("…sem faixa de falha (a tabela que falta não é falha)", (await page.locator("[data-falha-de-leitura]").count()) === 0);
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}

// ============================================================
console.log("\n5. A tela de teste: guardar, ler e apagar");
{
  const { ctx, page, estouros } = await abrir({ tela: "ligacoes" });
  ok("a tela abre", await existe(page, '[data-tela="ligacoes"]'));
  ok("o cartão diz que ninguém guardou", (await esperarAttr(page, "[data-linha-guardada]", "data-linha-guardada", "nenhuma")) === "nenhuma");
  await clicar(page, "[data-guardar-linha]");
  ok("guardar sem usuário e senha é recusado, com a frase", (await esperarAttr(page, "[data-linha-guardada-recado]", "data-linha-guardada-recado", "erro")) === "erro");
  await preencher(page, '[data-ligacoes-campo="usuario"]', USUARIO);
  await preencher(page, '[data-ligacoes-campo="senha"]', SENHA);
  await clicar(page, "[data-guardar-linha]");
  ok("guardada, o cartão diz", (await esperarAttr(page, "[data-linha-guardada]", "data-linha-guardada", "guardada")) === "guardada");
  const linha = await page.evaluate(() => (globalThis.__TABELAS.zorvin_linha_de_ligacao || [])[0] || null);
  ok("…e a conta foi para o banco, com o endereço padrão", linha && linha.usuario === USUARIO && linha.senha === SENHA
     && linha.wss === "wss://app.nvoip.com.br:7443" && linha.id === true, JSON.stringify(linha && { ...linha, senha: "…" }));
  ok("…com o recado de que as conversas conectam sozinhas", (await texto(page, "[data-linha-guardada-recado]")).includes("conecta sozinho"));
  page.once("dialog", (d) => d.accept());
  await clicar(page, "[data-apagar-linha]");
  ok("apagar pergunta e apaga", (await esperarAttr(page, "[data-linha-guardada]", "data-linha-guardada", "nenhuma")) === "nenhuma"
     && (await page.evaluate(() => (globalThis.__TABELAS.zorvin_linha_de_ligacao || []).length)) === 0);
  ok("nenhum erro de JavaScript", estouros.length === 0, estouros.join(" | "));
  await ctx.close();
}
{
  const { ctx, page } = await abrir({ tela: "ligacoes", linha: { ...GUARDADA, dominio: "sip.exemplo.com.br" } });
  ok("com a conta guardada, os campos nascem com ela", (await esperarAttr(page, "[data-linha-guardada]", "data-linha-guardada", "guardada")) === "guardada"
     && (await valor(page, '[data-ligacoes-campo="usuario"]')) === USUARIO
     && (await valor(page, '[data-ligacoes-campo="senha"]')) === SENHA
     && (await valor(page, '[data-ligacoes-campo="dominio"]')) === "sip.exemplo.com.br");
  ok("…e o cartão diz o usuário guardado", (await texto(page, "[data-linha-guardada-frase]")).includes(USUARIO));
  await ctx.close();
}

// ============================================================
console.log("\n6. A tela de teste num banco sem o 082");
{
  const { ctx, page } = await abrir({ tela: "ligacoes", semLinha: true });
  ok("diz qual atualização falta", (await esperarAttr(page, "[data-linha-guardada]", "data-linha-guardada", "sem-o-banco")) === "sem-o-banco"
     && (await texto(page, '[data-linha-guardada="sem-o-banco"]')).includes("082"));
  ok("…e não oferece guardar", (await page.locator("[data-guardar-linha]").count()) === 0);
  await ctx.close();
}

// ============================================================
console.log("\n7. A conexão que abriu e a Nvoip encerrou");
{
  const { fraseDaFalhaDoRegistro } = await import("../src/ligacoes.js");
  const f = fraseDaFalhaDoRegistro("Connection Closed");
  ok("a frase diz que a Nvoip encerrou, e manda conferir a bina", f.includes("encerrou") && f.includes("Identificador de chamadas"), f);
  ok("…e a que não abriu continua mandando conferir a internet", fraseDaFalhaDoRegistro("Connection Error").includes("internet"));
}

await nav.close();
console.log(`\n${feitas - falhas}/${feitas} conferências passaram`);
process.exit(falhas ? 1 : 0);
