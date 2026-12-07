// O REGISTRO DAS LIGAÇÕES (script 087 da ponte, 07/12).
//
// Pedido do Rodrigo: o histórico de ligações, como no WhatsApp Web, e os
// números (quantas por dia, a média de tempo). Quem liga é o navegador de
// quem atende, e é ele que registra: a linha nasce quando a ligação começa,
// e ganha a hora do atendimento e a do fim.
//
// NADA DISTO SEGURA A LIGAÇÃO. Sem a tabela (o 087 não rodou), a primeira
// tentativa desliga o registro nesta sessão, calado; um tropeço do banco vai
// para o console e a ligação continua.

import { supabase } from "./supabase";
import { semATabela } from "./gravar";

let SEM_A_TABELA = false;

/** O desfecho da ligação que terminou, pelo código SIP e pela causa do JsSIP.
 *  Atendida é a que teve atendimento, qualquer que seja o fim. */
export function desfechoDaLigacao({ atendida, codigo, causa } = {}) {
  if (atendida) return "atendida";
  const c = Number(codigo) || 0;
  if (c === 486 || c === 600 || causa === "Busy") return "ocupado";
  if (c === 603 || causa === "Rejected") return "recusada";
  if (c === 487 || c === 408 || c === 480 || c === 404 || causa === "Canceled" || causa === "No Answer"
      || causa === "Unavailable" || causa === "Request Timeout" || causa === "Terminated" || !c && !causa) {
    return "nao_atendida";
  }
  return "falhou";
}

/** Abre a linha da ligação. Devolve o id, ou null (sem a tabela, ou falhou). */
export async function registrarInicio({ direcao, numero, conversaId, contatoId, advogadoId } = {}) {
  if (SEM_A_TABELA) return null;
  try {
    const { data, error } = await supabase.from("zorvin_ligacoes").insert({
      direcao: direcao === "chegando" || direcao === "entrada" ? "entrada" : "saida",
      numero: String(numero || "").replace(/\D/g, "").slice(0, 40),
      conversa_id: conversaId || null,
      contato_id: contatoId || null,
      advogado_id: advogadoId || null,
      iniciada_em: new Date().toISOString(),
    }).select("id");
    if (error) {
      if (semATabela(error)) { SEM_A_TABELA = true; return null; }
      console.error("Zorvin: não consegui registrar a ligação.", error);
      return null;
    }
    return (data && data[0] && data[0].id) || null;
  } catch (e) {
    console.error("Zorvin: não consegui registrar a ligação.", e);
    return null;
  }
}

/** Anota na linha o atendimento ou o fim. */
export async function registrarMudanca(id, mudanca) {
  if (!id || SEM_A_TABELA) return;
  try {
    const { error } = await supabase.from("zorvin_ligacoes").update(mudanca).eq("id", id);
    if (error) console.error("Zorvin: não consegui anotar a ligação.", error);
    // A ligação que terminou entra no histórico da conversa sem esperar a
    // próxima abertura: o Painel ouve este aviso e relê só as ligações.
    else if (mudanca && mudanca.terminada_em) {
      try { window.dispatchEvent(new CustomEvent("zorvin-ligacao-registrada")); } catch (_) {}
    }
  } catch (e) {
    console.error("Zorvin: não consegui anotar a ligação.", e);
  }
}

export const LIGACOES_NO_BANCO = () => !SEM_A_TABELA;
