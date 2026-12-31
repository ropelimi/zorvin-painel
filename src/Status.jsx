import React, { useEffect, useRef, useState } from "react";
import { X, ChevronLeft, ChevronRight, Pause, Play, Send, Type, Image as ImageIcon, Trash2, Loader2, RefreshCw, AlertCircle, Search } from "lucide-react";
import { chamarPonte } from "./ponte.js";
import { telefoneLegivel } from "./numeros.js";
import { CORES_DO_STATUS, LETRAS_DO_STATUS, TEXTO_MAXIMO, corDoStatus, letraDoStatus, quandoFoi, resumoDoStatus, prepararArquivo, temNovo } from "./status.js";

// ============================================================
//  A TELA DO STATUS (30/12) — a lista à esquerda, o visor à direita
//
//  Os dados e as regras estão em `status.js`. Aqui mora o desenho.
//
//  POSTAR PEDE CONFIRMAÇÃO, com o número e quem recebe escritos: um status
//  fala por todo o número, e não há "desfazer" garantido.
//
//  O RASCUNHO FICA enquanto a tela está aberta: Esc e "voltar" saem do
//  compositor sem apagar o que foi escrito.
// ============================================================

const PASSA_EM_MS = (typeof globalThis !== "undefined" && globalThis.__STATUS_PASSA_EM) || 6000;
const NOVO_RASCUNHO = { modo: "texto", texto: "", cor: 19, fonte: 0, arquivo: null, legenda: "", para: "todos", escolhidos: [] };
const CARTAO = { height: "100%", width: "auto", aspectRatio: "9 / 16", maxWidth: "100%", borderRadius: 12, overflow: "hidden",
                 position: "relative", display: "flex", alignItems: "center", justifyContent: "center", background: "#1b262c" };
const DE_ESCURO = { border: "none", background: "transparent", color: "#fff", cursor: "pointer", minWidth: 44, minHeight: 44, borderRadius: 8,
                    display: "flex", alignItems: "center", justifyContent: "center", padding: 0, flexShrink: 0 };

function Anel({ C, partes, novos, children }) {
  // UM ARCO POR STATUS, verde o que falta ver — o desenho do WhatsApp.
  const volta = Math.PI * 50, k = volta / Math.max(1, partes), vao = partes > 1 ? 5 : 0;
  return (
    <span style={{ position: "relative", width: 54, height: 54, flexShrink: 0, display: "grid", placeItems: "center" }}>
      <svg width="54" height="54" viewBox="0 0 54 54" fill="none" strokeWidth="2.6" aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
        {Array.from({ length: partes }, (_, i) => (
          <circle key={i} cx="27" cy="27" r="25" stroke={novos[i] ? C.green : C.textSecondary} strokeOpacity={novos[i] ? 1 : 0.45}
                  strokeDasharray={`${k - vao} ${volta - k + vao}`} strokeDashoffset={-i * k} transform="rotate(-90 27 27)" />
        ))}
      </svg>
      {children}
    </span>
  );
}

function Legenda({ children }) {
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,.66)", color: "#fff", padding: "12px 16px",
                  fontSize: 15.5, lineHeight: 1.35, maxHeight: "40%", overflowY: "auto", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{children}</div>
  );
}

/** O conteúdo de um status. O arquivo é pedido AQUI, ao aparecer. */
function Conteudo({ linhaId, s, estreito, parado, aoPronto, aoAcabar }) {
  const comArquivo = ["imagem", "video", "audio"].includes(s.tipo);
  const [arq, setArq] = useState({ url: null, erro: "" });
  const [vez, setVez] = useState(0);
  const tocador = useRef(null);
  useEffect(() => {
    if (!comArquivo) { aoPronto(s.id); return undefined; }
    let vivo = true;
    setArq({ url: null, erro: "" });
    chamarPonte(`/status/${encodeURIComponent(linhaId)}/arquivo`, { method: "POST", body: JSON.stringify({ id: s.id }), espera: 60000 })
      .then((r) => { if (vivo) setArq({ url: r.url, erro: "" }); })
      .catch((e) => { if (vivo) setArq({ url: null, erro: (e && e.message) || "Não consegui abrir este status." }); });
    return () => { vivo = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.id, vez]);
  useEffect(() => {
    const t = tocador.current;
    if (!t) return;
    if (parado) t.pause(); else { const p = t.play(); if (p && p.catch) p.catch(() => {}); }
  }, [parado, arq.url]);
  const falhou = () => setArq({ url: null, erro: "O arquivo deste status não abriu." });

  if (s.tipo === "texto") {
    return (
      <div data-status-texto style={{ ...CARTAO, background: s.cor || "#3b4a54" }}>
        <p style={{ margin: 0, padding: estreito ? "24px 50px" : 24, color: "#fff", textAlign: "center", fontSize: s.texto.length > 220 ? 18 : 26, lineHeight: 1.3, maxHeight: "100%", overflowY: "auto", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{s.texto}</p>
      </div>
    );
  }
  if (s.tipo === "fechado") {
    return <div style={CARTAO}><p style={{ margin: 0, padding: 24, color: "#fff", textAlign: "center" }}>O WhatsApp não entregou o conteúdo deste status. Veja no celular.</p></div>;
  }
  return (
    <div style={CARTAO} data-status-midia={s.tipo}>
      {arq.erro ? (
        <div style={{ padding: 24, color: "#fff", textAlign: "center" }}>
          <p style={{ margin: "0 0 12px" }}>{arq.erro}</p>
          <button onClick={() => setVez((v) => v + 1)} style={{ ...DE_ESCURO, border: "1px solid rgba(255,255,255,.4)", padding: "0 16px", margin: "0 auto" }}>Tentar de novo</button>
        </div>
      ) : !arq.url ? <Loader2 size={30} color="#fff" className="zv-girando" aria-label="Carregando" />
        : s.tipo === "imagem" ? <img src={arq.url} alt={s.texto || "Foto do status"} onLoad={() => aoPronto(s.id)} onError={falhou} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        : s.tipo === "video" ? <video ref={tocador} src={arq.url} playsInline controls onEnded={aoAcabar} onError={falhou} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        : <audio ref={tocador} src={arq.url} controls onEnded={aoAcabar} onError={falhou} style={{ width: "86%" }} />}
      {s.texto && !arq.erro && s.tipo !== "video" && <Legenda>{s.texto}</Legenda>}
      {s.texto && !arq.erro && s.tipo === "video" && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, background: "rgba(0,0,0,.6)", color: "#fff", padding: "8px 14px", fontSize: 14.5, maxHeight: "30%", overflowY: "auto", overflowWrap: "anywhere" }}>{s.texto}</div>
      )}
    </div>
  );
}

export default function Status({ C, estreito, telefone, status, abrirEm, Avatar, meuNome, minhaFoto, buscarContatos, aoResponder, aoAviso, aoFechar, voltarRef }) {
  const { dados, erro, carregando, carregar, vistos, marcarVisto } = status;
  const [vendo, setVendo] = useState(null);        // { chave: "meus" | autor.chave, i }
  const [fila, setFila] = useState([]);            // os autores com novidade, na ordem de quando se abriu
  const [parado, setParado] = useState(false);
  const [pronto, setPronto] = useState(null);      // o id do status que já apareceu
  const [resposta, setResposta] = useState("");
  const [compondo, setCompondo] = useState(false);
  const [r, setR] = useState(NOVO_RASCUNHO);
  const [confirmando, setConfirmando] = useState(null);   // "postar" | "apagar"
  const [ocupado, setOcupado] = useState(false);
  const [falha, setFalha] = useState("");
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState({ termo: "", lista: [], erro: "" });
  const montado = useRef(true);
  useEffect(() => { montado.current = true; return () => { montado.current = false; }; }, []);

  const autores = (dados && dados.autores) || [];
  const meus = (dados && dados.meus) || [];
  const possoPostar = Boolean(dados && dados.posso_postar);
  const EU = { chave: "meus", nome: "Meu status", status: meus };
  const autor = vendo && (vendo.chave === "meus" ? EU : autores.find((a) => a.chave === vendo.chave));
  const atual = autor && autor.status[Math.min(vendo.i, autor.status.length - 1)];

  function ver(a) {
    const primeiro = a.chave === "meus" ? 0 : Math.max(0, a.status.findIndex((s) => !vistos[s.id]));
    setFila(autores.filter((x) => temNovo(x, vistos)).map((x) => x.chave));
    setParado(false); setResposta(""); setFalha(""); setCompondo(false); setConfirmando(null);
    setVendo({ chave: a.chave, i: primeiro });
  }
  // ABERTA PELO ANEL DE UMA CONVERSA: já no status daquele contato.
  const jaAbriu = useRef(false);
  useEffect(() => {
    if (jaAbriu.current || !abrirEm || !dados) return;
    jaAbriu.current = true;
    const a = autores.find((x) => x.chave === abrirEm);
    if (a) ver(a);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados]);

  useEffect(() => { if (atual && vendo.chave !== "meus") marcarVisto(atual); }, [atual && atual.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function andar(d) {
    if (!autor) return;
    const i = vendo.i + d;
    setResposta(""); setFalha("");
    if (i >= 0 && i < autor.status.length) { setVendo({ ...vendo, i }); return; }
    if (d < 0) return;
    const onde = fila.indexOf(vendo.chave);
    const proximo = onde < 0 ? null : fila.slice(onde + 1).map((k) => autores.find((a) => a.chave === k)).find((a) => a && temNovo(a, vistos));
    setVendo(proximo ? { chave: proximo.chave, i: Math.max(0, proximo.status.findIndex((s) => !vistos[s.id])) } : null);
  }

  // O ESC SAI DE DENTRO PARA FORA. `true` = resolvi aqui; o painel não fecha.
  useEffect(() => {
    voltarRef.current = () => {
      if (ocupado) return true;
      if (confirmando) { setConfirmando(null); return true; }
      if (compondo) { setCompondo(false); return true; }
      if (vendo && estreito) { setVendo(null); return true; }
      return false;
    };
    return () => { voltarRef.current = null; };
  });
  // AS SETAS DO TECLADO, menos dentro de um campo ou do tocador.
  useEffect(() => {
    if (!atual || compondo || confirmando) return undefined;
    const tecla = (e) => {
      if (/^(INPUT|TEXTAREA|VIDEO|AUDIO)$/.test(e.target.tagName || "")) return;
      if (e.key === "ArrowRight") andar(1); else if (e.key === "ArrowLeft") andar(-1);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  // ---- responder ----
  async function responder(e) {
    e.preventDefault();
    const t = resposta.trim();
    if (!t || ocupado) return;
    setOcupado(true); setFalha("");
    const motivo = await aoResponder(autor, atual, t, resumoDoStatus(atual));
    if (!montado.current) return;
    setOcupado(false);
    if (motivo) setFalha(motivo);
  }

  // ---- compor ----
  const mudar = (m) => { setFalha(""); setR((x) => ({ ...x, ...m })); };
  function compor(modo) { setVendo(null); setFalha(""); setR((x) => ({ ...x, modo })); setCompondo(true); }
  async function escolherArquivo(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setFalha("");
    try { const a = await prepararArquivo(f); if (montado.current) mudar({ arquivo: a }); }
    catch (err) { if (montado.current) setFalha(err.message); }
  }
  useEffect(() => {
    const termo = busca.trim();
    if (termo.length < 3) { setAchados({ termo: "", lista: [], erro: "" }); return undefined; }
    let vivo = true;
    const t = setTimeout(async () => {
      const x = await buscarContatos(termo);
      if (vivo) setAchados({ termo, lista: x.lista || [], erro: x.erro || "" });
    }, 350);
    return () => { vivo = false; clearTimeout(t); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);
  const completo = (r.modo === "texto" ? r.texto.trim() : r.arquivo) && (r.para === "todos" || r.escolhidos.length);
  const quemRecebe = r.para === "todos" ? "Todos os contatos deste número"
    : r.escolhidos.length === 1 ? `Só ${r.escolhidos[0].nome}` : `Só ${r.escolhidos.length} contatos`;

  async function postar() {
    if (ocupado) return;
    setOcupado(true); setFalha("");
    const corpo = r.modo === "texto" ? { tipo: "texto", texto: r.texto.trim(), cor: r.cor, fonte: r.fonte }
      : { tipo: r.arquivo.tipo, arquivo: r.arquivo.dados, texto: r.legenda.trim() };
    corpo.para = r.para === "todos" ? "todos" : r.escolhidos.map((c) => c.numero);
    try {
      const x = await chamarPonte(`/status/${encodeURIComponent(telefone.id)}`, { method: "POST", body: JSON.stringify(corpo), espera: 120000 });
      aoAviso(x.recebem ? `Status postado para ${x.recebem} ${x.recebem === 1 ? "contato" : "contatos"}.` : "Status postado.");
      carregar({ deNovo: true });
      if (!montado.current) return;
      setR(NOVO_RASCUNHO); setBusca(""); setCompondo(false); setConfirmando(null);
    } catch (err) {
      if (!montado.current) { aoAviso(err.message); return; }
      setConfirmando(null); setFalha(err.message);
      if (err.status === 504 || !err.status) carregar({ deNovo: true });
    } finally { if (montado.current) setOcupado(false); }
  }
  async function apagar() {
    if (ocupado || !atual) return;
    setOcupado(true); setFalha("");
    try {
      await chamarPonte(`/status/${encodeURIComponent(telefone.id)}/apagar`, { method: "POST", body: JSON.stringify({ id: atual.id }) });
      if (!montado.current) return;
      aoAviso("Pedido de apagar enviado. Confira no celular se o status saiu do ar.");
      setVendo(null); setConfirmando(null);
      carregar({ deNovo: true });
    } catch (err) { if (montado.current) { setConfirmando(null); setFalha(err.message); } }
    finally { if (montado.current) setOcupado(false); }
  }

  const botao = { border: "none", background: C.botao, color: "#fff", borderRadius: 8, minHeight: 44, padding: "0 16px", fontSize: 14, fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 };
  const fraco = { ...botao, background: "transparent", color: C.textPrimary, border: `1px solid ${C.divider}` };
  const icone = { ...DE_ESCURO, color: C.textSecondary };
  const rotulo = { display: "block", fontSize: 13.5, fontWeight: 600, marginBottom: 8, color: C.textPrimary };
  const campo = { width: "100%", boxSizing: "border-box", border: `1px solid ${C.divider}`, background: C.inputBg, color: C.textPrimary, borderRadius: 8, padding: "10px 12px", fontSize: 15 };
  const direitaAberta = compondo || Boolean(atual);
  const comNovidade = autores.filter((a) => temNovo(a, vistos));
  const jaVistos = autores.filter((a) => !temNovo(a, vistos));

  const linha = (a, foto, sub) => (
    <button key={a.chave} type="button" data-status-de={a.chave} onClick={() => ver(a)}
            style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", border: "none", cursor: "pointer", textAlign: "left", padding: "8px 14px", minHeight: 68,
                     background: vendo && vendo.chave === a.chave ? C.listActive : "transparent", color: C.textPrimary }}>
      <Anel C={C} partes={Math.min(a.status.length, 30)} novos={a.status.map((s) => a.chave !== "meus" && !vistos[s.id])}>
        <Avatar nome={a.chave === "meus" ? meuNome : a.nome} foto={foto} size={44} />
      </Anel>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 15.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.nome}</span>
        <span style={{ display: "block", fontSize: 13, color: C.textSecondary }}>{sub}</span>
      </span>
    </button>
  );
  const titulo = (t) => <div style={{ padding: "14px 16px 4px", fontSize: 13.5, fontWeight: 600, color: C.verdeTexto }}>{t}</div>;

  return (
    <div data-tela-do-status role="dialog" aria-modal="true" aria-label="Status" onClick={() => { if (!ocupado) aoFechar(); }}
         style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", zIndex: 190, display: "flex", alignItems: "center", justifyContent: "center", padding: estreito ? 0 : 16 }}>
      <style>{"@keyframes zv-girar{to{transform:rotate(360deg)}}.zv-girando{animation:zv-girar 1s linear infinite}.zv-no-escuro::placeholder{color:rgba(255,255,255,.78)}@keyframes zv-status{from{width:0}to{width:100%}}@media (prefers-reduced-motion:reduce){[data-status-anda]{animation:none!important;width:100%!important}}"}</style>
      <div onClick={(e) => e.stopPropagation()}
           style={{ background: C.panel, color: C.textPrimary, borderRadius: estreito ? 0 : 14, width: "100%", maxWidth: 1120, height: estreito ? "100dvh" : "min(92vh, 860px)", display: "flex", overflow: "hidden", boxShadow: "0 24px 60px rgba(0,0,0,.4)", position: "relative" }}>

        {/* A LISTA */}
        {!(estreito && direitaAberta) && (
          <div style={{ width: estreito ? "100%" : 340, flexShrink: 0, borderRight: estreito ? "none" : `1px solid ${C.divider}`, display: "flex", flexDirection: "column", minHeight: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "8px 6px 8px 16px", background: C.headerBar, minHeight: 60, boxSizing: "border-box" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 17, fontWeight: 700 }}>Status</div>
                <div style={{ fontSize: 13, color: C.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{telefone.nome} {telefoneLegivel(telefone.numero)}</div>
              </div>
              <button type="button" style={icone} disabled={carregando} onClick={() => carregar({ deNovo: true })} aria-label="Atualizar os status" title="Atualizar">
                {carregando ? <Loader2 size={18} className="zv-girando" /> : <RefreshCw size={18} />}
              </button>
              {(estreito || !direitaAberta) && <button type="button" style={icone} onClick={aoFechar} aria-label="Fechar o status" title="Fechar"><X size={20} /></button>}
            </div>
            <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
              {erro && (
                <div data-erro-do-status style={{ display: "flex", gap: 8, padding: "12px 16px", color: C.erroTexto, fontSize: 13.5 }}><AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />{erro}</div>
              )}
              {meus.length > 0 && linha(EU, minhaFoto, meus.length > 1 ? `${meus.length} no ar` : quandoFoi(meus[0].em))}
              {possoPostar && (
                <div style={{ padding: "10px 16px" }}>
                  {!meus.length && <div style={{ fontSize: 13.5, color: C.textSecondary, marginBottom: 8 }}>Este número não tem status no ar.</div>}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <button type="button" data-compor="texto" style={botao} onClick={() => compor("texto")}><Type size={17} /> Texto</button>
                    <button type="button" data-compor="midia" style={{ ...botao, padding: "0 8px" }} onClick={() => compor("midia")}><ImageIcon size={17} /> Foto ou vídeo</button>
                  </div>
                </div>
              )}
              {comNovidade.length > 0 && titulo("Recentes")}
              {comNovidade.map((a) => linha(a, a.foto, quandoFoi(a.status[a.status.length - 1].em)))}
              {jaVistos.length > 0 && titulo("Já vistos")}
              {jaVistos.map((a) => linha(a, a.foto, quandoFoi(a.status[a.status.length - 1].em)))}
              {!erro && !autores.length && (
                <div data-status-vazio style={{ padding: "18px 16px", color: C.textSecondary, fontSize: 14, lineHeight: 1.5 }}>
                  {carregando || !dados ? "Carregando…" : "Nenhum contato deste número tem status nas últimas 24 horas."}
                </div>
              )}
            </div>
          </div>
        )}

        {/* O VISOR */}
        {atual && !compondo && (
          <div data-visor-do-status={atual.id} style={{ flex: 1, minWidth: 0, background: "#0b1014", color: "#fff", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", gap: 4, padding: "12px 14px 0" }}>
              {autor.status.map((s, i) => (
                <span key={s.id} style={{ flex: 1, height: 3, borderRadius: 3, background: "rgba(255,255,255,.3)", overflow: "hidden" }}>
                  {i < vendo.i && <span style={{ display: "block", height: "100%", width: "100%", background: "#fff" }} />}
                  {i === vendo.i && pronto === s.id && (
                    <span key={s.id} data-status-anda onAnimationEnd={() => andar(1)}
                          style={{ display: "block", height: "100%", background: "#fff", animation: `zv-status ${PASSA_EM_MS}ms linear forwards`, animationPlayState: parado || confirmando || ocupado ? "paused" : "running" }} />
                  )}
                </span>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 6px 8px 14px" }}>
              <Avatar nome={vendo.chave === "meus" ? meuNome : autor.nome} foto={vendo.chave === "meus" ? minhaFoto : autor.foto} size={38} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{autor.nome}</div>
                <div style={{ fontSize: 13, color: "#c9d2d7" }}>{quandoFoi(atual.em)}</div>
              </div>
              <button type="button" style={DE_ESCURO} onClick={() => setParado((p) => !p)} aria-label={parado ? "Continuar" : "Pausar"}>{parado ? <Play size={20} /> : <Pause size={20} />}</button>
              <button type="button" style={DE_ESCURO} onClick={() => setVendo(null)} aria-label="Fechar este status"><X size={22} /></button>
            </div>
            <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", padding: "0 6px" }}>
              <Conteudo key={atual.id} linhaId={telefone.id} s={atual} estreito={estreito} parado={parado} aoPronto={setPronto} aoAcabar={() => andar(1)} />
              {vendo.i > 0 && <button type="button" onClick={() => andar(-1)} aria-label="Anterior" style={{ ...DE_ESCURO, position: "absolute", left: 10, top: "calc(50% - 22px)", background: "rgba(0,0,0,.55)", borderRadius: "50%" }}><ChevronLeft size={24} /></button>}
              <button type="button" onClick={() => andar(1)} aria-label="Próximo" style={{ ...DE_ESCURO, position: "absolute", right: 10, top: "calc(50% - 22px)", background: "rgba(0,0,0,.55)", borderRadius: "50%" }}><ChevronRight size={24} /></button>
            </div>
            {falha && <div data-falha-do-status style={{ padding: "8px 16px 0", color: "#ffb4ab", fontSize: 13.5, textAlign: "center" }}>{falha}</div>}
            <div style={{ padding: "12px 14px 14px", display: "flex", gap: 8, alignItems: "center", justifyContent: "center", flexWrap: "wrap" }}>
              {vendo.chave === "meus" ? (
                <>
                  <span style={{ fontSize: 13.5, color: "#c9d2d7" }}>Sai do ar sozinho depois de 24 horas. Quem viu aparece só no celular.</span>
                  {possoPostar && <button type="button" data-apagar-status onClick={() => setConfirmando("apagar")} style={{ ...DE_ESCURO, border: "1px solid rgba(255,255,255,.35)", padding: "0 14px", gap: 8, fontWeight: 600 }}><Trash2 size={16} /> Apagar</button>}
                </>
              ) : autor.numero ? (
                <form onSubmit={responder} style={{ display: "flex", gap: 8, width: "100%", maxWidth: 620 }}>
                  <input data-responder-status className="zv-no-escuro" value={resposta} onChange={(e) => setResposta(e.target.value)} onFocus={() => setParado(true)} disabled={ocupado}
                         placeholder={`Responder a ${autor.nome}`} aria-label={`Responder a ${autor.nome}`}
                         style={{ flex: 1, minWidth: 0, minHeight: 46, border: "none", borderRadius: 24, background: "#2a3942", color: "#fff", padding: "0 18px", fontSize: 15 }} />
                  <button type="submit" disabled={ocupado || !resposta.trim()} aria-label="Enviar a resposta" style={{ ...DE_ESCURO, width: 46, height: 46, borderRadius: "50%", background: C.botao, opacity: resposta.trim() ? 1 : 0.55 }}>
                    {ocupado ? <Loader2 size={18} className="zv-girando" /> : <Send size={18} />}
                  </button>
                </form>
              ) : <span style={{ fontSize: 13.5, color: "#c9d2d7" }}>O WhatsApp não informou o número deste contato, então a resposta é só pelo celular.</span>}
            </div>
          </div>
        )}

        {/* O COMPOSITOR */}
        {compondo && (
          <div data-compositor-do-status style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "8px 6px", background: C.headerBar, minHeight: 60, boxSizing: "border-box" }}>
              <button type="button" style={icone} onClick={() => setCompondo(false)} aria-label="Voltar" title="Voltar"><ChevronLeft size={22} /></button>
              <div style={{ flex: 1, fontSize: 16, fontWeight: 700 }}>{r.modo === "texto" ? "Novo status de texto" : "Novo status com foto ou vídeo"}</div>
            </div>
            <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: estreito ? "column" : "row", overflowY: estreito ? "auto" : "hidden" }}>
              <div style={{ flex: estreito ? "0 0 46dvh" : 1, minWidth: 0, minHeight: 0, background: "#0b1014", display: "flex", alignItems: "center", justifyContent: "center", padding: 14 }}>
                {r.modo === "texto" ? (
                  <div style={{ ...CARTAO, background: corDoStatus(r.cor), ...(estreito ? { width: "100%", aspectRatio: "auto" } : {}) }}>
                    <textarea data-texto-do-status className="zv-no-escuro" autoFocus value={r.texto} maxLength={TEXTO_MAXIMO} onChange={(e) => mudar({ texto: e.target.value })}
                              placeholder="Escreva o seu status" aria-label="Texto do status"
                              style={{ width: "100%", height: "100%", boxSizing: "border-box", border: "none", outline: "none", resize: "none", background: "transparent", color: "#fff", textAlign: "center",
                                       padding: estreito ? "10dvh 18px 12px" : "38% 22px 18px", fontSize: r.texto.length > 220 ? 18 : 25, lineHeight: 1.3, ...letraDoStatus(r.fonte) }} />
                  </div>
                ) : r.arquivo ? (
                  <div style={CARTAO} data-previa-do-status={r.arquivo.tipo}>
                    {r.arquivo.tipo === "video" ? <video src={r.arquivo.dados} controls playsInline style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                      : <img src={r.arquivo.dados} alt="A foto escolhida" style={{ width: "100%", height: "100%", objectFit: "contain" }} />}
                    {r.legenda && r.arquivo.tipo !== "video" && <Legenda>{r.legenda}</Legenda>}
                  </div>
                ) : (
                  <label style={{ ...botao, cursor: "pointer" }}><ImageIcon size={18} /> Escolher foto ou vídeo
                    <input data-arquivo-do-status type="file" accept="image/*,video/*" onChange={escolherArquivo} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
                  </label>
                )}
              </div>
              <div style={{ width: estreito ? "100%" : 320, boxSizing: "border-box", flexShrink: 0, borderLeft: estreito ? "none" : `1px solid ${C.divider}`, padding: 16, overflowY: estreito ? "visible" : "auto", display: "flex", flexDirection: "column", gap: 18 }}>
                {r.modo === "texto" ? (
                  <>
                    <div>
                      <span style={rotulo}>Cor do fundo</span>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 4 }}>
                        {CORES_DO_STATUS.map(([n, nome, hex]) => (
                          <button key={n} type="button" data-cor-do-status={n} onClick={() => mudar({ cor: n })} aria-label={nome} title={nome} aria-pressed={r.cor === n}
                                  style={{ border: "none", background: "transparent", minHeight: 44, padding: 0, cursor: "pointer", display: "grid", placeItems: "center" }}>
                            <span style={{ width: 32, height: 32, borderRadius: "50%", background: hex, boxShadow: r.cor === n ? `0 0 0 2px ${C.panel}, 0 0 0 4px ${C.green}` : "none" }} />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span style={rotulo}>Letra</span>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                        {LETRAS_DO_STATUS.map(([n, nome, css]) => (
                          <button key={n} type="button" data-letra-do-status={n} onClick={() => mudar({ fonte: n })} aria-pressed={r.fonte === n}
                                  style={{ border: `1px solid ${r.fonte === n ? C.botao : C.divider}`, background: r.fonte === n ? C.listActive : "transparent", color: C.textPrimary, borderRadius: 8, minHeight: 44, cursor: "pointer", fontSize: 14, ...css }}>{nome}</button>
                        ))}
                      </div>
                      <div style={{ fontSize: 13, color: C.textSecondary, marginTop: 8 }}>No WhatsApp, a cor e a letra podem sair um pouco diferentes. {r.texto.length} de {TEXTO_MAXIMO} letras.</div>
                    </div>
                  </>
                ) : (
                  <div>
                    {r.arquivo && (
                      <label style={{ ...fraco, width: "100%", boxSizing: "border-box", marginBottom: 14 }}>Trocar o arquivo
                        <input type="file" accept="image/*,video/*" onChange={escolherArquivo} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
                      </label>
                    )}
                    <label style={rotulo} htmlFor="legenda-do-status">Legenda</label>
                    <input id="legenda-do-status" value={r.legenda} maxLength={TEXTO_MAXIMO} onChange={(e) => mudar({ legenda: e.target.value })} style={campo} />
                    <div style={{ fontSize: 13, color: C.textSecondary, marginTop: 8 }}>O vídeo pode ter até 10 MB.</div>
                  </div>
                )}
                <div role="radiogroup" aria-label="Quem recebe">
                  <span style={rotulo}>Quem recebe</span>
                  {[["todos", "Todos os contatos deste número", "Segue a privacidade de status do celular"], ["escolhidos", "Só quem eu escolher", ""]].map(([k, t, d]) => (
                    <label key={k} style={{ display: "flex", gap: 10, padding: "8px 0", cursor: "pointer", fontSize: 14.5 }}>
                      <input type="radio" name="quem-recebe-o-status" data-para={k} checked={r.para === k} onChange={() => mudar({ para: k })} style={{ width: 18, height: 18, margin: "2px 0 0", accentColor: C.botao, flexShrink: 0 }} />
                      <span>{t}{d && <span style={{ display: "block", fontSize: 13, color: C.textSecondary }}>{d}</span>}</span>
                    </label>
                  ))}
                  {r.para === "escolhidos" && (
                    <div style={{ border: `1px solid ${C.divider}`, borderRadius: 10, padding: 10, marginTop: 4 }}>
                      {r.escolhidos.map((c) => (
                        <button key={c.numero} type="button" data-escolhido={c.numero} onClick={() => mudar({ escolhidos: r.escolhidos.filter((x) => x.numero !== c.numero) })} aria-label={`Tirar ${c.nome}`}
                                style={{ border: "none", background: C.listActive, color: C.textPrimary, borderRadius: 16, minHeight: 34, padding: "0 10px", margin: "0 6px 6px 0", cursor: "pointer", fontSize: 13.5, display: "inline-flex", alignItems: "center", gap: 6, maxWidth: "100%" }}>
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.nome}</span> <X size={13} style={{ flexShrink: 0 }} />
                        </button>
                      ))}
                      <div style={{ position: "relative" }}>
                        <Search size={16} color={C.textSecondary} style={{ position: "absolute", left: 10, top: 13 }} />
                        <input data-buscar-quem-recebe value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou número" aria-label="Buscar contato" style={{ ...campo, paddingLeft: 34 }} />
                      </div>
                      {achados.erro && <div style={{ color: C.erroTexto, fontSize: 13, paddingTop: 8 }}>{achados.erro}</div>}
                      {achados.termo && !achados.erro && !achados.lista.length && <div style={{ color: C.textSecondary, fontSize: 13, paddingTop: 8 }}>Nenhum contato com esse nome ou número.</div>}
                      {achados.lista.filter((c) => !r.escolhidos.some((x) => x.numero === c.numero)).map((c) => (
                        <button key={c.numero} type="button" data-achado={c.numero} onClick={() => mudar({ escolhidos: [...r.escolhidos, c] })}
                                style={{ display: "block", width: "100%", textAlign: "left", border: "none", background: "transparent", color: C.textPrimary, cursor: "pointer", minHeight: 44, padding: "6px 4px", fontSize: 14 }}>
                          {c.nome}<span style={{ display: "block", fontSize: 12.5, color: C.textSecondary }}>{telefoneLegivel(c.numero)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {falha && <div data-falha-do-status role="alert" style={{ color: C.erroTexto, fontSize: 14 }}>{falha}</div>}
                <button type="button" data-postar-status disabled={!completo || ocupado} onClick={() => setConfirmando("postar")} style={{ ...botao, marginTop: "auto", opacity: completo ? 1 : 0.5, cursor: completo ? "pointer" : "default" }}><Send size={17} /> Postar status</button>
              </div>
            </div>
          </div>
        )}

        {!direitaAberta && !estreito && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, background: C.chatBg, color: C.textSecondary, padding: 24, textAlign: "center" }}>
            <div style={{ fontSize: 19, fontWeight: 600, color: C.textPrimary }}>Status dos contatos</div>
            <div style={{ fontSize: 14 }}>Escolha um contato ao lado. O Zorvin não avisa a ele que você viu.</div>
          </div>
        )}

        {/* A CONFIRMAÇÃO */}
        {confirmando && (
          <div role="alertdialog" aria-label="Confirmar" data-confirmar-status={confirmando}
               style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 2 }}>
            <div style={{ background: C.panel, color: C.textPrimary, borderRadius: 14, padding: 20, width: "100%", maxWidth: 420, boxSizing: "border-box" }}>
              <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>{confirmando === "postar" ? "Postar este status?" : "Apagar este status?"}</div>
              {[["Número", `${telefone.nome} ${telefoneLegivel(telefone.numero)}`],
                ["Conteúdo", confirmando === "apagar" ? (atual ? resumoDoStatus(atual) : "") : r.modo === "texto" ? r.texto.trim().slice(0, 120)
                  : `${r.arquivo && r.arquivo.tipo === "video" ? "Vídeo" : "Foto"}${r.legenda.trim() ? `: ${r.legenda.trim().slice(0, 100)}` : ""}`],
                ...(confirmando === "postar" ? [["Quem recebe", quemRecebe]] : [])].map(([k, v]) => (
                <div key={k} style={{ display: "flex", gap: 12, fontSize: 14, marginBottom: 8 }}>
                  <span style={{ width: 92, flexShrink: 0, color: C.textSecondary }}>{k}</span><span style={{ fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" }}>{v}</span>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                <button type="button" style={fraco} disabled={ocupado} onClick={() => setConfirmando(null)}>Voltar</button>
                <button type="button" autoFocus data-confirmar disabled={ocupado} style={{ ...botao, background: confirmando === "apagar" ? "#c62828" : C.botao }} onClick={confirmando === "postar" ? postar : apagar}>
                  {ocupado && <Loader2 size={16} className="zv-girando" />}{confirmando === "postar" ? (ocupado ? "Postando…" : "Postar") : (ocupado ? "Apagando…" : "Apagar")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
