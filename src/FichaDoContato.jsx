import React, { useEffect, useState } from "react";
import { X, RefreshCw, ChevronRight } from "lucide-react";
import { chamarPonte } from "./ponte.js";

// ============================================================
//  A FICHA DO CONTATO (09/12)
//
//  Pedido do Rodrigo: *"para UNG, o que seria a "Ficha no Vantoro", crie uma
//  "Ficha do contato" que são os dados dos contatos mesmo, puxando da
//  integração com o sistema da UNG"*.
//
//  Ela existe onde a ponte está ligada a um sistema de alunos (a captação:
//  `captacao: true` em `/vantoro/status`), e mora no mesmo lugar da Ficha no
//  Vantoro: a coluna ao lado da conversa, a gaveta das janelas médias e a tela
//  inteira no celular. Só lê: quem muda os dados do aluno é o sistema da UNG.
//
//  Os dados vêm da ponte (`GET /captacao/ficha`), que lê a conversa como
//  quem pediu e acha o aluno pela captação ou pelo telefone.
// ============================================================

const SITUACAO = {
  pendente: "Ainda não recebeu a mensagem",
  enviada: "Mensagem da bolsa enviada",
  respondeu: "Respondeu à mensagem",
  saiu: "Pediu para não receber mais",
  ung: "Já atendido pela UNG",
};

const reais = (v) => (v == null || v === "" || Number.isNaN(Number(v)) ? null
  : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const quando = (v) => {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
const telefone = (z) => {
  let d = String(z || "").replace(/\D/g, "");
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return z || null;
};

export default function FichaDoContato({ conversaId, C, estreito, sobreposta = false, onFechar }) {
  const [estado, setEstado] = useState({ carregando: true, erro: "", aluno: null, aviso: "", grupo: false });
  const [vez, setVez] = useState(0);

  useEffect(() => {
    let vivo = true;
    setEstado((e) => ({ ...e, carregando: true, erro: "" }));
    chamarPonte(`/captacao/ficha?conversa_id=${encodeURIComponent(conversaId)}`)
      .then((r) => { if (vivo) setEstado({ carregando: false, erro: "", aluno: r.aluno || null, aviso: r.aviso || "", grupo: !!r.grupo }); })
      .catch((e) => { if (vivo) setEstado({ carregando: false, erro: (e && e.message) || "Não consegui ler a ficha.", aluno: null, aviso: "", grupo: false }); });
    return () => { vivo = false; };
  }, [conversaId, vez]);

  const { carregando, erro, aluno, aviso, grupo } = estado;
  const rotulo = { fontSize: 11.5, fontWeight: 600, color: C.textSecondary, letterSpacing: 0.3, textTransform: "uppercase" };
  const valor = { fontSize: 14, color: C.textPrimary, marginTop: 3, lineHeight: 1.45, overflowWrap: "anywhere" };
  const Campo = ({ nome, children, marca }) => (children == null || children === "" ? null : (
    <div data-campo-da-ficha={marca} style={{ marginBottom: 14 }}>
      <div style={rotulo}>{nome}</div>
      <div style={valor}>{children}</div>
    </div>
  ));
  const b = aluno && aluno.bolsa;

  return (
    <div data-ficha data-ficha-do-contato data-ficha-sobreposta={sobreposta ? "sim" : undefined} style={{
      ...(sobreposta ? { position: "absolute", top: 0, right: 0, bottom: 0, zIndex: 45,
                         boxShadow: "-10px 0 28px rgba(0,0,0,0.22)" } : {}),
      width: estreito ? "100%" : 330, flex: estreito ? 1 : "none",
      background: C.panel, borderLeft: `1px solid ${C.divider}`,
      display: "flex", flexDirection: "column", height: "100%", overflow: "hidden",
    }}>
      <div style={{ background: C.headerBar, padding: "12px 16px", display: "flex", alignItems: "center", gap: 10, borderBottom: `1px solid ${C.divider}` }}>
        <span style={{ flex: 1, fontSize: 15, fontWeight: 600, color: C.textPrimary }}>Ficha do contato</span>
        <button onClick={() => setVez((v) => v + 1)} title="Atualizar" aria-label="Atualizar a ficha"
                style={{ border: "none", background: "transparent", cursor: "pointer", display: "flex" }}>
          <RefreshCw size={16} color={C.textSecondary} />
        </button>
        <button onClick={onFechar} data-recolher-ficha
                title={estreito ? "Voltar para a conversa" : sobreposta ? "Fechar a ficha" : "Recolher a ficha"}
                aria-label={estreito ? "Voltar para a conversa" : sobreposta ? "Fechar a ficha" : "Recolher a ficha"}
                style={{ border: "none", background: "transparent", cursor: "pointer", display: "flex" }}>
          {estreito || sobreposta ? <X size={18} color={C.textSecondary} /> : <ChevronRight size={18} color={C.textSecondary} />}
        </button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
        {carregando && <div data-ficha-do-contato-estado="procurando" style={{ color: C.textSecondary, fontSize: 13.5 }}>Procurando os dados do contato…</div>}
        {!carregando && erro && (
          <div data-ficha-do-contato-estado="falhou" style={{ color: C.erroTexto || "#c62828", fontSize: 13, lineHeight: 1.5 }}>
            {erro}
            <div><button onClick={() => setVez((v) => v + 1)} style={{ marginTop: 8, border: `1px solid ${C.divider}`, background: "transparent", color: C.textPrimary, borderRadius: 6, padding: "6px 10px", cursor: "pointer" }}>Tentar de novo</button></div>
          </div>
        )}
        {!carregando && !erro && !aluno && (
          <div data-ficha-do-contato-estado="vazia" style={{ color: C.textSecondary, fontSize: 13.5, lineHeight: 1.5 }}>
            {grupo ? "Grupos não têm ficha." : "Este contato não está no sistema de alunos: ele não veio do Concurso de Bolsas."}
          </div>
        )}
        {!carregando && !erro && aluno && (
          <div data-ficha-do-contato-estado="aluno">
            {aviso && <div style={{ fontSize: 12.5, color: C.ambarTexto || C.textSecondary, marginBottom: 12, lineHeight: 1.45 }}>{aviso}</div>}
            <Campo nome="Nome" marca="nome">{aluno.nome}</Campo>
            <Campo nome="WhatsApp" marca="zap">{telefone(aluno.zap)}</Campo>
            <Campo nome={(aluno.cursos || []).length > 1 ? "Cursos de interesse" : "Curso de interesse"} marca="cursos">{(aluno.cursos || []).join(" · ") || null}</Campo>
            <Campo nome="Turno" marca="turno">{aluno.turno}</Campo>
            <Campo nome="Nota na prova" marca="nota">{aluno.nota != null ? String(aluno.nota) : null}</Campo>
            {b && (
              <div data-campo-da-ficha="bolsa" style={{ marginBottom: 14, padding: 12, borderRadius: 8, background: C.searchBg }}>
                <div style={rotulo}>Bolsa</div>
                <div style={{ ...valor, fontWeight: 600 }}>{b.percentual != null ? `${b.percentual}%` : ""}{b.curso ? ` em ${b.curso}` : ""}</div>
                {reais(b.mensalidadeCheia) && <div style={{ fontSize: 13, color: C.textSecondary, marginTop: 4 }}>Mensalidade sem bolsa: {reais(b.mensalidadeCheia)}</div>}
                {reais(b.mensalidade) && <div style={{ fontSize: 13, color: C.textPrimary, marginTop: 2 }}>Mensalidade com bolsa: {reais(b.mensalidade)}</div>}
                {reais(b.matricula) && <div style={{ fontSize: 13, color: C.textSecondary, marginTop: 2 }}>Matrícula: {reais(b.matricula)}</div>}
              </div>
            )}
            <Campo nome="Mensagem da bolsa" marca="situacao">
              {aluno.envio && aluno.envio.situacao ? (SITUACAO[aluno.envio.situacao] || aluno.envio.situacao)
                + (quando(aluno.envio.respondeuEm || aluno.envio.enviadaEm) ? ` · ${quando(aluno.envio.respondeuEm || aluno.envio.enviadaEm)}` : "") : null}
            </Campo>
            <Campo nome="Status na UNG" marca="ung">{aluno.ung ? (aluno.ung.texto || String(aluno.ung.codigo)) : "Sem status da UNG"}</Campo>
            {aluno.mensagem && (
              <div data-campo-da-ficha="mensagem" style={{ marginBottom: 14 }}>
                <div style={rotulo}>O que a mensagem diz</div>
                <div style={{ ...valor, fontSize: 13, whiteSpace: "pre-wrap", color: C.textSecondary }}>{aluno.mensagem}</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
