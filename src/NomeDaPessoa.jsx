import React, { useEffect, useRef, useState } from "react";
import { Loader2, Pencil } from "lucide-react";
import { chamarPonte } from "./ponte.js";

// ============================================================
//  O NOME DE UMA PESSOA DA EQUIPE, QUE QUEM ADMINISTRA MUDA (30/12)
//
//  Pedido do Rodrigo, com as fotos de "Meu perfil" e de "Atendentes": a
//  primeira conta de uma instalação nasce com o pedaço do e-mail como nome
//  ("rodrigo"), e a tela mandava falar com quem administra, que era ele.
//
//  UMA ESCRITA SÓ para os dois lugares. Só é desenhado sem Vantoro: com ele, o
//  nome é o do cadastro de lá, reescrito a cada entrada.
//
//  O ERRO FICA AQUI DENTRO, ao lado do campo, e o que foi digitado não some.
// ============================================================
export const NOME_MAXIMO = 80;

export default function NomeDaPessoa({ C, id, nome, rotulo, aoMudar }) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  // Trocou de pessoa na lista: o que estava sendo escrito era de outra.
  useEffect(() => { setEditando(false); setErro(""); }, [id]);

  const limpo = texto.replace(/\s+/g, " ").trim();

  async function salvar() {
    if (salvando) return;
    if (!limpo) { setErro("O nome não pode ficar em branco."); return; }
    if (limpo === nome) { setEditando(false); setErro(""); return; }
    setSalvando(true); setErro("");
    try {
      const r = await chamarPonte("/permissoes/nome", {
        method: "POST", body: JSON.stringify({ usuario_id: id, nome: limpo }),
      });
      // O QUE VALE É O QUE FOI GRAVADO, e não o que foi digitado.
      aoMudar({ id, nome: (r && r.usuario && r.usuario.nome) || limpo });
      if (vivo.current) setEditando(false);
    } catch (e) {
      if (vivo.current) setErro(e.message || "Não consegui salvar o nome.");
    }
    if (vivo.current) setSalvando(false);
  }

  const cancelar = () => { if (!salvando) { setEditando(false); setErro(""); } };
  const botao = { borderRadius: 8, padding: "8px 13px", fontSize: 13, fontWeight: 600, cursor: salvando ? "default" : "pointer", whiteSpace: "nowrap" };

  if (!editando) {
    return (
      <div data-nome-da-pessoa style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
        <span style={{ flex: "0 1 auto", minWidth: 0, overflowWrap: "anywhere", fontWeight: 700, fontSize: 14, color: C.textPrimary }}>{nome}</span>
        <button type="button" data-editar-nome aria-label={rotulo || "Editar o nome"} title={rotulo || "Editar o nome"}
                onClick={() => { setTexto(nome || ""); setErro(""); setEditando(true); }}
                style={{ border: "none", background: "transparent", cursor: "pointer", padding: 8, display: "inline-flex", flexShrink: 0 }}>
          <Pencil size={16} color={C.textSecondary} />
        </button>
      </div>
    );
  }
  return (
    <div data-nome-da-pessoa="editando">
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input value={texto} autoFocus maxLength={NOME_MAXIMO} aria-label="Nome" data-campo-nome
               onChange={(e) => setTexto(e.target.value)}
               onKeyDown={(e) => {
                 if (e.key === "Enter") { e.preventDefault(); salvar(); }
                 // O Esc desiste do nome, e não fecha a janela inteira.
                 if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancelar(); }
               }}
               style={{ flex: "1 1 180px", minWidth: 0, boxSizing: "border-box", border: `1px solid ${C.divider}`,
                        background: C.inputBg, color: C.textPrimary, borderRadius: 8, padding: "8px 11px", fontSize: 14, outline: "none" }} />
        <button type="button" data-salvar-nome disabled={salvando} onClick={salvar}
                style={{ ...botao, border: "none", background: C.botao, color: "#fff", display: "inline-flex", alignItems: "center", gap: 6 }}>
          {salvando && <Loader2 size={14} className="zv-girando" color="#fff" />}{salvando ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" data-cancelar-nome disabled={salvando} onClick={cancelar}
                style={{ ...botao, border: `1px solid ${C.divider}`, background: "transparent", color: C.textSecondary }}>Cancelar</button>
      </div>
      {!!erro && <div role="alert" data-erro-do-nome style={{ marginTop: 6, fontSize: 12.5, color: C.erroTexto, lineHeight: 1.45 }}>{erro}</div>}
    </div>
  );
}
