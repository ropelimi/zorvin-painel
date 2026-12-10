import { useEffect, useState } from "react";
import { supabase } from "./supabase.js";

// ============================================================
//  A FILA RESTRITA (10/12, script 094 da ponte)
//
//  Pedido da UNG: a equipe da captação qualifica o aluno e "passa para o
//  núcleo", e as moças do núcleo veem SÓ as conversas passadas, com o
//  histórico inteiro. Quem recorta é o banco (as regras do 094): para quem
//  tem `usuarios.so_encaminhadas`, a lista, as mensagens, as notas e os
//  contatos são só os da fila. Aqui mora o que a TELA precisa saber:
//
//  - `nome`: o nome da fila (`zorvin_palavras.nome_da_fila_restrita`, ex.:
//    "núcleo"). Nulo = o recurso não existe neste Zorvin (o escritório), e a
//    tela não mostra nada dele;
//  - `soAFila`: quem entrou é do núcleo. Ela não passa nem tira conversa da
//    fila (o banco também recusa tirar).
//
//  `*`, e não as colunas pelo nome: num banco sem o 094, pedir a coluna daria
//  42703, e a resposta tem de ser "não existe", calada — a régua das palavras
//  da casa: a ausência aqui é o Zorvin de sempre, e não um dado que sumiu.
//  Pergunta-se uma vez por abertura; a falha não fica guardada.
// ============================================================

const NADA = { nome: null, soAFila: false };
let promessa = null;

export function perguntarAFila() {
  if (promessa) return promessa;
  promessa = (async () => {
    const pal = await supabase.from("zorvin_palavras").select("*").maybeSingle();
    if (pal.error) { promessa = null; return NADA; }
    const nome = String((pal.data && pal.data.nome_da_fila_restrita) || "").trim() || null;
    if (!nome) return NADA;
    let soAFila = false;
    try {
      const { data: sessao } = await supabase.auth.getSession();
      const id = sessao && sessao.session && sessao.session.user && sessao.session.user.id;
      if (id) {
        const eu = await supabase.from("usuarios").select("*").eq("id", id).maybeSingle();
        soAFila = Boolean(eu.data && eu.data.so_encaminhadas === true);
      }
    } catch (_) { /* sem saber, ela vê o que o banco deixar — o recorte é dele */ }
    return { nome, soAFila };
  })().catch(() => { promessa = null; return NADA; });
  return promessa;
}

export function useFilaRestrita() {
  const [f, setF] = useState(NADA);
  useEffect(() => {
    let vivo = true;
    perguntarAFila().then((r) => { if (vivo) setF(r); });
    return () => { vivo = false; };
  }, []);
  return f;
}

/** "o núcleo" — o artigo sai do nome: "a célula", "o núcleo". Sem saber, "o". */
export function comArtigo(nome) {
  const n = String(nome || "").trim();
  const f = /a$/i.test(n) && !/^(sistema|problema|programa|tema)$/i.test(n);
  return `${f ? "a" : "o"} ${n}`;
}

// A bancada esquece entre cenas, como `temVantoro.js`.
export function esquecerAFila() { promessa = null; }
