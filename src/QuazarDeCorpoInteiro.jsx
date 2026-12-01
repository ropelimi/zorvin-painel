import { useId } from "react";
import { RostoDoAssistente } from "./RostoDoAssistente.jsx";

// O QUAZAR DE CORPO INTEIRO (01/12), na cena de Natal da tela inicial. Pedido
// do Rodrigo: "Deixa o Quazar inteiro, corpo inteiro".
//
// A CABEÇA É O MESMO ROSTO de sempre (`RostoDoAssistente`, com o gorro verde
// no Natal), posta em cima de um corpo desenhado aqui: o corpo verde do pato,
// a barriga creme, as duas asinhas segurando um presente verde e as patas
// laranja. Uma cabeça só para os dois desenhos: mexer no rosto muda os dois.
//
// `altura` é a do desenho inteiro; a largura é 0,72 dela.
export function QuazarDeCorpoInteiro({ altura = 120, titulo = null }) {
  const p = "qc" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const largura = Math.round(altura * 0.72);
  const cabeca = Math.round(altura * 0.62);
  return (
    <div data-quazar-corpo-inteiro role={titulo ? "img" : undefined} aria-label={titulo || undefined} aria-hidden={titulo ? undefined : true}
         style={{ position: "relative", width: largura, height: altura, flexShrink: 0 }}>
      <svg viewBox="0 0 144 200" width={largura} height={altura} aria-hidden="true" focusable="false"
           style={{ position: "absolute", inset: 0, display: "block" }}>
        <defs>
          <linearGradient id={`${p}corpo`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1FC79A" />
            <stop offset="1" stopColor="#0A7A5C" />
          </linearGradient>
        </defs>
        {/* as patas */}
        <path d="M44 186 C36 192 30 196 34 198 L62 198 C64 194 58 190 56 184 Z" fill="#F3A21A" stroke="#9C620C" strokeWidth="3" strokeLinejoin="round" />
        <path d="M100 186 C108 192 114 196 110 198 L82 198 C80 194 86 190 88 184 Z" fill="#F3A21A" stroke="#9C620C" strokeWidth="3" strokeLinejoin="round" />
        {/* o corpo */}
        <ellipse cx="72" cy="140" rx="50" ry="50" fill={`url(#${p}corpo)`} stroke="#073F33" strokeWidth="4" />
        {/* a barriga */}
        <ellipse cx="72" cy="150" rx="32" ry="34" fill="#F8F6F0" stroke="#C9C4B6" strokeWidth="2.5" />
        {/* as asinhas, abraçando o presente */}
        <path d="M24 122 C10 136 12 160 30 166 C40 158 46 146 44 132 Z" fill="#0B6B53" stroke="#073F33" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M120 122 C134 136 132 160 114 166 C104 158 98 146 100 132 Z" fill="#0B6B53" stroke="#073F33" strokeWidth="3.5" strokeLinejoin="round" />
        {/* o presente verde, com fita dourada */}
        <g data-presente-do-quazar>
          <rect x="46" y="140" width="52" height="40" rx="5" fill="#1F9D55" stroke="#0E6B37" strokeWidth="3" />
          <rect x="68" y="140" width="8" height="40" fill="#F2B632" />
          <rect x="46" y="156" width="52" height="7" fill="#F2B632" />
          <path d="M72 140 C60 126 50 134 60 140 Z M72 140 C84 126 94 134 84 140 Z" fill="#F2B632" stroke="#B8860B" strokeWidth="2" strokeLinejoin="round" />
        </g>
        {/* as pontas das asas por cima do presente */}
        <path d="M30 166 C38 168 46 162 48 154" fill="none" stroke="#073F33" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M114 166 C106 168 98 162 96 154" fill="none" stroke="#073F33" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
      {/* a cabeça, o rosto de sempre, sobre o pescoço */}
      <div style={{ position: "absolute", left: (largura - cabeca) / 2, top: 0 }}>
        <RostoDoAssistente tamanho={cabeca} />
      </div>
    </div>
  );
}
