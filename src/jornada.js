// ============================================================
//  A JORNADA DA EQUIPE (07/12) — as contas que não precisam de tela
//
//  Pedido do Rodrigo: "Sobre o novo relatório, eu preciso dos dados em tempo
//  real, e poder fazer filtros de datas específicas, departamentos,
//  telefones, usuários, etc." O relatório da jornada (o que cada pessoa fez a
//  cada 30 minutos) saía só no PDF da noite; agora é uma seção do Painel de
//  números, ao vivo, com a barra de filtros da tela.
//
//  A CONTA É DO BANCO (`zorvin_relatorio_jornada`, script 085 da ponte):
//  aqui só se divide pelos dias, se compara com a média e se escreve.
// ============================================================

/** 0 a 47: a meia hora do dia (`hora * 2 + minuto / 30`). */
export const MEIAS_HORAS = 48;

/** Minutos do dia → "08:30". */
export function horaDoDia(min) {
  if (min == null || !isFinite(Number(min))) return "—";
  const n = Math.round(Number(min));
  return `${String(Math.floor(n / 60) % 24).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}

/** Minutos → "3 h 20 min", "45 min", "0 min". */
export function duracao(min) {
  if (min == null || !isFinite(Number(min))) return "—";
  const n = Math.round(Number(min));
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60), m = n % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** A meia hora pelo número: 18 → "09:00". */
export const rotuloDaMeiaHora = (s) => horaDoDia(s * 30);

/** As 48 meias horas de uma pessoa: o que ela fez POR DIA TRABALHADO (com um
 *  dia, é o próprio dia) e a média dela no período anterior. Dividir pelos dias
 *  é o que deixa um período de uma semana comparável com a média, que também
 *  é por dia. */
export function meiasHorasDaPessoa(p) {
  const dias = Math.max(1, Number(p && p.dias) || 1);
  const slots = (p && p.slots) || {};
  const mediaSlots = (p && p.media && p.media.slots) || {};
  const temMedia = Boolean(p && p.media);
  const lista = [];
  for (let s = 0; s < MEIAS_HORAS; s += 1) {
    const v = slots[s] || slots[String(s)] || [0, 0, 0];
    const media = temMedia ? Number(mediaSlots[s] ?? mediaSlots[String(s)] ?? 0) : null;
    const msgs = Number(v[0] || 0) / dias;
    lista.push({
      s, msgs, conv: Number(v[1] || 0) / dias, fin: Number(v[2] || 0) / dias, media,
      // ABAIXO DO NORMAL: a meia hora em que a pessoa costuma mandar 2 ou
      // mais mensagens e desta vez mandou 40% disso ou menos. Abaixo de 2, a
      // média é o acaso, e a faixa acenderia à toa.
      abaixo: media != null && media >= 2 && msgs <= media * 0.4,
    });
  }
  return lista;
}

/** A faixa do gráfico: das 8h às 18h, alargada até a primeira e a última
 *  meia hora com alguma coisa (a da pessoa ou a da média). */
export function faixaDoGrafico(meias) {
  let de = 16, ate = 35;
  for (const m of meias) {
    if (m.msgs > 0 || m.fin > 0 || (m.media || 0) > 0) { de = Math.min(de, m.s); ate = Math.max(ate, m.s); }
  }
  return { de, ate };
}

/** O trecho mais longo de meias horas seguidas abaixo do normal, entre a
 *  primeira e a última ação: é o "ponto de atenção". Fora do horário em que
 *  a pessoa trabalhou ele não diz nada (ela ainda não chegou, ou já saiu). */
export function trechoAbaixo(meias, p) {
  if (!p || p.prim == null || p.ult == null) return null;
  const de = Math.floor(Number(p.prim) / 30), ate = Math.floor(Number(p.ult) / 30);
  let melhor = null, atual = null;
  for (const m of meias) {
    if (m.s < de || m.s > ate || !m.abaixo) { atual = null; continue; }
    atual = atual ? { ...atual, ate: m.s } : { de: m.s, ate: m.s };
    if (!melhor || atual.ate - atual.de > melhor.ate - melhor.de) melhor = atual;
  }
  return melhor;
}

/** A comparação de um número com a média: "+3 que a média" / "−2" / "igual",
 *  e o tom (bom, atenção, neutro). Com a média zero, sem comparação. */
export function comparar(valor, media, { menorMelhor = false } = {}) {
  if (media == null || !isFinite(Number(media)) || Number(media) <= 0) return null;
  const v = Number(valor || 0), m = Number(media);
  const dif = v - m;
  const parte = dif / m;
  if (Math.abs(parte) < 0.1) return { tom: "neutro", texto: "na média" };
  const melhor = menorMelhor ? dif < 0 : dif > 0;
  const pct = Math.round(Math.abs(parte) * 100);
  return { tom: melhor ? "bom" : "atencao", texto: `${dif > 0 ? "+" : "−"}${pct}% que a média` };
}

/** Contra qual período a média compara (o banco diz, desde o 086):
 *  "01/10 a 31/10", ou "30/11" com um dia só. O banco do 085 não diz, e a
 *  média dele é a dos 30 dias antes. */
export function periodoDaComparacao(dados) {
  const d0 = dados && dados.media_desde, d1 = dados && dados.media_ate;
  if (!d0 || !d1) return { curto: "30 dias antes", frase: "nos 30 dias antes do período" };
  const dm = (iso) => { const [, m, d] = String(iso).slice(0, 10).split("-"); return `${d}/${m}`; };
  const curto = d0 === d1 ? dm(d0) : `${dm(d0)} a ${dm(d1)}`;
  return { curto, frase: d0 === d1 ? `no dia ${curto}` : `de ${curto}` };
}

/** O resumo em frases, para quem lê sem olhar o gráfico. */
export function resumoDaPessoa(p, meias, { umDia, comparacao } = {}) {
  const comp = comparacao || periodoDaComparacao(null);
  if (!p) return [];
  const frases = [];
  const n = (x) => Number(x || 0).toLocaleString("pt-BR");
  if (umDia) {
    frases.push(`Trabalhou das ${horaDoDia(p.prim)} às ${horaDoDia(p.ult)}, com ${duracao(p.ativo)} de tempo ativo `
      + `e a maior pausa de ${duracao(p.pausa)}.`);
  } else {
    frases.push(`Trabalhou ${n(p.dias)} ${Number(p.dias) === 1 ? "dia" : "dias"}, chegando em média às ${horaDoDia(p.prim)} `
      + `e saindo às ${horaDoDia(p.ult)}, com ${duracao(Number(p.ativo || 0) / Math.max(1, Number(p.dias) || 1))} de tempo ativo por dia.`);
  }
  const porDia = (x) => Number(x || 0) / Math.max(1, Number(p.dias) || 1);
  if (p.media) {
    const c = comparar(porDia(p.conv), p.media.conv);
    if (c && c.tom !== "neutro") {
      frases.push(`Atendeu ${n(Math.round(porDia(p.conv)))} conversas${umDia ? "" : " por dia"}, `
        + `${c.texto.replace("que a média", `que a média dela ${comp.frase}`)}.`);
    }
  } else {
    frases.push(`Sem dias trabalhados ${comp.frase}: ainda não há média para comparar.`);
  }
  const trecho = trechoAbaixo(meias, p);
  if (trecho) {
    frases.push(`Ponto de atenção: das ${rotuloDaMeiaHora(trecho.de)} às ${rotuloDaMeiaHora(trecho.ate + 1)} o ritmo ficou bem abaixo do normal dela.`);
  } else if (umDia && Number(p.pausa || 0) >= 90) {
    frases.push(`Ponto de atenção: uma pausa de ${duracao(p.pausa)} sem nenhuma ação.`);
  }
  return frases;
}

/** O período inclui hoje? Então os números são AO VIVO: a tela pergunta de
 *  novo a cada minuto, com o fim do período em "agora". */
export function periodoAoVivo(ate, agora = new Date()) {
  const fim = new Date(ate); fim.setHours(23, 59, 59, 999);
  const hoje = new Date(agora); hoje.setHours(0, 0, 0, 0);
  return fim.getTime() >= hoje.getTime();
}
