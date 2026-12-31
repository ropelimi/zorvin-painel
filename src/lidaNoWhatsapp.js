import { useEffect, useState } from "react";
import { chamarPonte } from "./ponte.js";
import { perguntarSeTemVantoro, lidaNoWhatsappLigada } from "./temVantoro.js";

// ============================================================
//  MARCAR COMO LIDA TAMBÉM NO WHATSAPP (30/12)
//
//  Pedido do Rodrigo: "Quando eu marcar uma mensagem como lida no Zorvin, dá
//  para fazer ela ser lida também no WhatsApp?"
//
//  O CONTATO VÊ os tiques azuis, então isto só acontece no gesto de quem
//  aperta "Marcar como lida". Abrir a conversa continua sem marcar nada.
//  "MARCAR COMO NÃO LIDA" vai também (pedido do mesmo dia). O contato não vê.
//  E quem RESPONDE não passa por aqui: a ponte já manda a resposta marcando.
//
//  LIGADO EM TODOS desde 31/12 ("Pode ligar em todos, e deixar como padrão").
//  A ponte desliga com `LIDA_NO_WHATSAPP=desligado`, e quem conta é o
//  `/vantoro/status`; sem isso, nem a chamada sai.
// ============================================================

/** `true` onde marcar como lida vale também no WhatsApp. */
export function useLidaNoWhatsapp() {
  const [ligada, setLigada] = useState(false);
  useEffect(() => {
    let vivo = true;
    perguntarSeTemVantoro().then(() => { if (vivo) setLigada(lidaNoWhatsappLigada() === true); });
    return () => { vivo = false; };
  }, []);
  return ligada;
}

/** Avisa o WhatsApp: `lida` ou, com `false`, não lida. Só depois de o banco aceitar a marca: a falha daqui não
 *  desfaz nada, e a frase devolvida (ou `null`) é o que a tela diz. */
export async function marcarNoWhatsapp(conversaId, lida) {
  await perguntarSeTemVantoro();
  // SÓ O "NÃO" DA PONTE CALA. Sem resposta dela, a chamada vai assim mesmo (e
  // acorda a ponte): onde está desligado, ela responde que não fez nada.
  const ligada = lidaNoWhatsappLigada();
  if (ligada === false) return null;
  try {
    // A PONTE PODE ESTAR DORMINDO: acordá-la leva quase um minuto, e o meio
    // minuto de sempre diria que falhou o que ainda ia dar certo.
    await chamarPonte("/conversa/lida", {
      method: "POST", body: JSON.stringify({ conversa_id: conversaId, lida }), espera: 75000,
    });
    return null;
  } catch (e) {
    console.error("lida no WhatsApp:", e && e.message);
    // Sem saber se está ligado, dizer que falhou assustaria quem nem o tem.
    if (ligada !== true) return null;
    return lida
      ? "Marcada como lida no Zorvin, mas não consegui marcar no WhatsApp. No celular ela pode continuar como não lida."
      : "Marcada como não lida no Zorvin, mas não consegui marcar no WhatsApp. No celular ela pode continuar como lida.";
  }
}
