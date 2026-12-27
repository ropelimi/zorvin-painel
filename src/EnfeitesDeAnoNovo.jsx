// ============================================================
//  OS ENFEITES DE ANO-NOVO (27/12)
//
//  Pedido do Rodrigo: "O tema de Natal já pode ser descontinuado. No lugar,
//  quero um tema de 'Feliz 2027', para celebrar o novo ano."
//
//  A RÉGUA DOS ENFEITES DE NATAL vale aqui: não pegam clique, não cobrem
//  texto nem botão e não mudam o tamanho de nada. Tudo em SVG, sem arquivo.
//  Dourado na frente, com o verde do escritório e o branco; vermelho, nenhum.
// ============================================================
import { VERDE_NATAL, VERDE_NATAL_ESCURO, DOURADO_NATAL } from "./EnfeitesDeNatal.jsx";

export const DOURADO_ESCURO = "#a8780a";
// As luzinhas do Ano-Novo: douradas, brancas e prateadas.
export const CORES_DO_ANO_NOVO = ["#f2b632", "#eaf7ff", "#ffd96a", "#c9d6df", "#f2b632", "#7be3a6"];

// O chapéu de festa por cima da foto de quem entrou, na barra.
export function ChapeuNaFoto({ tamanho = 36 }) {
  const t = tamanho * 0.56;
  return (
    <svg data-chapeu-na-foto viewBox="0 0 32 36" width={t} height={t * 36 / 32} aria-hidden="true" focusable="false"
         style={{ position: "absolute", top: -t * 0.62, right: -t * 0.18, pointerEvents: "none", transform: "rotate(16deg)" }}>
      <path d="M4 32 L16 6 L28 32 Z" fill={DOURADO_NATAL} stroke={DOURADO_ESCURO} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12.3 14 L19.7 14 L21.6 18.2 L10.4 18.2 Z M8.6 22.2 L23.4 22.2 L25.3 26.4 L6.7 26.4 Z" fill={VERDE_NATAL} />
      <rect x="2" y="30" width="28" height="5" rx="2.5" fill="#ffffff" stroke="#c9ced3" strokeWidth="1.1" />
      <circle cx="16" cy="5" r="3.6" fill="#ffffff" stroke="#c9ced3" strokeWidth="1.1" />
    </svg>
  );
}

// Um fogo de artifício: raios em volta de um centro, com uma bolinha na ponta.
function Fogos({ x, y, r, cor, raios = 12 }) {
  return (
    <g data-fogos stroke={cor} strokeWidth="2.2" strokeLinecap="round">
      {Array.from({ length: raios }, (_, i) => {
        const a = (i / raios) * Math.PI * 2;
        const c = Math.cos(a), s = Math.sin(a);
        return (
          <g key={i}>
            <line x1={x + c * r * 0.38} y1={y + s * r * 0.38} x2={x + c * r * 0.86} y2={y + s * r * 0.86} />
            <circle cx={x + c * r} cy={y + s * r} r="1.8" fill={cor} stroke="none" />
          </g>
        );
      })}
    </g>
  );
}

// Uma taça de espumante, inclinada `giro` graus em volta do pé.
function Taca({ x, giro }) {
  return (
    <g transform={`rotate(${giro} ${x} 136)`}>
      <path d={`M${x - 9} 74 h18 l-2 30 c-1 9 -13 9 -14 0 z`} fill="#fff7dd" stroke={DOURADO_ESCURO} strokeWidth="2" strokeLinejoin="round" />
      <path d={`M${x - 8} 84 h16 l-1.3 20 c-1 7 -12.4 7 -13.4 0 z`} fill={DOURADO_NATAL} />
      <circle cx={x - 2} cy="92" r="1.3" fill="#fff" /><circle cx={x + 3} cy="98" r="1" fill="#fff" />
      <path d={`M${x} 110 v22 M${x - 9} 134 h18`} fill="none" stroke={DOURADO_ESCURO} strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

// A CENA DE ANO-NOVO da tela inicial: fogos no alto, duas taças brindando à
// esquerda e um relógio marcando meia-noite à direita, em volta do Quazar e
// da Vanda (`meio`). Escala com a largura e nunca passa de 420 pontos.
export function CenaDeAnoNovo({ meio = null }) {
  return (
    <div data-cena-de-ano-novo style={{ position: "relative", width: "min(420px, calc(100% - 32px))", aspectRatio: "420 / 150", marginTop: 40 }}>
      <svg viewBox="0 0 420 150" width="100%" height="100%" aria-hidden="true" focusable="false" style={{ position: "absolute", inset: 0 }}>
        <path d="M0 142 C70 134 140 138 210 135 C280 132 350 138 420 133 L420 150 L0 150 Z" fill="#fbf1d3" opacity=".8" />
        <Fogos x={60} y={34} r={28} cor={DOURADO_NATAL} />
        <Fogos x={124} y={18} r={14} cor={VERDE_NATAL} raios={10} />
        <Fogos x={356} y={30} r={26} cor={VERDE_NATAL} />
        <Fogos x={296} y={16} r={13} cor="#9fb7c8" raios={10} />
        {/* as taças, brindando */}
        <Taca x={46} giro={-12} />
        <Taca x={84} giro={12} />
        <path d="M64 66 l4 -8 M72 64 l7 -5 M58 62 l-4 -7" stroke={DOURADO_NATAL} strokeWidth="2.2" strokeLinecap="round" />
        {/* o relógio da meia-noite */}
        <g transform="translate(360 104)">
          <circle r="27" fill="#ffffff" stroke={DOURADO_NATAL} strokeWidth="5" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <line key={i} x1={Math.sin(a) * 18} y1={-Math.cos(a) * 18} x2={Math.sin(a) * 22} y2={-Math.cos(a) * 22} stroke="#5b6770" strokeWidth={i % 3 ? 1.4 : 2.6} strokeLinecap="round" />;
          })}
          <line x1="0" y1="3" x2="0" y2="-17" stroke="#24313a" strokeWidth="3" strokeLinecap="round" />
          <line x1="0" y1="3" x2="0" y2="-12" stroke={VERDE_NATAL_ESCURO} strokeWidth="4" strokeLinecap="round" />
          <circle r="3" fill={DOURADO_ESCURO} />
        </g>
        {/* confetes no chão */}
        {[[140, 138, DOURADO_NATAL, 20], [176, 142, VERDE_NATAL, -30], [250, 140, "#9fb7c8", 45], [300, 143, DOURADO_NATAL, -15], [318, 136, VERDE_NATAL, 60]].map(([cx, cy, c, g], i) => (
          <rect key={i} x={cx - 3} y={cy - 1.5} width="6" height="3" rx="1" fill={c} transform={`rotate(${g} ${cx} ${cy})`} />
        ))}
      </svg>
      {meio && (
        <div style={{ position: "absolute", left: "31%", width: "40%", bottom: "6%", display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 4 }}>
          {meio}
        </div>
      )}
    </div>
  );
}
