// ============================================================
//  AS LIGAÇÕES (07/12) — a seção do Painel de números
//
//  Pedido do Rodrigo: o relatório das ligações por pessoa, dentro do Zorvin
//  ("na Nvoip só tenho um único usuário, e não tem o nome do cliente"). As
//  ligações feitas e recebidas pelo telefone das conversas: quantas por dia,
//  as atendidas e as não atendidas, e a duração (total, média e mediana). Os
//  filtros são os da barra do Painel (datas, pessoa, telefone, departamento).
//
//  A conta é do banco (`zorvin_relatorio_ligacoes`, script 087 da ponte):
//  quem administra vê todo mundo; quem atende, só as próprias.
// ============================================================
import { useEffect, useState } from "react";
import { AlertCircle, BarChart3, Phone, Table2 } from "lucide-react";
import { supabase } from "./supabase";
import { semAFuncao } from "./gravar.js";
import { Titulo } from "./blocosDoPainel.jsx";
import { CORES_DA_VISAO } from "./VisaoGeral.jsx";

const n = (x) => Number(x || 0).toLocaleString("pt-BR");

/** A duração em segundos, curta: "45 s", "4 min 10 s", "1 h 05 min". */
export function duracaoDaLigacao(seg) {
  if (seg == null || !isFinite(Number(seg))) return "—";
  const s = Math.round(Number(seg));
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60), r = s % 60;
  if (min < 60) return r ? `${min} min ${r} s` : `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min`;
}

function useLigacoes(args) {
  const base = JSON.stringify(args);
  const [estado, setEstado] = useState({ carregando: true, erro: "", semFuncao: false, dados: null });
  useEffect(() => {
    let vivo = true;
    setEstado({ carregando: true, erro: "", semFuncao: false, dados: null });
    (async () => {
      const { data, error } = await supabase.rpc("zorvin_relatorio_ligacoes", JSON.parse(base));
      if (!vivo) return;
      if (error) {
        setEstado(semAFuncao(error)
          ? { carregando: false, erro: "", semFuncao: true, dados: null }
          : { carregando: false, semFuncao: false, dados: null,
              erro: `${error.message || "erro desconhecido"}${error.code ? ` (código ${error.code})` : ""}` });
        return;
      }
      setEstado({ carregando: false, erro: "", semFuncao: false, dados: data || null });
    })();
    return () => { vivo = false; };
  }, [base]);
  return estado;
}

/** A comparação do total com o período anterior, do mesmo tamanho. */
function comparacao(agora, antes) {
  const a = Number(agora || 0), b = Number(antes || 0);
  if (!b) return a ? "nenhuma no período anterior" : "";
  const d = a - b;
  if (!d) return "o mesmo do período anterior";
  return `${d > 0 ? "+" : ""}${n(d)} contra o período anterior (${n(b)})`;
}

export default function LigacoesDaEquipe({ C, estilos, modo = "claro", deIso, ateIso, quem, fuso, telefone,
                                           departamento, souAdmin, aoEscolherPessoa }) {
  const V = CORES_DA_VISAO[modo] || CORES_DA_VISAO.claro;
  const cor = { atendidas: V.situacao.finalizados, nao: V.situacao.sem_resposta };
  const { carregando, erro, semFuncao, dados } = useLigacoes({
    p_desde: deIso, p_ate: ateIso, p_quem: quem, p_fuso: fuso, p_telefone: telefone, p_departamento: departamento,
  });
  const [tabela, setTabela] = useState(false);
  const [foco, setFoco] = useState(null);
  if (semFuncao && !souAdmin) return null;
  const t = (dados && dados.total) || {};
  const antes = (dados && dados.antes) || {};
  const total = Number(t.feitas || 0) + Number(t.recebidas || 0);
  const totalAntes = Number(antes.feitas || 0) + Number(antes.recebidas || 0);
  const dias = (dados && dados.por_dia) || [];
  const pessoas = (dados && dados.por_pessoa) || [];
  const maxDia = Math.max(1, ...dias.map((d) => Number(d.ligacoes || 0)));
  const parte = total ? Math.round((Number(t.atendidas || 0) / total) * 100) : 0;
  const diaDeFoco = foco != null ? dias[foco] : null;
  const dataCurta = (iso) => String(iso).split("-").reverse().slice(0, 2).join("/");

  const cartao = (rotulo, valor, sub, marca) => (
    <div style={{ ...estilos.cartao, minWidth: 0 }} data-cartao-da-ligacao={marca}>
      <div style={estilos.rotulo}>{rotulo}</div>
      <div style={estilos.valor}>{valor}</div>
      {sub ? <div style={{ ...estilos.nota, marginTop: 4 }}>{sub}</div> : null}
    </div>
  );

  return (
    <div data-ligacoes-da-equipe>
      <Titulo C={C}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
          <Phone size={16} /> Ligações
        </span>
      </Titulo>
      <div style={{ ...estilos.nota, marginBottom: 12 }}>
        As ligações feitas e recebidas pelo telefone das conversas do Zorvin. A duração conta do atendimento ao
        fim; ligação pelo celular não entra.{" "}
        {dados && dados.so_meu ? <>Aqui estão <b style={{ color: C.textPrimary }}>as suas ligações</b>.</> : null}
      </div>

      {carregando && <div style={{ ...estilos.nota, padding: "8px 0" }} data-ligacoes-carregando>Lendo as ligações…</div>}

      {semFuncao && (
        <div style={{ ...estilos.cartao, display: "flex", gap: 12, alignItems: "flex-start" }} data-ligacoes-falta>
          <AlertCircle size={20} color={C.ambarTexto} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ ...estilos.nota, fontSize: 13.5 }}>
            <b style={{ color: C.textPrimary }}>Falta uma atualização no banco</b> (a 087). Ela entra sozinha
            quando a ponte é publicada: confira em Departamentos e acessos → Atualizações do banco.
          </div>
        </div>
      )}

      {!!erro && (
        <div style={{ ...estilos.cartao, borderColor: "#e5573f", color: C.erroTexto }} data-ligacoes-erro>
          Não consegui ler as ligações: {erro}
        </div>
      )}

      {!carregando && !semFuncao && !erro && dados && total === 0 && (
        <div style={{ ...estilos.cartao, ...estilos.nota }} data-ligacoes-vazia>
          Nenhuma ligação {quem != null ? "desta pessoa " : ""}neste período.
        </div>
      )}

      {!semFuncao && !erro && total > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
            {cartao("Ligações", n(total), `${n(t.feitas)} ${Number(t.feitas) === 1 ? "feita" : "feitas"} · ${n(t.recebidas)} ${Number(t.recebidas) === 1 ? "recebida" : "recebidas"}`, "total")}
            {cartao("Atendidas", n(t.atendidas), `${parte}% das ligações`, "atendidas")}
            {cartao("Não atendidas", n(t.nao_atendidas), "não atendida, ocupado ou recusada", "nao-atendidas")}
            {cartao("Tempo em ligação", duracaoDaLigacao(t.segundos), comparacao(total, totalAntes), "tempo")}
            {cartao("Duração típica", duracaoDaLigacao(t.mediana_s),
                    t.media_s != null ? `mediana; a média é ${duracaoDaLigacao(t.media_s)}` : "", "mediana")}
          </div>

          <div style={{ ...estilos.cartao, minWidth: 0 }} data-ligacoes-por-dia>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
              <b style={{ fontSize: 14, color: C.textPrimary, flex: "1 1 auto" }}>Por dia</b>
              <span style={{ display: "inline-flex", gap: 12, fontSize: 12, color: C.textSecondary }}>
                <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: cor.atendidas, marginRight: 5 }} />Atendidas</span>
                <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: cor.nao, marginRight: 5 }} />Não atendidas</span>
              </span>
              <button type="button" data-nao-imprime onClick={() => setTabela((x) => !x)} aria-pressed={tabela}
                      style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, background: "transparent",
                               border: `1px solid ${C.divider}`, color: C.textSecondary, borderRadius: 6, padding: "3px 8px", cursor: "pointer" }}>
                {tabela ? <BarChart3 size={13} /> : <Table2 size={13} />} {tabela ? "Gráfico" : "Tabela"}
              </button>
            </div>
            {tabela ? (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead><tr>{["Dia", "Ligações", "Atendidas", "Não atendidas", "Tempo"].map((c, i) => (
                    <th key={c} style={i ? estilos.thNum : estilos.th}>{c}</th>))}</tr></thead>
                  <tbody>{dias.map((d) => (
                    <tr key={d.dia} data-ligacoes-dia={d.dia}>
                      <td style={estilos.td}>{String(d.dia).split("-").reverse().join("/")}</td>
                      <td style={estilos.num}>{n(d.ligacoes)}</td>
                      <td style={estilos.num}>{n(d.atendidas)}</td>
                      <td style={estilos.num}>{n(d.nao_atendidas)}</td>
                      <td style={estilos.num}>{duracaoDaLigacao(d.segundos)}</td>
                    </tr>))}</tbody>
                </table>
              </div>
            ) : (
              <>
                <div style={{ minHeight: 18, fontSize: 12.5, color: C.textSecondary, marginBottom: 4 }} data-ligacoes-leitura>
                  {diaDeFoco ? <>{String(diaDeFoco.dia).split("-").reverse().join("/")}: <b style={{ color: C.textPrimary }}>{n(diaDeFoco.ligacoes)}</b> ligações,
                    {" "}{n(diaDeFoco.atendidas)} atendidas, {n(diaDeFoco.nao_atendidas)} não atendidas, {duracaoDaLigacao(diaDeFoco.segundos)} em ligação</>
                    : "Passe o mouse num dia para ler os números."}
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 140, borderBottom: `1px solid ${C.divider}` }}
                     onMouseLeave={() => setFoco(null)}>
                  {dias.map((d, i) => {
                    const at = Number(d.atendidas || 0), na = Number(d.ligacoes || 0) - at;
                    const alto = (v) => `${(v / maxDia) * 132}px`;
                    return (
                      <div key={d.dia} tabIndex={0} data-ligacoes-coluna={d.dia}
                           aria-label={`${String(d.dia).split("-").reverse().join("/")}: ${d.ligacoes} ligações, ${at} atendidas`}
                           onMouseEnter={() => setFoco(i)} onFocus={() => setFoco(i)} onBlur={() => setFoco(null)}
                           style={{ flex: "1 1 0", minWidth: 0, height: "100%", display: "flex", flexDirection: "column",
                                    justifyContent: "flex-end", alignItems: "center", cursor: "default", outline: "none" }}>
                        <div style={{ width: "100%", maxWidth: 24, display: "flex", flexDirection: "column", gap: na && at ? 2 : 0,
                                      opacity: foco == null || foco === i ? 1 : 0.45 }}>
                          {na > 0 && <div style={{ height: alto(na), background: cor.nao, borderRadius: at ? "4px 4px 0 0" : "4px 4px 0 0" }} />}
                          {at > 0 && <div style={{ height: alto(at), background: cor.atendidas, borderRadius: na ? 0 : "4px 4px 0 0" }} />}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: C.textSecondary, marginTop: 4 }}>
                  <span>{dias.length ? dataCurta(dias[0].dia) : ""}</span>
                  <span>{dias.length > 1 ? dataCurta(dias[dias.length - 1].dia) : ""}</span>
                </div>
              </>
            )}
          </div>

          <div style={{ ...estilos.cartao, minWidth: 0 }} data-ligacoes-por-pessoa>
            <b style={{ fontSize: 14, color: C.textPrimary }}>Por pessoa</b>
            <div style={{ overflowX: "auto", marginTop: 8 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
                <thead><tr>{["Pessoa", "Ligações", "Feitas", "Recebidas", "Atendidas", "Não atendidas", "Tempo", "Média", "Mediana"].map((c, i) => (
                  <th key={c} style={i ? estilos.thNum : estilos.th}>{c}</th>))}</tr></thead>
                <tbody>{pessoas.map((p) => (
                  <tr key={p.id} data-ligacoes-pessoa={p.nome}>
                    <td style={estilos.td}>
                      {souAdmin && aoEscolherPessoa && p.id && p.id !== "null"
                        ? <button type="button" onClick={() => aoEscolherPessoa(p.id)} title="Ver só esta pessoa no Painel"
                                  style={{ background: "none", border: 0, padding: 0, color: C.textPrimary, cursor: "pointer", font: "inherit", textAlign: "left" }}>{p.nome}</button>
                        : p.nome}
                    </td>
                    <td style={estilos.num}>{n(p.ligacoes)}</td>
                    <td style={estilos.num}>{n(p.feitas)}</td>
                    <td style={estilos.num}>{n(p.recebidas)}</td>
                    <td style={estilos.num}>{n(p.atendidas)}</td>
                    <td style={estilos.num}>{n(p.nao_atendidas)}</td>
                    <td style={estilos.num}>{duracaoDaLigacao(p.segundos)}</td>
                    <td style={estilos.num}>{duracaoDaLigacao(p.media_s)}</td>
                    <td style={estilos.num}>{duracaoDaLigacao(p.mediana_s)}</td>
                  </tr>))}</tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
