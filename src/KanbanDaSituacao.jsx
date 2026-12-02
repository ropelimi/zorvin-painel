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
import { List, Hourglass, UserRound } from "lucide-react";
import { supabase } from "./supabase";
import { ABAS_DA_SITUACAO } from "./abasDaSituacao.js";
import { nomeDoContato } from "./contato.js";
import { diasDesde, corDaEspera, AMBAR_DO_SELO } from "./espera.js";
import { recortarPelosResponsaveis } from "./responsaveisDaLista.js";

/** Quantos cartões cada coluna traz de uma vez. */
export const POR_COLUNA = 40;

/** A ordem de cada coluna. Em Novos, quem espera há mais tempo primeiro: é a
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

export default function KanbanDaSituacao({
  C, estreito, advogadoId, nomeDoTelefone, responsaveis, contagem, selectDaConversa,
  comArquivada, Avatar, horaDe, nomeDaPessoa, meuId, conversaAberta, aoAbrir, aoVoltarALista,
}) {
  // { [situacao]: { linhas, carregando, erro, acabou } }
  const [colunas, setColunas] = useState({});
  const geracaoRef = useRef(0);

  const lerColuna = useCallback(async (k, desde, geracao) => {
    let q = supabase.from("conversas").select(selectDaConversa)
      .eq("advogado_id", advogadoId).eq("situacao", k);
    if (comArquivada) q = q.eq("arquivada", false);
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
      for (const [k] of ABAS_DA_SITUACAO) {
        novas[k] = silencioso && cs[k] ? { ...cs[k], carregando: false } : { linhas: [], carregando: true, erro: "" };
      }
      return novas;
    });
    for (const [k] of ABAS_DA_SITUACAO) lerColuna(k, 0, geracao);
  }, [advogadoId, lerColuna]);

  // Trocar de telefone ou de responsáveis: do zero, dizendo que está lendo.
  useEffect(() => { relerTudo(false); }, [relerTudo]);

  // A CONTA DAS ABAS MUDOU: uma conversa mudou de aba. Relê sem apagar o que
  // está na tela (o quadro não pisca a cada mensagem).
  const assinaturaDaConta = contagem ? ABAS_DA_SITUACAO.map(([k]) => contagem[k]).join("|") : "";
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

  const corDaColuna = { aguardando: "#d97706", aberto: C.green, finalizado: C.textSecondary };

  return (
    <div data-quadro-kanban style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: estreito ? "10px 12px" : "12px 20px",
                    background: C.headerBar, borderBottom: `1px solid ${C.divider}`, minHeight: 40 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 600, color: C.textPrimary }}>Funil</div>
          <div style={{ fontSize: 12.5, color: C.textSecondary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {nomeDoTelefone ? `As conversas de ${nomeDoTelefone}, pelas abas da lista` : "As conversas, pelas abas da lista"}
          </div>
        </div>
        <button type="button" data-voltar-a-lista onClick={aoVoltarALista} title="Voltar a ver as conversas em lista"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${C.divider}`, background: C.panel,
                         color: C.textPrimary, borderRadius: 18, padding: "7px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
          <List size={16} /> Lista
        </button>
      </div>
      {/* AS COLUNAS ROLAM DE LADO NO CELULAR, uma por tela (com a ponta da
          seguinte à vista, para se ver que há mais), e dividem a largura no
          computador. Cada coluna rola por dentro. */}
      <div data-colunas-do-quadro
           style={{ flex: 1, minHeight: 0, display: "flex", gap: estreito ? 10 : 14, padding: estreito ? "12px" : "16px 20px",
                    overflowX: "auto", overflowY: "hidden", scrollSnapType: estreito ? "x mandatory" : undefined }}>
        {ABAS_DA_SITUACAO.map(([k, rotulo]) => {
          const col = colunas[k] || { linhas: [], carregando: true };
          const n = contagem && Number.isFinite(Number(contagem[k])) ? Number(contagem[k]) : null;
          return (
            <section key={k} data-coluna-do-quadro={k} aria-label={rotulo}
                     style={{ flex: estreito ? "0 0 86%" : "1 1 0", minWidth: estreito ? 0 : 240, scrollSnapAlign: "start",
                              display: "flex", flexDirection: "column", minHeight: 0, background: C.headerBar,
                              borderRadius: 12, border: `1px solid ${C.divider}`, overflow: "hidden" }}>
              <header style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px 10px",
                               borderTop: `3px solid ${corDaColuna[k]}` }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: C.textPrimary, flex: 1 }}>{rotulo}</span>
                {n != null && (
                  <span data-numero-da-coluna={n}
                        style={{ minWidth: 20, height: 20, padding: "0 6px", boxSizing: "border-box", borderRadius: 10,
                                 fontSize: 11.5, fontWeight: 700, lineHeight: "20px", textAlign: "center",
                                 background: k === "aguardando" && n > 0 ? AMBAR_DO_SELO : C.panel,
                                 color: k === "aguardando" && n > 0 ? "#fff" : C.textSecondary }}>{n}</span>
                )}
              </header>
              <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 10px 10px",
                            display: "flex", flexDirection: "column", gap: 8 }}>
                {col.carregando && <div style={{ fontSize: 13, color: C.textSecondary, padding: "8px 4px" }}>Carregando…</div>}
                {!col.carregando && col.erro && (
                  <div data-coluna-falhou style={{ fontSize: 13, color: C.erroTexto, padding: "8px 4px" }}>{col.erro}</div>
                )}
                {!col.carregando && !col.erro && col.linhas.length === 0 && (
                  <div data-coluna-vazia style={{ fontSize: 13, color: C.textSecondary, padding: "8px 4px", lineHeight: 1.5 }}>
                    {k === "aguardando" ? "Nenhum cliente novo." : k === "aberto" ? "Nenhuma conversa em atendimento." : "Nenhuma conversa finalizada."}
                  </div>
                )}
                {col.linhas.map((c) => {
                  const nome = nomeDoContato(c.contato);
                  const bruto = c.ultima_mensagem || "";
                  const previa = bruto === "[anexo]" ? "📎 Anexo" : bruto;
                  const dias = c.esperando_desde ? diasDesde(c.esperando_desde) : 0;
                  const dono = c.responsavel_id ? (String(c.responsavel_id) === String(meuId) ? "Você" : nomeDaPessoa(c.responsavel_id)) : null;
                  const aberta = conversaAberta === c.id;
                  return (
                    <button key={c.id} type="button" data-cartao-do-quadro={c.id} data-conversa-nome={nome}
                            onClick={() => aoAbrir(c)} title={`Abrir a conversa com ${nome}`}
                            style={{ display: "flex", flexDirection: "column", gap: 6, textAlign: "left", width: "100%", flexShrink: 0,
                                     boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, cursor: "pointer",
                                     border: `1px solid ${aberta ? C.green : C.divider}`,
                                     background: aberta ? C.listActive : C.panel,
                                     boxShadow: "0 1px 1.5px rgba(11,20,26,.08)", color: C.textPrimary, font: "inherit" }}>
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
                      {(dias >= 1 || dono || c.nao_lidas > 0) && (
                        <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 11.5 }}>
                          {dias >= 1 && (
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
                          style={{ border: "none", background: "transparent", color: C.verdeTexto, fontSize: 13, fontWeight: 600,
                                   padding: "8px", cursor: "pointer" }}>Carregar mais</button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
