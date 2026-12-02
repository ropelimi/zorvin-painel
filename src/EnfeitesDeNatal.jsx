// ============================================================
//  OS ENFEITES DE NATAL (01/12)
//
//  Segundo pedido do Rodrigo, no mesmo dia do tema: "Pode enfeitar bem o
//  Zorvin. Coloque alguns personagens, presentes, árvores de Natal, etc. Mude
//  os ícones, coisas assim, sem prejudicar as informações para não atrapalhar
//  os usuários. Prefira a cor verde ao invés do vermelho."
//
//  A RÉGUA: enfeite não pega clique (`pointerEvents: none`), não cobre texto
//  nem botão, e não muda o tamanho de nada. Ícone trocado continua dizendo a
//  mesma coisa (o sino continua sino). Tudo desenhado aqui, em SVG: nenhum
//  arquivo para baixar.
//
//  O VERDE NA FRENTE: os gorros, a árvore, os presentes e as luzinhas são
//  verdes e dourados; o vermelho só aparece pequeno (uma bola, um laço).
// ============================================================

export const VERDE_NATAL = "#1f9d55";
export const VERDE_NATAL_ESCURO = "#0e6b37";
export const DOURADO_NATAL = "#f2b632";

// As luzinhas: um fio que ondula, com lâmpadas verdes, douradas e brancas que
// piscam devagar. Ficam no alto de uma coluna, por cima do respiro de cima,
// e não pegam clique. Quem pede menos movimento vê as lâmpadas acesas, paradas.
const CORES_DAS_LUZES = ["#2ecc71", "#f2b632", "#eaf7ff", "#1f9d55", "#f2b632", "#7be3a6"];
export function Luzinhas({ quantas = 14, altura = 12 }) {
  return (
    <div data-luzinhas aria-hidden="true"
         style={{ position: "absolute", top: 0, left: 0, right: 0, height: altura, pointerEvents: "none", zIndex: 2, overflow: "hidden" }}>
      <style>{`@keyframes zorvinPisca{0%,100%{opacity:1}50%{opacity:.45}}
        [data-lampada]{animation:zorvinPisca 2.4s ease-in-out infinite}
        @media (prefers-reduced-motion: reduce){[data-lampada]{animation:none}}`}</style>
      <svg width="100%" height={altura} preserveAspectRatio="none" viewBox={`0 0 ${quantas * 20} 12`} style={{ display: "block" }}>
        <path d={Array.from({ length: quantas }, (_, i) => `${i ? "" : "M0 2 "}Q${i * 20 + 10} 7 ${i * 20 + 20} 2`).join(" ")}
              fill="none" stroke="#2f5d43" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: quantas }, (_, i) => (
        <span key={i} data-lampada
              style={{ position: "absolute", top: 4, left: `calc(${((i + 0.5) / quantas) * 100}% - 3px)`, width: 6, height: 8,
                       borderRadius: "50% 50% 50% 50% / 40% 40% 60% 60%", background: CORES_DAS_LUZES[i % CORES_DAS_LUZES.length],
                       boxShadow: `0 0 5px ${CORES_DAS_LUZES[i % CORES_DAS_LUZES.length]}`, animationDelay: `${(i % 4) * 0.6}s` }} />
      ))}
    </div>
  );
}

// O sino de Natal, no lugar do sino das Tarefas: o mesmo sino (é o que a
// pessoa já procura ali), com um laço verde e duas folhinhas.
export function SinoDeNatal({ tamanho = 22 }) {
  return (
    <svg data-sino-de-natal viewBox="0 0 24 24" width={tamanho} height={tamanho} aria-hidden="true" focusable="false" style={{ display: "block" }}>
      <path d="M12 5c-3.3 0-5.5 2.6-5.5 6v3.2L5 16.6c-.3.5 0 1.1.6 1.1h12.8c.6 0 .9-.6.6-1.1l-1.5-2.4V11c0-3.4-2.2-6-5.5-6Z"
            fill={DOURADO_NATAL} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M10 19.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 5.2c-1.6-2.4-4.4-2.6-5-1.2.8 1 2.6 1.4 5 1.2Zm0 0c1.6-2.4 4.4-2.6 5-1.2-.8 1-2.6 1.4-5 1.2Z"
            fill={VERDE_NATAL} stroke={VERDE_NATAL_ESCURO} strokeWidth=".8" strokeLinejoin="round" />
      <circle cx="12" cy="5.2" r="1.3" fill="#d94b3b" />
    </svg>
  );
}

// O gorrinho verde, por cima de uma foto redonda (a de quem entrou, na barra).
// Pende para a direita, fora do rosto, e não pega clique.
export function GorroNaFoto({ tamanho = 36 }) {
  const t = tamanho * 0.62;
  return (
    <svg data-gorro-na-foto viewBox="0 0 40 32" width={t} height={t * 0.8} aria-hidden="true" focusable="false"
         style={{ position: "absolute", top: -t * 0.42, right: -t * 0.28, pointerEvents: "none", transform: "rotate(14deg)" }}>
      <path d="M4 26C6 12 16 3 26 4c6 1 9 6 10 12-2-1-4 0-5 2-1-3-3-5-6-4 0 3 1 8 1 12Z" fill={VERDE_NATAL} stroke={VERDE_NATAL_ESCURO} strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="1" y="22" width="30" height="8" rx="4" fill="#ffffff" stroke="#c9ced3" strokeWidth="1.2" />
      <circle cx="35" cy="17" r="4" fill="#ffffff" stroke="#c9ced3" strokeWidth="1.2" />
    </svg>
  );
}

// A CENA DE NATAL da tela inicial: a árvore, os presentes, o boneco de neve e
// a estrela, desenhados em volta do Quazar e da Vanda (que vêm de fora, como
// `meio`). Escala com a largura disponível e nunca passa de 420 pontos.
export function CenaDeNatal({ meio = null }) {
  return (
    <div data-cena-de-natal style={{ position: "relative", width: "min(420px, calc(100% - 32px))", aspectRatio: "420 / 150", marginTop: 40 }}>
      <svg viewBox="0 0 420 150" width="100%" height="100%" aria-hidden="true" focusable="false" style={{ position: "absolute", inset: 0 }}>
        {/* o chão de neve */}
        <path d="M0 140 C70 128 140 134 210 130 C280 126 350 134 420 128 L420 150 L0 150 Z" fill="#eef6f2" opacity=".85" />
        {/* a árvore */}
        <g transform="translate(18 6)">
          <rect x="34" y="118" width="14" height="16" rx="2" fill="#8a5a2b" />
          <path d="M41 10 L8 62 H24 L2 96 H20 L-4 124 H86 L62 96 H80 L58 62 H74 Z" fill={VERDE_NATAL} stroke={VERDE_NATAL_ESCURO} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M18 60 C34 70 52 66 66 58 M12 94 C34 104 56 100 74 92" fill="none" stroke={DOURADO_NATAL} strokeWidth="2.5" strokeLinecap="round" />
          {[[30, 48, DOURADO_NATAL], [52, 54, "#eaf7ff"], [22, 84, "#eaf7ff"], [44, 80, DOURADO_NATAL], [64, 86, "#d94b3b"], [16, 114, DOURADO_NATAL], [40, 110, "#eaf7ff"], [64, 112, DOURADO_NATAL]].map(([x, y, c], i) => (
            <circle key={i} cx={x} cy={y} r="4.2" fill={c} stroke="rgba(0,0,0,.18)" strokeWidth="1" />
          ))}
          <path d="M41 -2 l3.6 7.4 8.1 1.2 -5.9 5.7 1.4 8.1 -7.2-3.8 -7.2 3.8 1.4-8.1 -5.9-5.7 8.1-1.2z" fill={DOURADO_NATAL} stroke="#b8860b" strokeWidth="1.2" strokeLinejoin="round" />
        </g>
        {/* os presentes */}
        <g transform="translate(112 102)">
          <rect x="0" y="6" width="32" height="28" rx="3" fill={VERDE_NATAL} stroke={VERDE_NATAL_ESCURO} strokeWidth="2" />
          <rect x="13" y="6" width="6" height="28" fill={DOURADO_NATAL} />
          <path d="M16 6 C8 -4 2 2 8 6 Z M16 6 C24 -4 30 2 24 6 Z" fill={DOURADO_NATAL} stroke="#b8860b" strokeWidth="1.2" />
          <rect x="36" y="16" width="24" height="18" rx="3" fill="#ffffff" stroke="#9fb7c8" strokeWidth="2" />
          <rect x="45" y="16" width="6" height="18" fill={VERDE_NATAL} />
          <path d="M48 16 C42 9 38 13 42 16 Z M48 16 C54 9 58 13 54 16 Z" fill={VERDE_NATAL} />
        </g>
        <g transform="translate(300 106)">
          <rect x="0" y="4" width="26" height="26" rx="3" fill={DOURADO_NATAL} stroke="#b8860b" strokeWidth="2" />
          <rect x="10" y="4" width="6" height="26" fill={VERDE_NATAL} />
          <path d="M13 4 C7 -4 2 1 7 4 Z M13 4 C19 -4 24 1 19 4 Z" fill={VERDE_NATAL} />
        </g>
        {/* o boneco de neve, de cachecol verde */}
        <g transform="translate(346 52)">
          <circle cx="26" cy="64" r="22" fill="#ffffff" stroke="#b9c7d1" strokeWidth="2" />
          <circle cx="26" cy="28" r="15" fill="#ffffff" stroke="#b9c7d1" strokeWidth="2" />
          <circle cx="21" cy="25" r="1.8" fill="#24313a" /><circle cx="31" cy="25" r="1.8" fill="#24313a" />
          <path d="M26 30 l9 2 -9 2 z" fill="#f08a24" />
          <path d="M10 42 C20 46 32 46 42 42 L42 48 C32 52 20 52 10 48 Z" fill={VERDE_NATAL} />
          <path d="M34 46 L38 62 L32 62 Z" fill={VERDE_NATAL_ESCURO} />
          <circle cx="26" cy="60" r="2" fill="#24313a" /><circle cx="26" cy="70" r="2" fill="#24313a" />
          <path d="M14 14 H38 L35 8 C33 2 19 2 17 8 Z" fill={VERDE_NATAL} stroke={VERDE_NATAL_ESCURO} strokeWidth="1.5" />
          <rect x="12" y="13" width="28" height="5" rx="2.5" fill="#ffffff" />
        </g>
      </svg>
      {meio && (
        <div style={{ position: "absolute", left: "35%", width: "38%", bottom: "6%", display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 4 }}>
          {meio}
        </div>
      )}
    </div>
  );
}
