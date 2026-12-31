import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { chamarPonte } from "./ponte.js";
import { frasesDaConferencia, lerVCard } from "./crm-do-arquivo.js";

// ============================================================
//  TRAZER OS CONTATOS DO CELULAR (30/12): confere primeiro, muda depois
//
//  Dois caminhos, a mesma conferência: pelo WhatsApp ligado (a ponte pergunta à
//  Uazapi) ou pelo arquivo que o iPhone exporta. Em nenhum dos dois algo muda
//  antes do "Trazer".
// ============================================================
const n = (x) => Number(x || 0).toLocaleString("pt-BR");
// A agenda inteira passa pela Uazapi, página por página, e a ponte grátis pode
// estar acordando: meio minuto desistiria de um trabalho que está andando.
const ESPERA = 120000;

const BOTAO = { borderRadius: 8, padding: "10px 16px", fontSize: 14, fontWeight: 600, cursor: "pointer" };
const Botao = ({ C, cheio = false, ...p }) => <button type="button" {...p} style={{ ...BOTAO, ...(cheio
  ? { border: "none", background: C.botao, color: "#fff" }
  : { border: `1px solid ${C.divider}`, background: "transparent", color: C.textPrimary }) }} />;

export default function TrazerContatos({ C, estreito, de, aoFechar, aoTrazer }) {
  const [passo, setPasso] = useState(de === "arquivo" ? "arquivo" : "lendo");
  const [resumo, setResumo] = useState(null);
  const [erro, setErro] = useState("");
  const [arquivo, setArquivo] = useState(null);      // { nome, contatos }
  const vivo = useRef(true);
  const janela = useRef(null);
  const ocupada = passo === "trazendo";

  const pedir = async (contatos, aplicar) => {
    setErro(""); setPasso(aplicar ? "trazendo" : "lendo");
    try {
      const r = await chamarPonte("/crm/agenda", { method: "POST", espera: ESPERA,
        body: JSON.stringify({ origem: contatos ? "arquivo" : "whatsapp", aplicar, ...(contatos ? { contatos } : {}) }) });
      if (!vivo.current) { if (aplicar && r.aplicado) aoTrazer(r); return; }
      setResumo(r);
      if (aplicar) aoTrazer(r);
      setPasso(r.vazio ? "vazio" : aplicar ? "pronto" : "conferir");
    } catch (e) {
      if (!vivo.current) return;
      setErro((e && e.message) || "Não consegui trazer os contatos."); setPasso("falhou");
    }
  };
  useEffect(() => {
    vivo.current = true;
    if (de !== "arquivo") pedir(null, false);
    if (janela.current) janela.current.focus();
    return () => { vivo.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function escolher(f) {
    if (!f) return;
    setErro("");
    try {
      const contatos = lerVCard(await f.text());
      if (!contatos.length) { setErro("Não achei contatos com telefone neste arquivo. Ele precisa ser o arquivo .vcf que o iPhone exporta."); return; }
      setArquivo({ nome: f.name, contatos });
      pedir(contatos, false);
    } catch { setErro("Não consegui abrir este arquivo."); }
  }

  const P = { margin: "0 0 14px", fontSize: 14, lineHeight: 1.5, color: C.textPrimary };
  const acoes = { display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap", marginTop: 18 };
  const titulo = { arquivo: "Importar o arquivo do iPhone", lendo: "Lendo os contatos…", conferir: "Confira antes de trazer", trazendo: "Trazendo os contatos…",
    pronto: "Contatos trazidos", vazio: "Nenhum contato encontrado", falhou: "Não deu certo" }[passo];
  const trocas = (resumo && resumo.amostra) || [];

  return (
    <div onClick={(e) => { if (e.target === e.currentTarget && !ocupada) aoFechar(); }}
         style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(11,20,26,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
      <div ref={janela} role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1} data-trazer-contatos={passo}
           onKeyDown={(e) => { if (e.key === "Escape" && !ocupada) { e.stopPropagation(); aoFechar(); } }}
           style={{ width: 560, maxWidth: "100%", maxHeight: "calc(100dvh - 24px)", overflowY: "auto", background: C.panel, color: C.textPrimary,
                    borderRadius: 14, padding: estreito ? 18 : 22, boxSizing: "border-box", outline: "none", boxShadow: "0 12px 50px rgba(0,0,0,.4)" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 8 }}>
          <h2 style={{ flex: 1, margin: 0, fontSize: 19, lineHeight: 1.25 }}>{titulo}</h2>
          {!ocupada && <button type="button" onClick={aoFechar} aria-label="Fechar" style={{ border: "none", background: "transparent", cursor: "pointer", padding: 4, display: "flex" }}><X size={20} color={C.textSecondary} /></button>}
        </div>

        {passo === "lendo" && <p style={P}>{arquivo ? "Conferindo os números do arquivo." : "Estou perguntando ao WhatsApp ligado ao Zorvin. Pode levar um minuto."}</p>}
        {passo === "trazendo" && <p style={P}>Não feche esta janela.</p>}
        {passo === "vazio" && (<><p style={P}>{arquivo ? "Nenhum número do arquivo pôde ser usado: eles estão sem o DDD." : "O WhatsApp não mandou nenhum contato salvo. Você pode importar o arquivo que o iPhone exporta."}</p>
          <div style={acoes}><Botao C={C} onClick={aoFechar}>Fechar</Botao>{!arquivo && <Botao C={C} cheio onClick={() => setPasso("arquivo")}>Importar arquivo</Botao>}</div></>)}
        {passo === "falhou" && (<><p role="alert" style={{ ...P, color: C.erroTexto }}>{erro}</p>
          <div style={acoes}><Botao C={C} onClick={aoFechar}>Fechar</Botao><Botao C={C} cheio data-tentar-de-novo onClick={() => pedir(arquivo && arquivo.contatos, false)}>Tentar de novo</Botao></div></>)}

        {passo === "arquivo" && (<>
          <p style={P}>Use para trazer quem não tem WhatsApp, a empresa e o e-mail.</p>
          <ol style={{ ...P, paddingLeft: 22 }}>
            <li style={{ marginBottom: 6 }}>No iPhone, abra o app <b>Contatos</b> e volte para as listas.</li>
            <li style={{ marginBottom: 6 }}>Segure o dedo numa lista, como a de todos os contatos, e toque em <b>Exportar</b>.</li>
            <li>Salve em <b>Arquivos</b> e escolha o arquivo aqui.</li>
          </ol>
          {erro && <p role="alert" style={{ ...P, color: C.erroTexto }}>{erro}</p>}
          <label style={{ ...BOTAO, display: "inline-flex", background: C.botao, color: "#fff", position: "relative" }}>
            Escolher o arquivo
            <input type="file" accept=".vcf,text/vcard,text/x-vcard" data-arquivo-dos-contatos onChange={(e) => { escolher(e.target.files && e.target.files[0]); e.target.value = ""; }}
                   style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }} />
          </label>
        </>)}

        {passo === "conferir" && resumo && (<>
          <p style={P}>Nada muda até você confirmar.</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginBottom: 16 }}>
            {[[resumo.pessoas, resumo.pessoas === 1 ? "contato encontrado" : "contatos encontrados", "pessoas"], [resumo.trocam, resumo.trocam === 1 ? "nome vai mudar" : "nomes vão mudar", "trocam"], [resumo.novos, resumo.novos === 1 ? "contato novo" : "contatos novos", "novos"]].map(([v, r, m]) => (
              <div key={m} data-conferencia={m} style={{ background: C.searchBg, borderRadius: 10, padding: 11 }}>
                <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.15 }}>{n(v)}</div>
                <div style={{ fontSize: 12.5, color: C.textSecondary, lineHeight: 1.35 }}>{r}</div>
              </div>
            ))}
          </div>
          {trocas.length > 0 && (
            <div data-trocas style={{ border: `1px solid ${C.divider}`, borderRadius: 10, marginBottom: 14, maxHeight: 260, overflowY: "auto" }}>
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 18px minmax(0,1fr)", gap: 8, padding: "8px 12px", fontSize: 12.5, color: C.textSecondary, borderBottom: `1px solid ${C.divider}` }}><span>Aparece hoje</span><span /><span>Vai aparecer</span></div>
              {trocas.map((t, i) => (
                <div key={i} data-troca style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 18px minmax(0,1fr)", gap: 8, alignItems: "center", padding: "8px 12px", fontSize: 14, borderBottom: i < trocas.length - 1 ? `1px solid ${C.divider}` : "none" }}>
                  <span style={{ color: C.textSecondary, overflowWrap: "anywhere" }}>{t.antes}</span><ArrowRight size={15} color={C.textSecondary} aria-hidden="true" /><b style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{t.depois}</b>
                </div>
              ))}
            </div>
          )}
          {resumo.trocam > trocas.length && <p style={{ ...P, fontSize: 13, color: C.textSecondary }}>{`Estes são os primeiros ${n(trocas.length)} de ${n(resumo.trocam)}.`}</p>}
          {frasesDaConferencia(resumo).map((f) => <p key={f} data-frase style={{ ...P, margin: "0 0 6px", fontSize: 13, color: C.textSecondary }}>{f}</p>)}
          <div style={acoes}>
            <Botao C={C} onClick={aoFechar}>Cancelar</Botao>
            <Botao C={C} cheio data-confirmar-trazer onClick={() => pedir(arquivo && arquivo.contatos, true)}>{`Trazer ${n(resumo.pessoas)} ${resumo.pessoas === 1 ? "contato" : "contatos"}`}</Botao>
          </div>
        </>)}
        {passo === "pronto" && resumo && (<>
          <p style={P}>{`${n(resumo.pessoas)} ${resumo.pessoas === 1 ? "contato está" : "contatos estão"} no Zorvin com o nome salvo no celular.`}{!arquivo ? " De agora em diante, os nomes se atualizam sozinhos uma vez por dia." : ""}</p>
          <div style={acoes}><Botao C={C} cheio onClick={aoFechar}>Ver os contatos</Botao></div>
        </>)}
      </div>
    </div>
  );
}
