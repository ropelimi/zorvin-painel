// ============================================================
//  O TEMA NATALINO (01/12)
//
//  Pedido do Rodrigo: "quero que crie um tema natalino, que seja ligado por
//  padrão para todos do escritório, com a possibilidade de quem quiser
//  remover o tema possa fazer isso em Configurações > Aparência". E o Quazar
//  e a Vanda "precisam entrar no espírito natalino também".
//
//  LIGADO POR PADRÃO, e a leitura é `!== "nao"`, pela régua da tarja e da
//  ficha fixa: armazenamento vazio é "ninguém escolheu ainda".
//
//  SÓ NA ÉPOCA (01/12 a 06/01, Dia de Reis): fora dela o tema some sozinho, e
//  a chave some da tela. Sem isso, o gorro do Quazar continuaria lá em março,
//  esperando alguém lembrar de tirar. A escolha de quem desligou fica guardada
//  e vale também no ano seguinte.
//
//  A ESCOLHA É DO NAVEGADOR, como o som do aviso: é gosto de quem está
//  sentado ali, e responde na hora mesmo com o banco fora do ar.
//
//  UM LUGAR SÓ, com quem ouve a mudança (`useTemaNatal`): o rosto do Quazar e
//  o da Vanda aparecem em dezenas de lugares, e cada um perguntando por si
//  seria a escolha desligada pela metade.
// ============================================================
import { useSyncExternalStore } from "react";

const CHAVE = "zorvin-tema-natal";

/** Estamos na época de Natal? De 1º a 25 de dezembro, no relógio do
 *  computador. `globalThis.__NATAL` ("sempre" | "nunca") é da bancada: as
 *  provas não podem depender do dia em que rodam.
 *
 *  (27/12) ATÉ O DIA 25, E NÃO MAIS ATÉ O DIA DE REIS: pedido do Rodrigo, "O
 *  tema de Natal já pode ser descontinuado. No lugar, quero um tema de 'Feliz
 *  2027'". Do dia 26 em diante vale o tema de Ano-Novo (`epocaDeAnoNovo`),
 *  logo abaixo. No ano que vem o Natal volta sozinho em 1º de dezembro. */
export function epocaDeNatal(agora = new Date()) {
  const fixo = globalThis.__NATAL;
  if (fixo === "sempre") return true;
  if (fixo === "nunca") return false;
  return agora.getMonth() === 11 && agora.getDate() <= 25;
}

function escolhido() {
  try { return localStorage.getItem(CHAVE) !== "nao"; } catch (_) { return true; }
}

const ouvintes = new Set();
function avisar() { for (const f of ouvintes) f(); }
if (typeof window !== "undefined") {
  // outra guia do Zorvin desligou: esta acompanha
  window.addEventListener("storage", (e) => { if (e.key === CHAVE) avisar(); });
}

/** O tema está valendo agora? */
export function temaNatalLigado() {
  return epocaDeNatal() && escolhido();
}

/** A escolha da pessoa, sem olhar a época (é o que a chave da tela mostra). */
export function temaNatalEscolhido() { return escolhido(); }

export function guardarTemaNatal(ligado) {
  try { localStorage.setItem(CHAVE, ligado ? "sim" : "nao"); } catch (_) {}
  avisar();
}

function assinar(f) { ouvintes.add(f); return () => ouvintes.delete(f); }

/** Em qualquer componente: o tema está valendo? Acompanha a chave. */
export function useTemaNatal() {
  return useSyncExternalStore(assinar, temaNatalLigado, () => false);
}

// O PAPEL DE PAREDE DA CONVERSA, no lugar dos pontinhos: flocos, estrelas e
// pinheirinhos em traço fino, tão apagados quanto os pontinhos de sempre. As
// bolhas continuam lendo-se como sempre: o desenho mora no fundo, e só ali.
const desenhos = (cor, op) => {
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'>` +
    `<g fill='none' stroke='${cor}' stroke-opacity='${op}' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'>` +
    // floco
    `<path d='M20 10v20M10 20h20M13 13l14 14M27 13L13 27'/>` +
    // pinheirinho
    `<path d='M84 12l-10 14h6l-8 11h24l-8-11h6z'/><path d='M84 37v5'/>` +
    // estrela
    `<path d='M46 70l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z'/>` +
    // floco pequeno
    `<path d='M100 82v12M94 88h12M96 84l8 8M104 84l-8 8'/>` +
    // presente
    `<path d='M12 92h18v14H12zM12 97h18M21 92v14M21 92c-3-5-8-4-6 0M21 92c3-5 8-4 6 0'/>` +
    `</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
};
export const PADRAO_NATAL_CLARO = desenhos("#000000", "0.055");
export const PADRAO_NATAL_ESCURO = desenhos("#ffffff", "0.045");

// ============================================================
//  O TEMA DE ANO-NOVO (27/12)
//
//  Pedido do Rodrigo: "O tema de Natal já pode ser descontinuado. No lugar,
//  quero um tema de 'Feliz 2027', para celebrar o novo ano."
//
//  A MESMA RÉGUA DO NATAL: ligado por padrão (`!== "nao"`), a escolha é do
//  navegador, e só na época, de 26/12 a 15/01. Fora dela some sozinho, e a
//  chave some da tela.
//
//  UMA CHAVE PRÓPRIA, e não a do Natal: é outro tema, e quem desligou o gorro
//  em dezembro não pediu para ficar sem o Ano-Novo.
//
//  O ANO É CONTADO, e não escrito: em dezembro é o ano seguinte, em janeiro é
//  o de agora. Em dezembro de 2027 a tela diz "Feliz 2028" sem ninguém mexer.
// ============================================================
const CHAVE_ANO_NOVO = "zorvin-tema-ano-novo";

/** Estamos na época de Ano-Novo? De 26 de dezembro a 15 de janeiro.
 *  `globalThis.__ANO_NOVO` ("sempre" | "nunca") é da bancada. */
export function epocaDeAnoNovo(agora = new Date()) {
  const fixo = globalThis.__ANO_NOVO;
  if (fixo === "sempre") return true;
  if (fixo === "nunca") return false;
  const mes = agora.getMonth(), dia = agora.getDate();
  return (mes === 11 && dia >= 26) || (mes === 0 && dia <= 15);
}

/** O ano que se celebra: em dezembro, o seguinte; no resto, o de agora. */
export function anoQueChega(agora = new Date()) {
  return agora.getMonth() === 11 ? agora.getFullYear() + 1 : agora.getFullYear();
}

function anoNovoEscolhido() {
  try { return localStorage.getItem(CHAVE_ANO_NOVO) !== "nao"; } catch (_) { return true; }
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => { if (e.key === CHAVE_ANO_NOVO) avisar(); });
}

/** O tema de Ano-Novo está valendo agora? Nunca junto com o Natal. */
export function temaAnoNovoLigado() {
  return !temaNatalLigado() && epocaDeAnoNovo() && anoNovoEscolhido();
}
export function temaAnoNovoEscolhido() { return anoNovoEscolhido(); }
export function guardarTemaAnoNovo(ligado) {
  try { localStorage.setItem(CHAVE_ANO_NOVO, ligado ? "sim" : "nao"); } catch (_) {}
  avisar();
}
export function useTemaAnoNovo() {
  return useSyncExternalStore(assinar, temaAnoNovoLigado, () => false);
}

// O PAPEL DE PAREDE DE ANO-NOVO: estrelinhas, brilhos, confetes e uma taça,
// em traço fino e tão apagados quanto os pontinhos de sempre.
const desenhosDeAnoNovo = (cor, op) => {
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'>` +
    `<g fill='none' stroke='${cor}' stroke-opacity='${op}' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'>` +
    // brilho de quatro pontas
    `<path d='M20 8c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10z'/>` +
    // taça
    `<path d='M78 10h16l-2 14c-1 5-11 5-12 0zM86 29v12M80 41h12'/>` +
    // estrela
    `<path d='M46 70l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z'/>` +
    // confetes
    `<path d='M98 84l6 3M92 98l2 6M108 100l5-3M16 92l5 4M28 106l-3 5'/>` +
    // brilho pequeno
    `<path d='M62 22c.5 3 1.5 4 5 5-3.5.5-4.5 1.5-5 5-.5-3.5-1.5-4.5-5-5 3.5-.5 4.5-1.5 5-5z'/>` +
    `</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
};
export const PADRAO_ANO_NOVO_CLARO = desenhosDeAnoNovo("#000000", "0.055");
export const PADRAO_ANO_NOVO_ESCURO = desenhosDeAnoNovo("#ffffff", "0.045");
