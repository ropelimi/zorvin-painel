import { CircleDashed } from "lucide-react";

// ============================================================
//  A RESPOSTA A UM STATUS, COMO NO WHATSAPP (02/01)
//
//  Pedido do Rodrigo, com os dois prints: "Quando alguém responder um stories,
//  precisa na conversa do Zorvin aparecer igual aparece no WhatsApp". Lá:
//  "Você • Status", o sinal de status com a legenda (ou a palavra "Status") e
//  a miniatura à direita.
//
//  NÃO É BOTÃO: a citada não é uma mensagem da conversa, e o status sai do ar
//  em 24 horas. Não há para onde levar.
//
//  A miniatura vem gravada com a mensagem, pela ponte (script 104): por isso
//  ela continua aqui depois que o status acabou.
// ============================================================

// O QUE A PONTE ESCREVE quando não há legenda. O WhatsApp escreve "Status".
const SEM_LEGENDA = new Set(["📷 Foto", "🎥 Vídeo", ""]);
const textoDoStatusCitado = (previa) => {
  const t = String(previa || "").trim();
  return SEM_LEGENDA.has(t) ? "Status" : t.replace(/^🎤\s*/, "");
};

/** A prévia que vai na fila quando respondemos a um status: a mesma que a ponte
 *  escreve ao receber uma resposta. */
export function previaDoStatus(s) {
  return String(s.texto || { imagem: "📷 Foto", video: "🎥 Vídeo", audio: "🎤 Mensagem de voz" }[s.tipo] || "Status").slice(0, 120);
}

export default function CitacaoDeStatus({ C, m, autor, saida }) {
  const mini = /^data:image\/jpeg;base64,/.test(m.resposta_miniatura || "") ? m.resposta_miniatura : null;
  const texto = textoDoStatusCitado(m.resposta_previa);
  const umaLinha = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
  return (
    <div data-citacao data-citacao-de-status
         style={{ display: "flex", alignItems: "stretch", borderLeft: `3px solid ${C.green}`, background: saida ? "rgba(0,0,0,.06)" : C.searchBg,
                  borderRadius: 4, overflow: "hidden", marginBottom: 4, minWidth: "min(230px, 58vw)", maxWidth: 340, minHeight: mini ? 56 : 0, textAlign: "left" }}>
      <div style={{ flex: 1, minWidth: 0, padding: "4px 8px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 1 }}>
        <div data-citacao-autor style={{ ...umaLinha, color: C.verdeTexto, fontWeight: 600, fontSize: 12 }}>{autor} • Status</div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, color: C.textSecondary, fontSize: 13, minWidth: 0 }}>
          <CircleDashed size={13} style={{ flexShrink: 0 }} aria-hidden="true" />
          <span data-citacao-texto style={umaLinha}>{texto}</span>
        </div>
      </div>
      {mini && <img data-citacao-miniatura src={mini} alt="Miniatura do status" style={{ width: 56, height: 56, objectFit: "cover", flexShrink: 0, alignSelf: "center", display: "block" }} />}
    </div>
  );
}
