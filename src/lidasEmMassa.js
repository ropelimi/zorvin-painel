import { supabase } from "./supabase.js";
import { naoGravouNada } from "./gravar.js";

// ============================================================
//  MARCAR VÁRIAS CONVERSAS COMO LIDAS — as contas, sem tela (02/01)
//
//  Pedido do Rodrigo: "Precisa ter uma opção no Zorvin de selecionar mais de
//  uma conversa, várias ao mesmo tempo, para poder marcar como lida em massa".
//
//  O BANCO VAI EM BLOCOS, com uma pausa entre eles: cada linha mudada é um
//  aviso do tempo real para cada aba aberta do escritório, e cinquenta de uma
//  vez são a rajada que entupiu o canal em 20/10. O WhatsApp vai uma conversa
//  de cada vez, pela rota de sempre (`/conversa/lida`): é a ponte que confere
//  o acesso, relê o selo e sabe se a marca está ligada neste cliente.
// ============================================================

/** Quantas conversas cabem numa seleção. */
export const MAXIMO_DE_UMA_VEZ = 50;
const BLOCO = 10;
const PAUSA_ENTRE_BLOCOS_MS = 300;
export const PAUSA_ENTRE_AVISOS_MS = 400;
/** Falhas seguidas num telefone que fazem desistir do resto dele: o telefone
 *  desconectado levaria até 20 s para recusar cada uma. */
export const FALHAS_QUE_PARAM = 3;

export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Zera o selo das conversas `ids`. Devolve `{ marcadas, falharam, erro }`.
 *
 *  ZERO LINHAS TEM DUAS CAUSAS: o colega marcou antes (o recorte leva
 *  `nao_lidas > 0`), ou o banco recusou calado. Só relendo se sabe qual, e a
 *  que já estava lida não é falha — nem avisa o WhatsApp de novo. */
export async function marcarLidasNoBanco(ids, aoMarcar) {
  const marcadas = [], falharam = [];
  let erro = null;
  for (let i = 0; i < ids.length; i += BLOCO) {
    if (i) await esperar(PAUSA_ENTRE_BLOCOS_MS);
    const bloco = ids.slice(i, i + BLOCO);
    const r = await supabase.from("conversas").update({ nao_lidas: 0 })
      .in("id", bloco).gt("nao_lidas", 0).select("id");
    if (r.error) { falharam.push(...bloco); erro = r.error; continue; }
    const foram = naoGravouNada(r) ? [] : r.data.map((l) => String(l.id));
    const jaZeradas = [];
    const faltam = bloco.filter((id) => !foram.includes(String(id)));
    if (faltam.length) {
      const agora = await supabase.from("conversas").select("id, nao_lidas").in("id", faltam);
      if (agora.error) erro = agora.error;
      const lidas = new Set((agora.data || []).filter((l) => !(Number(l.nao_lidas) > 0)).map((l) => String(l.id)));
      for (const id of faltam) (lidas.has(String(id)) ? jaZeradas : falharam).push(id);
    }
    marcadas.push(...foram);
    if (foram.length || jaZeradas.length) aoMarcar([...foram, ...jaZeradas].map(String));
  }
  return { marcadas, falharam: falharam.map(String), erro };
}
