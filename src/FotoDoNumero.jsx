import React, { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { chamarPonte } from "./ponte";

// ============================================================
//  A FOTO DE CADA NÚMERO — a do WhatsApp, ou outra só para o Zorvin (31/12)
//
//  Pedido do Rodrigo: "A foto do contato, por padrão deve vir com a imagem de
//  perfil que já existe no WhatsApp, e nas configurações precisa ter a opção
//  de fazer upload de uma nova, para ser usada apenas no sistema."
//
//  Quem busca a do WhatsApp e quem guarda a enviada é a PONTE
//  (`/linha/:id/conexao` traz, `/linha/:id/foto` guarda e tira): o painel não
//  grava em `advogados`. Aqui a foto é cortada no meio, em quadrado, e
//  diminuída antes de ir: a barra lateral a mostra com uns 50 pontos, e a foto
//  de celular tem uns 4 MB.
//
//  A PESSOA VÊ O CORTE ANTES DE VALER: escolher o arquivo não troca nada; quem
//  troca é o "Usar esta foto".
// ============================================================
const LADO = 512;

/** O arquivo vira um quadrado de até 512 pontos, em JPEG. */
export async function fotoQuadrada(arquivo) {
  const endereco = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, nao) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => nao(new Error("Não consegui abrir esta imagem. Use uma foto em JPG ou PNG."));
      i.src = endereco;
    });
    const menor = Math.min(img.naturalWidth, img.naturalHeight);
    if (!menor) throw new Error("Não consegui abrir esta imagem. Use uma foto em JPG ou PNG.");
    const lado = Math.min(LADO, menor);
    const tela = document.createElement("canvas");
    tela.width = lado; tela.height = lado;
    const p = tela.getContext("2d");
    // O FUNDO BRANCO: o JPEG não tem transparência, e o logo em PNG sairia preto.
    p.fillStyle = "#ffffff"; p.fillRect(0, 0, lado, lado);
    p.drawImage(img, (img.naturalWidth - menor) / 2, (img.naturalHeight - menor) / 2, menor, menor, 0, 0, lado, lado);
    return tela.toDataURL("image/jpeg", 0.9);
  } finally { URL.revokeObjectURL(endereco); }
}

export default function FotoDoNumero({ cx, C, linha, foto, Avatar, aoMudar, aoFechar }) {
  const [nova, setNova] = useState(null);     // o quadrado, esperando o "Usar esta foto"
  const [fazendo, setFazendo] = useState(""); // '' | 'enviando' | 'tirando'
  const [erro, setErro] = useState("");
  const campo = useRef(null);
  const vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);

  async function escolher(e) {
    const arquivo = e.target.files && e.target.files[0];
    e.target.value = ""; // escolher o mesmo arquivo de novo também conta
    if (!arquivo) return;
    setErro("");
    try { const q = await fotoQuadrada(arquivo); if (vivo.current) setNova(q); }
    catch (err) { if (vivo.current) setErro(err.message); }
  }

  async function pedir(qual, opcoes) {
    if (fazendo) return;
    setFazendo(qual); setErro("");
    try {
      const r = await chamarPonte(`/linha/${encodeURIComponent(linha.id)}/foto`, { ...opcoes, espera: 60000 });
      aoMudar(r.foto);
      if (vivo.current) setNova(null);
    } catch (err) { if (vivo.current) setErro((err && err.message) || String(err)); }
    if (vivo.current) setFazendo("");
  }

  const enviada = Boolean(foto && foto.enviada);
  const frase = nova ? "É assim que ela vai aparecer."
    : enviada ? "Foto enviada por aqui. Ela aparece só no Zorvin."
    : foto && foto.foto_url ? "É a foto do perfil deste número no WhatsApp. Se ela mudar no celular, muda aqui também."
    : "Este número ainda não tem foto. A do WhatsApp aparece sozinha quando ele estiver conectado e tiver uma no perfil.";

  return (
    <div data-foto-do-numero={linha.id} style={{ marginTop: 12, borderTop: `1px solid ${C.divider}`, paddingTop: 12, display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
      <Avatar nome={linha.nome} foto={nova || (foto && foto.foto_url)} size={96} />
      <div style={{ flex: "1 1 220px", minWidth: 0, fontSize: 13.5, lineHeight: 1.55, color: C.textPrimary }}>
        <div data-frase-da-foto>{frase}</div>
        {!nova && <div style={{ fontSize: 12.5, color: C.textSecondary, marginTop: 2 }}>A foto que você enviar aqui não muda a do WhatsApp.</div>}
        {erro && <div role="alert" style={{ color: C.erroTexto, marginTop: 4 }}>{erro}</div>}
        <input ref={campo} data-arquivo-da-foto type="file" accept="image/*" onChange={escolher} style={{ display: "none" }} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
          {nova ? (
            <>
              <button data-usar-a-foto style={cx.botao} disabled={Boolean(fazendo)}
                      onClick={() => pedir("enviando", { method: "POST", body: JSON.stringify({ arquivo: nova }) })}>
                {fazendo === "enviando" && <Loader2 size={13} className="zv-girando" />} Usar esta foto
              </button>
              <button style={cx.botaoFraco} disabled={Boolean(fazendo)} onClick={() => campo.current.click()}>Escolher outra</button>
              <button style={cx.botaoFraco} disabled={Boolean(fazendo)} onClick={() => { setNova(null); setErro(""); }}>Cancelar</button>
            </>
          ) : (
            <>
              <button data-enviar-foto style={cx.botao} disabled={Boolean(fazendo)} onClick={() => campo.current.click()}>Enviar outra foto</button>
              {enviada && (
                <button data-voltar-a-do-whatsapp style={cx.botaoFraco} disabled={Boolean(fazendo)}
                        onClick={() => {
                          if (confirm(`Tirar a foto enviada de “${linha.nome}” e usar a do WhatsApp?`)) pedir("tirando", { method: "DELETE" });
                        }}>
                  {fazendo === "tirando" && <Loader2 size={13} className="zv-girando" />} Usar a do WhatsApp
                </button>
              )}
              <button style={cx.botaoFraco} onClick={aoFechar}>Fechar</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
