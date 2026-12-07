// ============================================================
//  A JORNADA DA EQUIPE (07/12) — a seção do Painel de números
//
//  O que cada pessoa fez a cada 30 minutos, o tempo ativo, a primeira e a
//  última ação, a maior pausa, e a comparação com a média dela no período
//  anterior, do mesmo tamanho (o 086: novembro contra outubro, um dia contra
//  o mesmo dia da semana anterior, sete dias contra os sete antes). AO VIVO: com o período chegando até hoje, a seção pergunta de novo
//  a cada minuto (com a aba à vista), e diz a hora da última leitura. Os
//  filtros são os da barra do Painel (datas, pessoa, telefone, departamento).
//
//  A conta é do banco (`zorvin_relatorio_jornada`, script 085 da ponte); as
//  contas sem tela moram em `jornada.js`.
// ============================================================
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, BarChart3, Clock, Table2 } from "lucide-react";
import { supabase } from "./supabase";
import { semAFuncao } from "./gravar.js";
import { Titulo } from "./blocosDoPainel.jsx";
import {
  meiasHorasDaPessoa, faixaDoGrafico, resumoDaPessoa, comparar, horaDoDia, duracao,
  rotuloDaMeiaHora, periodoAoVivo,
  periodoDaComparacao,
} from "./jornada.js";

const CORES = {
  claro:  { msgs: "#008069", fin: "#2a78d6", abaixo: "rgba(232,123,164,.20)", abaixoBorda: "#e87ba4" },
  escuro: { msgs: "#00a884", fin: "#3987e5", abaixo: "rgba(213,81,129,.24)", abaixoBorda: "#d55181" },
};
const PRIMEIRAS = 8;
const n = (x) => Number(x || 0).toLocaleString("pt-BR");
const umaCasa = (x) => (Math.round(Number(x || 0) * 10) / 10).toLocaleString("pt-BR");

/** A leitura da jornada, AO VIVO quando o período chega até hoje. Uma
 *  pergunta nova com os mesmos filtros não apaga o que está na tela (a tela
 *  não pisca a cada minuto); filtros novos, sim ("Lendo…"). */
function useJornada(args, aoVivo) {
  const base = JSON.stringify(args);
  // UM TIQUE QUE SÓ CRESCE, e não a hora: com o relógio parado (ou dois
  // tiques no mesmo milissegundo), a hora igual não pediria de novo.
  const [tique, setTique] = useState(0);
  const [estado, setEstado] = useState({ carregando: true, erro: "", semFuncao: false, dados: null, em: null, chave: null });
  useEffect(() => {
    if (!aoVivo) return undefined;
    const aCada = Number(globalThis.__JORNADA_A_CADA_MS) || 60000;
    const bater = () => { if (document.visibilityState !== "hidden") setTique((t) => t + 1); };
    const id = setInterval(bater, aCada);
    document.addEventListener("visibilitychange", bater);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", bater); };
  }, [aoVivo]);
  useEffect(() => {
    let vivo = true;
    const pedido = JSON.parse(base);
    if (aoVivo) pedido.p_ate = new Date().toISOString();
    setEstado((e) => (e.chave === base ? e : { ...e, carregando: true, erro: "", semFuncao: false, dados: null }));
    (async () => {
      const { data, error } = await supabase.rpc("zorvin_relatorio_jornada", pedido);
      if (!vivo) return;
      if (error) {
        setEstado(semAFuncao(error)
          ? { carregando: false, erro: "", semFuncao: true, dados: null, em: null, chave: base }
          : { carregando: false, semFuncao: false, dados: null, em: null, chave: base,
              erro: `${error.message || "erro desconhecido"}${error.code ? ` (código ${error.code})` : ""}` });
        return;
      }
      setEstado({ carregando: false, erro: "", semFuncao: false, dados: data || null, em: new Date(), chave: base });
    })();
    return () => { vivo = false; };
  }, [base, tique, aoVivo]);
  return estado;
}

export default function JornadaDaEquipe({ C, estilos, modo = "claro", deIso, ateIso, de, ate, quem, fuso, telefone,
                                          departamento, souAdmin, meuId, aoEscolherPessoa }) {
  const cores = CORES[modo] || CORES.claro;
  const aoVivo = periodoAoVivo(ate);
  const umDia = new Date(de).toDateString() === new Date(ate).toDateString();
  const leitura = useJornada({ p_desde: deIso, p_ate: ateIso, p_quem: quem, p_fuso: fuso,
                               p_telefone: telefone, p_departamento: departamento }, aoVivo);
  const [todas, setTodas] = useState(false);
  const { carregando, erro, semFuncao, dados, em } = leitura;
  if (semFuncao && !souAdmin) return null;
  const pessoas = (dados && dados.pessoas) || [];
  const comparacao = periodoDaComparacao(dados);
  const visiveis = todas ? pessoas : pessoas.slice(0, PRIMEIRAS);

  return (
    <div data-jornada>
      <Titulo C={C}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
          <Clock size={16} /> Jornada da equipe
        </span>
      </Titulo>

      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
        <div style={{ ...estilos.nota, flex: "1 1 320px", minWidth: 0 }}>
          O que cada pessoa fez a cada 30 minutos (mensagens que mandou e conversas que finalizou), comparado
          com a média dela no período anterior, do mesmo tamanho:{" "}
          <b style={{ color: C.textPrimary }} data-jornada-comparacao>{comparacao.curto}</b>.{" "}
          {dados && dados.so_meu ? <>Aqui estão <b style={{ color: C.textPrimary }}>os seus números</b>.</> : null}
        </div>
        {aoVivo && (
          <span data-jornada-ao-vivo data-nao-imprime title="Os números se atualizam sozinhos a cada minuto"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600,
                         color: C.verdeTexto, border: `1px solid ${C.divider}`, borderRadius: 999, padding: "4px 10px" }}>
            <span style={{ width: 8, height: 8, borderRadius: 99, background: cores.msgs,
                           animation: "jornadaPulso 1.6s ease-in-out infinite" }} />
            Ao vivo{em ? ` · atualizado às ${em.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}
          </span>
        )}
        <style>{"@keyframes jornadaPulso{0%,100%{opacity:1}50%{opacity:.35}}@media (prefers-reduced-motion: reduce){[data-jornada-ao-vivo] span{animation:none!important}}"}</style>
      </div>

      {carregando && <div style={{ ...estilos.nota, padding: "8px 0" }} data-jornada-carregando>Lendo a jornada de cada pessoa…</div>}

      {semFuncao && (
        <div style={{ ...estilos.cartao, display: "flex", gap: 12, alignItems: "flex-start" }} data-jornada-falta>
          <AlertCircle size={20} color={C.ambarTexto} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ ...estilos.nota, fontSize: 13.5 }}>
            <b style={{ color: C.textPrimary }}>Falta uma atualização no banco</b> (a 085). Ela entra sozinha
            quando a ponte é publicada: confira em Departamentos e acessos → Atualizações do banco.
          </div>
        </div>
      )}

      {!!erro && (
        <div style={{ ...estilos.cartao, borderColor: "#e5573f", color: C.erroTexto }} data-jornada-erro>
          Não consegui ler a jornada: {erro}
        </div>
      )}

      {!carregando && !semFuncao && !erro && dados && pessoas.length === 0 && (
        <div style={{ ...estilos.cartao, ...estilos.nota }} data-jornada-vazia>
          Ninguém {quem != null ? "com este filtro " : ""}mandou mensagem nem finalizou conversa neste período.
        </div>
      )}

      {!semFuncao && !erro && pessoas.length > 0 && (
        // `minmax(0, 1fr)`: sem ele, a tabela dos dias (que rola de lado
        // dentro do cartão) alargaria o cartão, e no celular a tela rolaria.
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
          {visiveis.map((p) => (
            <CartaoDaPessoa key={p.id} C={C} estilos={estilos} cores={cores} p={p} umDia={umDia} comparacao={comparacao}
                            sou={meuId != null && String(p.id) === String(meuId)}
                            mostrarDias={!umDia && pessoas.length === 1}
                            escolhida={quem != null && String(quem) === String(p.id)}
                            aoEscolher={souAdmin ? () => aoEscolherPessoa(p.id) : null} />
          ))}
          {pessoas.length > PRIMEIRAS && (
            <button onClick={() => setTodas((v) => !v)} data-jornada-todas data-nao-imprime
                    style={{ justifySelf: "start", minHeight: 36, padding: "6px 14px", borderRadius: 8, cursor: "pointer",
                             border: `1px solid ${C.divider}`, background: "transparent", color: C.textPrimary, fontWeight: 600 }}>
              {todas ? "Mostrar só as primeiras" : `Mostrar todas as ${pessoas.length} pessoas`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function CartaoDaPessoa({ C, estilos, cores, p, umDia, comparacao, sou, mostrarDias, escolhida, aoEscolher }) {
  const meias = useMemo(() => meiasHorasDaPessoa(p), [p]);
  const resumo = useMemo(() => resumoDaPessoa(p, meias, { umDia, comparacao }), [p, meias, umDia, comparacao.frase]);
  const [tabela, setTabela] = useState(false);
  const dias = Math.max(1, Number(p.dias) || 1);
  const porDia = (x) => Number(x || 0) / dias;
  const m = p.media;
  const kpis = [
    { id: "conv", rotulo: umDia ? "Conversas" : "Conversas por dia", valor: umDia ? n(p.conv) : umaCasa(porDia(p.conv)),
      cmp: m && comparar(porDia(p.conv), m.conv), total: umDia ? null : `${n(p.conv)} no período` },
    { id: "msgs", rotulo: umDia ? "Mensagens" : "Mensagens por dia", valor: umDia ? n(p.msgs) : umaCasa(porDia(p.msgs)),
      cmp: m && comparar(porDia(p.msgs), m.msgs), total: umDia ? null : `${n(p.msgs)} no período` },
    { id: "fin", rotulo: umDia ? "Finalizou" : "Finalizou por dia", valor: umDia ? n(p.fin) : umaCasa(porDia(p.fin)),
      cmp: m && comparar(porDia(p.fin), m.fin), total: umDia ? null : `${n(p.fin)} no período` },
    { id: "ativo", rotulo: umDia ? "Tempo ativo" : "Tempo ativo por dia", valor: duracao(porDia(p.ativo)),
      cmp: m && comparar(porDia(p.ativo), m.ativo) },
    { id: "horario", rotulo: umDia ? "Primeira · última" : "Chega · sai (média)", valor: `${horaDoDia(p.prim)} · ${horaDoDia(p.ult)}`,
      cmp: null, total: m ? `média: ${horaDoDia(m.prim)} · ${horaDoDia(m.ult)}` : null },
    { id: "pausa", rotulo: "Maior pausa", valor: duracao(p.pausa), cmp: null,
      total: m ? `média: ${duracao(m.pausa)}` : null },
  ];
  const corDoTom = (t) => (t === "bom" ? C.verdeTexto : t === "atencao" ? C.ambarTexto : C.textSecondary);

  return (
    <div style={{ ...estilos.cartao, minWidth: 0, ...(escolhida ? { border: `1px solid ${cores.msgs}` } : {}) }}
         data-jornada-pessoa={p.id}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
        {aoEscolher ? (
          <button onClick={aoEscolher} data-jornada-escolher={p.id}
                  title={escolhida ? "Ver a equipe toda de novo" : "Ver o Painel só desta pessoa"}
                  style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer", font: "inherit",
                           color: C.textPrimary, fontSize: 16, fontWeight: 700, textAlign: "left", minWidth: 0 }}>
            {p.nome}
          </button>
        ) : <div style={{ fontSize: 16, fontWeight: 700, minWidth: 0 }}>{p.nome}</div>}
        {sou && <span style={{ fontSize: 11, fontWeight: 700, color: "#fff", background: "#008069", borderRadius: 99, padding: "2px 8px" }}>você</span>}
        <span style={{ flex: 1 }} />
        <span style={{ ...estilos.nota }}>{umDia ? "" : `${n(p.dias)} ${Number(p.dias) === 1 ? "dia trabalhado" : "dias trabalhados"}`}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(132px, 1fr))", gap: 10, marginBottom: 14 }}>
        {kpis.map((k) => (
          <div key={k.id} data-jornada-kpi={k.id} style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11.5, color: C.textSecondary, fontWeight: 600 }}>{k.rotulo}</div>
            <div style={{ fontSize: 22, fontWeight: 750, letterSpacing: -0.3, margin: "2px 0", fontVariantNumeric: "tabular-nums" }} data-valor>{k.valor}</div>
            {k.cmp ? <div style={{ fontSize: 12, fontWeight: 600, color: corDoTom(k.cmp.tom) }} data-comparacao={k.cmp.tom}>{k.cmp.texto}</div>
              : k.total ? <div style={{ fontSize: 12, color: C.textSecondary }}>{k.total}</div> : null}
          </div>
        ))}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", marginBottom: 8 }}>
        {[
          { nome: umDia ? "Mensagens" : "Mensagens por dia", cor: cores.msgs },
          { nome: "Finalizou", cor: cores.fin, ponto: true },
          ...(m ? [{ nome: `Média dela (${comparacao.curto})`, cor: C.textSecondary, traco: true },
                   { nome: "Abaixo do normal", cor: cores.abaixo, borda: cores.abaixoBorda }] : []),
        ].map((l) => (
          <span key={l.nome} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: C.textSecondary }}>
            {l.traco ? <span style={{ width: 14, borderTop: `2px dashed ${l.cor}` }} />
              : <span style={{ width: 10, height: 10, borderRadius: l.ponto ? 99 : 3, background: l.cor,
                               border: l.borda ? `1px solid ${l.borda}` : undefined }} />}
            {l.nome}
          </span>
        ))}
        <span style={{ flex: 1 }} />
        <button onClick={() => setTabela((v) => !v)} data-nao-imprime data-jornada-tabela
                title={tabela ? "Ver o gráfico" : "Ver os números"}
                style={{ display: "flex", alignItems: "center", gap: 5, minHeight: 30, padding: "4px 10px",
                         border: `1px solid ${C.divider}`, background: "transparent", color: C.textSecondary,
                         borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
          {tabela ? <BarChart3 size={13} /> : <Table2 size={13} />} {tabela ? "Gráfico" : "Tabela"}
        </button>
      </div>

      {tabela ? <TabelaDasMeiasHoras C={C} estilos={estilos} meias={meias} temMedia={Boolean(m)} />
        : <GraficoDasMeiasHoras C={C} cores={cores} meias={meias} temMedia={Boolean(m)} umDia={umDia} />}

      {resumo.length > 0 && (
        <ul style={{ margin: "12px 0 0", paddingLeft: 18, display: "grid", gap: 4 }} data-jornada-resumo>
          {resumo.map((f) => (
            <li key={f} style={{ ...estilos.nota, fontSize: 13, color: f.startsWith("Ponto de atenção") ? C.ambarTexto : C.textSecondary,
                                 fontWeight: f.startsWith("Ponto de atenção") ? 600 : 400 }}>{f}</li>
          ))}
        </ul>
      )}

      {mostrarDias && (p.por_dia || []).length > 0 && (
        <div style={{ overflowX: "auto", marginTop: 14 }} data-jornada-dias>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}>
            <thead><tr>
              {["Dia", "Conversas", "Mensagens", "Finalizou", "Primeira", "Última", "Tempo ativo", "Maior pausa"].map((c, i) => (
                <th key={c} style={i ? estilos.thNum : estilos.th}>{c}</th>
              ))}
            </tr></thead>
            <tbody>
              {p.por_dia.map((d) => (
                <tr key={d.dia}>
                  <td style={estilos.td}>{String(d.dia).split("-").reverse().join("/")}</td>
                  <td style={estilos.num}>{n(d.conv)}</td>
                  <td style={estilos.num}>{n(d.msgs)}</td>
                  <td style={estilos.num}>{n(d.fin)}</td>
                  <td style={estilos.num}>{d.prim || "—"}</td>
                  <td style={estilos.num}>{d.ult || "—"}</td>
                  <td style={estilos.num}>{duracao(d.ativo)}</td>
                  <td style={estilos.num}>{duracao(d.pausa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** As barras das meias horas. As barras e a linha da média são SVG esticado
 *  (sem texto dentro); as horas vão em HTML embaixo, para não esticarem. */
function GraficoDasMeiasHoras({ C, cores, meias, temMedia, umDia }) {
  const { de, ate } = faixaDoGrafico(meias);
  const trecho = meias.slice(de, ate + 1);
  const topo = Math.max(1, ...trecho.map((x) => Math.max(x.msgs, x.media || 0)));
  const L = 20, H = 110, nCols = trecho.length;
  const y = (v) => H - (v / topo) * (H - 8);
  const [sobre, setSobre] = useState(null);
  const ref = useRef(null);
  const atual = sobre != null ? trecho.find((x) => x.s === sobre) : null;
  // O PASSO DOS RÓTULOS sai da largura medida: cada hora escrita pede uns
  // 44 pontos, e no celular "08h09h10h" grudaria.
  const [largura, setLargura] = useState(800);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const medir = () => setLargura(el.offsetWidth || 800);
    medir();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(medir) : null;
    if (ro) ro.observe(el);
    return () => { if (ro) ro.disconnect(); };
  }, []);
  const passoDoRotulo = [2, 4, 6, 8, 12].find((p) => (largura / nCols) * p >= 44) || 12;
  const linhaMedia = temMedia
    ? trecho.map((x, i) => `${i === 0 ? "M" : "L"}${i * L},${y(x.media || 0)} L${(i + 1) * L},${y(x.media || 0)}`).join(" ")
    : null;

  return (
    <div>
      <div style={{ minHeight: 20, fontSize: 12.5, color: C.textSecondary, marginBottom: 4 }} data-jornada-leitura aria-live="polite">
        {atual ? (
          <>
            <b style={{ color: C.textPrimary }}>{rotuloDaMeiaHora(atual.s)}–{rotuloDaMeiaHora(atual.s + 1)}</b>
            {" · "}{umaCasa(atual.msgs)} {umDia ? "mensagens" : "mensagens por dia"}, {umaCasa(atual.conv)} conversas
            {atual.fin ? `, ${umaCasa(atual.fin)} finalizadas` : ""}
            {temMedia ? ` · média: ${umaCasa(atual.media)}` : ""}
            {atual.abaixo ? " · abaixo do normal" : ""}
          </>
        ) : "Passe o mouse (ou toque) numa barra para ver a meia hora."}
      </div>
      <div style={{ position: "relative" }} ref={ref}>
        <svg viewBox={`0 0 ${nCols * L} ${H}`} preserveAspectRatio="none" role="img"
             aria-label="Mensagens a cada meia hora, com a média dela" data-jornada-grafico
             style={{ display: "block", width: "100%", height: 120 }} onMouseLeave={() => setSobre(null)}>
          {trecho.map((x, i) => x.abaixo && (
            <rect key={`a${x.s}`} x={i * L} y={0} width={L} height={H} fill={cores.abaixo} data-jornada-abaixo={x.s} />
          ))}
          <line x1={0} x2={nCols * L} y1={H - 0.5} y2={H - 0.5} stroke={C.divider} vectorEffect="non-scaling-stroke" />
          {trecho.map((x, i) => {
            const alto = H - y(x.msgs);
            return x.msgs > 0 && (
              <rect key={`b${x.s}`} x={i * L + 3} y={y(x.msgs)} width={L - 6} height={Math.max(1.5, alto)} rx={2.5}
                    fill={cores.msgs} opacity={sobre == null || sobre === x.s ? 1 : 0.55} data-jornada-barra={x.s} />
            );
          })}
          {linhaMedia && <path d={linhaMedia} fill="none" stroke={C.textSecondary} strokeWidth={1.6}
                               strokeDasharray="4 3" vectorEffect="non-scaling-stroke" data-jornada-media />}
          {trecho.map((x, i) => (
            <rect key={`h${x.s}`} x={i * L} y={0} width={L} height={H} fill="transparent"
                  onMouseEnter={() => setSobre(x.s)} onClick={() => setSobre(x.s)} style={{ cursor: "crosshair" }} />
          ))}
        </svg>
        {/* As finalizações: um ponto embaixo da barra, em HTML (no SVG
            esticado, o círculo viraria uma elipse). */}
        <div style={{ position: "relative", height: 10, marginTop: 3 }}>
          {trecho.map((x, i) => x.fin > 0 && (
            <span key={x.s} title={`${umaCasa(x.fin)} finalizadas`} data-jornada-fin={x.s}
                  style={{ position: "absolute", left: `calc(${((i + 0.5) / nCols) * 100}% - 4px)`, top: 1,
                           width: 8, height: 8, borderRadius: 99, background: cores.fin }} />
          ))}
        </div>
      </div>
      <div style={{ position: "relative", height: 16, marginTop: 2 }}>
        {trecho.map((x, i) => x.s % passoDoRotulo === 0 && (
          <span key={x.s} style={{ position: "absolute", left: `${(i / nCols) * 100}%`, fontSize: 11, color: C.textSecondary,
                                   transform: i === 0 ? "none" : "translateX(-50%)", whiteSpace: "nowrap" }}>
            {rotuloDaMeiaHora(x.s).replace(":00", "h").replace(":30", "h30")}
          </span>
        ))}
      </div>
    </div>
  );
}

function TabelaDasMeiasHoras({ C, estilos, meias, temMedia }) {
  const linhas = meias.filter((x) => x.msgs > 0 || x.fin > 0 || (x.media || 0) > 0);
  return (
    <div style={{ maxHeight: 300, overflowY: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>
          {["Meia hora", "Mensagens", "Conversas", "Finalizou", ...(temMedia ? ["Média"] : [])].map((c, i) => (
            <th key={c} style={i ? estilos.thNum : estilos.th}>{c}</th>
          ))}
        </tr></thead>
        <tbody>
          {linhas.map((x) => (
            <tr key={x.s} data-jornada-linha={x.s} style={x.abaixo ? { color: C.ambarTexto } : undefined}>
              <td style={estilos.td}>{rotuloDaMeiaHora(x.s)}–{rotuloDaMeiaHora(x.s + 1)}{x.abaixo ? " · abaixo do normal" : ""}</td>
              <td style={estilos.num}>{umaCasa(x.msgs)}</td>
              <td style={estilos.num}>{umaCasa(x.conv)}</td>
              <td style={estilos.num}>{umaCasa(x.fin)}</td>
              {temMedia && <td style={estilos.num}>{umaCasa(x.media)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
