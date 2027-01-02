// ============================================================
//  NO GRUPO, O NOME QUE FOI SALVO (02/01)
//
//  Pedido do Rodrigo, sobre a Ropelimi: "dentro de grupo, percebi que o nome
//  do contato não está aparecendo o nome que foi salvo, mas sim o nome que
//  está no perfil do WhatsApp do contato".
//
//  A ponte grava em cada mensagem de grupo o nome do PERFIL de quem escreveu
//  (`mensagens.enviado_por`) e, desde o script 105, o número
//  (`mensagens.autor_numero`). O nome salvo mora em `contatos`, e é buscado
//  aqui, na hora de mostrar: por isso vale nas mensagens antigas, e uma troca
//  de nome também. Nada do que está gravado muda.
//
//  VALE COM O CRM, que traz os nomes salvos no celular, E COM O VANTORO ("Na
//  Canaverde também"), onde o nome é o do cadastro ou o escrito no Zorvin. Nas
//  outras instalações nada muda, e nada é perguntado ao banco.
// ============================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabase.js";
import { chaveDoNumero } from "./numeros.js";

const SO_NUMERO = /^\+?[\d\s()-]+$/;
const limpo = (v) => String(v || "").trim();

/** O nome que alguém ESCOLHEU para este contato, ou `null`. A ordem é a de
 *  `nomeDoContato`. `contatos.nome` só conta com o CRM: sem ele, ali mora o
 *  nome do perfil do WhatsApp, que é o que já aparece. */
export function nomeSalvo(contato, temCrm) {
  if (!contato) return null;
  const nome = limpo(contato.vantoro_nome) || limpo(contato.nome_zorvin) || (temCrm ? limpo(contato.nome) : "");
  return nome && !SO_NUMERO.test(nome) ? nome : null;
}

/** As formas em que o número pode estar em `contatos`: com e sem o nono
 *  dígito. A primeira é sempre a mesma para as duas, e serve de chave. */
export function formasDoNumero(bruto) {
  const d = String(bruto || "").replace(/\D/g, "");
  if (!d) return [];
  if (!(d.startsWith("55") && (d.length === 12 || d.length === 13))) return [d];
  const chave = chaveDoNumero(d);
  const formas = ["55" + chave];
  if (chave.length === 11 && chave[2] === "9" && "6789".includes(chave[3])) formas.push("55" + chave.slice(0, 2) + chave.slice(3));
  return formas;
}
const chaveDe = (numero) => formasDoNumero(numero)[0] || "";

const semRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A tabela de um grupo: quem está nele, e como achar cada um.
 *  `participantes`: [{ numero, lid, nome }], com `nome` o do perfil. */
export function montarTabela(participantes, numeros, contatos, temCrm) {
  const porForma = new Map();
  for (const c of contatos || []) {
    const k = chaveDe(c.numero);
    if (k) porForma.set(k, [...(porForma.get(k) || []), c]);
  }
  const pessoas = []; const porNumero = new Map(); const porPerfil = new Map();
  const todos = [...(participantes || []), ...(numeros || []).map((numero) => ({ numero }))];
  for (const p of todos) {
    const k = chaveDe(p.numero);
    if (!k || porNumero.has(k)) continue;
    const dele = porForma.get(k) || [];
    // O contato com o número igual vem antes do que só difere no nono dígito.
    const emOrdem = [...dele].sort((a, b) => (b.numero === p.numero) - (a.numero === p.numero));
    const salvo = emOrdem.map((c) => nomeSalvo(c, temCrm)).find(Boolean) || null;
    const perfil = limpo(p.nome) || null;
    const pessoa = { numero: String(p.numero), lid: p.lid || null, perfil, salvo, nome: salvo || perfil };
    pessoas.push(pessoa);
    porNumero.set(k, pessoa);
    // DUAS PESSOAS COM O MESMO PERFIL: pelo nome não dá para saber qual é.
    if (perfil) porPerfil.set(perfil, porPerfil.has(perfil) ? null : pessoa);
  }

  // O QUE VEM DEPOIS DO "@", e o que aparece no lugar. O nome salvo entra
  // apontando para ele mesmo: sem isso, o "@Ana Paula" de quem foi salva assim
  // viraria "@Ana da Padaria Paula" por causa de outra pessoa de perfil "Ana".
  const trocas = new Map();
  for (const p of pessoas) {
    if (!p.nome) continue;
    if (p.lid) trocas.set(String(p.lid), p.nome);
    trocas.set(p.numero, p.nome);
    if (p.salvo && p.perfil && porPerfil.get(p.perfil)) trocas.set(p.perfil, p.salvo);
  }
  for (const p of pessoas) if (p.salvo) trocas.set(p.salvo, p.salvo);
  const alvos = [...trocas.keys()].sort((a, b) => b.length - a.length).map(semRegex);
  const regex = alvos.length ? new RegExp(`(^|[^\\p{L}\\p{N}_@.])@(${alvos.join("|")})(?![\\p{L}\\p{N}])`, "gu") : null;
  return { pessoas, porNumero, porPerfil, trocas, regex };
}

/** O nome salvo de quem escreveu esta mensagem, ou `null` (vale o do perfil). */
export function nomeDoAutor(tabela, m) {
  if (!tabela || !m) return null;
  // Com o número gravado, só ele responde: outra pessoa pode ter hoje o perfil
  // que esta tinha no dia.
  const p = m.autor_numero ? tabela.porNumero.get(chaveDe(m.autor_numero)) : tabela.porPerfil.get(limpo(m.enviado_por));
  return (p && p.salvo) || null;
}

/** O "@perfil" (ou o "@número" que a ponte não soube traduzir) vira "@nome salvo". */
export function comNomesNasMencoes(texto, tabela) {
  if (!texto || !tabela || !tabela.regex || !String(texto).includes("@")) return texto;
  return String(texto).replace(tabela.regex, (_, antes, quem) => `${antes}@${tabela.trocas.get(quem)}`);
}

const PAGINA = 1000;
const POR_PERGUNTA = 150;   // números num endereço só: 150 são uns 2 mil caracteres

/** Lê as tabelas de vários grupos. `numeros`: { [grupo]: [número] }, de quem
 *  escreveu e ainda não está na lista do grupo. */
export async function lerNomesDosGrupos(ids, { temCrm, numeros = {} } = {}) {
  const participantes = [];
  for (let de = 0; de < 20000; de += PAGINA) {
    const { data, error } = await supabase.from("zorvin_participantes_do_grupo").select("contato_id, numero, lid, nome")
      .in("contato_id", ids).order("contato_id").order("numero").range(de, de + PAGINA - 1);
    if (error) throw error;
    participantes.push(...(data || []));
    if (!data || data.length < PAGINA) break;
  }
  const formas = new Set();
  for (const n of [...participantes.map((p) => p.numero), ...Object.values(numeros).flat()]) for (const f of formasDoNumero(n)) formas.add(f);
  const lista = [...formas]; const contatos = [];
  for (let i = 0; i < lista.length; i += POR_PERGUNTA) {
    const { data, error } = await supabase.from("contatos").select("id, numero, nome, vantoro_nome, nome_zorvin").in("numero", lista.slice(i, i + POR_PERGUNTA));
    if (error) throw error;
    contatos.push(...(data || []));
  }
  return Object.fromEntries(ids.map((id) => [id,
    montarTabela(participantes.filter((p) => String(p.contato_id) === String(id)), numeros[id], contatos, temCrm)]));
}

/** As tabelas dos grupos que a tela precisa: o aberto (relido a cada abertura)
 *  e os que têm um "@" na prévia da lista. `{}` com o recurso desligado. */
export function useNomesDosGrupos({ ligado, temCrm, aberto, mensagens, comArroba }) {
  const [tabelas, setTabelas] = useState({});
  const numerosDoAberto = useMemo(() => (!ligado || !aberto ? []
    : [...new Set((mensagens || []).filter((m) => m.origem === "contato" && m.autor_numero).map((m) => String(m.autor_numero)))]),
  [ligado, aberto, mensagens]);
  const numerosRef = useRef(numerosDoAberto);
  numerosRef.current = numerosDoAberto;

  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  const ler = useCallback((ids, numeros) => {
    lerNomesDosGrupos(ids, { temCrm, numeros }).then((novas) => { if (vivo.current) setTabelas((t) => ({ ...t, ...novas })); },
      // A falha deixa o nome do perfil, que é o que a mensagem traz.
      (e) => console.warn("[Zorvin] não consegui ler os nomes salvos de quem está no grupo:", (e && e.message) || e));
  }, [temCrm]);

  useEffect(() => { if (ligado && aberto) ler([aberto], { [aberto]: numerosRef.current }); }, [ligado, aberto, ler]);

  // QUEM ESCREVEU PELA PRIMEIRA VEZ com o grupo já aberto.
  const tabela = (ligado && aberto && tabelas[aberto]) || null;
  const novos = tabela ? numerosDoAberto.filter((n) => !tabela.porNumero.has(chaveDe(n))).sort().join(",") : "";
  useEffect(() => { if (novos && aberto) ler([aberto], { [aberto]: numerosRef.current }); }, [novos, aberto, ler]);

  const faltam = ligado ? [...new Set(comArroba || [])].filter((id) => id && id !== aberto && !tabelas[id]).sort().join(",") : "";
  useEffect(() => { if (faltam) ler(faltam.split(",")); }, [faltam, ler]);

  return ligado ? tabelas : SEM_TABELAS;
}
const SEM_TABELAS = {};

/** As mensagens citadas que não estão na tela, para a citação de um grupo dizer
 *  de quem é. Devolve um Map: id do WhatsApp → mensagem (as da tela também). */
export function useCitadas({ ligado, conversaId, mensagens }) {
  const [buscadas, setBuscadas] = useState({ conversa: null, linhas: [] });
  const pedidas = useRef(new Set());
  const citadas = useMemo(() => {
    if (!ligado) return SEM_CITADAS;
    const mapa = new Map();
    if (buscadas.conversa === conversaId) for (const l of buscadas.linhas) mapa.set(l.id_uazapi, l);
    for (const m of mensagens || []) if (m.id_uazapi && String(m.conversa_id) === String(conversaId)) mapa.set(m.id_uazapi, m);
    return mapa;
  }, [ligado, conversaId, mensagens, buscadas]);
  const faltam = !ligado ? "" : [...new Set((mensagens || []).filter((m) => m.responder_id_uazapi && m.resposta_previa
    && String(m.conversa_id) === String(conversaId) && !citadas.has(m.responder_id_uazapi)
    && !pedidas.current.has(`${conversaId}:${m.responder_id_uazapi}`)).map((m) => m.responder_id_uazapi))].slice(0, 100).join("\n");
  useEffect(() => {
    if (!faltam || !conversaId) return undefined;
    let vivo = true;
    const ids = faltam.split("\n");
    const pedir = (colunas) => supabase.from("mensagens").select(colunas).eq("conversa_id", conversaId).in("id_uazapi", ids);
    (async () => {
      let r = await pedir("conversa_id, id_uazapi, origem, enviado_por, autor_numero");
      if (r.error) r = await pedir("conversa_id, id_uazapi, origem, enviado_por");   // o banco sem o 105
      if (!vivo) return;
      for (const id of ids) pedidas.current.add(`${conversaId}:${id}`);
      if (r.error) return;
      setBuscadas((b) => ({ conversa: conversaId, linhas: [...(b.conversa === conversaId ? b.linhas : []), ...(r.data || [])] }));
    })();
    return () => { vivo = false; };
  }, [faltam, conversaId]);
  // Ao trocar de conversa, a anterior pode ser perguntada de novo.
  useEffect(() => { pedidas.current = new Set(); }, [conversaId]);
  return citadas;
}
const SEM_CITADAS = new Map();
