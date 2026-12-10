// TODAS AS CONVERSAS DESTE CLIENTE (01/12)
//
// Pedido do Rodrigo: "Dá para mostrar todo o histórico de todas as conversas
// do cliente com vários números em uma única conversa?" E: "com o botão
// ligado sempre".
//
// A conversa aberta continua sendo a deste telefone: é por ela que a
// resposta sai. As mensagens das outras conversas do mesmo cliente (os
// outros telefones do escritório, e os outros números dele ligados à mesma
// ficha do Vantoro) entram na linha do tempo SÓ PARA LER: cada uma com um
// selo dizendo por qual telefone e por qual número foi, e sem o menu
// (responder citando uma mensagem de outra conversa sairia por este telefone
// com a citação de outro chat, e apagar ou editar sairia pela linha errada).

/** Quantas mensagens das outras conversas vêm de uma vez (as mais recentes). */
export const TETO_DAS_OUTRAS = 300;

/** E quantas notas internas e quantas ligações delas (10/12), cada uma. */
export const TETO_DAS_OUTRAS_NOTAS = 200;

/** A preferência mora no navegador, como a ficha fixa. Padrão LIGADO: só o
 *  "nao" escrito desliga. */
export const CHAVE_DAS_OUTRAS = "zorvin-todas-do-cliente";

export function lerPreferenciaDasOutras() {
  try { return localStorage.getItem(CHAVE_DAS_OUTRAS) !== "nao"; } catch (_) { return true; }
}

export function guardarPreferenciaDasOutras(ligado) {
  try { localStorage.setItem(CHAVE_DAS_OUTRAS, ligado ? "sim" : "nao"); } catch (_) { /* sem armazenamento: vale nesta página */ }
}

const hora = (m) => { const t = Date.parse(m && m.criado_em); return Number.isNaN(t) ? 0 : t; };

/** A bolha de uma mensagem de outra conversa: o id com prefixo (não colide
 *  com nada desta conversa, e nenhum gesto da tela a acha pelo id de verdade),
 *  sem `id_uazapi` (é ele que liga o menu, a reação e a seleção) e com o selo. */
export function bolhaDeOutraConversa(m, conversa, { nomeDoTelefone, numeroDoTelefone, numeroDaConversaAberta, numeroBonito }) {
  const numero = conversa && conversa.contato ? conversa.contato.numero : null;
  return {
    ...m,
    id: `outra-${m.id}`,
    id_uazapi: null,
    outraConversa: {
      conversa: m.conversa_id,
      // O telefone dela: é por ele que o clique no selo abre a conversa (09/12).
      advogado: (conversa && conversa.advogado_id) || null,
      telefone: nomeDoTelefone(conversa && conversa.advogado_id) || "outro telefone",
      // O número do telefone do escritório, junto do nome (pedido do Rodrigo,
      // 01/12: "Sucesso do Cliente (11) 99594-1666").
      telefoneNumero: (numeroDoTelefone && numeroDoTelefone(conversa && conversa.advogado_id)) || "",
      // O número só aparece quando é OUTRO número do cliente: o mesmo número
      // noutro telefone do escritório repetiria o que o alto da conversa diz.
      numero: numero && !(conversa && conversa.mesmoContato) && String(numero) !== String(numeroDaConversaAberta || "")
        ? numeroBonito(numero) : "",
    },
  };
}

/** A linha do tempo da tela: as mensagens desta conversa e, com o botão
 *  ligado, as das outras conversas do cliente, na ordem do tempo.
 *
 *  Com mensagens mais antigas DESTA conversa ainda por carregar, as das
 *  outras só entram a partir da mais antiga que está na tela: senão, no alto,
 *  apareceriam meses de outro telefone colados à conversa daqui como se nada
 *  houvesse entre eles. */
export function juntarOutrasDoCliente(mensagens, outras, { ligado, convId, temMaisAntigas, ...comoNomear }) {
  if (!ligado || !outras || outras.convId !== convId || !outras.mensagens.length) return mensagens;
  const desde = temMaisAntigas && mensagens.length ? hora(mensagens[0]) : null;
  const porId = new Map(outras.conversas.map((c) => [String(c.id), c]));
  const deFora = outras.mensagens
    .filter((m) => porId.has(String(m.conversa_id)) && (desde == null || hora(m) >= desde))
    .map((m) => bolhaDeOutraConversa(m, porId.get(String(m.conversa_id)), comoNomear));
  if (!deFora.length) return mensagens;
  return [...mensagens, ...deFora].sort((a, b) => hora(a) - hora(b));
}

/** "SAC, Audiências e Subsídio Emenda": os telefones das outras conversas,
 *  sem repetir. */
export function nomesDasOutras(conversas, nomeDoTelefone) {
  const nomes = [...new Set((conversas || []).map((c) => nomeDoTelefone(c.advogado_id) || "outro telefone"))];
  if (nomes.length <= 1) return nomes.join("");
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}
