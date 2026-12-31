import React, { useCallback, useEffect, useRef, useState } from "react";
import { X, RefreshCw, ChevronRight, ArrowLeft, MessageSquarePlus } from "lucide-react";
import { supabase } from "./supabase.js";
import { comOCodigo, naoGravouNada } from "./gravar.js";
import { TIPOS, foneDoContato, juntarPessoas, lerPessoaDoContato, nomeDoTipo } from "./crm.js";

// ============================================================
//  A FICHA DE UM CONTATO DO CRM (30/12)
//
//  A mesma ficha em dois lugares: ao lado da conversa (na coluna da Ficha do
//  contato) e na tela Contatos. Uma definição só, para as duas não discordarem.
//
//  CADA CAMPO SE SALVA AO SAIR DELE, e diz que salvou. O que o banco recusou
//  volta ao que estava, com a frase do porquê: o texto que fica na tela sem
//  estar gravado é o que faz alguém perder uma observação.
// ============================================================

const CAMPOS = [["empresa", "Empresa", 200], ["email", "E-mail", 200], ["observacoes", "Observações", 5000]];

export default function FichaDoCrm({
  C, Avatar, contatoId = null, pessoa: deFora = null, estreito, naTela = false, sobreposta = false,
  etiquetas = [], aoFechar, aoConversar, aoMudar,
}) {
  const [pessoa, setPessoa] = useState(deFora);
  const [estado, setEstado] = useState(deFora ? "pronta" : "lendo");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState(null);         // { texto, ruim }
  const [escrito, setEscrito] = useState({});       // o que está sendo digitado, por campo
  const vivo = useRef(true);
  const relogio = useRef(null);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; clearTimeout(relogio.current); }; }, []);

  const ler = useCallback(async () => {
    if (!contatoId) return;
    setEstado("lendo"); setErro("");
    try {
      const p = await lerPessoaDoContato(contatoId);
      if (!vivo.current) return;
      setPessoa(p); setEstado(p ? "pronta" : "vazia");
    } catch (e) {
      if (vivo.current) { setErro(comOCodigo("Não consegui ler a ficha deste contato.", e, "ficha do contato")); setEstado("falhou"); }
    }
  }, [contatoId]);
  useEffect(() => { if (!deFora) ler(); }, [ler, deFora]);
  useEffect(() => { if (deFora) setPessoa(deFora); }, [deFora]);

  const dizer = (texto, ruim = false) => {
    if (!vivo.current) return;
    setAviso({ texto, ruim });
    clearTimeout(relogio.current);
    relogio.current = setTimeout(() => { if (vivo.current) setAviso(null); }, ruim ? 7000 : 1800);
  };
  // A DE AGORA, e não a do desenho em que o clique nasceu: dois campos salvos
  // em seguida não podem desfazer um ao outro.
  const atual = useRef(pessoa);
  atual.current = pessoa;
  const trocar = (nova) => { atual.current = nova; if (vivo.current) setPessoa(nova); if (aoMudar) aoMudar(nova); };
  const largar = (campo) => setEscrito((e) => { const s = { ...e }; delete s[campo]; return s; });

  async function salvarCampo(campo, valor) {
    const novo = String(valor || "").trim() || null;
    largar(campo);
    if (novo === (pessoa[campo] || null)) return;
    const antes = pessoa[campo] || null;
    trocar({ ...atual.current, [campo]: novo });
    const r = await supabase.from("zorvin_crm_pessoas").update({ [campo]: novo }).eq("id", pessoa.id).select("id");
    if (r.error || naoGravouNada(r)) {
      trocar({ ...atual.current, [campo]: antes });
      if (vivo.current && campo !== "tipo") setEscrito((e) => ({ ...e, [campo]: valor }));
      dizer(r.error ? comOCodigo("Não consegui salvar.", r.error, "salvar a ficha") : "O banco não deixou salvar esta ficha.", true);
      return;
    }
    dizer("Salvo");
  }

  // O NOME ESCRITO AQUI É O DO LÁPIS DA CONVERSA (`nome_zorvin`), e vale para
  // todos os números da pessoa. Escrito igual ao do celular, ele sai: assim o
  // nome volta a acompanhar o que mudar lá.
  async function salvarNome(valor) {
    const texto = String(valor || "").replace(/\s+/g, " ").trim();
    largar("nome");
    if (texto === pessoa.nome) return;
    const novo = !texto || texto === pessoa.nome_agenda ? null : texto;
    const r = await supabase.from("contatos").update({ nome_zorvin: novo })
      .in("id", pessoa.telefones.map((t) => t.id)).select("id, nome_zorvin");
    if (r.error || naoGravouNada(r)) {
      dizer(r.error ? comOCodigo("Não consegui salvar o nome.", r.error, "renomear o contato") : "O banco não deixou salvar o nome.", true);
      return;
    }
    // COMO O BANCO GUARDOU, e não como foi digitado: há instalação que passa
    // os nomes escritos à mão para maiúsculas.
    const guardado = new Map((r.data || []).map((l) => [l.id, l.nome_zorvin]));
    const { telefones, ...resto } = atual.current;
    trocar(juntarPessoas(telefones.map((t) => ({ contato_id: t.id, pessoa_id: pessoa.id, nome_perfil: t.nome_perfil,
      contato: { ...t, nome_zorvin: guardado.has(t.id) ? guardado.get(t.id) : t.nome_zorvin }, pessoa: resto })))[0]);
    dizer("Salvo");
  }

  const rotulo = { display: "block", fontSize: 12.5, fontWeight: 600, color: C.textSecondary, marginBottom: 5 };
  const caixa = { width: "100%", boxSizing: "border-box", border: `1px solid ${C.divider}`, background: C.inputBg,
    color: C.textPrimary, borderRadius: 8, padding: "9px 11px", fontSize: estreito ? 16 : 14, fontFamily: "inherit", outlineColor: C.green };
  const ICONE = { border: "none", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 6 };
  const foraDoZorvin = pessoa && (pessoa.telefones.find((t) => t.nome_perfil) || {}).nome_perfil;
  // Sem nome na agenda, `nome` É o do perfil: não há outro para mostrar.
  const doPerfil = pessoa && (pessoa.nome_agenda ? foraDoZorvin : (pessoa.telefones.find((t) => t.nome) || {}).nome);
  const aMao = pessoa && pessoa.telefones.some((t) => t.nome_zorvin);

  return (
    <div data-ficha={naTela ? undefined : ""} data-ficha-do-crm={naTela ? "tela" : "coluna"} style={{
      ...(sobreposta ? { position: "absolute", top: 0, right: 0, bottom: 0, zIndex: 45, boxShadow: "-10px 0 28px rgba(0,0,0,0.22)" } : {}),
      width: naTela || estreito ? "100%" : 330, flex: naTela || estreito ? 1 : "none", minWidth: 0,
      background: C.panel, borderLeft: naTela ? "none" : `1px solid ${C.divider}`,
      display: "flex", flexDirection: "column", height: "100%", overflow: "hidden",
    }}>
      <div style={{ background: C.headerBar, padding: "10px 12px", minHeight: 38, display: "flex", alignItems: "center", gap: 8, borderBottom: `1px solid ${C.divider}` }}>
        {naTela && estreito && (
          <button type="button" onClick={aoFechar} aria-label="Voltar para os contatos" title="Voltar" data-voltar-aos-contatos style={ICONE}>
            <ArrowLeft size={20} color={C.textSecondary} /></button>
        )}
        <span style={{ flex: 1, fontSize: 15, fontWeight: 600, color: C.textPrimary }}>Ficha do contato</span>
        <span role="status" data-ficha-aviso={aviso ? (aviso.ruim ? "falha" : "salvo") : undefined}
              style={{ fontSize: 12.5, color: C.verdeTexto }}>{aviso && !aviso.ruim ? aviso.texto : ""}</span>
        {!naTela && (<>
          <button type="button" onClick={ler} title="Atualizar" aria-label="Atualizar a ficha" style={ICONE}>
            <RefreshCw size={16} color={C.textSecondary} /></button>
          <button type="button" onClick={aoFechar} data-recolher-ficha style={ICONE}
                  title={estreito ? "Voltar para a conversa" : sobreposta ? "Fechar a ficha" : "Recolher a ficha"}
                  aria-label={estreito ? "Voltar para a conversa" : sobreposta ? "Fechar a ficha" : "Recolher a ficha"}>
            {estreito || sobreposta ? <X size={18} color={C.textSecondary} /> : <ChevronRight size={18} color={C.textSecondary} />}</button>
        </>)}
      </div>
      {aviso && aviso.ruim && <div role="alert" style={{ padding: "9px 16px", fontSize: 13, color: C.erroTexto, borderBottom: `1px solid ${C.divider}`, lineHeight: 1.45 }}>{aviso.texto}</div>}

      <div style={{ flex: 1, overflowY: "auto", padding: naTela ? (estreito ? 16 : 24) : 16 }}>
        <div style={{ maxWidth: 620, margin: "0 auto" }}>
          {estado === "lendo" && <div data-ficha-do-crm-estado="lendo" style={{ color: C.textSecondary, fontSize: 13.5 }}>Lendo a ficha…</div>}
          {estado === "falhou" && (
            <div data-ficha-do-crm-estado="falhou" style={{ color: C.erroTexto, fontSize: 13, lineHeight: 1.5 }}>{erro}
              <div><button type="button" onClick={ler} style={{ marginTop: 8, border: `1px solid ${C.divider}`, background: "transparent", color: C.textPrimary, borderRadius: 6, padding: "7px 12px", cursor: "pointer" }}>Tentar de novo</button></div>
            </div>
          )}
          {estado === "vazia" && <div data-ficha-do-crm-estado="vazia" style={{ color: C.textSecondary, fontSize: 13.5, lineHeight: 1.5 }}>Grupos não têm ficha.</div>}
          {estado === "pronta" && pessoa && (
            <div data-ficha-do-crm-estado="pronta">
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18, flexWrap: "wrap" }}>
                <Avatar nome={pessoa.nome} foto={(pessoa.telefones.find((t) => t.foto_url) || {}).foto_url} size={naTela ? 60 : 48} />
                <div style={{ flex: "1 1 150px", minWidth: 0 }}>
                  <div data-ficha-nome style={{ fontSize: naTela ? 19 : 16, fontWeight: 600, color: C.textPrimary, lineHeight: 1.25, overflowWrap: "anywhere" }}>{pessoa.nome}</div>
                  <div style={{ fontSize: 13, color: C.textSecondary, marginTop: 2 }}>{nomeDoTipo(pessoa.tipo)}</div>
                </div>
                {aoConversar && pessoa.telefones.length === 1 && (
                  <button type="button" data-conversar={pessoa.telefones[0].id} onClick={() => aoConversar(pessoa.telefones[0])}
                          style={{ display: "flex", alignItems: "center", gap: 7, border: "none", background: C.botao, color: "#fff", borderRadius: 8, padding: "10px 15px", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                    <MessageSquarePlus size={16} /> Conversar</button>
                )}
              </div>

              <label style={{ display: "block", marginBottom: 12 }}>
                <span style={rotulo}>Nome no Zorvin</span>
                <input data-ficha-campo="nome" value={escrito.nome ?? pessoa.nome} maxLength={120} style={caixa}
                       onChange={(e) => { const v = e.target.value; setEscrito((s) => ({ ...s, nome: v })); }}
                       onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape" && escrito.nome !== undefined) { e.stopPropagation(); largar("nome"); } }}
                       onBlur={(e) => { if (escrito.nome !== undefined) salvarNome(e.target.value); }} />
              </label>
              <div style={{ background: C.searchBg, borderRadius: 10, padding: "9px 12px", marginBottom: 16, fontSize: 13, lineHeight: 1.5 }}>
                {[["Salvo no celular", pessoa.nome_agenda || "Não está salvo", "agenda"], ["Perfil do WhatsApp", doPerfil || "Ainda não visto", "perfil"]].map(([r, v, m]) => (
                  <div key={m} data-ficha-origem={m} style={{ display: "flex", gap: 10, padding: "2px 0" }}>
                    <span style={{ flex: "0 0 126px", color: C.textSecondary }}>{r}</span>
                    <span style={{ minWidth: 0, color: C.textPrimary, fontWeight: 500, overflowWrap: "anywhere" }}>{v}</span>
                  </div>
                ))}
                {aMao && pessoa.nome_agenda && (
                  <button type="button" data-voltar-ao-nome-do-celular onClick={() => salvarNome(pessoa.nome_agenda)}
                          style={{ border: "none", background: "transparent", color: C.verdeTexto, fontWeight: 600, fontSize: 13, padding: "6px 0 2px", cursor: "pointer" }}>Voltar ao nome do celular</button>
                )}
              </div>

              <div role="group" aria-label="Tipo" style={{ marginBottom: 16 }}>
                <span style={rotulo}>Tipo</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {TIPOS.map((t) => { const ligado = pessoa.tipo === t.id; return (
                    <button key={t.id} type="button" data-ficha-tipo={t.id} aria-pressed={ligado} onClick={() => salvarCampo("tipo", ligado ? "" : t.id)}
                            style={{ border: `1px solid ${ligado ? C.botao : C.divider}`, background: ligado ? C.botao : "transparent", color: ligado ? "#fff" : C.textPrimary,
                                     borderRadius: 99, padding: "7px 13px", fontSize: 13, fontWeight: ligado ? 600 : 400, cursor: "pointer" }}>{t.nome}</button>); })}
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <span style={rotulo}>{pessoa.telefones.length > 1 ? "Telefones" : "Telefone"}</span>
                {pessoa.telefones.map((t) => (
                  <div key={t.id} data-ficha-telefone={t.numero} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderBottom: `1px solid ${C.divider}` }}>
                    <span style={{ flex: 1, fontSize: 14, color: C.textPrimary }}>{foneDoContato(t.numero)}</span>
                    {aoConversar && pessoa.telefones.length > 1 && (
                      <button type="button" data-conversar={t.id} onClick={() => aoConversar(t)}
                              style={{ border: `1px solid ${C.green}`, background: "transparent", color: C.verdeTexto, borderRadius: 8, padding: "6px 11px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Conversar</button>
                    )}
                  </div>
                ))}
              </div>

              {CAMPOS.map(([campo, nome, teto]) => {
                const Tag = campo === "observacoes" ? "textarea" : "input";
                return (
                  <label key={campo} style={{ display: "block", marginBottom: 14 }}>
                    <span style={rotulo}>{nome}</span>
                    <Tag data-ficha-campo={campo} value={escrito[campo] ?? pessoa[campo] ?? ""} maxLength={teto}
                         {...(campo === "observacoes" ? { rows: 4 } : { type: campo === "email" ? "email" : "text", autoComplete: "off" })}
                         style={{ ...caixa, ...(campo === "observacoes" ? { resize: "vertical", lineHeight: 1.45 } : {}) }}
                         onChange={(e) => { const v = e.target.value; setEscrito((s) => ({ ...s, [campo]: v })); }}
                         onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); e.currentTarget.blur(); } }}
                         onBlur={(e) => { if (escrito[campo] !== undefined) salvarCampo(campo, e.target.value); }} />
                  </label>
                );
              })}

              {etiquetas.length > 0 && (
                <div data-ficha-etiquetas>
                  <span style={rotulo}>Etiquetas da conversa</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {etiquetas.map((t) => <span key={t.id} style={{ border: `1px solid ${C.divider}`, borderLeft: `4px solid ${t.cor || C.green}`, borderRadius: 5, padding: "3px 9px", fontSize: 12.5, color: C.textPrimary }}>{t.nome}</span>)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
