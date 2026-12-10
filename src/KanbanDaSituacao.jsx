// ============================================================
//  UMA CONVERSA, UMA COLUNA (10/12). Pedido do Rodrigo, depois de ver o
//  quadro das seis colunas: "Será que fica melhor se separarmos para ter uma
//  conversa apenas em uma das etapas?" — e, pedida a recomendação, "pode
//  fazer". As colunas são os LUGARES: Novas, Em Atendimento, Finalizadas e
//  Arquivadas (cada conversa está em um só). Não lidas e Falha deixaram de
//  ser colunas e viraram AVISOS:
//    - no cartão: a marca "mensagem não saiu" e o número das não lidas;
//    - na coluna: as com falha sobem para o alto, e depois delas, em Em
//      Atendimento, as com mensagem por ler (a régua do ícone, 09/12);
//    - na faixa do alto: os dois continuam com o número, e o clique DESTACA
//      essas conversas no quadro (as outras esmaecem), sem tirá-las do lugar.
//      O segundo clique desfaz.
//  A lista não muda: lá os seis ícones continuam filtros.
//
//  E A TELA PRÓPRIA (10/12): "O funil (quadro) não dá para ser uma tela
//  própria igual temos a tela do painel? Com um botão para voltar para a visão
//  de lista." O quadro ocupa a tela inteira, no lugar da lista e da conversa;
//  só a barra dos telefones fica ao lado, para trocar de telefone. "Ver em
//  lista" volta. O cartão abre a conversa na visão de lista, e fechar a
//  conversa (Esc) volta ao quadro. O filtro de responsáveis da lista continua
//  valendo, e o alto do quadro diz qual é.
//
//  O que segue é a história das seis colunas (09/12).
// ============================================================
// ============================================================
//  AS SEIS ETAPAS (09/12). Pedido do Rodrigo, com a foto dos seis ícones da
//  lista: "O funil (quadro Kanban) precisa ter essas 6 etapas. Crie uma tela
//  premium para o Kanban." As colunas são os seis ícones, na mesma ordem e com
//  as mesmas cores (CORES_DAS_ETAPAS): Novas, Não lidas, Em Atendimento,
//  Finalizadas, Falha e Arquivadas.
//    - Novas, Em Atendimento e Finalizadas: a situação (028), sem a arquivada;
//    - Não lidas: Em Atendimento com mensagem por ler (a régua do ícone, 09/12).
//      A conversa aparece também em Em Atendimento: as duas perguntas são as dos
//      ícones, e uma conversa não lida continua em atendimento;
//    - Falha: as conversas da conta da falha que o Painel já lê
//      (`conversasComFalha`), sem pergunta nova;
//    - Arquivadas: a pasta (arquivada verdadeira), a mais recente primeiro.
//  No alto, a faixa das etapas: cada uma com o número e a parte do total; o
//  clique leva à coluna. As colunas têm largura fixa e rolam de lado.
//
//  O que segue é a história do quadro de três colunas (02/12).
// ============================================================
// ============================================================
//  O QUADRO DAS TRÊS ABAS — o funil estilo Kanban (02/12)
//
//  Pedido do Rodrigo, com a foto das abas: "Hoje temos 'Novos', 'Em
//  Atendimento' e 'Finalizados'. Quero que isso seja o funil também, que um
//  esteja vinculado ao outro para podermos ter um outro tipo de visualização,
//  que é o funil estilo Kanban." E três respostas dele:
//
//  - o funil de etapas antigo SAI (as etapas próprias de cada departamento):
//    o funil passa a ser este quadro, e nada mais;
//  - o quadro é SÓ PARA VER. Mudar uma conversa de coluna é o que muda de aba
//    (responder, Finalizar, Reabrir), na própria conversa: quem decide a aba é
//    o banco (script 028 da ponte), e um arrastar que pedisse a mudança seria
//    uma segunda escrita da regra;
//  - ele mora na tela das conversas, e não numa guia: o ⋮ do alto da lista
//    alterna entre a lista e o quadro, e o quadro ocupa o lugar da conversa.
//
//  AS COLUNAS SÃO AS ABAS, por construção: cada uma pergunta ao banco pela
//  `situacao` dela, do telefone aberto e dos responsáveis escolhidos no alto
//  da lista — a mesma pergunta da lista, sem a arquivada e sem a conversa que
//  nunca teve mensagem. O número de cada coluna é o mesmo das abas (a conta
//  do banco, `zorvin_contar_situacoes`), e não o das linhas que vieram.
//
//  O QUADRO SE RELÊ QUANDO A CONTA DAS ABAS MUDA: ela é pedida de novo sempre
//  que uma conversa muda de aba (o tempo real, ver o Painel), e é o sinal
//  certo, sem um segundo canal. E, por garantia, de minuto em minuto.
// ============================================================
import { useCallback, useEffect, useRef, useState } from "react";
import { List, Hourglass, UserRound, Inbox, Clock, FolderOpen, CircleCheck, TriangleAlert, Archive, ChevronRight } from "lucide-react";
import { supabase } from "./supabase";
import { ETAPAS_DO_QUADRO, CORES_DAS_ETAPAS, ABAS_DA_SITUACAO } from "./abasDaSituacao.js";
import { nomeDoContato } from "./contato.js";
import { diasDesde, corDaEspera, AMBAR_DO_SELO } from "./espera.js";
import { recortarPelosResponsaveis } from "./responsaveisDaLista.js";

/** Quantos cartões cada coluna traz de uma vez. */
export const POR_COLUNA = 40;

const ICONE = { aguardando: Inbox, naolidas: Clock, aberto: FolderOpen, finalizado: CircleCheck, falha: TriangleAlert, arquivadas: Archive };
const EXPLICA = {
  aguardando: "Clientes que a equipe ainda não atendeu",
  naolidas: "Em Atendimento, com mensagem por ler",
  aberto: "Já atendidas, ainda não finalizadas",
  finalizado: "Fechadas pelo Finalizar",
  falha: "A última mensagem que enviamos não saiu",
  arquivadas: "Guardadas na pasta de arquivadas",
};
const VAZIA = {
  aguardando: "Nenhum cliente novo esperando.", naolidas: "Nada por ler.", aberto: "Nenhuma conversa em atendimento.",
  finalizado: "Nenhuma conversa finalizada.", falha: "Nenhuma mensagem deixou de sair.", arquivadas: "Nenhuma conversa arquivada.",
};
/** As etapas que o quadro pergunta ao banco (a falha vem pronta do Painel). */
const PERGUNTADAS = ["aguardando", "naolidas", "aberto", "finalizado", "arquivadas"];
/** As colunas: os lugares. Não lidas e Falha são avisos (ver o alto). */
const LUGARES = ["aguardando", "aberto", "finalizado", "arquivadas"];
const AVISOS = ["naolidas", "falha"];

/** A ordem de cada coluna. Em Novas, quem espera há mais tempo primeiro: é a
 *  fila de quem ninguém atendeu. Nas outras, a mais recente primeiro, como a
 *  lista. O id desempata (a paginação por posição pularia ou repetiria). */
function ordenar(q, k) {
  if (k === "aguardando") {
    return q.order("esperando_desde", { ascending: true, nullsFirst: false })
      .order("ultima_atividade", { ascending: false }).order("id");
  }
  return q.order("ultima_atividade", { ascending: false }).order("id");
}

/** Só a conversa que teve mensagem, como a lista: a lista de mensagens que
 *  VEIO e está vazia esconde; sem o campo, mostra. */
const temMensagem = (c) => !Array.isArray(c.mensagens) || c.mensagens.length > 0;

/** "a conversa", "as 3 conversas" ou "as conversas" (sem o número). */
const quantas = (n) => n === 1 ? "a conversa" : n != null ? `as ${n} conversas` : "as conversas";

/** O número curto da faixa (1,2k). */
const curto = (n) => n >= 10000 ? `${Math.round(n / 1000)}k`
  : n >= 1000 ? `${(Math.floor(n / 100) / 10).toFixed(1).replace(".", ",")}k` : String(n);

export default function KanbanDaSituacao({
  C, estreito, advogadoId, nomeDoTelefone, responsaveis, contagem, selectDaConversa,
  comArquivada, Avatar, horaDe, nomeDaPessoa, meuId, conversaAberta, aoAbrir, aoVoltarALista,
  escuro = false, comFalha = null, totalArquivadas = null, fraseDosResponsaveis = "",
}) {
  // { [etapa]: { linhas, carregando, erro, acabou } }
  const [colunas, setColunas] = useState({});
  // O aviso destacado na faixa ("naolidas" | "falha" | null).
  const [destaque, setDestaque] = useState(null);
  const geracaoRef = useRef(0);
  const colunasRef = useRef(null);
  const COR = CORES_DAS_ETAPAS[escuro ? "escuro" : "claro"];

  const lerColuna = useCallback(async (k, desde, geracao) => {
    let q = supabase.from("conversas").select(selectDaConversa).eq("advogado_id", advogadoId);
    if (k === "arquivadas") q = q.eq("arquivada", true);
    else {
      q = q.eq("situacao", k === "naolidas" ? "aberto" : k);
      if (k === "naolidas") q = q.gt("nao_lidas", 0);
      if (comArquivada) q = q.eq("arquivada", false);
    }
    q = recortarPelosResponsaveis(q, responsaveis);
    const { data, error } = await ordenar(q, k)
      .range(desde, desde + POR_COLUNA - 1)
      .limit(1, { referencedTable: "mensagens" });
    if (geracao !== geracaoRef.current) return;
    setColunas((cs) => {
      const antes = cs[k] || { linhas: [] };
      if (error) {
        console.error("Zorvin — quadro:", error);
        return { ...cs, [k]: { ...antes, carregando: false,
          erro: `Não consegui carregar esta coluna${error.code ? ` (erro ${error.code})` : ""}.` } };
      }
      const vieram = (data || []).filter(temMensagem);
      const juntas = desde === 0 ? vieram : [...antes.linhas, ...vieram.filter((c) => !antes.linhas.some((a) => a.id === c.id))];
      return { ...cs, [k]: { linhas: juntas, carregando: false, erro: "", acabou: (data || []).length < POR_COLUNA,
                              proxima: desde + (data || []).length } };
    });
  }, [advogadoId, responsaveis, selectDaConversa, comArquivada]);

  const relerTudo = useCallback((silencioso) => {
    if (!advogadoId) return;
    const geracao = ++geracaoRef.current;
    setColunas((cs) => {
      const novas = {};
      for (const k of PERGUNTADAS) {
        novas[k] = silencioso && cs[k] ? { ...cs[k], carregando: false } : { linhas: [], carregando: true, erro: "" };
      }
      return novas;
    });
    for (const k of PERGUNTADAS) {
      if (k === "arquivadas" && !comArquivada) continue;
      lerColuna(k, 0, geracao);
    }
  }, [advogadoId, lerColuna, comArquivada]);

  // Trocar de telefone ou de responsáveis: do zero, dizendo que está lendo.
  useEffect(() => { relerTudo(false); }, [relerTudo]);

  // A CONTA DAS ABAS MUDOU: uma conversa mudou de aba, ou foi lida, ou foi
  // arquivada. Relê sem apagar o que está na tela.
  const assinaturaDaConta = contagem
    ? [...ABAS_DA_SITUACAO.map(([k]) => contagem[k]), contagem.nao_lidas ? contagem.nao_lidas.aberto : "", totalArquivadas].join("|") : "";
  const primeiraConta = useRef(true);
  useEffect(() => {
    if (!assinaturaDaConta) return;
    if (primeiraConta.current) { primeiraConta.current = false; return; }
    relerTudo(true);
  }, [assinaturaDaConta]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") relerTudo(true); }, 60000);
    return () => clearInterval(t);
  }, [relerTudo]);

  // O número de cada etapa: o do banco (a conta das abas e das arquivadas) e,
  // na falha, o da conta da falha. Sem a conta, nenhum número.
  const numero = (k) => {
    if (k === "falha") return comFalha ? comFalha.length : null;
    if (k === "arquivadas") return totalArquivadas;
    if (k === "naolidas") return contagem && contagem.nao_lidas && Number.isFinite(Number(contagem.nao_lidas.aberto)) ? Number(contagem.nao_lidas.aberto) : null;
    return contagem && Number.isFinite(Number(contagem[k])) ? Number(contagem[k]) : null;
  };
  const etapas = ETAPAS_DO_QUADRO.filter(([k]) => k !== "arquivadas" || comArquivada);
  const lugares = etapas.filter(([k]) => LUGARES.includes(k));
  const idsDaFalha = new Set((comFalha || []).map((c) => String(c.id)));
  const temFalha = (c) => idsDaFalha.has(String(c.id));
  const naoLida = (c) => c.situacao === "aberto" && !c.arquivada && Number(c.nao_lidas) > 0;
  const casaComODestaque = (c) => destaque === "falha" ? temFalha(c) : destaque === "naolidas" ? naoLida(c) : true;
  // Cada coluna: as com falha no alto; em Em Atendimento, depois delas, as
  // com mensagem por ler (lidas à parte, e por isso no alto mesmo fora da
  // primeira página); depois o resto, na ordem do banco. Sem repetir.
  const linhasDe = (k) => {
    const col = colunas[k] || { linhas: [], carregando: true };
    if (k === "arquivadas") return col;
    const daFalha = (comFalha || []).filter((c) => c.situacao === k && !c.arquivada);
    const porLer = k === "aberto" ? (colunas.naolidas ? colunas.naolidas.linhas : []) : [];
    const vistos = new Set();
    const linhas = [];
    for (const c of [...daFalha, ...porLer, ...(k === "aberto" ? col.linhas.filter(naoLida) : []), ...col.linhas]) {
      const id = String(c.id);
      if (vistos.has(id)) continue;
      vistos.add(id); linhas.push(c);
    }
    return { ...col, linhas };
  };
  const totalDosLugares = LUGARES.reduce((t, k) => t + (numero(k) || 0), 0);
  const nDoDestaque = destaque ? numero(destaque) : null;

  const alternarDestaque = (k) => {
    const novo = destaque === k ? null : k;
    setDestaque(novo);
    if (!novo) return;
    // Leva à primeira coluna que tem uma conversa destacada.
    setTimeout(() => {
      const el = colunasRef.current && colunasRef.current.querySelector("[data-destacado='sim']");
      const coluna = el && el.closest("[data-coluna-do-quadro]");
      if (coluna && coluna.scrollIntoView) coluna.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    }, 50);
  };

  const irParaAColuna = (k) => {
    const el = colunasRef.current && colunasRef.current.querySelector(`[data-coluna-do-quadro="${k}"]`);
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  };

  const LARGURA = estreito ? "86%" : 288;

  return (
    <div data-quadro-kanban style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: estreito ? "10px 12px" : "12px 20px",
                    background: C.headerBar, borderBottom: `1px solid ${C.divider}`, minHeight: 40 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: estreito ? 16 : 19, fontWeight: 700, color: C.textPrimary, letterSpacing: "-.01em" }}>Funil</div>
          <div data-subtitulo-do-funil style={{ fontSize: 12.5, color: C.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {nomeDoTelefone ? `As conversas de ${nomeDoTelefone}, cada uma na sua etapa` : "As conversas, cada uma na sua etapa"}
            {fraseDosResponsaveis ? ` · só as conversas ${fraseDosResponsaveis}` : ""}
          </div>
        </div>
        <button type="button" data-voltar-a-lista onClick={aoVoltarALista} title="Voltar a ver as conversas em lista"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.divider}`, background: C.panel,
                         color: C.textPrimary, borderRadius: 18, padding: "7px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
          <List size={16} /> {estreito ? "Lista" : "Ver em lista"}
        </button>
      </div>

      {/* A FAIXA DAS ETAPAS: o resumo do funil, e o atalho para cada coluna.
          A barra fina embaixo é a parte de cada lugar no total. */}
      <div data-faixa-das-etapas style={{ background: C.panel, borderBottom: `1px solid ${C.divider}`,
                                          padding: estreito ? "10px 12px 12px" : "12px 20px 14px" }}>
        <div style={{ display: "grid", gridTemplateColumns: estreito ? "repeat(3, minmax(0, 1fr))" : `repeat(${etapas.length}, minmax(0, 1fr))`,
                      gap: estreito ? 6 : 8 }}>
          {etapas.map(([k, rotulo]) => {
            const Icone = ICONE[k];
            const n = numero(k);
            const alerta = (k === "falha" || k === "aguardando") && n > 0;
            const aviso = AVISOS.includes(k);
            const ativo = destaque === k;
            return (
              <button key={k} type="button" data-etapa-da-faixa={k} data-aviso-da-faixa={aviso ? "sim" : undefined}
                      aria-pressed={aviso ? ativo : undefined}
                      onClick={() => (aviso ? alternarDestaque(k) : irParaAColuna(k))}
                      title={aviso
                        ? `${rotulo}${n != null ? `: ${n}` : ""} — ${EXPLICA[k]}. ${ativo ? "Clique para ver todas" : "Clique para destacar no quadro"}`
                        : `${rotulo}${n != null ? `: ${n}` : ""} — ${EXPLICA[k]}`}
                      style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, textAlign: "left", cursor: "pointer",
                               padding: estreito ? "7px 8px" : "8px 10px", borderRadius: 12, font: "inherit", color: C.textPrimary,
                               border: ativo ? `2px solid ${COR[k]}` : `1px ${aviso ? "dashed" : "solid"} ${alerta || aviso ? `${COR[k]}66` : C.divider}`,
                               margin: ativo ? 0 : 1, boxSizing: "border-box",
                               background: ativo ? `${COR[k]}${escuro ? "2e" : "1a"}` : `${COR[k]}${escuro ? "12" : "0a"}` }}>
                <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: "50%", flexShrink: 0, display: "flex",
                                                  alignItems: "center", justifyContent: "center", background: `${COR[k]}${escuro ? "33" : "1f"}`, color: COR[k] }}>
                  <Icone size={14} strokeWidth={2} />
                </span>
                <span style={{ minWidth: 0, display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
                  <span data-numero-da-etapa={n == null ? "" : n}
                        style={{ fontSize: estreito ? 15 : 17, fontWeight: 700, letterSpacing: "-.02em",
                                 color: alerta ? (k === "falha" ? C.erroTexto : C.ambarTexto) : C.textPrimary }}>
                    {n == null ? "—" : curto(n)}
                  </span>
                  <span style={{ fontSize: 11.5, color: C.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{rotulo}</span>
                </span>
              </button>
            );
          })}
        </div>
        {totalDosLugares > 0 && (
          <div data-barra-das-etapas aria-hidden="true"
               style={{ display: "flex", gap: 2, height: 6, marginTop: 10, borderRadius: 3, overflow: "hidden", background: C.divider }}>
            {LUGARES.filter((k) => k !== "arquivadas" || comArquivada).map((k) => {
              const n = numero(k) || 0;
              return n > 0 ? <span key={k} data-parte-da-etapa={k} style={{ flex: `${n} 1 0`, minWidth: 3, background: COR[k] }} /> : null;
            })}
          </div>
        )}
        {destaque && (
          <div data-destaque-ativo={destaque} role="status"
               style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10, fontSize: 12.5, color: C.textSecondary, flexWrap: "wrap" }}>
            <span style={{ minWidth: 0 }}>
              {destaque === "falha"
                ? `Destacando ${quantas(nDoDestaque)} cuja mensagem não saiu, cada uma na sua etapa.`
                : `Destacando ${quantas(nDoDestaque)} em atendimento com mensagem por ler.`}
            </span>
            <button type="button" data-limpar-destaque onClick={() => setDestaque(null)}
                    style={{ border: "none", background: "transparent", color: C.verdeTexto, fontWeight: 600, fontSize: 12.5, cursor: "pointer", padding: 0 }}>
              Ver todas
            </button>
          </div>
        )}
      </div>

      {/* AS COLUNAS: largura fixa, rolam de lado (no celular, uma por tela,
          com a ponta da seguinte à vista). Cada coluna rola por dentro. */}
      <div ref={colunasRef} data-colunas-do-quadro
           style={{ flex: 1, minHeight: 0, display: "flex", gap: estreito ? 10 : 14, padding: estreito ? "12px" : "16px 20px",
                    overflowX: "auto", overflowY: "hidden", scrollSnapType: "x proximity", scrollPaddingInline: estreito ? 12 : 20 }}>
        {lugares.map(([k, rotulo]) => {
          const col = linhasDe(k);
          const n = numero(k);
          const Icone = ICONE[k];
          return (
            <section key={k} data-coluna-do-quadro={k} aria-label={rotulo}
                     style={{ flex: `0 0 ${typeof LARGURA === "number" ? `${LARGURA}px` : LARGURA}`, minWidth: 0, scrollSnapAlign: "start",
                              display: "flex", flexDirection: "column", minHeight: 0, position: "relative",
                              background: `linear-gradient(180deg, ${COR[k]}${escuro ? "14" : "0d"} 0%, ${C.headerBar} 120px)`,
                              borderRadius: 14, border: `1px solid ${C.divider}`, overflow: "hidden",
                              boxShadow: escuro ? "none" : "0 1px 2px rgba(11,20,26,.05)" }}>
              <header style={{ display: "flex", alignItems: "center", gap: 9, padding: "12px 14px 10px", position: "relative" }}>
                <span aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 0, height: 3, background: COR[k] }} />
                <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: "50%", flexShrink: 0, display: "flex",
                                                  alignItems: "center", justifyContent: "center", background: `${COR[k]}${escuro ? "33" : "1f"}`, color: COR[k] }}>
                  <Icone size={13} strokeWidth={2} />
                </span>
                <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
                  <span data-titulo-da-coluna style={{ fontSize: 14, fontWeight: 700, color: C.textPrimary }}>{rotulo}</span>
                  <span style={{ fontSize: 11.5, color: C.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{EXPLICA[k]}</span>
                </span>
                {n != null && (
                  <span data-numero-da-coluna={n}
                        style={{ minWidth: 22, height: 22, padding: "0 7px", boxSizing: "border-box", borderRadius: 11, flexShrink: 0,
                                 fontSize: 11.5, fontWeight: 700, lineHeight: "22px", textAlign: "center",
                                 background: k === "aguardando" && n > 0 ? AMBAR_DO_SELO : k === "falha" && n > 0 ? C.erroTexto : C.panel,
                                 color: (k === "aguardando" || k === "falha") && n > 0 ? "#fff" : C.textSecondary,
                                 border: `1px solid ${C.divider}` }}>{curto(n)}</span>
                )}
              </header>
              <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "2px 10px 12px",
                            display: "flex", flexDirection: "column", gap: 8 }}>
                {col.carregando && [0, 1, 2].map((i) => (
                  <div key={i} data-cartao-carregando aria-hidden="true"
                       style={{ height: 74, flexShrink: 0, borderRadius: 12, background: C.panel, border: `1px solid ${C.divider}`, opacity: 0.6 - i * 0.15 }} />
                ))}
                {col.carregando && <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Carregando…</span>}
                {!col.carregando && col.erro && (
                  <div data-coluna-falhou style={{ fontSize: 13, color: C.erroTexto, padding: "8px 4px" }}>{col.erro}</div>
                )}
                {!col.carregando && !col.erro && col.linhas.length === 0 && (
                  <div data-coluna-vazia style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center",
                                                 fontSize: 13, color: C.textSecondary, padding: "28px 12px", lineHeight: 1.45 }}>
                    <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: "50%", display: "flex", alignItems: "center",
                                                      justifyContent: "center", background: `${COR[k]}${escuro ? "1f" : "14"}`, color: COR[k] }}>
                      <Icone size={18} strokeWidth={1.75} />
                    </span>
                    {VAZIA[k]}
                  </div>
                )}
                {col.linhas.map((c) => {
                  const nome = nomeDoContato(c.contato);
                  const bruto = c.ultima_mensagem || "";
                  const previa = bruto === "[anexo]" ? "📎 Anexo" : bruto;
                  const dias = c.esperando_desde ? diasDesde(c.esperando_desde) : 0;
                  const dono = c.responsavel_id ? (String(c.responsavel_id) === String(meuId) ? "Você" : nomeDaPessoa(c.responsavel_id)) : null;
                  const aberta = conversaAberta === c.id;
                  const falhou = temFalha(c);
                  const destacado = destaque ? casaComODestaque(c) : null;
                  return (
                    <button key={c.id} type="button" data-cartao-do-quadro={c.id} data-conversa-nome={nome}
                            data-destacado={destacado == null ? undefined : destacado ? "sim" : "nao"}
                            onClick={() => aoAbrir(c)} title={`Abrir a conversa com ${nome}`} className="cartao-do-quadro"
                            style={{ display: "flex", flexDirection: "column", gap: 6, textAlign: "left", width: "100%", flexShrink: 0,
                                     boxSizing: "border-box", padding: "10px 12px", borderRadius: 12, cursor: "pointer", position: "relative",
                                     border: `1px solid ${aberta ? COR[k] : destacado ? COR[destaque] : C.divider}`,
                                     background: aberta ? C.listActive : C.panel,
                                     opacity: destacado === false ? 0.3 : k === "arquivadas" ? 0.85 : 1,
                                     transition: "opacity .15s",
                                     boxShadow: destacado ? `0 0 0 1px ${COR[destaque]}` : escuro ? "none" : "0 1px 2px rgba(11,20,26,.06)",
                                     color: C.textPrimary, font: "inherit" }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        <Avatar nome={nome} size={32} foto={c.contato?.foto_url} />
                        <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, overflow: "hidden",
                                       textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nome}</span>
                        <span style={{ fontSize: 11, color: c.nao_lidas ? C.horaNaoLida : C.textSecondary, flexShrink: 0 }}>{horaDe(c.ultima_atividade)}</span>
                      </span>
                      {previa && (
                        <span style={{ fontSize: 13, color: C.textSecondary, overflow: "hidden", display: "-webkit-box",
                                       WebkitLineClamp: 2, WebkitBoxOrient: "vertical", lineHeight: 1.35, wordBreak: "break-word" }}>{previa}</span>
                      )}
                      {falhou && (
                        <span aria-hidden="true" style={{ position: "absolute", left: -1, top: 10, bottom: 10, width: 3, borderRadius: 2, background: C.erroTexto }} />
                      )}
                      {(falhou || dias >= 1 || dono || c.nao_lidas > 0) && (
                        <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 11.5 }}>
                          {falhou && (
                            <span data-falha-no-cartao style={{ display: "inline-flex", alignItems: "center", gap: 3, color: C.erroTexto, fontWeight: 600 }}>
                              <TriangleAlert size={12} /> mensagem não saiu
                            </span>
                          )}
                          {dias >= 1 && k !== "arquivadas" && (
                            <span data-espera-no-cartao={dias} style={{ display: "inline-flex", alignItems: "center", gap: 3, color: corDaEspera(dias, C), fontWeight: 600 }}>
                              <Hourglass size={12} /> esperando há {dias} {dias === 1 ? "dia" : "dias"}
                            </span>
                          )}
                          {dono && (
                            <span data-dono-no-cartao style={{ display: "inline-flex", alignItems: "center", gap: 3, color: C.textSecondary, minWidth: 0 }}>
                              <UserRound size={12} /> <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{dono}</span>
                            </span>
                          )}
                          {c.nao_lidas > 0 && (
                            <span data-nao-lidas-no-cartao={c.nao_lidas}
                                  style={{ marginLeft: "auto", minWidth: 18, height: 18, padding: "0 5px", boxSizing: "border-box", borderRadius: 9,
                                           background: C.botao, color: "#fff", fontSize: 11, fontWeight: 700, lineHeight: "18px", textAlign: "center" }}>{c.nao_lidas}</span>
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
                {!col.carregando && !col.erro && !col.acabou && col.linhas.length > 0 && (
                  <button type="button" data-carregar-mais-do-quadro={k}
                          onClick={() => lerColuna(k, col.proxima || col.linhas.length, geracaoRef.current)}
                          style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4, border: `1px dashed ${C.divider}`,
                                   background: "transparent", color: C.verdeTexto, fontSize: 13, fontWeight: 600, borderRadius: 10,
                                   padding: "8px", cursor: "pointer", flexShrink: 0 }}>Carregar mais <ChevronRight size={14} /></button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
