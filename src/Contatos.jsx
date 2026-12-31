import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { UserPlus, ArrowLeft, Smartphone, FileUp } from "lucide-react";
import { supabase } from "./supabase.js";
import { comOCodigo } from "./gravar.js";
import CampoDePesquisa from "./CampoDePesquisa.jsx";
import FichaDoCrm from "./FichaDoCrm.jsx";
import TrazerContatos from "./TrazerContatos.jsx";
import { TIPOS, filtrarPessoas, foneDoContato, lerPessoas, nomeDoTipo } from "./crm.js";

// ============================================================
//  A TELA CONTATOS: o CRM do Zorvin (30/12)
//
//  Ocupa o lugar da lista e da conversa, com a barra dos telefones ao lado,
//  como o quadro. À esquerda, os contatos; à direita, a ficha. No celular, um
//  de cada vez.
//
//  A LISTA INTEIRA VEM DE UMA VEZ (em páginas de mil), e a busca é na memória:
//  uma agenda de celular tem alguns milhares de nomes, e assim cada tecla
//  responde na hora. O que se DESENHA é que é aos poucos (`MOSTRAR`).
// ============================================================
const MOSTRAR = 200;

/** "hoje às 08:10", "ontem às 08:10", "em 28/12 às 08:10". */
export function quandoFoi(iso, agora = new Date()) {
  const d = new Date(iso || "");
  if (!iso || Number.isNaN(d.getTime())) return "";
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const dia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const faz = Math.round((dia(agora) - dia(d)) / 86400000);
  return `${faz === 0 ? "hoje" : faz === 1 ? "ontem" : "em " + d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às ${hora}`;
}

export default function Contatos({ C, Avatar, estreito, souAdmin, aoVoltar, aoConversar, aoSalvarNovo, aoMudarNome }) {
  const [pessoas, setPessoas] = useState(null);
  const [estado, setEstado] = useState(null);       // a linha de `zorvin_crm_estado`
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState("todos");
  const [escolhida, setEscolhida] = useState(null);
  const [mostrar, setMostrar] = useState(MOSTRAR);
  const [trazendo, setTrazendo] = useState(null);   // "whatsapp" | "arquivo"
  const [novo, setNovo] = useState(null);           // { nome, numero, erro, salvando }
  const vivo = useRef(true);
  const vez = useRef(0);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);

  const ler = useCallback(async () => {
    const esta = ++vez.current;
    setErro("");
    try {
      const [lista, r] = await Promise.all([lerPessoas(), supabase.from("zorvin_crm_estado").select("trazida_em, ultima_em").limit(1)]);
      if (!vivo.current || esta !== vez.current) return null;
      setPessoas(lista);
      if (!r.error) setEstado((r.data && r.data[0]) || {});
      return lista;
    } catch (e) {
      if (vivo.current && esta === vez.current) setErro(comOCodigo("Não consegui ler os contatos.", e, "contatos"));
    }
    return null;
  }, []);
  useEffect(() => { ler(); }, [ler]);
  useEffect(() => { setMostrar(MOSTRAR); }, [busca, tipo]);

  const achadas = useMemo(() => filtrarPessoas(pessoas, { busca, tipo }), [pessoas, busca, tipo]);
  const quantos = useMemo(() => {
    const q = { todos: (pessoas || []).length, sem: 0 };
    for (const p of pessoas || []) { const t = p.tipo || "sem"; q[t] = (q[t] || 0) + 1; }
    return q;
  }, [pessoas]);
  const aberta = escolhida && (pessoas || []).find((p) => p.id === escolhida);
  const nuncaTrazida = estado && !estado.trazida_em;
  const mudou = (nova) => {
    const antes = (pessoas || []).find((p) => p.id === nova.id);
    setPessoas((l) => (l || []).map((p) => (p.id === nova.id ? nova : p)));
    if (antes && antes.nome !== nova.nome && aoMudarNome) aoMudarNome(nova);
  };

  async function salvarNovo(e) {
    e.preventDefault();
    if (novo.salvando) return;
    setNovo({ ...novo, erro: "", salvando: true });
    const r = await aoSalvarNovo(novo.nome, novo.numero);
    if (!vivo.current) return;
    if (r.erro) { setNovo((n) => n && { ...n, erro: r.erro, salvando: false }); return; }
    setNovo(null); setBusca(""); setTipo("todos");
    const lista = await ler();
    const dele = (lista || []).find((p) => p.telefones.some((t) => t.id === r.id));
    if (!vivo.current || !dele) return;
    setEscolhida(dele.id);
    if (aoMudarNome) aoMudarNome(dele);
  }

  const listaAVista = !estreito || !aberta;
  const CAMPO_NOVO = { width: "100%", boxSizing: "border-box", border: `1px solid ${C.divider}`, background: C.inputBg, color: C.textPrimary, borderRadius: 8, padding: "9px 11px", fontSize: estreito ? 16 : 14, fontFamily: "inherit", marginTop: 5 };
  const BOTAO_VAZIO = { display: "flex", alignItems: "center", gap: 6, border: `1px solid ${C.divider}`, background: "transparent", color: C.textPrimary, borderRadius: 8, padding: "8px 12px", fontSize: 13.5, fontWeight: 600, cursor: "pointer" };
  return (
    <div data-tela-contatos style={{ flex: 1, minWidth: 0, display: "flex", background: C.panel, height: "100%" }}>
      {listaAVista && (
        <div style={{ width: estreito ? "100%" : 380, flex: estreito ? 1 : "none", minWidth: 0, display: "flex", flexDirection: "column", borderRight: estreito ? "none" : `1px solid ${C.divider}` }}>
          <div style={{ background: C.headerBar, padding: "12px 14px", display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" onClick={aoVoltar} data-voltar-as-conversas title="Voltar para as conversas" aria-label="Voltar para as conversas"
                    style={{ border: "none", background: "transparent", cursor: "pointer", padding: 6, display: "flex", alignItems: "center", justifyContent: "center" }}><ArrowLeft size={20} color={C.textSecondary} /></button>
            <h1 style={{ flex: 1, margin: 0, fontSize: 19, fontWeight: 700, color: C.textPrimary }}>Contatos</h1>
            <button type="button" onClick={() => setNovo({ nome: "", numero: "", erro: "" })} data-novo-contato style={BOTAO_VAZIO}><UserPlus size={16} /> Novo</button>
          </div>
          <div style={{ padding: "10px 12px 6px" }}>
            <CampoDePesquisa C={C} valor={busca} aoMudar={setBusca} rotulo="Buscar por nome ou número" focar={!estreito} nome="contatos" />
          </div>
          <div role="group" aria-label="Filtrar por tipo" style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "4px 12px 10px" }}>
            {[{ id: "todos", nome: "Todos" }, ...TIPOS, { id: "sem", nome: "Sem tipo" }].map((t) => { const ligado = tipo === t.id; return (
              <button key={t.id} type="button" data-filtro-tipo={t.id} aria-pressed={ligado} onClick={() => setTipo(t.id)}
                      style={{ border: `1px solid ${ligado ? C.botao : C.divider}`, background: ligado ? C.botao : "transparent", color: ligado ? "#fff" : C.textPrimary,
                               borderRadius: 99, padding: "6px 11px", fontSize: 12.5, fontWeight: ligado ? 600 : 400, cursor: "pointer" }}>
                {t.nome} {pessoas ? (quantos[t.id] || 0).toLocaleString("pt-BR") : ""}</button>); })}
          </div>
          {novo && (
            <form data-form-novo-contato onSubmit={salvarNovo} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setNovo(null); } }}
                  style={{ margin: "2px 12px 12px", padding: 14, borderRadius: 12, border: `1px solid ${C.divider}`, color: C.textPrimary, fontSize: 13 }}>
              <label style={{ display: "block" }}>Nome<input autoFocus data-novo="nome" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} style={CAMPO_NOVO} /></label>
              <label style={{ display: "block", marginTop: 10 }}>Número com DDD<input inputMode="tel" data-novo="numero" value={novo.numero} onChange={(e) => setNovo({ ...novo, numero: e.target.value })} style={CAMPO_NOVO} /></label>
              {novo.erro && <div role="alert" style={{ marginTop: 8, color: C.erroTexto, lineHeight: 1.4 }}>{novo.erro}</div>}
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button type="submit" disabled={novo.salvando} data-novo-salvar style={{ border: "none", background: C.botao, color: "#fff", borderRadius: 8, padding: "9px 14px", fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}>{novo.salvando ? "Salvando…" : "Salvar contato"}</button>
                <button type="button" onClick={() => setNovo(null)} style={BOTAO_VAZIO}>Cancelar</button>
              </div>
            </form>
          )}
          {nuncaTrazida && souAdmin && !novo && !busca && (
            <div data-convite-para-trazer style={{ margin: "2px 12px 12px", padding: 14, borderRadius: 12, background: C.searchBg, color: C.textPrimary }}>
              <div style={{ fontSize: 15.5, fontWeight: 700 }}>Seus contatos do celular</div>
              <div style={{ fontSize: 13.5, lineHeight: 1.45, margin: "4px 0 12px", color: C.textSecondary }}>Hoje aparece o nome que cada pessoa pôs no perfil dela. Traga os nomes que você salvou.</div>
              <button type="button" data-trazer="whatsapp" onClick={() => setTrazendo("whatsapp")}
                      style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, border: "none", background: C.botao, color: "#fff", borderRadius: 8, padding: "11px 14px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                <Smartphone size={17} /> Trazer pelo WhatsApp</button>
            </div>
          )}
          <div data-lista-de-contatos style={{ flex: 1, overflowY: "auto", minHeight: 0, borderTop: `1px solid ${C.divider}` }}>
            {erro && <div role="alert" style={{ padding: 20, color: C.erroTexto, fontSize: 13.5, lineHeight: 1.5 }}>{erro}<div><button type="button" onClick={ler} style={{ ...BOTAO_VAZIO, marginTop: 10 }}>Tentar de novo</button></div></div>}
            {!erro && !pessoas && <div style={{ padding: 24, textAlign: "center", color: C.textSecondary, fontSize: 13.5 }}>Lendo os contatos…</div>}
            {!erro && pessoas && !achadas.length && <div style={{ padding: 24, textAlign: "center", color: C.textSecondary, fontSize: 13.5 }}>{pessoas.length ? "Nenhum contato encontrado." : "Nenhum contato ainda."}</div>}
            {achadas.slice(0, mostrar).map((p) => (
              <button key={p.id} type="button" data-contato={p.id} aria-current={p.id === escolhida ? "true" : undefined} onClick={() => setEscolhida(p.id)}
                      style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, textAlign: "left", border: "none", borderBottom: `1px solid ${C.divider}`, padding: "10px 14px", cursor: "pointer", fontFamily: "inherit", background: p.id === escolhida ? C.listActive : "transparent" }}>
                <Avatar nome={p.nome} foto={(p.telefones.find((t) => t.foto_url) || {}).foto_url} size={42} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span data-contato-nome style={{ display: "block", fontSize: 15, fontWeight: 600, color: C.textPrimary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.nome}</span>
                  <span style={{ display: "block", fontSize: 12.5, color: C.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {foneDoContato(p.telefones[0].numero)}{p.telefones.length > 1 ? ` e mais ${p.telefones.length - 1}` : ""}{p.empresa ? ` · ${p.empresa}` : ""}</span>
                </span>
                {p.tipo && <span style={{ fontSize: 12, color: C.textSecondary }}>{nomeDoTipo(p.tipo)}</span>}
              </button>
            ))}
            {achadas.length > mostrar && <button type="button" data-mostrar-mais onClick={() => setMostrar((m) => m + MOSTRAR)} style={{ width: "100%", border: "none", background: "transparent", color: C.verdeTexto, fontWeight: 600, fontSize: 14, padding: 16, cursor: "pointer" }}>{`Mostrar mais (${(achadas.length - mostrar).toLocaleString("pt-BR")})`}</button>}
          </div>
          {souAdmin && estado && (
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "4px 14px", padding: "8px 14px", borderTop: `1px solid ${C.divider}`, fontSize: 12.5, color: C.textSecondary }}>
              <span data-atualizado style={{ flex: "1 1 150px" }}>{nuncaTrazida ? "Quem não tem WhatsApp vem por arquivo." : `Atualizado ${quandoFoi(estado.ultima_em)}.`}</span>
              {!nuncaTrazida && <button type="button" data-trazer="whatsapp" onClick={() => setTrazendo("whatsapp")} style={{ border: "none", background: "transparent", color: C.verdeTexto, fontWeight: 600, fontSize: 13, padding: "8px 0", cursor: "pointer" }}>Atualizar agora</button>}
              <button type="button" data-trazer="arquivo" onClick={() => setTrazendo("arquivo")} style={{ display: "flex", alignItems: "center", gap: 5, border: "none", background: "transparent", color: C.verdeTexto, fontWeight: 600, fontSize: 13, padding: "8px 0", cursor: "pointer" }}><FileUp size={15} /> Importar arquivo</button>
            </div>
          )}
        </div>
      )}
      {(!estreito || aberta) && (
        <div style={{ flex: 1, minWidth: 0, display: "flex" }}>
          {aberta ? (
            <FichaDoCrm key={aberta.id} C={C} Avatar={Avatar} pessoa={aberta} naTela estreito={estreito}
                        aoFechar={() => setEscolhida(null)} aoConversar={aoConversar} aoMudar={mudou} />
          ) : <div style={{ margin: "auto", padding: 24, color: C.textSecondary, fontSize: 14, textAlign: "center" }}>Escolha um contato para ver a ficha.</div>}
        </div>
      )}
      {trazendo && <TrazerContatos C={C} estreito={estreito} de={trazendo} aoFechar={() => setTrazendo(null)} aoTrazer={() => { ler(); if (aoMudarNome) aoMudarNome(null); }} />}
    </div>
  );
}
