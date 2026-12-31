// AS CONTAS DO CRM QUE NÃO PEDEM O BANCO (30/12), à parte para a prova abri-las
// no Node. Ver `crm.js`.

// ------------------------------------------------------------
//  O ARQUIVO DO iPHONE (vCard, `.vcf`). O do Google Contatos ("vCard para
//  iOS") tem o mesmo formato, e serve igual.
//
//  Lido aqui, no navegador: do arquivo só saem nome, telefones, empresa e
//  e-mail. A foto, o endereço e o aniversário nem chegam à ponte.
// ------------------------------------------------------------
const semEscape = (v) => v.replace(/\\n/gi, " ").replace(/\\([,;:\\])/g, "$1").replace(/\s+/g, " ").trim();

function deQuotedPrintable(v) {
  const bytes = [];
  for (let i = 0; i < v.length; i += 1) {
    if (v[i] === "=" && /^[0-9A-F]{2}$/i.test(v.slice(i + 1, i + 3))) {
      bytes.push(parseInt(v.slice(i + 1, i + 3), 16)); i += 2;
    } else bytes.push(...new TextEncoder().encode(v[i]));
  }
  return new TextDecoder("utf-8").decode(new Uint8Array(bytes));
}

export function lerVCard(texto) {
  const contatos = [];
  let c = null;
  // A LINHA COMPRIDA VEM DOBRADA: a continuação começa com espaço. No formato
  // antigo (quoted-printable) ela termina com "=" e segue na de baixo.
  const linhas = [];
  let pulando = false;
  for (const l of String(texto || "").replace(/^\uFEFF/, "").split(/\r\n|\n|\r/)) {
    const anterior = linhas[linhas.length - 1];
    if (!pulando && anterior && /ENCODING=QUOTED-PRINTABLE/i.test(anterior) && anterior.endsWith("=")) {
      linhas[linhas.length - 1] = anterior.slice(0, -1) + l; continue;
    }
    if (/^[ \t]/.test(l)) { if (!pulando && linhas.length) linhas[linhas.length - 1] += l.slice(1); continue; }
    // A FOTO NÃO ENTRA: são centenas de kB por contato, e ninguém a usa aqui.
    pulando = /^(?:[\w-]+\.)?(PHOTO|LOGO|SOUND|KEY)[;:]/i.test(l);
    if (!pulando) linhas.push(l);
  }
  for (const linha of linhas) {
    const corte = linha.indexOf(":");
    if (corte < 0) continue;
    const [propriedade, ...parametros] = linha.slice(0, corte).split(";");
    const nome = propriedade.replace(/^[^.]+\./, "").toUpperCase();   // "item1.TEL"
    let valor = linha.slice(corte + 1);
    if (parametros.some((x) => /QUOTED-PRINTABLE/i.test(x))) valor = deQuotedPrintable(valor);
    if (nome === "BEGIN") { c = { nome: "", telefones: [], empresa: "", email: "", partes: "" }; continue; }
    if (!c) continue;
    if (nome === "END") {
      const doNome = c.nome || c.partes || c.empresa;
      if (doNome && c.telefones.length) {
        contatos.push({ nome: doNome, telefones: c.telefones, empresa: c.empresa === doNome ? "" : c.empresa, email: c.email });
      }
      c = null; continue;
    }
    if (nome === "FN") c.nome = semEscape(valor);
    else if (nome === "N") {
      const [sobrenome = "", primeiro = "", meio = ""] = valor.split(/(?<!\\);/).map(semEscape);
      c.partes = [primeiro, meio, sobrenome].filter(Boolean).join(" ");
    } else if (nome === "TEL") { const t = semEscape(valor.replace(/^tel:/i, "")); if (t) c.telefones.push(t); }
    else if (nome === "ORG" && !c.empresa) c.empresa = valor.split(/(?<!\\);/).map(semEscape).filter(Boolean)[0] || "";
    else if (nome === "EMAIL" && !c.email) c.email = semEscape(valor);
  }
  return contatos;
}

const n = (x) => Number(x || 0).toLocaleString("pt-BR");
/** O que a conferência diz, em frases inteiras — só as que têm o que dizer. */
export function frasesDaConferencia(r) {
  const f = [];
  if (r.mantidos) f.push(r.mantidos === 1 ? "Um nome que você escreveu no Zorvin continua como está."
    : `${n(r.mantidos)} nomes que você escreveu no Zorvin continuam como estão.`);
  if (r.repetidos) f.push(r.repetidos === 1 ? "Um número estava salvo duas vezes, e conta uma só."
    : `${n(r.repetidos)} números estavam salvos mais de uma vez, e contam uma só.`);
  if (r.sem_numero) f.push(r.sem_numero === 1 ? "Um contato ficou de fora: o número dele não tem DDD."
    : `${n(r.sem_numero)} contatos ficaram de fora: o número deles não tem DDD.`);
  return f;
}
