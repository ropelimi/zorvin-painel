import React, { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertCircle, Loader2, QrCode, Smartphone, RefreshCw, Camera } from "lucide-react";
import { chamarPonte } from "./ponte";
import { telefoneLegivel } from "./numeros";
import FotoDoNumero from "./FotoDoNumero.jsx";

// ============================================================
//  A CONEXÃO DO WHATSAPP — ler o QR Code sem sair do Zorvin (11/12)
//
//  Pedido do Rodrigo: "Para a leitura do QRCode, da Uazapi, dá para colocar
//  essa opção dentro do Zorvin, para não precisarmos sair do Zorvin para fazer
//  a conexão."
//
//  Quem fala com a Uazapi é a PONTE (`/linha/:id/conexao` e
//  `/linha/:id/conectar`): a chave de cada telefone não chega ao painel. Esta
//  aba mostra o estado de cada linha e, na que está caída, o QR Code para o
//  celular dela ler (ou o código de pareamento, para quem não consegue
//  apontar a câmera).
//
//  O QR CODE VENCE: o WhatsApp troca o código a cada poucos segundos. A tela
//  pergunta o estado de 4 em 4 segundos (é o que traz o "Conectado!") e pede
//  um código novo de 40 em 40. Depois de 3 minutos sem conectar, para, e
//  oferece gerar outro: um código na tela, esquecido aberto, não pode ficar
//  pedindo à Uazapi para sempre.
//
//  A FOTO DE CADA NÚMERO TAMBÉM MORA AQUI (31/12): é a única tela que lista
//  todos os telefones, com e sem departamento, e a resposta da conexão já traz
//  a foto. A ponte de antes não a traz, e aí o botão não aparece. Ver
//  `FotoDoNumero.jsx`.
// ============================================================

export const NOME_DO_ESTADO = {
  conectado: "Conectado",
  conectando: "Esperando a leitura",
  desconectado: "Desconectado",
  hibernando: "Pausado na Uazapi",
  desconhecido: "Não consegui saber",
};
const PERGUNTA_MS = 4000;
const CODIGO_NOVO_MS = 40000;
const DESISTE_MS = 180000;

function selo(C, estado) {
  const cor = estado === "conectado" ? C.verdeTexto
    : estado === "conectando" || estado === "hibernando" ? C.ambarTexto : C.erroTexto;
  return { color: cor, fontWeight: 700, fontSize: 12.5, display: "inline-flex", alignItems: "center", gap: 5 };
}

// O texto cru do QR (o "2@…" do WhatsApp) vira imagem aqui; o pacote só vem
// quando precisa.
async function imagemDoTexto(texto) {
  const { default: QRCode } = await import("qrcode");
  return QRCode.toDataURL(texto, { margin: 1, width: 280 });
}

export default function ConexaoDoWhatsApp({ cx, C, telefones, abrirLinha, Avatar }) {
  const ativos = (telefones || []).filter((t) => t.ativo !== false);
  const [estados, setEstados] = useState({}); // id -> { carregando, estado, erro, conectado_como }
  const [aberta, setAberta] = useState(null); // id da linha sendo conectada
  const [comFoto, setComFoto] = useState(null); // id da linha com a foto aberta
  const [fotos, setFotos] = useState({}); // id -> { foto_url, enviada, tem_do_whatsapp }
  const guardarFoto = useCallback((id, foto) => { if (foto && montado.current) setFotos((f) => ({ ...f, [id]: foto })); }, []);
  const montado = useRef(true);
  useEffect(() => { montado.current = true; return () => { montado.current = false; }; }, []);

  const perguntar = useCallback(async (id) => {
    setEstados((e) => ({ ...e, [id]: { ...(e[id] || {}), carregando: true, erro: "" } }));
    try {
      const r = await chamarPonte(`/linha/${encodeURIComponent(id)}/conexao`);
      if (montado.current) setEstados((e) => ({ ...e, [id]: { carregando: false, estado: r.estado, conectado_como: r.conectado_como } }));
      guardarFoto(id, r.foto);
    } catch (err) {
      if (montado.current) setEstados((e) => ({ ...e, [id]: { carregando: false, estado: null, erro: (err && err.message) || String(err) } }));
    }
  }, [guardarFoto]);

  const idsDosAtivos = ativos.map((t) => t.id).join(",");
  useEffect(() => {
    // Três de cada vez: dezesseis perguntas juntas à Uazapi é pedir um 429.
    let fila = idsDosAtivos ? idsDosAtivos.split(",") : [];
    const trabalhar = async () => { while (fila.length && montado.current) await perguntar(fila.shift()); };
    trabalhar(); trabalhar(); trabalhar();
    return () => { fila = []; };
  }, [idsDosAtivos, perguntar]);

  useEffect(() => { if (abrirLinha) setAberta(abrirLinha); }, [abrirLinha]);

  // SÓ COM A PONTE QUE SABE. Basta uma linha ter trazido a foto: a que não
  // respondeu (sem chave, chave recusada) também pode ter uma enviada.
  const trocaFoto = Boolean(Avatar) && Object.keys(fotos).length > 0;

  if (!ativos.length) return <div style={{ color: C.textSecondary, fontSize: 14 }}>Nenhum telefone ativo.</div>;

  return (
    <div data-conexao-do-whatsapp>
      <div style={{ color: C.textSecondary, fontSize: 13.5, lineHeight: 1.55, marginBottom: 14 }}>
        O estado de cada telefone no WhatsApp. A linha desconectada não manda nem
        recebe nada: toque em <b>Conectar</b> e leia o QR Code com o celular dela.
        {trocaFoto && <> A foto vem do perfil do WhatsApp, e em <b>Foto</b> você envia outra só para o Zorvin.</>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {ativos.map((t) => {
          const e = estados[t.id] || { carregando: true };
          const foto = fotos[t.id] || { foto_url: t.foto_url || null, enviada: Boolean(t.foto_url) };
          return (
            <div key={t.id} data-linha-da-conexao={t.id} data-estado-da-linha={e.estado || (e.erro ? "erro" : "lendo")}
                 style={{ border: `1px solid ${aberta === t.id ? C.botao : C.divider}`, borderRadius: 10, padding: "10px 12px", background: C.panel }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                {Avatar && <Avatar nome={t.nome} foto={foto.foto_url} size={38} />}
                <div style={{ flex: "1 1 180px", minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: C.textPrimary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.nome}</div>
                  <div style={{ fontSize: 12.5, color: C.textSecondary }}>{telefoneLegivel(t.numero)}</div>
                </div>
                <span style={selo(C, e.estado)}>
                  {e.carregando ? <><Loader2 size={13} className="zv-girando" /> Perguntando…</>
                    : e.erro ? <><AlertCircle size={13} /> Não consegui saber</>
                    : <>{e.estado === "conectado" ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />} {NOME_DO_ESTADO[e.estado] || e.estado}</>}
                </span>
                <button style={cx.botaoFraco} onClick={() => perguntar(t.id)} aria-label={`Conferir de novo ${t.nome}`} title="Conferir de novo">
                  <RefreshCw size={13} />
                </button>
                {trocaFoto && (
                  <button data-foto-da-linha={t.id} style={{ ...cx.botaoFraco, display: "inline-flex", alignItems: "center", gap: 5 }}
                          aria-expanded={comFoto === t.id} aria-label={`Foto de ${t.nome}`}
                          onClick={() => setComFoto((c) => (c === t.id ? null : t.id))}>
                    <Camera size={13} /> Foto
                  </button>
                )}
                {!e.carregando && e.estado !== "conectado" && aberta !== t.id && (
                  <button data-conectar-linha={t.id} style={cx.botao} onClick={() => setAberta(t.id)}>
                    <QrCode size={14} /> Conectar
                  </button>
                )}
              </div>
              {e.erro && <div style={{ color: C.erroTexto, fontSize: 12.5, marginTop: 6 }}>{e.erro}</div>}
              {comFoto === t.id && (
                <FotoDoNumero cx={cx} C={C} linha={t} foto={foto} Avatar={Avatar}
                              aoMudar={(f) => guardarFoto(t.id, f)} aoFechar={() => setComFoto(null)} />
              )}
              {aberta === t.id && (
                <ConectarLinha cx={cx} C={C} linha={t}
                               aoFechar={() => { setAberta(null); perguntar(t.id); }}
                               aoConectar={() => perguntar(t.id)} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ConectarLinha({ cx, C, linha, aoFechar, aoConectar }) {
  const [modo, setModo] = useState("qr"); // 'qr' | 'codigo'
  const [telefone, setTelefone] = useState(String(linha.numero || "").replace(/\D/g, ""));
  const [fase, setFase] = useState("pedindo"); // pedindo | mostrando | conectado | venceu | erro | escolhendo
  const [qr, setQr] = useState(null);
  const [paircode, setPaircode] = useState(null);
  const [erro, setErro] = useState("");
  const vivo = useRef(true);
  const comecou = useRef(Date.now());
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
  // QUEM CHAMA MUDA A CADA DESENHO (a função vem escrita na lista). Pelas
  // dependências, cada resposta de estado de OUTRA linha pediria um QR novo e
  // apagaria o "Conectado!" — por isso ela entra por um espelho.
  const aoConectarRef = useRef(aoConectar);
  aoConectarRef.current = aoConectar;

  const pedir = useCallback(async (comTelefone) => {
    setErro("");
    try {
      const r = await chamarPonte(`/linha/${encodeURIComponent(linha.id)}/conectar`, {
        method: "POST", body: JSON.stringify(comTelefone ? { telefone: comTelefone } : {}), espera: 45000 });
      if (!vivo.current) return;
      if (r.estado === "conectado") { setFase("conectado"); aoConectarRef.current(); return; }
      let img = r.qrcode || null;
      if (!img && r.qr_texto) img = await imagemDoTexto(r.qr_texto).catch(() => null);
      if (!vivo.current) return;
      setQr(img); setPaircode(r.paircode || null);
      if (!img && !r.paircode) {
        setFase("erro");
        setErro("A Uazapi não mandou o QR Code nem o código. Tente de novo em alguns segundos.");
        return;
      }
      setFase("mostrando");
    } catch (e) {
      if (!vivo.current) return;
      setFase("erro"); setErro((e && e.message) || String(e));
    }
  }, [linha.id]);

  // Começa pelo QR Code, na hora — UMA vez: o React de desenvolvimento monta
  // duas vezes, e cada pedido à Uazapi gera um código novo.
  const jaPediu = useRef(false);
  useEffect(() => {
    if (jaPediu.current) return;
    jaPediu.current = true;
    comecou.current = Date.now();
    pedir(null);
  }, [pedir]);

  // Enquanto o código está na tela: pergunta o estado, renova o QR, e desiste
  // depois de 3 minutos.
  useEffect(() => {
    if (fase !== "mostrando") return undefined;
    const estado = setInterval(async () => {
      if (Date.now() - comecou.current > DESISTE_MS) { setFase("venceu"); return; }
      try {
        const r = await chamarPonte(`/linha/${encodeURIComponent(linha.id)}/conexao`);
        if (vivo.current && r.estado === "conectado") { setFase("conectado"); aoConectarRef.current(); }
      } catch (_) { /* a próxima pergunta tenta de novo */ }
    }, PERGUNTA_MS);
    const renovar = modo === "qr" ? setInterval(() => pedir(null), CODIGO_NOVO_MS) : null;
    return () => { clearInterval(estado); if (renovar) clearInterval(renovar); };
  }, [fase, modo, linha.id, pedir]);

  const recomecar = (m, tel) => { setModo(m); setFase("pedindo"); setQr(null); setPaircode(null); comecou.current = Date.now(); pedir(tel); };

  return (
    <div data-conectar-a-linha style={{ marginTop: 12, borderTop: `1px solid ${C.divider}`, paddingTop: 12 }}>
      {fase === "conectado" ? (
        <div data-linha-conectou style={{ display: "flex", alignItems: "center", gap: 8, color: C.verdeTexto, fontWeight: 600, fontSize: 14 }}>
          <CheckCircle2 size={18} /> Conectado! A linha {linha.nome} voltou a mandar e receber mensagens.
          <button style={{ ...cx.botaoFraco, marginLeft: "auto" }} onClick={aoFechar}>Fechar</button>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
          <div style={{ width: 220, height: modo === "qr" ? 220 : "auto", minHeight: 80, display: "flex", alignItems: "center", justifyContent: "center",
                        background: "#fff", borderRadius: 10, border: `1px solid ${C.divider}`, flexShrink: 0 }}>
            {fase === "pedindo" && <Loader2 size={22} className="zv-girando" color="#667781" />}
            {fase === "mostrando" && modo === "qr" && qr && <img data-qr-code-da-linha src={qr} alt={`QR Code para conectar ${linha.nome}`} style={{ width: 208, height: 208, imageRendering: "pixelated" }} />}
            {fase === "mostrando" && modo === "codigo" && paircode && (
              <div data-codigo-de-pareamento style={{ fontFamily: "monospace", fontSize: 26, fontWeight: 700, letterSpacing: 2, color: "#111b21", padding: 16 }}>{paircode}</div>
            )}
            {(fase === "venceu" || fase === "erro") && <AlertCircle size={22} color="#c62828" />}
            {fase === "escolhendo" && <Smartphone size={22} color="#667781" />}
          </div>
          <div style={{ flex: "1 1 220px", minWidth: 0, fontSize: 13.5, color: C.textPrimary, lineHeight: 1.6 }}>
            {modo === "qr" && fase !== "escolhendo" && (
              <ol style={{ margin: 0, paddingLeft: 18 }}>
                <li>Abra o WhatsApp no celular da linha <b>{linha.nome}</b>.</li>
                <li>Toque em <b>⋮</b> (ou <b>Configurações</b>) e em <b>Dispositivos conectados</b>.</li>
                <li>Toque em <b>Conectar dispositivo</b> e aponte a câmera para este código.</li>
              </ol>
            )}
            {modo === "codigo" && fase !== "escolhendo" && (
              <ol style={{ margin: 0, paddingLeft: 18 }}>
                <li>No WhatsApp da linha <b>{linha.nome}</b>: <b>Dispositivos conectados</b> → <b>Conectar dispositivo</b>.</li>
                <li>Toque em <b>Conectar com número de telefone</b> e digite o código ao lado.</li>
              </ol>
            )}
            {fase === "escolhendo" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <span>O número do celular da linha, com o DDD:</span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input data-telefone-do-codigo style={{ ...cx.campo, flex: "1 1 160px" }} inputMode="numeric"
                         value={telefone} onChange={(e) => setTelefone(e.target.value)} />
                  <button style={cx.botao} onClick={() => recomecar("codigo", telefone.replace(/\D/g, ""))}>Gerar o código</button>
                </div>
              </div>
            )}
            {fase === "mostrando" && <div style={{ color: C.textSecondary, fontSize: 12.5, marginTop: 8 }}>
              {modo === "qr" ? "O código se renova sozinho. Assim que o celular ler, esta tela avisa." : "Assim que o celular aceitar o código, esta tela avisa."}
            </div>}
            {fase === "venceu" && <div data-codigo-venceu style={{ color: C.erroTexto, marginTop: 4 }}>O código venceu sem o celular ler. Gere outro.</div>}
            {erro && <div role="alert" style={{ color: C.erroTexto, marginTop: 4 }}>{erro}</div>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              {(fase === "venceu" || fase === "erro") && (
                <button style={cx.botao} onClick={() => recomecar(modo, modo === "codigo" ? telefone.replace(/\D/g, "") : null)}>Gerar outro</button>
              )}
              {modo === "qr"
                ? <button data-usar-codigo style={cx.botaoFraco} onClick={() => { setModo("codigo"); setFase("escolhendo"); }}>Conectar com código, sem câmera</button>
                : <button style={cx.botaoFraco} onClick={() => recomecar("qr", null)}>Voltar ao QR Code</button>}
              <button style={cx.botaoFraco} onClick={aoFechar}>Fechar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
