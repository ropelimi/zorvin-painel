import React, { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase.js";
import { naoGravouNada, comOCodigo, semATabela } from "./gravar.js";
import { PenLine, Loader2 } from "lucide-react";

// ============================================================
//  A ASSINATURA NAS MENSAGENS (30/12, script 100 da ponte)
//
//  O nome de quem escreveu, em negrito, na primeira linha do que o contato
//  recebe no WhatsApp. Até aqui o grupo assinava sempre, em qualquer cliente.
//  Pedido do Rodrigo: desligada por padrão, e quem administra escolhe entre só
//  em grupos, só nas conversas, ou os dois.
//
//  A DO ZORVIN INTEIRO mora em `zorvin_palavras.assinatura`; a do departamento,
//  quando é diferente, em `departamentos.assinatura` (nula = igual). As linhas
//  dos departamentos só aparecem quando há mais de um, ou quando algum já tem
//  escolha própria: com um só, seriam duas perguntas iguais.
//
//  GRAVA NO CLIQUE, sem botão de salvar, e RELÊ DO BANCO: o que a tela marca é
//  o que ficou gravado. Quem assina é a ponte, que relê a escolha a cada dez
//  segundos (`ASSINATURA_RELER_MS`, no index.js) — é o que a frase do fim diz.
//
//  SEM O 100, A SEÇÃO NÃO APARECE. Lê com `*`: pedir a coluna pelo nome num
//  banco sem ela daria erro, e a resposta certa ali é "não existe".
// ============================================================

export const ESCOLHAS = [
  { valor: "nenhuma", nome: "Desligada" },
  { valor: "grupos", nome: "Só em grupos" },
  { valor: "conversas", nome: "Só nas conversas" },
  { valor: "todas", nome: "Grupos e conversas" },
];
const nomeDa = (valor) => (ESCOLHAS.find((e) => e.valor === valor) || ESCOLHAS[0]).nome;

export function AssinaturaDasMensagens({ cx, C, departamentos = [], aoAvisar }) {
  const [geral, setGeral] = useState(null);      // null = lendo, ou o banco não tem
  const [doDep, setDoDep] = useState({});        // id do departamento → a escolha dele
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);

  const ler = useCallback(async () => {
    const [p, d] = await Promise.all([
      supabase.from("zorvin_palavras").select("*").maybeSingle(),
      supabase.from("departamentos").select("*"),
    ]);
    const erro = p.error || d.error;
    if (erro) {
      // Uma falha NÃO vira "Desligada" desenhada: a seção some e a frase diz.
      setGeral(null);
      if (!semATabela(erro)) aoAvisar(comOCodigo("Não consegui ler a assinatura das mensagens.", erro, "ler a assinatura"));
      return;
    }
    setGeral((p.data && p.data.assinatura) || null);
    setDoDep(Object.fromEntries((d.data || []).filter((x) => x.assinatura).map((x) => [String(x.id), x.assinatura])));
  }, [aoAvisar]);
  useEffect(() => { ler(); }, [ler]);

  async function gravar(tabela, id, valor) {
    setSalvando(true); setSalvo(false); aoAvisar("");
    const r = await supabase.from(tabela).update({ assinatura: valor }).eq("id", id).select("id");
    await ler();
    setSalvando(false);
    if (r.error) aoAvisar(comOCodigo("Não consegui salvar a assinatura.", r.error, "salvar a assinatura"));
    else if (naoGravouNada(r)) aoAvisar("Não salvou: o banco não deixou. Só quem administra o Zorvin muda a assinatura.");
    else setSalvo(true);
  }

  if (!geral) return null;
  const mostraDeps = departamentos.length > 1 || departamentos.some((d) => doDep[String(d.id)]);
  const assinado = geral !== "nenhuma";

  return (
    <div style={cx.secao} data-assinatura={geral}>
      <div style={cx.titulo}>
        <PenLine size={16} /> Assinatura nas mensagens
        {salvando && <Loader2 size={14} className="zv-girando" />}
      </div>
      <div style={cx.dica}>
        O nome de quem escreveu, na primeira linha da mensagem que chega no WhatsApp.
        As respostas automáticas nunca levam assinatura.
      </div>

      <div role="radiogroup" aria-label="Onde a mensagem vai assinada" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {ESCOLHAS.map((e) => (
          <button key={e.valor} role="radio" aria-checked={geral === e.valor} data-assinatura-escolha={e.valor}
                  disabled={salvando} style={{ ...cx.aba(geral === e.valor), padding: "7px 15px" }}
                  onClick={() => { if (geral !== e.valor) gravar("zorvin_palavras", true, e.valor); }}>
            {e.nome}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
        <span style={{ fontSize: 12.5, color: C.textSecondary }}>
          {assinado ? `${nomeDa(geral)}, chega assim:` : "Chega assim, sem o nome:"}
        </span>
        <div data-assinatura-previa style={{ background: C.inputBg, border: `1px solid ${C.divider}`, borderRadius: 10,
                                             padding: "7px 12px", fontSize: 13.5, lineHeight: 1.45 }}>
          {assinado && <b style={{ display: "block" }}>Ana Lima:</b>}
          Bom dia, tudo bem?
        </div>
      </div>

      {mostraDeps && (
        <div style={{ marginTop: 14 }} data-assinatura-departamentos>
          <div style={{ fontSize: 13, fontWeight: 700 }}>Algum departamento diferente?</div>
          {departamentos.map((d) => (
            <label key={d.id} style={{ ...cx.linha, justifyContent: "space-between" }}>
              <span style={{ fontSize: 13.5 }}>{d.nome}</span>
              <select value={doDep[String(d.id)] || ""} disabled={salvando} data-assinatura-departamento={d.id}
                      onChange={(e) => gravar("departamentos", d.id, e.target.value || null)} style={cx.campo}>
                <option value="">Igual ao de cima</option>
                {ESCOLHAS.map((e) => <option key={e.valor} value={e.valor}>{e.nome}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}

      <div style={{ ...cx.dica, marginTop: 12, marginBottom: 0 }} data-assinatura-estado>
        {salvo && <span style={{ color: C.verdeTexto, marginRight: 6 }}>Salvo.</span>}
        A mudança vale em até 10 segundos, para as próximas mensagens.
      </div>
    </div>
  );
}

export default AssinaturaDasMensagens;
