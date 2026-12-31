// ============================================================
//  O CRM DO ZORVIN — as contas, longe da tela (30/12)
//
//  Pedido do Rodrigo, para a Ropelimi, que não usa sistema de CRM: os contatos
//  com o nome que ele salvou no iPhone, dentro do Zorvin. O nome vem pela ponte
//  (o WhatsApp do celular já manda a agenda a ela) ou pelo arquivo que o iPhone
//  exporta; quem decide o que muda é o banco (`sql/crm`, no repo da ponte).
// ============================================================
import { supabase } from "./supabase.js";
import { nomeDoContato } from "./contato.js";
import { chaveDaPesquisa } from "./pesquisaNosMenus.js";
import { formasDoNumeroNaBusca, telefoneLegivel } from "./numeros.js";

export const TIPOS = [
  { id: "cliente", nome: "Cliente" }, { id: "interessado", nome: "Interessado" },
  { id: "fornecedor", nome: "Fornecedor" }, { id: "pessoal", nome: "Pessoal" },
];
export const nomeDoTipo = (id) => (TIPOS.find((t) => t.id === id) || {}).nome || "Sem tipo";

// O NÚMERO DE FORA NÃO SE LÊ COMO BRASILEIRO. `telefoneLegivel` parte do
// princípio de que a linha é daqui, e escreveria "+1 415…" como "(14) 15…".
export function foneDoContato(numero) {
  const d = String(numero || "").replace(/\D/g, "");
  if (!d) return "Sem número";
  // Sem o 55 só é daqui o que tem cara de daqui: 10 dígitos, ou 11 com o nono.
  const daqui = (d.startsWith("55") && (d.length === 12 || d.length === 13))
    || d.length === 10 || (d.length === 11 && d[2] === "9");
  return daqui ? telefoneLegivel(d) : "+" + d;
}

const COLUNAS = "contato_id, pessoa_id, nome_perfil, "
  + "contato:contato_id (id, numero, nome, nome_zorvin, foto_url), "
  + "pessoa:pessoa_id (id, nome_agenda, tipo, empresa, email, observacoes)";

/** As linhas do banco (uma por número) viram pessoas (com os números dentro). */
export function juntarPessoas(linhas) {
  const porId = new Map();
  for (const l of linhas || []) {
    if (!l || !l.contato || !l.pessoa) continue;
    let p = porId.get(l.pessoa_id);
    if (!p) { p = { ...l.pessoa, id: l.pessoa_id, telefones: [] }; porId.set(l.pessoa_id, p); }
    p.telefones.push({ ...l.contato, id: l.contato_id, nome_perfil: l.nome_perfil || null });
  }
  for (const p of porId.values()) {
    p.telefones.sort((a, b) => String(a.numero).localeCompare(String(b.numero)));
    p.nome = nomeDaPessoa(p);
  }
  return [...porId.values()];
}

/** O nome na tela: o escrito no Zorvin, o salvo no celular, o do WhatsApp. É a
 *  mesma ordem de `nomeDoContato`, por qualquer um dos números da pessoa. */
export function nomeDaPessoa(p) {
  const comNome = p.telefones.find((t) => t.nome_zorvin) || p.telefones.find((t) => t.nome) || p.telefones[0];
  return nomeDoContato(comNome);
}

// O PADRÃO DA SUPABASE CORTA EM MIL LINHAS E NÃO AVISA: por isso as páginas.
const PAGINA = 1000;
export async function lerPessoas() {
  const linhas = [];
  for (let de = 0; de < 60000; de += PAGINA) {
    const { data, error } = await supabase.from("zorvin_crm_telefones").select(COLUNAS)
      .order("contato_id", { ascending: true }).range(de, de + PAGINA - 1);
    if (error) throw error;
    linhas.push(...(data || []));
    if (!data || data.length < PAGINA) break;
  }
  return juntarPessoas(linhas);
}

/** A pessoa de um contato, com todos os números dela. `null`: sem ficha. */
export async function lerPessoaDoContato(contatoId) {
  const { data: esta, error } = await supabase.from("zorvin_crm_telefones")
    .select("contato_id, pessoa_id").eq("contato_id", contatoId).limit(1);
  if (error) throw error;
  if (!esta || !esta[0]) return null;
  const r = await supabase.from("zorvin_crm_telefones").select(COLUNAS).eq("pessoa_id", esta[0].pessoa_id);
  if (r.error) throw r.error;
  return juntarPessoas(r.data)[0] || null;
}

const comparador = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });
export function filtrarPessoas(pessoas, { busca = "", tipo = "todos" } = {}) {
  const palavras = chaveDaPesquisa(busca).split(" ").filter(Boolean);
  const formas = formasDoNumeroNaBusca(busca);
  return (pessoas || []).filter((p) => {
    if (tipo !== "todos" && (p.tipo || "sem") !== tipo) return false;
    if (!palavras.length && !formas.length) return true;
    if (formas.length && p.telefones.some((t) => formas.some((f) => String(t.numero).includes(f)))) return true;
    const texto = chaveDaPesquisa([p.nome, p.nome_agenda, p.empresa, p.email,
      ...p.telefones.map((t) => t.nome_perfil || "")].filter(Boolean).join(" "));
    return palavras.length > 0 && palavras.every((x) => texto.includes(x));
  }).sort((a, b) => comparador.compare(a.nome, b.nome));
}
