import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BRIDGE_URL, chamarPonte } from "./ponte.js";

// ============================================================
//  O STATUS DO WHATSAPP (30/12)
//
//  Pedido do Rodrigo: "ver os status dos contatos, e poder postar status
//  também, igual funciona no WhatsApp Web".
//
//  QUEM RESPONDE É A PONTE (`/status/...`), que pergunta à Uazapi. Nada disto
//  passa pelo banco: um status dura 24 horas, e a foto e o vídeo saem do
//  servidor da Uazapi direto para o navegador, só quando alguém os abre. Ver
//  "O status do WhatsApp" no CLAUDE.md da ponte.
//
//  NÃO HÁ RELÓGIO PERGUNTANDO SOZINHO, de propósito: um painel esquecido
//  aberto à noite manteria a ponte acordada, e as horas grátis dela são
//  contadas. A lista é pedida ao trocar de telefone, ao abrir a tela e na
//  volta à guia, e nunca duas vezes em cinco minutos sem alguém pedir. A
//  exceção é a tela do status ABERTA, e por dez minutos: ver `Status.jsx`.
//
//  O QUE JÁ FOI VISTO (01/01) — "quando eu ver uma atualização de status no
//  Zorvin, precisa marcar como vista no WhatsApp, e vice e versa". Onde a ponte
//  diz `visto_no_whatsapp`, quem sabe o que foi visto é ela, e vale para o
//  número. Onde não diz, o visto fica neste navegador, como antes: é de cada
//  pessoa, e vence junto com o status.
// ============================================================

const DURA_MS = 24 * 60 * 60 * 1000;
const DE_NOVO_MS = 5 * 60 * 1000;
const VOLTA_MS = 60 * 1000;        // a volta à guia, onde o visto do celular também vale
const RECEM_VISTO_MS = 60 * 1000;  // o que acabei de ver conta, mesmo que a lista em voo não saiba
const CHAVE_DOS_VISTOS = "zorvin-status-vistos";
const ESPERA_DO_ESTADO_MS = 8000;
const PERGUNTAR_DE_NOVO_MS =
  (typeof globalThis !== "undefined" && globalThis.__PERGUNTAR_DE_NOVO_EM) || 30000;

// AS CORES DE FUNDO DA UAZAPI, pelo número dela. A documentação dá o nome da
// cor, e não o tom: o daqui é aproximado, e a tela diz isso.
export const CORES_DO_STATUS = [
  [19, "Cinza escuro", "#3b4a54"], [8, "Azul", "#1f5fd0"], [7, "Azul-piscina", "#16849c"], [5, "Verde-musgo", "#55722f"],
  [4, "Verde", "#1f8a45"], [13, "Magenta", "#a3195b"], [12, "Roxo", "#5b4bb5"], [11, "Lilás", "#94509f"],
  [15, "Salmão", "#c4524a"], [16, "Marrom", "#8a6547"], [3, "Laranja", "#b86e00"], [18, "Cinza", "#64717a"],
];
export const LETRAS_DO_STATUS = [
  [0, "Normal", { fontFamily: "inherit", fontWeight: 500 }],
  [6, "Negrito", { fontFamily: "inherit", fontWeight: 800 }],
  [2, "Manuscrita", { fontFamily: "'Segoe Script', 'Bradley Hand', 'Snell Roundhand', cursive", fontWeight: 500 }],
  [10, "Máquina", { fontFamily: "'Courier New', Courier, monospace", fontWeight: 700 }],
];
export const TEXTO_MAXIMO = 656;
export const VIDEO_MAXIMO = 10 * 1024 * 1024;

export const corDoStatus = (n) => (CORES_DO_STATUS.find((c) => c[0] === n) || CORES_DO_STATUS[0])[2];
export const letraDoStatus = (n) => (LETRAS_DO_STATUS.find((l) => l[0] === n) || LETRAS_DO_STATUS[0])[2];

/** "hoje às 21:14", "ontem às 08:10". */
export function quandoFoi(iso, agora = new Date()) {
  const d = new Date(iso);
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${d.toDateString() === agora.toDateString() ? "hoje" : "ontem"} às ${hora}`;
}

/** "agora", "há 29 min", "há 11h" — como o WhatsApp escreve na lista. */
export function haQuanto(iso, agora = Date.now()) {
  const min = Math.floor((agora - new Date(iso).getTime()) / 60000);
  return min < 1 ? "agora" : min < 60 ? `há ${min} min` : `há ${Math.floor(min / 60)}h`;
}

/** O que o status é, em poucas palavras: a prévia e a citação da resposta. */
export function resumoDoStatus(s) {
  const nome = { imagem: "Foto", video: "Vídeo", audio: "Áudio", fechado: "Status" }[s.tipo];
  return (nome ? (s.texto ? `${nome}: ${s.texto}` : nome) : s.texto || "Status").slice(0, 200);
}

// ---- o que já foi visto ----
export function lerVistos(agora = Date.now()) {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_DOS_VISTOS) || "{}");
    return Object.fromEntries(Object.entries(v || {}).filter(([, ate]) => Number(ate) > agora));
  } catch (_) { return {}; }
}
function guardarVistos(v) {
  try { localStorage.setItem(CHAVE_DOS_VISTOS, JSON.stringify(v)); } catch (_) { /* sem lugar, só esquece */ }
}
export const temNovo = (autor, vistos) => autor.status.some((s) => !vistos[s.id]);

// ---- o endereço da foto, do vídeo e do áudio ----
//
// PEDIDO UMA VEZ por status, e dividido entre a prévia da lista e o visor. O
// arquivo vem da Uazapi direto para o navegador; daqui só sai o endereço.
const enderecos = new Map();   // linha:id -> promessa do endereço
export function pedirArquivo(linhaId, s) {
  const chave = `${linhaId}:${s.id}`;
  if (!enderecos.has(chave)) {
    const p = s.url ? Promise.resolve(s.url)
      : chamarPonte(`/status/${encodeURIComponent(linhaId)}/arquivo`, { method: "POST", body: JSON.stringify({ id: s.id }), espera: 60000 }).then((r) => r.url);
    enderecos.set(chave, p);
    p.catch(() => { if (enderecos.get(chave) === p) enderecos.delete(chave); });
  }
  return enderecos.get(chave);
}
/** O endereço não abriu: o próximo pedido vai à ponte. */
export const esquecerArquivo = (linhaId, s) => enderecos.delete(`${linhaId}:${s.id}`);

// AS PRÉVIAS VÃO DE TRÊS EM TRÊS: cada uma faz a Uazapi buscar o arquivo no
// WhatsApp, e a tela cheia pediria dez de uma vez. Quem saiu da tela antes da
// vez não é pedido.
const filaDePrevias = [];
let previasNoAr = 0;
function andarAFila() {
  while (previasNoAr < 3 && filaDePrevias.length) {
    const t = filaDePrevias.shift();
    if (!t.querem()) { t.pronto(null); continue; }
    previasNoAr++;
    pedirArquivo(t.linhaId, t.s).catch(() => null).then((url) => { previasNoAr--; t.pronto(url); andarAFila(); });
  }
}
export function pedirPrevia(linhaId, s, querem) {
  return new Promise((pronto) => { filaDePrevias.push({ linhaId, s, querem, pronto }); andarAFila(); });
}

// ---- a foto vai menor: um status não precisa dos 12 MB da câmera ----
function comoDataUrl(blob) {
  return new Promise((pronto, falhou) => {
    const l = new FileReader();
    l.onload = () => pronto(String(l.result));
    l.onerror = () => falhou(new Error("Não consegui ler este arquivo."));
    l.readAsDataURL(blob);
  });
}
export async function prepararArquivo(arquivo) {
  if (/^video\//.test(arquivo.type)) {
    if (arquivo.size > VIDEO_MAXIMO) throw new Error("O vídeo passa de 10 MB. Escolha um mais curto.");
    return { tipo: "video", dados: await comoDataUrl(arquivo) };
  }
  if (!/^image\//.test(arquivo.type)) throw new Error("Escolha uma foto ou um vídeo.");
  let imagem;
  try { imagem = await createImageBitmap(arquivo); }
  catch (_) { throw new Error("Este navegador não abriu esta foto. Tente uma em JPG ou PNG."); }
  const k = Math.min(1, 1920 / Math.max(imagem.width, imagem.height));
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(imagem.width * k));
  tela.height = Math.max(1, Math.round(imagem.height * k));
  const p = tela.getContext("2d");
  p.fillStyle = "#fff";   // o PNG transparente viraria preto no JPG
  p.fillRect(0, 0, tela.width, tela.height);
  p.drawImage(imagem, 0, 0, tela.width, tela.height);
  const blob = await new Promise((r) => tela.toBlob(r, "image/jpeg", 0.86));
  if (!blob) throw new Error("Não consegui preparar esta foto.");
  return { tipo: "imagem", dados: await comoDataUrl(blob) };
}

// ---- esta ponte tem status? ----
//
// SÓ O "SIM" MOSTRA O ÍCONE. O painel pode chegar ao ar antes da ponte, e a de
// antes não tem a rota (404). A pergunta que falhou é feita de novo.
let promessa = null;
function perguntarOEstado() {
  if (promessa) return promessa;
  if (!BRIDGE_URL) return Promise.resolve(false);
  const relogio = new AbortController();
  const fim = setTimeout(() => relogio.abort(), ESPERA_DO_ESTADO_MS);
  promessa = fetch(BRIDGE_URL + "/status/estado", { cache: "no-store", signal: relogio.signal })
    .then(async (r) => (r.ok ? (await r.json()).ligado === true : r.status === 404 ? false : null))
    .catch(() => null)
    .then((r) => { if (r === null) promessa = null; return r; })
    .finally(() => clearTimeout(fim));
  return promessa;
}

const NADA = { linhaId: null, dados: null, erro: "", carregando: false };

/** Os status do telefone aberto. `ativo` falso (uma guia de tela, quem só vê a
 *  fila restrita) não pergunta nada. */
export function useStatus({ linhaId, ativo }) {
  const [ligado, setLigado] = useState(false);
  const [estado, setEstado] = useState(NADA);
  const [locais, setLocais] = useState(lerVistos);
  const recentes = useRef(new Map());    // id -> quando o vi aqui (e contei à ponte)
  const pedido = useRef(0);
  const guardados = useRef(new Map());   // linha -> { em, dados }: voltar ao telefone não pergunta de novo

  useEffect(() => {
    if (!ativo) return undefined;
    let vivo = true, vezes = 0, t = null;
    const perguntar = () => perguntarOEstado().then((r) => {
      if (!vivo) return;
      if (r === null) { if (vezes++ < 4) t = setTimeout(perguntar, PERGUNTAR_DE_NOVO_MS); return; }
      setLigado(r);
    });
    perguntar();
    return () => { vivo = false; clearTimeout(t); };
  }, [ativo]);

  const vale = Boolean(ativo && ligado && linhaId);
  // `velhoDe`: só pergunta se a lista tem mais do que isso. `calado`: a pergunta
  // que ninguém fez (a tela aberta se atualizando) não gira o ícone nem dá erro.
  const carregar = useCallback(async ({ deNovo = false, velhoDe = DE_NOVO_MS, calado = false } = {}) => {
    if (!vale) return;
    const este = ++pedido.current;
    const tem = guardados.current.get(linhaId);
    if (tem && !deNovo && Date.now() - tem.em < velhoDe) {
      setEstado({ linhaId, dados: tem.dados, erro: "", carregando: false });
      return;
    }
    setEstado((e) => (e.linhaId !== linhaId ? { ...NADA, linhaId, carregando: true } : calado ? e : { ...e, carregando: true, erro: "" }));
    try {
      const dados = await chamarPonte(`/status/${encodeURIComponent(linhaId)}${deNovo ? "?de_novo=1" : ""}`);
      guardados.current.set(linhaId, { em: Date.now(), dados });
      // A RESPOSTA DE OUTRO TELEFONE não entra: a troca foi mais rápida.
      if (este === pedido.current) setEstado({ linhaId, dados, erro: "", carregando: false });
    } catch (err) {
      if (este === pedido.current) {
        setEstado((e) => ({ ...e, erro: calado ? e.erro : (err && err.message) || "Não consegui carregar os status.", carregando: false }));
      }
    }
  }, [vale, linhaId]);

  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => {
    if (!vale) return undefined;
    const aoVoltar = () => {
      if (document.visibilityState !== "visible") return;
      const tem = guardados.current.get(linhaId);
      carregar(tem && tem.dados.visto_no_whatsapp ? { velhoDe: VOLTA_MS, calado: true } : {});
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [vale, carregar, linhaId]);

  const doTelefone = estado.linhaId === linhaId ? estado : NADA;
  const dados = doTelefone.dados;
  const nosDois = Boolean(dados && dados.visto_no_whatsapp);

  const marcarVisto = useCallback((s) => {
    setLocais((v) => {
      if (v[s.id]) return nosDois ? { ...v } : v;   // nos dois lados, a tela refaz a conta
      const novo = { ...lerVistos(), [s.id]: new Date(s.em).getTime() + DURA_MS };
      guardarVistos(novo);
      return novo;
    });
    if (!nosDois || s.visto || s.tipo === "fechado" || recentes.current.has(s.id)) return;
    recentes.current.set(s.id, Date.now());
    const contar = () => chamarPonte(`/status/${encodeURIComponent(linhaId)}/visto`, { method: "POST", body: JSON.stringify({ ids: [s.id] }), espera: 75000 });
    // A FALHA É TENTADA MAIS UMA VEZ. Se não der, rever o status tenta de novo.
    contar().catch(() => new Promise((r) => setTimeout(r, 8000)).then(contar))
      .catch((e) => { recentes.current.delete(s.id); console.error("status visto:", e && e.message); });
  }, [nosDois, linhaId]);

  // NOS DOIS LADOS, QUEM DIZ É A PONTE. O que este navegador lembra só vale para
  // o que acabei de ver e para o que o WhatsApp não entregou (ninguém o marca).
  const vistos = useMemo(() => {
    if (!nosDois) return locais;
    const v = {}, agora = Date.now();
    for (const s of dados.autores.flatMap((a) => a.status)) {
      if (s.visto || agora - (recentes.current.get(s.id) || 0) < RECEM_VISTO_MS || (s.tipo === "fechado" && locais[s.id])) v[s.id] = 1;
    }
    return v;
  }, [nosDois, dados, locais]);

  return { ligado: Boolean(ativo && ligado), ...doTelefone, carregar, vistos, marcarVisto, nosDois };
}
