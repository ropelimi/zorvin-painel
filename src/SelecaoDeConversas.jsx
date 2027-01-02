import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, CheckCheck, CircleCheck, Loader2, X } from "lucide-react";
import { comOCodigo } from "./gravar.js";
import { perguntarSeTemVantoro, lidaNoWhatsappLigada } from "./temVantoro.js";
import { marcarNoWhatsapp } from "./lidaNoWhatsapp.js";
import { useMotivoParaEsperar } from "./atualizacao.js";
import { MAXIMO_DE_UMA_VEZ, FALHAS_QUE_PARAM, PAUSA_ENTRE_AVISOS_MS, esperar, finalizarNoBanco, marcarLidasNoBanco } from "./lidasEmMassa.js";

// ============================================================
//  SELECIONAR VÁRIAS CONVERSAS (02/01) — o gesto e as duas faixas
//
//  Entra-se pelo ⋮ do topo, pelo ⌄ da conversa ou, no toque, segurando o dedo
//  nela, como no WhatsApp. Com a seleção aberta, tocar numa conversa marca ou
//  desmarca, e nada abre.
//
//  A SELEÇÃO É SÓ DO QUE ESTÁ NA LISTA. O que se guarda são os ids, e quem
//  conta é a lista de agora: a conversa que saiu dela (o colega finalizou, ou
//  leu) sai da conta junto, e ninguém marca o que não está vendo. Trocar de
//  telefone, de aba ou de filtro fecha a seleção (o Painel chama `fechar`).
// ============================================================

const SEGURAR_MS = 450;
const FOLGA_DO_DEDO = 10;

export function useSelecaoDeConversas({ mostrarAviso, aoMarcar, aoTerminar, nomeDe, finalizacao }) {
  const [ids, setIds] = useState(null);          // `null`: fora da seleção
  const [marcando, setMarcando] = useState(false);
  // FINALIZAR: as conversas como estavam no clique (a hora da última mensagem é
  // o que diz se o cliente escreveu depois), e o passo: `janela` (a dos
  // assuntos), `confirmar` (onde não se pede assunto) ou o andamento.
  const [finalizar, setFinalizar] = useState(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState(null);      // o andamento no WhatsApp
  const ocupado = useRef(false);

  const fechar = useCallback(() => { if (ocupado.current) return; setFinalizar(null); setIds(null); setErro(""); }, []);
  const abrir = (c) => { if (ocupado.current) return; setErro(""); setFinalizar(null); setIds(new Set(c ? [String(c.id)] : [])); };
  const alternar = (c) => {
    if (ocupado.current || !ids) return;
    const id = String(c.id);
    if (!ids.has(id) && ids.size >= MAXIMO_DE_UMA_VEZ) {
      mostrarAviso(`Dá para marcar até ${MAXIMO_DE_UMA_VEZ} conversas de uma vez.`);
      return;
    }
    const novo = new Set(ids);
    if (!novo.delete(id)) novo.add(id);
    setErro(""); setFinalizar(null);
    setIds(novo);
  };
  const trocar = (lista) => { if (!ocupado.current) { setErro(""); setFinalizar(null); setIds(new Set(lista.map((c) => String(c.id)))); } };

  // ------------------------------------------------------------
  //  O WHATSAPP, UMA DE CADA VEZ, depois do banco. A seleção seguinte entra no
  //  fim da mesma fila: duas filas juntas dobrariam o ritmo no mesmo telefone.
  // ------------------------------------------------------------
  const fila = useRef([]);
  const rodando = useRef(false);
  const falharamAqui = useRef([]);   // ficam à vista até tentar de novo ou fechar
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);

  const avisarWhatsapp = async (itens) => {
    if (!itens.length) return;
    await perguntarSeTemVantoro();
    if (lidaNoWhatsappLigada() === false || !vivo.current) return;
    fila.current.push(...itens);
    setAviso((a) => (rodando.current && a ? { ...a, total: a.total + itens.length }
      : { feitas: 0, total: itens.length }));
    if (rodando.current) return;
    rodando.current = true;
    const falhas = falharamAqui.current, seguidas = {};
    while (fila.current.length && vivo.current) {
      const c = fila.current.shift();
      const fone = String(c.advogado_id);
      if ((seguidas[fone] || 0) >= FALHAS_QUE_PARAM) falhas.push(c);
      else {
        const falhou = await marcarNoWhatsapp(c.id, true);
        seguidas[fone] = falhou ? (seguidas[fone] || 0) + 1 : 0;
        if (falhou) falhas.push(c);
        if (fila.current.length) await esperar(PAUSA_ENTRE_AVISOS_MS);
      }
      if (vivo.current) setAviso((a) => a && { ...a, feitas: a.feitas + 1 });
    }
    rodando.current = false;
    if (vivo.current) setAviso(falhas.length ? { falhas: [...falhas] } : null);
  };

  const marcar = async (escolhidas) => {
    const porLer = escolhidas.filter((c) => (c.nao_lidas || 0) > 0);
    if (ocupado.current || !porLer.length) return;
    ocupado.current = true;
    setMarcando(true); setErro("");
    let r;
    try {
      r = await marcarLidasNoBanco(porLer.map((c) => c.id), aoMarcar);
    } finally {
      ocupado.current = false;
      if (vivo.current) setMarcando(false);
    }
    if (!vivo.current) return;
    aoTerminar();
    const ficou = new Set(r.falharam);
    const n = porLer.length - ficou.size;
    if (ficou.size) {
      // AS QUE NÃO FORAM CONTINUAM SELECIONADAS, com o nome escrito: é só
      // apertar de novo.
      const nomes = porLer.filter((c) => ficou.has(String(c.id))).map(nomeDe).join(", ");
      const frase = `${ficou.size === 1 ? "Não consegui marcar esta" : `Não consegui marcar estas ${ficou.size}`}: ${nomes}.`;
      setErro(r.erro ? comOCodigo(frase, r.erro, "marcar várias como lidas") : frase);
      setIds(ficou);
    } else setIds(null);
    if (n) mostrarAviso(n === 1 ? "1 conversa marcada como lida." : `${n} conversas marcadas como lidas.`);
    const foram = new Set(r.marcadas);
    avisarWhatsapp(porLer.filter((c) => foram.has(String(c.id)))
      .map((c) => ({ id: c.id, advogado_id: c.advogado_id, nome: nomeDe(c) })));
  };

  const pedirParaFinalizar = (escolhidas) => {
    const convs = escolhidas.filter(podeFinalizar);
    if (ocupado.current || !convs.length) return;
    setErro("");
    if (finalizacao.pedeAssunto) finalizacao.aoAbrirAJanela();
    setFinalizar({ convs, passo: finalizacao.pedeAssunto ? "janela" : "confirmar" });
  };
  const confirmarFinalizar = async (assuntos = [null], descricao = "") => {
    if (ocupado.current || !finalizar) return;
    const { convs } = finalizar;
    ocupado.current = true;
    setErro("");
    setFinalizar({ convs, passo: "andando", feitas: 0, daJanela: finalizar.passo === "janela" });
    let r;
    try {
      r = await finalizarNoBanco(convs, (c) => finalizacao.linhas(c, assuntos, descricao), (linhas, feitas) => {
        finalizacao.aoFinalizar(linhas);
        if (vivo.current) setFinalizar((f) => f && { ...f, feitas });
      });
    } finally {
      ocupado.current = false;
      if (vivo.current) setFinalizar(null);
    }
    if (!vivo.current) return;
    finalizacao.aoTerminar(convs);
    const nomes = (ids) => { const s = new Set(ids.map(String)); return convs.filter((c) => s.has(String(c.id))).map(nomeDe).join(", "); };
    const frases = [];
    if (r.escreveram.length) frases.push(`Chegou mensagem nova, e não finalizei: ${nomes(r.escreveram)}.`);
    if (r.falharam.length) {
      const f = `Não consegui finalizar: ${nomes(r.falharam)}.`;
      frases.push(r.erro ? comOCodigo(f, r.erro, "finalizar várias") : f);
    }
    setErro(frases.join(" "));
    setIds(frases.length ? new Set([...r.escreveram, ...r.falharam].map(String)) : null);
    const n = r.finalizadas.length;
    if (n) mostrarAviso(n === 1 ? "1 conversa finalizada." : `${n} conversas finalizadas.`);
  };

  // A RECARGA SOZINHA ESPERA: a fila do WhatsApp mora nesta aba. E fechar a aba
  // no meio dela pergunta antes.
  useMotivoParaEsperar(() => [
    ...(ids && ids.size ? ["a seleção de conversas"] : []),
    ...(rodando.current ? ["a marca de lida que ainda está indo para o WhatsApp"] : []),
  ]);
  useEffect(() => {
    const antes = (e) => { if (rodando.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", antes);
    return () => window.removeEventListener("beforeunload", antes);
  }, []);

  // ------------------------------------------------------------
  //  SEGURAR O DEDO NA CONVERSA. Rolar a lista cancela, e o clique que o
  //  navegador manda ao soltar não pode desmarcar o que o dedo acabou de
  //  marcar. O menu do navegador (`contextmenu`) só é calado no toque: o botão
  //  direito do mouse continua dele.
  // ------------------------------------------------------------
  const dedo = useRef({ relogio: null, x: 0, y: 0, tocando: false, calarAte: 0 });
  const soltar = () => { clearTimeout(dedo.current.relogio); dedo.current.relogio = null; };
  useEffect(() => soltar, []);
  const gestos = (c) => ({
    onTouchStart: (e) => {
      const d = dedo.current;
      soltar();
      d.calarAte = 0; d.tocando = true;
      if (ids || e.touches.length !== 1) return;
      d.x = e.touches[0].clientX; d.y = e.touches[0].clientY;
      d.relogio = setTimeout(() => { d.relogio = null; d.calarAte = Infinity; abrir(c); }, SEGURAR_MS);
    },
    onTouchMove: (e) => {
      const d = dedo.current, t = e.touches[0];
      if (d.relogio && t && Math.hypot(t.clientX - d.x, t.clientY - d.y) > FOLGA_DO_DEDO) soltar();
    },
    onTouchEnd: () => {
      const d = dedo.current;
      soltar(); d.tocando = false;
      if (d.calarAte === Infinity) d.calarAte = Date.now() + 400;
    },
    onTouchCancel: () => { soltar(); dedo.current.tocando = false; dedo.current.calarAte = 0; },
    onContextMenu: (e) => { if (dedo.current.tocando) e.preventDefault(); },
  });
  /** O clique na linha é da seleção? Devolve `true` quando não deve abrir. */
  const pegarOClique = (c) => {
    if (Date.now() < dedo.current.calarAte) { dedo.current.calarAte = 0; return true; }
    if (!ids) return false;
    alternar(c);
    return true;
  };

  return { finalizar, podeFinalizar: finalizacao.pode, pedirParaFinalizar, confirmarFinalizar,
           desistirDeFinalizar: () => { if (!ocupado.current) { setFinalizar(null); setErro(""); } },
           ativa: Boolean(ids), tem: (c) => Boolean(ids && ids.has(String(c.id))), marcando, erro, aviso,
           abrir, fechar, trocar, marcar, gestos, pegarOClique,
           dispensarAviso: () => { falharamAqui.current = []; setAviso(null); },
           tentarDeNovo: () => { const f = falharamAqui.current; falharamAqui.current = []; avisarWhatsapp(f); } };
}

/** Só quem tem a situação do 028 e ainda não está finalizada. */
const podeFinalizar = (c) => Object.prototype.hasOwnProperty.call(c, "situacao") && c.situacao !== "finalizado";

/** A bolinha de marcar, na frente da foto. O clique é o da linha. */
export function BolinhaDaSelecao({ C, marcada }) {
  return (
    <span aria-hidden="true" data-bolinha-da-selecao={marcada ? "sim" : "nao"}
          style={{ width: 20, height: 20, boxSizing: "border-box", borderRadius: "50%", flexShrink: 0, display: "flex",
                   alignItems: "center", justifyContent: "center",
                   border: `1.5px solid ${marcada ? C.green : C.textSecondary}`, background: marcada ? C.green : "transparent" }}>
      {marcada && <Check size={13} strokeWidth={3} color="#fff" />}
    </span>
  );
}

/** No lugar da busca e dos ícones, enquanto se escolhe. */
export function BarraDaSelecao({ C, selecao, conversas, noWhatsapp }) {
  const escolhidas = conversas.filter(selecao.tem);
  const porLer = escolhidas.filter((c) => (c.nao_lidas || 0) > 0).length;
  const naoLidas = conversas.filter((c) => (c.nao_lidas || 0) > 0);
  const todas = naoLidas.slice(0, MAXIMO_DE_UMA_VEZ);
  const jaTodas = todas.length > 0 && escolhidas.length === todas.length && todas.every(selecao.tem);
  const n = escolhidas.length;
  const f = selecao.finalizar;
  const andando = Boolean(f && f.passo === "andando");
  const parado = selecao.marcando || andando;
  const podeMarcar = porLer > 0 && !parado;
  const aFinalizar = selecao.podeFinalizar ? escolhidas.filter(podeFinalizar).length : 0;
  const quantas = (q) => (q === 1 ? "esta conversa" : `${q} conversas`);
  const jaLidas = n - porLer;
  const dica = selecao.erro || (f ? "" : !n ? "Toque nas conversas que você quer escolher."
    : jaLidas ? (porLer ? `${jaLidas} já ${jaLidas === 1 ? "está lida" : "estão lidas"}.` : "As escolhidas já estão lidas.")
    : !noWhatsapp ? "" : selecao.podeFinalizar ? "Ao marcar como lidas, os contatos verão os tiques azuis." : "Os contatos verão os tiques azuis.");
  return (
    <div data-barra-da-selecao style={{ padding: "4px 12px 9px", background: C.panel, borderBottom: `1px solid ${C.divider}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 4, minHeight: 40 }}>
        <button type="button" data-sair-da-selecao aria-label="Sair da seleção" title="Sair da seleção (Esc)"
                onClick={selecao.fechar} disabled={parado}
                style={{ width: 40, height: 40, marginLeft: -10, border: "none", background: "transparent", borderRadius: 8, cursor: "pointer",
                         display: "flex", alignItems: "center", justifyContent: "center", color: C.textPrimary, flexShrink: 0 }}>
          <X size={20} />
        </button>
        <span data-quantas-selecionadas={n} role="status" style={{ flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: 600, color: C.textPrimary, whiteSpace: "nowrap" }}>
          {n === 0 ? "Nenhuma selecionada" : n === 1 ? "1 selecionada" : `${n} selecionadas`}
        </span>
        {todas.length > 0 && (
          <button type="button" data-selecionar-as-nao-lidas onClick={() => selecao.trocar(jaTodas ? [] : todas)} disabled={parado}
                  title={jaTodas ? "Desmarcar todas" : "Selecionar as não lidas desta lista"}
                  style={{ minHeight: 40, border: "none", background: "transparent", cursor: "pointer", padding: "0 4px", flexShrink: 0,
                           fontSize: 13, fontWeight: 600, color: C.verdeTexto, whiteSpace: "nowrap" }}>
            {jaTodas ? "Limpar" : naoLidas.length > todas.length ? `Selecionar ${todas.length} não lidas` : "Todas as não lidas"}
          </button>
        )}
      </div>
      {/* ONDE FINALIZAR NÃO PEDE ASSUNTO não há janela, e a pergunta é aqui: um
          toque a mais numa seleção de cinquenta sairia caro para desfazer. */}
      {f && f.passo === "confirmar" ? (
        <div data-confirmar-finalizar>
          <div style={{ fontSize: 13, lineHeight: 1.4, color: C.textPrimary, marginBottom: 7 }}>Finalizar {quantas(f.convs.length)}, sem mandar mensagem?</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" data-desistir-de-finalizar onClick={selecao.desistirDeFinalizar}
                    style={{ flex: 1, minHeight: 40, border: `1px solid ${C.divider}`, borderRadius: 8, background: "transparent", color: C.textPrimary, fontSize: 13.5, cursor: "pointer" }}>Cancelar</button>
            <button type="button" data-finalizar-de-vez onClick={() => selecao.confirmarFinalizar()}
                    style={{ flex: 1, minHeight: 40, border: "none", borderRadius: 8, background: C.botao, color: "#fff", fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}>Finalizar</button>
          </div>
        </div>
      ) : (
      <div style={{ display: "flex", gap: 8 }}>
      <button type="button" data-marcar-selecionadas disabled={!podeMarcar} onClick={() => selecao.marcar(escolhidas)}
              style={{ flex: "1.45 1 0", minWidth: 0, whiteSpace: "nowrap", padding: "0 4px", minHeight: 40, border: "none", borderRadius: 8, background: C.botao, color: "#fff", fontSize: selecao.podeFinalizar ? 13.5 : 14, fontWeight: 600,
                       cursor: podeMarcar ? "pointer" : "default", opacity: podeMarcar ? 1 : .5,
                       display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
        {selecao.marcando ? "Marcando…" : <>{!selecao.podeFinalizar && <CheckCheck size={17} />} {porLer > 1 ? `Marcar ${porLer} como lidas` : "Marcar como lida"}</>}
      </button>
      {selecao.podeFinalizar && (
        <button type="button" data-finalizar-selecionadas disabled={!aFinalizar || parado} onClick={() => selecao.pedirParaFinalizar(escolhidas)}
                title="Finalizar as selecionadas, sem mandar mensagem"
                style={{ flex: "1 1 0", minWidth: 0, whiteSpace: "nowrap", padding: "0 4px", minHeight: 40, borderRadius: 8, border: `1px solid ${C.verdeTexto}`,
                         background: "transparent", color: C.verdeTexto, fontSize: 13.5, fontWeight: 600, cursor: aFinalizar && !parado ? "pointer" : "default",
                         opacity: (aFinalizar && !parado) || andando ? 1 : .5, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
          {andando ? `${f.feitas} de ${f.convs.length}…` : <><CircleCheck size={16} /> {aFinalizar > 1 ? `Finalizar ${aFinalizar}` : "Finalizar"}</>}
        </button>
      )}
      </div>
      )}
      {dica && (
        <div data-dica-da-selecao {...(selecao.erro ? { role: "alert", "data-erro-da-selecao": "" } : {})}
             style={{ marginTop: 6, fontSize: 12, lineHeight: 1.4, maxHeight: 84, overflowY: "auto", color: selecao.erro ? C.erroTexto : C.textSecondary }}>
          {dica}
        </div>
      )}
    </div>
  );
}

/** O andamento no WhatsApp e, no fim, as que não foram, com o nome. */
export function FaixaDoWhatsapp({ C, selecao }) {
  const a = selecao.aviso;
  if (!a) return null;
  const falhas = a.total ? null : a.falhas;
  return (
    <div data-faixa-do-whatsapp={falhas ? "falhou" : "andando"} role="status"
         style={{ padding: "8px 14px", background: C.listActive, borderBottom: `1px solid ${C.divider}`, fontSize: 12.5, lineHeight: 1.45, color: C.textPrimary }}>
      {!falhas ? (
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <style>{"@keyframes zv-selecao-gira { to { transform: rotate(360deg); } }"}</style>
          <Loader2 size={14} color={C.textSecondary} style={{ flexShrink: 0, animation: "zv-selecao-gira 1s linear infinite" }} /> Marcando no WhatsApp: {a.feitas} de {a.total}
        </span>
      ) : (<>
        <div style={{ display: "flex", gap: 8 }}>
          <AlertCircle size={15} color={C.erroTexto} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ maxHeight: 92, overflowY: "auto", flex: 1, minWidth: 0 }}>
            {falhas.length === 1 ? "Esta ficou lida no Zorvin, mas não no WhatsApp: " : `Estas ${falhas.length} ficaram lidas no Zorvin, mas não no WhatsApp: `}
            <b>{falhas.map((f) => f.nome).join(", ")}</b>.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, marginTop: 2 }}>
          <button type="button" data-dispensar-whatsapp onClick={selecao.dispensarAviso}
                  style={{ minHeight: 36, border: "none", background: "transparent", cursor: "pointer", fontSize: 12.5, color: C.textSecondary }}>Fechar</button>
          <button type="button" data-tentar-whatsapp onClick={selecao.tentarDeNovo}
                  style={{ minHeight: 36, border: "none", background: "transparent", cursor: "pointer", fontSize: 12.5, fontWeight: 700, color: C.verdeTexto }}>Tentar de novo</button>
        </div>
      </>)}
    </div>
  );
}
