import { useId } from "react";
import { GorroDoQuazar, ChapeuDeFestaDoQuazar } from "./RostoDoAssistente.jsx";
import { useTemaNatal, useTemaAnoNovo } from "./natal.js";

// O QUAZAR DE CORPO INTEIRO (01/12), na cena de Natal da tela inicial. Pedidos
// do Rodrigo: "Deixa o Quazar inteiro, corpo inteiro", e "O Quazar precisa ser
// fiel a imagem que criamos em sua apresentação".
//
// O DESENHO É O DA APRESENTAÇÃO ("Quazar, o assistente do Zorvin", o slide de
// abertura), copiado caminho por caminho: o corpo claro em forma de ovo, o
// colete marrom com a camisa em V e os dois botões dourados, a gola branca, a
// asa esquerda na cintura, a direita fazendo joia, e as patas laranja. A
// cabeça é a mesma do `RostoDoAssistente` (os mesmos caminhos, na mesma
// escala da apresentação). No Natal, ganha o mesmo gorro verde do rosto.
//
// `altura` é a do desenho inteiro; a largura sai da proporção dele.
export function QuazarDeCorpoInteiro({ altura = 120, titulo = null }) {
  const p = "qc" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const natal = useTemaNatal();
  const anoNovo = useTemaAnoNovo();
  // no Natal (e no Ano-Novo) a moldura cresce para cima, para o gorro (ou o chapéu) caber sem ser cortado
  const [y0, h] = natal || anoNovo ? [-50, 610] : [0, 560];
  const largura = Math.round(altura * 480 / h);
  const u = (n) => `url(#${p}${n})`;
  const traco = { strokeLinejoin: "round", strokeLinecap: "round" };
  return (
    <svg data-quazar-corpo-inteiro data-natal={natal ? "" : undefined} data-ano-novo={anoNovo ? "" : undefined} viewBox={`0 ${y0} 480 ${h}`} width={largura} height={altura}
         role={titulo ? "img" : undefined} aria-label={titulo || undefined} aria-hidden={titulo ? undefined : true}
         focusable="false" style={{ display: "block", flexShrink: 0 }}>
      <defs>
        <linearGradient id={`${p}cab`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1FC79A"/><stop offset="1" stopColor="#0A7A5C"/></linearGradient>
        <linearGradient id={`${p}lente`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3A444C"/><stop offset="1" stopColor="#0B0E10"/></linearGradient>
        <linearGradient id={`${p}bico`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD45E"/><stop offset="1" stopColor="#F3A21A"/></linearGradient>
        <linearGradient id={`${p}peito`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#BE6A31"/><stop offset="1" stopColor="#8E4419"/></linearGradient>
        <linearGradient id={`${p}corpo`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F1F2F3"/><stop offset="1" stopColor="#BFC4C8"/></linearGradient>
        <linearGradient id={`${p}asa`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9C9286"/><stop offset="1" stopColor="#6B6359"/></linearGradient>
        <linearGradient id={`${p}pe`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFA048"/><stop offset="1" stopColor="#DD7019"/></linearGradient>
      </defs>
      <ellipse cx="240" cy="546" rx="150" ry="14" fill="#000000" opacity="0.22"/>
      <path d="M140 432 C112 428 104 404 118 392 C128 384 140 392 136 402" fill="none" stroke="#1E2328" strokeWidth="7" {...traco}/>
      {/* as patas */}
      <path d="M156 540 C160 520 176 508 198 508 C220 508 236 520 240 540 C226 546 170 546 156 540 Z" fill={u("pe")} stroke="#9A4B12" strokeWidth="6" {...traco}/>
      <path d="M240 540 C244 520 260 508 282 508 C304 508 320 520 324 540 C310 546 254 546 240 540 Z" fill={u("pe")} stroke="#9A4B12" strokeWidth="6" {...traco}/>
      {/* o corpo */}
      <path d="M240 252 C300 252 344 312 348 390 C352 466 304 522 240 522 C176 522 128 466 132 390 C136 312 180 252 240 252 Z" fill={u("corpo")} stroke="#4F575C" strokeWidth="6" {...traco}/>
      {/* o colete, a camisa em V e os botões */}
      <path data-colete-do-quazar d="M240 262 C284 262 316 284 324 324 C332 366 304 398 240 402 C176 398 148 366 156 324 C164 284 196 262 240 262 Z" fill={u("peito")} stroke="#5E2E10" strokeWidth="6" {...traco}/>
      <path d="M210 264 L240 336 L270 264 Z" fill="#EEF0F1" stroke="#5E2E10" strokeWidth="5" {...traco}/>
      <circle cx="240" cy="356" r="6" fill="#F3C34A" stroke="#8A5A0C" strokeWidth="3"/>
      <circle cx="240" cy="382" r="6" fill="#F3C34A" stroke="#8A5A0C" strokeWidth="3"/>
      {/* a asa na cintura */}
      <path d="M160 300 C120 306 90 340 92 378 C94 404 118 424 146 428 C162 430 172 418 166 404 C150 400 132 390 130 372 C128 348 150 330 172 322 Z" fill={u("asa")} stroke="#4A443C" strokeWidth="6" {...traco}/>
      {/* a asa que faz joia */}
      <g data-joia-do-quazar>
        <path d="M318 304 C346 288 366 270 378 252 L404 266 C392 288 372 314 344 334 Z" fill={u("asa")} stroke="#4A443C" strokeWidth="6" {...traco}/>
        <path d="M380 220 C374 202 376 182 386 174 C394 168 404 174 402 186 C400 198 398 210 398 218 Z" fill={u("asa")} stroke="#4A443C" strokeWidth="6" {...traco}/>
        <path d="M376 230 C376 220 384 214 394 214 L414 214 C426 214 432 222 432 234 L432 254 C432 266 424 272 412 272 L392 272 C382 272 376 266 376 256 Z" fill={u("asa")} stroke="#4A443C" strokeWidth="6" {...traco}/>
        <path d="M408 228 L428 228 M408 243 L428 243 M408 258 L428 258" fill="none" stroke="#4A443C" strokeWidth="4" {...traco}/>
      </g>
      {/* a gola */}
      <path d="M190 256 C214 268 266 268 290 256 L288 240 C264 252 216 252 192 240 Z" fill="#F8F6F0" stroke="#9A958A" strokeWidth="4" {...traco}/>
      {/* a cabeça: os caminhos do RostoDoAssistente */}
      <g data-cabeca-do-quazar transform="translate(90 -6) scale(1.25)">
        <path d="M86 62 C78 30 108 8 146 14 C168 18 178 34 170 46 C160 36 140 34 126 44 C118 50 112 58 108 66 Z" fill="#0B6B53" stroke="#073F33" strokeWidth="6" {...traco}/>
        <path d="M104 46 C116 30 138 24 154 28" fill="none" stroke="#2FD9A8" strokeWidth="5" {...traco}/>
        <ellipse cx="120" cy="124" rx="88" ry="82" fill={u("cab")} stroke="#073F33" strokeWidth="6"/>
        <path d="M54 92 C62 66 84 50 110 46" fill="none" stroke="#7FF0CF" strokeWidth="8" {...traco} opacity="0.7"/>
        <path d="M66 84 C78 78 92 77 104 80" fill="none" stroke="#073F33" strokeWidth="6" {...traco}/>
        <path d="M136 76 C148 70 162 69 174 73" fill="none" stroke="#073F33" strokeWidth="6" {...traco}/>
        <path d="M50 102 L112 102 L110 124 C109 136 101 142 89 142 L71 142 C59 142 51 136 50 124 Z" fill={u("lente")} stroke="#111417" strokeWidth="6" {...traco}/>
        <path d="M 190 102 L 128 102 L 130 124 C 131 136 139 142 151 142 L 169 142 C 181 142 189 136 190 124 Z" fill={u("lente")} stroke="#111417" strokeWidth="6" {...traco}/>
        <path d="M44 100 L196 100" fill="none" stroke="#111417" strokeWidth="9" {...traco}/>
        <path d="M112 108 C116 104 124 104 128 108" fill="none" stroke="#111417" strokeWidth="6" {...traco}/>
        <path d="M66 110 L58 132 M78 110 L70 132" fill="none" stroke="#FFFFFF" strokeWidth="5" {...traco} opacity="0.55"/>
        <path d="M144 110 L136 132 M156 110 L148 132" fill="none" stroke="#FFFFFF" strokeWidth="5" {...traco} opacity="0.55"/>
        <path d="M80 154 C98 144 142 144 160 154 C174 162 174 178 162 186 C146 196 94 196 78 186 C66 178 66 162 80 154 Z" fill={u("bico")} stroke="#9C620C" strokeWidth="6" {...traco}/>
        <ellipse cx="106" cy="160" rx="4" ry="2.6" fill="#9C620C"/>
        <ellipse cx="134" cy="160" rx="4" ry="2.6" fill="#9C620C"/>
        <path d="M86 180 C104 187 130 187 150 179 C156 176 160 172 162 166" fill="none" stroke="#9C620C" strokeWidth="5" {...traco}/>
        <path d="M94 192 C108 201 132 201 146 192 C144 204 132 210 120 210 C108 210 96 204 94 192 Z" fill="#E38E14" stroke="#9C620C" strokeWidth="5" {...traco}/>
        {natal && <GorroDoQuazar />}
        {anoNovo && <ChapeuDeFestaDoQuazar />}
      </g>
    </svg>
  );
}
