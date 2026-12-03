import { supabase } from "./supabase.js";
import { semATabela } from "./gravar.js";

// ============================================================
//  A LINHA DE LIGAÇÃO GUARDADA NO ZORVIN (03/12)
//
//  Pedido do Rodrigo: "Pode fazer para guardar a senha SIP no Zorvin". Quem
//  administra guarda a conta da Nvoip uma vez (Ligações (teste) → "Guardar
//  para a equipe"), e o telefone de cada conversa conecta sozinho com ela, sem
//  pedir usuário e senha. A tabela é do script 082 da ponte: lê quem entrou e
//  está ativo, grava e apaga só quem administra.
//
//  TRÊS DESFECHOS, e cada um diz o seu:
//    { existe: false }               — o banco sem o 082: tudo como antes;
//    { existe: true, linha: null }   — ninguém guardou: pede a conta, como antes;
//    { existe: true, linha }         — conecta sozinho com ela;
//    { existe: true, falha }         — a leitura falhou: pede a conta, e quem
//                                      administra lê o código na tela de teste.
//
//  Pergunta-se uma vez por abertura (a régua de `temVantoro.js`), e guardar ou
//  apagar esquece a resposta (`esquecerLinhaGuardada`).
// ============================================================

let promessa = null;

export function lerLinhaGuardada() {
  if (!promessa) {
    promessa = (async () => {
      try {
        const { data, error } = await supabase.from("zorvin_linha_de_ligacao").select("*").limit(1);
        if (error) return semATabela(error) ? { existe: false } : { existe: true, linha: null, falha: error };
        return { existe: true, linha: (data && data[0]) || null };
      } catch (e) {
        return { existe: true, linha: null, falha: e };
      }
    })();
    // A FALHA NÃO FICA GUARDADA: a próxima ligação pergunta de novo.
    promessa.then((r) => { if (r.falha) promessa = null; });
  }
  return promessa;
}

export function esquecerLinhaGuardada() { promessa = null; }

/** A linha guardada serve para conectar? (usuário e senha preenchidos) */
export function linhaQueServe(r) {
  const l = r && r.linha;
  return Boolean(l && String(l.usuario || "").trim() && String(l.senha || ""));
}
