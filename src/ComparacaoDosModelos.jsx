import React, { useCallback, useEffect, useMemo, useState } from "react";
import { X, RefreshCw, ExternalLink, AlertCircle } from "lucide-react";
import { supabase } from "./supabase.js";
import { comOCodigo, naoGravouNada, semATabela } from "./gravar.js";
import { enderecoDaConversa } from "./guias.js";
import { NOME_DO_ASSISTENTE } from "./assistente.js";
import { RostoDoAssistente } from "./RostoDoAssistente.jsx";

// ============================================================
//  A TELA "COMPARAÇÃO DOS MODELOS" (09/12)
//
//  Pedido do Rodrigo: "Pode montar a comparação dos modelos." Quando o
//  Quazar responde quem espera, a ponte faz o mesmo pedido a dois modelos
//  (script 089 da ponte): a resposta de um vai ao cliente, a do outro só é
//  guardada. Aqui quem administra lê as duas lado a lado, SEM SABER QUAL É
//  QUAL (a ponte sorteia o lado), e escolhe a melhor. Escolhida, a tela diz
//  qual modelo escreveu cada uma. No alto, o placar e quanto cada um custou.
//
//  Só quem administra lê (a regra do 089). Sem a tabela, a tela diz qual
//  atualização falta; a leitura que falha é dita com o código.
// ============================================================

const TETO = 300;

/** O nome do modelo, curto e em português. */
export function nomeDoModelo(m) {
  const t = String(m || "");
  if (/haiku/i.test(t)) return "Haiku";
  if (/sonnet/i.test(t)) return "Sonnet";
  if (/opus/i.test(t)) return "Opus";
  if (/fable/i.test(t)) return "Fable";
  return t || "outro modelo";
}

/** O placar das escolhidas, e o custo de cada modelo em todas. */
export function placarDaComparacao(linhas) {
  const porModelo = {};
  const de = (m) => (porModelo[m] = porModelo[m] || { modelo: m, vitorias: 0, custo: 0, respostas: 0, resolveu: 0 });
  let iguais = 0, nenhuma = 0, escolhidas = 0, discordam = 0;
  for (const l of linhas || []) {
    const a = de(nomeDoModelo(l.modelo_a)), b = de(nomeDoModelo(l.modelo_b));
    a.custo += Number(l.custo_a) || 0; b.custo += Number(l.custo_b) || 0;
    a.respostas += 1; b.respostas += 1;
    if (l.resolveu_a) a.resolveu += 1;
    if (l.resolveu_b) b.resolveu += 1;
    if (Boolean(l.responder_a) !== Boolean(l.responder_b)) discordam += 1;
    if (!l.escolha) continue;
    escolhidas += 1;
    if (l.escolha === "a") a.vitorias += 1;
    else if (l.escolha === "b") b.vitorias += 1;
    else if (l.escolha === "iguais") iguais += 1;
    else nenhuma += 1;
  }
  return { modelos: Object.values(porModelo), iguais, nenhuma, escolhidas, total: (linhas || []).length, discordam };
}

const dinheiro = (v) => `US$ ${(Number(v) || 0).toFixed(v < 1 ? 4 : 2).replace(".", ",")}`;
const quando = (iso) => {
  try {
    return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit",
                                                   hour: "2-digit", minute: "2-digit" });
  } catch (_) { return ""; }
};

export default function ComparacaoDosModelos({ C, aoFechar }) {
  const [linhas, setLinhas] = useState(null);
  const [existe, setExiste] = useState(null);
  const [falha, setFalha] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [telefones, setTelefones] = useState({});
  const [gravando, setGravando] = useState(null);
  const [erroDe, setErroDe] = useState({});
  const [so, setSo] = useState("todas"); // "todas" | "falta"

  const ler = useCallback(async () => {
    setCarregando(true); setFalha(null);
    const { data, error } = await supabase.from("zorvin_quazar_comparacao").select("*")
      .order("criada_em", { ascending: false }).limit(TETO);
    setCarregando(false);
    if (error) {
      if (semATabela(error)) { setExiste(false); setLinhas([]); return; }
      setFalha(comOCodigo("Não consegui ler a comparação dos modelos.", error, "ler a comparação"));
      return;
    }
    setExiste(true);
    setLinhas(data || []);
    const ids = [...new Set((data || []).map((l) => l.conversa_id).filter(Boolean))];
    if (ids.length) {
      const { data: cv } = await supabase.from("conversas").select("id, advogado_id").in("id", ids);
      const m = {};
      for (const c of cv || []) m[c.id] = c.advogado_id;
      setTelefones(m);
    }
  }, []);
  useEffect(() => { ler(); }, [ler]);

  async function escolher(l, escolha) {
    setGravando(l.id); setErroDe((e) => ({ ...e, [l.id]: "" }));
    const nova = l.escolha === escolha ? null : escolha;
    const resposta = await supabase.from("zorvin_quazar_comparacao").update({ escolha: nova }).eq("id", l.id).select("*");
    const { data, error } = resposta;
    setGravando(null);
    if (error || naoGravouNada(resposta) || !data || !data[0]) {
      setErroDe((e) => ({ ...e, [l.id]: error ? comOCodigo("Não consegui guardar a escolha.", error, "escolher") : "O banco não deixou guardar a escolha." }));
      return;
    }
    setLinhas((ls) => (ls || []).map((x) => (x.id === l.id ? data[0] : x)));
  }

  const placar = useMemo(() => placarDaComparacao(linhas || []), [linhas]);
  const visiveis = (linhas || []).filter((l) => so === "todas" || !l.escolha);
  const BOTAO_REDONDO = { width: 40, height: 40, borderRadius: "50%", border: "none", background: "transparent",
                          cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" };

  return (
    <div data-tela="comparacao" style={{ position: "fixed", inset: 0, zIndex: 200, background: C.bg || C.headerBar,
                                         display: "flex", flexDirection: "column", color: C.textPrimary }}>
      <div style={{ background: C.headerBar, borderBottom: `1px solid ${C.divider}`, padding: "10px 16px",
                    display: "flex", alignItems: "center", gap: 12 }}>
        <button onClick={aoFechar} title="Fechar esta guia" aria-label="Fechar esta guia" data-fechar-a-guia style={BOTAO_REDONDO}>
          <X size={20} color={C.textSecondary} />
        </button>
        <RostoDoAssistente tamanho={24} />
        <span style={{ fontSize: 17, fontWeight: 700, flex: 1, minWidth: 0 }}>Comparação dos modelos</span>
        <button data-atualizar-comparacao onClick={() => ler()} title="Atualizar" aria-label="Atualizar" style={BOTAO_REDONDO}>
          <RefreshCw size={18} color={C.textSecondary} style={{ opacity: carregando ? 0.4 : 1 }} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: "auto" }}>
        <div style={{ maxWidth: 980, margin: "0 auto", padding: "12px 16px 40px" }}>
          <div style={{ fontSize: 13.5, color: C.textSecondary, lineHeight: 1.5, marginBottom: 12 }}>
            Quando o {NOME_DO_ASSISTENTE} responde um cliente que esperava, o mesmo pedido vai a dois modelos. Uma das
            respostas foi ao cliente; a outra só ficou guardada aqui. Leia as duas sem saber qual é qual e escolha a melhor:
            depois de escolher, a tela mostra qual modelo escreveu cada uma.
          </div>

          {existe === false && (
            <div data-comparacao-sem-tabela style={{ fontSize: 14, color: C.textSecondary, padding: "24px 4px", lineHeight: 1.5 }}>
              Este Zorvin ainda não tem a comparação: falta a atualização do banco que a guarda (script 089 da ponte).
            </div>
          )}

          {falha && (
            <div data-falha-da-comparacao style={{ display: "flex", gap: 8, padding: 12, borderRadius: 10, border: `1px solid ${C.erroTexto}`,
                                                    color: C.erroTexto, fontSize: 13.5, lineHeight: 1.45, marginBottom: 12 }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <div style={{ flex: 1 }}>{falha}
                <div><button onClick={() => ler()} style={{ marginTop: 8, border: `1px solid ${C.erroTexto}`, background: "transparent",
                  color: C.erroTexto, borderRadius: 8, padding: "5px 10px", fontSize: 13, cursor: "pointer" }}>Tentar de novo</button></div>
              </div>
            </div>
          )}

          {linhas && existe && (
            <div data-placar-da-comparacao style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, marginBottom: 14 }}>
              {placar.modelos.map((m) => (
                <div key={m.modelo} data-placar-modelo={m.modelo} style={{ background: C.panel, border: `1px solid ${C.divider}`, borderRadius: 12, padding: "12px 14px" }}>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{m.modelo}</div>
                  <div style={{ fontSize: 26, fontWeight: 700, margin: "4px 0" }} data-vitorias>{m.vitorias}</div>
                  <div style={{ fontSize: 12.5, color: C.textSecondary, lineHeight: 1.45 }}>
                    vez(es) escolhida a melhor<br />
                    custo nas {m.respostas} respostas: <b style={{ color: C.textPrimary }} data-custo>{dinheiro(m.custo)}</b><br />
                    disse que resolveu: {m.resolveu}
                  </div>
                </div>
              ))}
              <div style={{ background: C.panel, border: `1px solid ${C.divider}`, borderRadius: 12, padding: "12px 14px", fontSize: 13, color: C.textSecondary, lineHeight: 1.6 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: C.textPrimary }}>Até agora</div>
                <span data-escolhidas>{placar.escolhidas}</span> de {placar.total} escolhidas<br />
                iguais: {placar.iguais} · nenhuma serve: {placar.nenhuma}<br />
                discordaram se deviam responder: {placar.discordam}
              </div>
            </div>
          )}

          {linhas && existe && linhas.length > 0 && (
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              {[["todas", "Todas"], ["falta", "Falta escolher"]].map(([k, r]) => (
                <button key={k} data-filtro-comparacao={k} onClick={() => setSo(k)} aria-pressed={so === k}
                        style={{ border: `1px solid ${so === k ? C.botao : C.divider}`, background: so === k ? C.botao : "transparent",
                                 color: so === k ? "#fff" : C.textPrimary, borderRadius: 16, padding: "6px 12px", fontSize: 13, cursor: "pointer" }}>{r}</button>
              ))}
            </div>
          )}

          {linhas && existe && linhas.length === 0 && (
            <div data-comparacao-vazia style={{ fontSize: 14, color: C.textSecondary, padding: "24px 4px", lineHeight: 1.5 }}>
              Nenhuma resposta comparada ainda. Elas aparecem aqui quando o {NOME_DO_ASSISTENTE} responder um cliente que esperava.
            </div>
          )}

          {visiveis.map((l) => {
            const lados = l.ordem === "ba" ? ["b", "a"] : ["a", "b"];
            const escolhida = Boolean(l.escolha);
            const lado = (k, i) => {
              const responder = l[`responder_${k}`];
              const texto = l[`texto_${k}`];
              const venceu = l.escolha === k;
              return (
                <div key={k} data-resposta-da-comparacao={i + 1} data-modelo-revelado={escolhida ? nomeDoModelo(l[`modelo_${k}`]) : undefined}
                     style={{ flex: "1 1 280px", minWidth: 0, border: `1px solid ${venceu ? C.botao : C.divider}`, borderRadius: 10, padding: 12,
                              background: venceu ? (C.selo ? "rgba(0,128,105,.06)" : C.panel) : C.panel }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5, color: C.textSecondary, marginBottom: 6 }}>
                    <b style={{ color: C.textPrimary }}>Resposta {i + 1}</b>
                    {escolhida && <span>{nomeDoModelo(l[`modelo_${k}`])} · {dinheiro(l[`custo_${k}`])}{l[`resolveu_${k}`] ? " · disse que resolveu" : ""}</span>}
                  </div>
                  {responder
                    ? <div style={{ fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{texto}</div>
                    : <div style={{ fontSize: 13.5, color: C.textSecondary, fontStyle: "italic" }}>Não responderia: {l[`motivo_${k}`] || "sem motivo"}</div>}
                  <button data-escolher={i + 1} disabled={gravando === l.id} onClick={() => escolher(l, k)} aria-pressed={venceu}
                          style={{ marginTop: 10, border: `1px solid ${C.botao}`, background: venceu ? C.botao : "transparent",
                                   color: venceu ? "#fff" : C.verdeTexto || C.botao, borderRadius: 8, padding: "7px 12px", fontSize: 13, cursor: "pointer" }}>
                    {venceu ? "Escolhida" : `A ${i + 1} é melhor`}
                  </button>
                </div>
              );
            };
            return (
              <div key={l.id} data-comparacao={l.id} data-escolha={l.escolha || ""}
                   style={{ background: C.headerBar, border: `1px solid ${C.divider}`, borderRadius: 12, padding: 12, marginBottom: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12.5, color: C.textSecondary, marginBottom: 8, flexWrap: "wrap" }}>
                  <span>{quando(l.criada_em)}</span>
                  {l.conversa_id && (
                    <a data-abrir-conversa-da-comparacao href={enderecoDaConversa({ conversaId: l.conversa_id, advogadoId: telefones[l.conversa_id] })}
                       target="_blank" rel="noopener" style={{ display: "inline-flex", alignItems: "center", gap: 4, color: C.verdeTexto || C.botao }}>
                      Abrir a conversa <ExternalLink size={12} />
                    </a>
                  )}
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{lados.map(lado)}</div>
                <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                  {[["iguais", "As duas servem igual"], ["nenhuma", "Nenhuma serve"]].map(([k, r]) => (
                    <button key={k} data-escolher={k} disabled={gravando === l.id} onClick={() => escolher(l, k)} aria-pressed={l.escolha === k}
                            style={{ border: `1px solid ${C.divider}`, background: l.escolha === k ? C.textSecondary : "transparent",
                                     color: l.escolha === k ? "#fff" : C.textPrimary, borderRadius: 8, padding: "6px 10px", fontSize: 12.5, cursor: "pointer" }}>{r}</button>
                  ))}
                </div>
                {erroDe[l.id] && <div data-erro-da-escolha style={{ color: C.erroTexto, fontSize: 13, marginTop: 8 }}>{erroDe[l.id]}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
