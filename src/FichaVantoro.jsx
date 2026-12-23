// ============================================================
//  FICHA DO CLIENTE (VANTORO) — dentro do atendimento
//
//  Mostra e edita o cadastro do cliente sem sair da conversa.
//  O caminho é: painel -> ponte (zorvin-bridge) -> Vantoro.
//  A ponte é quem guarda o token do Vantoro; aqui mandamos apenas a
//  sessão do Zorvin (o mesmo login que o atendente já fez).
//
//  Os campos ficam em seções que abrem e fecham. São muitos dados para uma
//  coluna estreita: deixar tudo aberto vira uma rolagem sem fim, e no meio de
//  um atendimento ninguém tem tempo de procurar. Só a primeira seção começa
//  aberta — é a que responde "com quem estou falando".
// ============================================================
import { useEffect, useState, useRef } from "react";
import { X, Save, UserPlus, RefreshCw, ExternalLink, ChevronDown, ChevronRight,
         MessageSquare, Plus, ShieldCheck, ShieldHalf, ShieldAlert, Shield } from "lucide-react";
import { supabase } from "./supabase";
// As regras de telefone são as MESMAS do painel, e por isso vêm do mesmo
// lugar: decidir se o segundo número do cadastro é outra linha ou o mesmo
// aparelho escrito diferente é a mesma pergunta que a busca já respondia.
import { chaveDoNumero, outrosNumeros, telefoneLegivel, numeroCanonico } from "./numeros.js";
// A chamada à ponte mora em `ponte.js`: duas telas precisam dela (esta e a de
// atendentes), e duas cópias divergiriam na primeira mudança.
import { chamarPonte, BRIDGE_URL } from "./ponte.js";
import { enderecoNoVantoro } from "./temVantoro.js";
import { seloDaBlindagem } from "./blindagem.js";
import { repasseNaFicha, lerFichaInteira } from "./repasse.js";
import { dataDoPrazo } from "./tarefasDaOs.js";
import { naoGravouNada, comOCodigo } from "./gravar.js";
import { registrarMotivoParaEsperar, recargaPedida } from "./atualizacao.js";

// Este erro é de configuração da ponte, ou é outra coisa?
//
// Só as mensagens que a ponte emite quando as variáveis realmente faltam ou
// estão recusadas pedem "confira VANTORO_API_URL e VANTORO_API_TOKEN". Serviço
// fora do ar, suspenso, endereço errado ou demora não têm nada com isso — e
// mandar conferir a configuração nesses casos gasta o tempo de quem podia estar
// olhando o lugar certo.
//
// A lista é curta e conservadora de propósito: na dúvida, NÃO dá a dica. Uma
// dica que falta é uma tela um pouco mais seca; uma dica errada manda a pessoa
// para o lugar errado com confiança.
export function ehProblemaDeConfiguracao(mensagem) {
  const t = String(mensagem || "").toLowerCase();
  return t.includes("não configurada")
      || t.includes("nao configurada")
      || t.includes("vantoro_api_token errado")
      || t.includes("token errado")
      || t.includes("vencido");
}

// Lista usada só enquanto o Vantoro não responder com a dele (por exemplo, se
// o painel for publicado antes do Vantoro). A lista boa vem da API, para não
// existirem duas que precisam ser mantidas iguais.
const ESTADO_CIVIL_RESERVA = [
  { valor: "SOLTEIRO", rotulo: "Solteiro(a)" },
  { valor: "CASADO", rotulo: "Casado(a)" },
  { valor: "DIVORCIADO", rotulo: "Divorciado(a)" },
  { valor: "UNIAO_ESTAVEL", rotulo: "União estável" },
  { valor: "VIUVO", rotulo: "Viúvo(a)" },
];

// As seções da ficha, na ordem em que aparecem. "aberta" define quais já vêm
// abertas; as outras o atendente abre quando precisar.
//   minusculo → desce a letra enquanto digita (e-mail)
//   data      → máscara DD/MM/AAAA
//   cep       → máscara 00000-000 e busca o endereço sozinho
//   opcoes    → vira lista de escolha em vez de texto livre
//   multilinha → caixa de várias linhas, para texto corrido
//   senha     → só vira campo se veio no cadastro (ver `naoVeio`)
const SECOES = [
  // AS OBSERVAÇÕES DO CADASTRO — pedido do Rodrigo em 30/09.
  //
  // É o campo "Observações" da ficha do Vantoro, o mesmo texto: o Vantoro já
  // mandava o campo na ficha e já aceitava gravá-lo (`CAMPOS_EDITAVEIS`), e o
  // Zorvin simplesmente não o desenhava. É onde o escritório escreve o que
  // não cabe em campo nenhum — e quem atende pelo WhatsApp era quem menos o
  // via.
  //
  // ABERTA, e NO ALTO DA FICHA, antes da identificação — pedido dele em
  // 13/10 (nasceu logo depois dela). Observação que ninguém vê não serve de
  // aviso.
  {
    id: "observacoes",
    titulo: "Observações",
    aberta: true,
    campos: [
      { chave: "observacoes", rotulo: "Observações do cadastro", multilinha: true },
    ],
  },
  {
    id: "identificacao",
    titulo: "Identificação",
    aberta: true,
    campos: [
      // OS TELEFONES. Num cadastro que já existe, isto vira a LISTA — com
      // principal, dono do aparelho e o aviso de "está em N cadastros". Num
      // pré-cadastro (que ainda não tem id) continua sendo o campo de sempre:
      // não há onde pendurar uma lista de um cliente que não nasceu.
      { chave: "telefone2", rotulo: "Outro WhatsApp/telefone",
        dica: "se a pessoa trocou de número" },
      { chave: "cpf", rotulo: "CPF" },
      { chave: "nome", rotulo: "Nome completo" },
      // AS SENHAS, LOGO DEPOIS DO NOME — pedido do Rodrigo em 13/10. Elas
      // moravam numa seção própria, "Acessos", fechada e no fim da ficha.
      //
      // À VISTA, elas precisam da guarda do campo que não veio (`naoVeio`):
      // o Vantoro não manda as senhas a quem não pode vê-las, e no lugar
      // delas a ficha desenhava uma caixa VAZIA — que agora estaria no alto
      // da ficha, convidando a digitar por cima da senha que estiver lá.
      { chave: "senha_serasa", rotulo: "Senha SERASA", senha: true },
      { chave: "senha_gov", rotulo: "Senha GOV", senha: true },
      { chave: "email", rotulo: "E-mail", minusculo: true },
      { chave: "nascimento", rotulo: "Nascimento", dica: "DD/MM/AAAA", data: true },
      { chave: "estado_civil", rotulo: "Estado civil", opcoes: "estado_civil" },
      { chave: "ocupacao", rotulo: "Profissão" },
    ],
  },
  {
    id: "endereco",
    titulo: "Endereço",
    campos: [
      { chave: "cep", rotulo: "CEP", dica: "preenche o resto sozinho", cep: true },
      { chave: "endereco", rotulo: "Rua e número" },
      { chave: "bairro", rotulo: "Bairro" },
      { chave: "cidade", rotulo: "Cidade" },
      { chave: "estado", rotulo: "UF" },
    ],
  },
  {
    id: "origem",
    titulo: "Origem do lead",
    campos: [
      { chave: "origem", rotulo: "Origem" },
      { chave: "utm_campaign", rotulo: "Campanha" },
      { chave: "utm_medium", rotulo: "Conjunto de anúncios" },
      { chave: "utm_content", rotulo: "Anúncio" },
    ],
  },
];

const TODOS_CAMPOS = SECOES.flatMap((s) => s.campos);

// Vai colocando as barras enquanto se digita a data: 25121980 → 25/12/1980.
// Assim o atendente digita só os números e não erra a ordem do dia e do mês.
function mascaraData(valor) {
  const d = (valor || "").replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

function mascaraCep(valor) {
  const d = (valor || "").replace(/\D/g, "").slice(0, 8);
  return d.length <= 5 ? d : `${d.slice(0, 5)}-${d.slice(5)}`;
}

// O TERMO DA PROCURA É UM CPF (ou CNPJ)? Só dígitos e a pontuação de sempre,
// com 11 ou 14 dígitos. Um nome com números no meio não é documento.
export function ehCpfOuCnpj(termo) {
  const t = String(termo || "").trim();
  if (!/^[\d.\-/\s]+$/.test(t)) return false;
  const d = t.replace(/\D/g, "");
  return d.length === 11 || d.length === 14;
}

// Busca o endereço pelo CEP. Serviço público e sem cadastro; se estiver fora do
// ar, o atendente digita à mão e nada trava.
async function buscarCep(cep) {
  const d = (cep || "").replace(/\D/g, "");
  if (d.length !== 8) return null;
  const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
  if (!r.ok) return null;
  const j = await r.json();
  if (j.erro) return null;
  return {
    endereco: j.logradouro || "",
    bairro: j.bairro || "",
    cidade: j.localidade || "",
    estado: j.uf || "",
  };
}

// ============================================================
//  A CONSULTA AO VANTORO FICA GUARDADA POR ALGUNS MINUTOS
//
//  Enquanto a ficha era um botão, ela consultava o Vantoro quando alguém
//  clicava — três, quatro vezes por manhã. Fixa (pedido do Rodrigo em 28/09),
//  ela passa a consultar em TODA conversa aberta: numa manhã de trinta
//  conversas são trinta idas.
//
//  E essas idas são caras: o Vantoro fica atrás da ponte, que hiberna na
//  Render, e demora segundos — foi por isso que a ponte ganhou a janela
//  `/vantoro/tempos` em 14/09. Trinta delas atrasam a tela e incomodam um
//  serviço que é do próprio escritório.
//
//  CINCO MINUTOS é o prazo, e ele sai do uso: quem atende volta à mesma
//  conversa várias vezes seguidas enquanto resolve um caso, e é essa ida
//  repetida que o cache corta. Meia hora seria mostrar cadastro velho depois
//  de alguém tê-lo corrigido noutra tela.
//
//  E O BOTÃO DE ATUALIZAR FURA O CACHE, de propósito: é a saída de quem sabe
//  que o cadastro mudou agora. Sem isso, o botão passaria a devolver a mesma
//  resposta guardada e pareceria quebrado.
//
//  TODA GRAVAÇÃO ESQUECE A LINHA. Sem isso, salvar o CPF e voltar à conversa
//  cinco minutos depois mostraria o CPF antigo — a tela desmentindo o que a
//  pessoa acabou de fazer, que é a forma que esta casa persegue desde 24/09.
// ============================================================
const VALIDADE_DA_FICHA_MS = 5 * 60 * 1000;
const fichasGuardadas = new Map();

function fichaGuardada(numero) {
  const linha = fichasGuardadas.get(numero);
  if (!linha) return null;
  if (Date.now() - linha.quando > VALIDADE_DA_FICHA_MS) {
    fichasGuardadas.delete(numero);
    return null;
  }
  return linha.resposta;
}
function guardarFicha(numero, resposta) {
  if (numero) fichasGuardadas.set(numero, { quando: Date.now(), resposta });
}
function esquecerFicha(numero) {
  if (!numero) return;
  fichasGuardadas.delete(numero);
  fichasEmVoo.delete(numero);
  geracaoDaFicha.set(numero, (geracaoDaFicha.get(numero) || 0) + 1);
}
// QUANTAS VEZES A FICHA DESTE NÚMERO FOI ESQUECIDA — uma por gravação. A
// resposta de uma pergunta feita ANTES de uma gravação, e que chegou DEPOIS
// dela, é o cadastro de antes: guardá-la faria a ficha mostrar o texto velho
// por cinco minutos. Ela é usada pela tela que perguntou, e não é guardada.
// Com a ponte que hiberna, essa ordem de chegada é o caso comum, e não o raro.
const geracaoDaFicha = new Map();
// A PERGUNTA EM VOO TAMBÉM É GUARDADA: duas montagens da ficha para o mesmo
// número antes de a primeira resposta chegar (o React monta duas vezes em
// desenvolvimento, e a ficha é remontada a cada conversa) virariam duas idas
// ao Vantoro — que fica atrás da ponte, e demora. A segunda espera a primeira.
const fichasEmVoo = new Map();
function perguntarFicha(numero, perguntar) {
  if (fichasEmVoo.has(numero)) return fichasEmVoo.get(numero);
  const promessa = perguntar().finally(() => fichasEmVoo.delete(numero));
  fichasEmVoo.set(numero, promessa);
  return promessa;
}

// Quais seções a pessoa deixou abertas, enquanto a página estiver aberta.
let secoesAbertas = null;

// ------------------------------------------------------------
//  O QUE FOI DIGITADO E AINDA NÃO FOI SALVO SOBREVIVE À TROCA DE CONVERSA
//
//  Relato do Rodrigo em 09/10: "tudo o que eu escrevi nas observações não
//  está ficando salvo depois que eu saio da ficha e entro novamente".
//
//  A ficha é REMONTADA a cada conversa (o `key` no Painel, auditoria de
//  07/10), e o que estava digitado e não salvo ia junto com ela, sem uma
//  palavra. O caminho de todo dia é exatamente esse: escrever nas
//  observações — que ficam no alto — e clicar na conversa seguinte, com o
//  "Salvar no Vantoro" lá embaixo, fora da vista.
//
//  Agora o que não foi salvo fica guardado aqui, POR CADASTRO, enquanto a
//  página estiver aberta, e volta para a ficha quando ela é aberta de novo.
//  O botão de salvar gruda no pé da coluna e diz que há algo por salvar.
//
//  SÓ NA MEMÓRIA, e não no navegador: a ficha tem as senhas do SERASA e do
//  GOV, e elas não podem ficar gravadas no disco de uma máquina do
//  escritório. Recarregar a página pergunta antes (`beforeunload`).
// ------------------------------------------------------------
//
//  POR PESSOA (auditoria de 27/10), pela régua de `rascunhos.js`. Desde 22/10
//  o painel sai de cena quando a sessão acaba e outra pessoa pode entrar na
//  MESMA aba — e a ficha dela abriria com o que a de antes deixou por salvar,
//  senhas do SERASA e do GOV inclusive. A chave é quem entrou E o cadastro.
const rascunhosDaFicha = new Map();   // "quem:id do cadastro" → { campos: { chave: valor } }
const chaveDoRascunho = (quem, idDoCadastro) => `${quem || ""}:${idDoCadastro}`;

/** Os campos em que a tela difere do cadastro — a MESMA conta que decide o
 *  que vai ao Vantoro ao salvar, o que o rascunho guarda e quando o botão
 *  avisa. Três contas diferentes de "mudou" discordariam na hora errada. */
function camposMudados(edicao, base) {
  const mudou = {};
  TODOS_CAMPOS.forEach(({ chave }) => {
    if ((edicao[chave] || "") !== ((base || {})[chave] || "")) mudou[chave] = edicao[chave] || "";
  });
  return mudou;
}

/** O cadastro com o que tinha ficado por salvar nele. SÓ OS CAMPOS QUE
 *  VIERAM: o que não veio no cadastro não vira campo editável (a régua das
 *  observações, logo abaixo), e um rascunho não pode furar essa régua. */
function comRascunho(c, quem) {
  const guardado = c && c.id != null ? rascunhosDaFicha.get(chaveDoRascunho(quem, c.id)) : null;
  if (!guardado) return { edicao: { ...c }, voltou: false };
  const campos = Object.fromEntries(Object.entries(guardado.campos)
    .filter(([chave]) => Object.prototype.hasOwnProperty.call(c, chave)));
  const edicao = { ...c, ...campos };
  return { edicao, voltou: Object.keys(camposMudados(edicao, c)).length > 0 };
}

// RECARREGAR, FECHAR A ABA OU SAIR DO PAINEL PERGUNTA ANTES, se há rascunho
// de qualquer ficha — mesmo recolhida: o rascunho mora aqui, e não nela.
//
// MENOS NO "ATUALIZAR AGORA" (05/11): ele acabou de perguntar, dizendo o que
// se perde, e uma segunda pergunta, do navegador, seria a mesma em outras
// palavras.
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (e) => {
    if (!rascunhosDaFicha.size || recargaPedida()) return;
    e.preventDefault();
    e.returnValue = "";
  });
}

// E A ATUALIZAÇÃO SOZINHA ESPERA (05/11): o que está por salvar em qualquer
// ficha se perderia numa recarga — e é a mesma conta do botão de salvar. Ver
// `atualizacao.js`.
registrarMotivoParaEsperar(() => (rascunhosDaFicha.size ? "as alterações não salvas da ficha" : null));

/**
 * O SELO DA BLINDAGEM (25/11): "saber qual cliente já está blindado ou não".
 * A regra e a conta são do Vantoro (a tela Blindagem); o selo escreve a aba que
 * ela mostraria, o que falta e leva à tela Blindagem de lá, já pesquisada pelo
 * nome do cliente (25/11, a pedido do Rodrigo: é ali que se fazem as procurações
 * específicas; a busca de lá é pelo nome, e olha todas as abas). Sem
 * `blindagem` na resposta (um Vantoro de antes), nada: a falta do selo não pode
 * se ler como "não blindado". Ver src/blindagem.js.
 */
function SeloDaBlindagem({ cliente, C }) {
  const selo = seloDaBlindagem(cliente.blindagem);
  if (!selo) return null;
  const cor = { verde: C.verdeTexto, ambar: C.ambarTexto, vermelho: C.erroTexto, neutro: C.textSecondary }[selo.tom];
  const Icone = { completa: ShieldCheck, parcial: ShieldHalf, pendente: ShieldAlert, sem_acao: Shield }[selo.estado];
  const nomeNaBusca = String(cliente.nome || "").replace(/\s+/g, " ").trim();
  const explicacao = "Blindado: cada ação distribuída com a procuração específica assinada há menos de 1 ano "
    + "e juntada no processo. A conta é a da tela Blindagem do Vantoro.";
  return (
    <div data-blindagem={selo.estado} title={explicacao}
         style={{ background: C.listActive, borderRadius: 9, padding: "9px 12px", marginBottom: 14,
                  borderLeft: `3px solid ${cor}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
        <Icone size={16} color={cor} aria-hidden="true" style={{ flexShrink: 0 }} />
        <b data-blindagem-titulo style={{ fontSize: 13, color: cor }}>{selo.titulo}</b>
        <span data-blindagem-resumo style={{ fontSize: 12.5, color: C.textSecondary }}>· {selo.resumo}</span>
        {selo.estado !== "sem_acao" && (
          <a data-blindagem-link
             href={enderecoNoVantoro(nomeNaBusca
               ? `/cadastro/blindagem/?q=${encodeURIComponent(nomeNaBusca)}` : "/cadastro/blindagem/")}
             target="_blank" rel="noopener noreferrer"
             title="Abrir a tela Blindagem do Vantoro já com este cliente pesquisado (é lá que se fazem as procurações específicas), numa aba nova"
             style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 4,
                      fontSize: 12, color: C.link, textDecoration: "none", whiteSpace: "nowrap" }}>
            <ExternalLink size={12} /> Ver no Vantoro
          </a>
        )}
      </div>
      {selo.partes.length > 0 && (
        <div data-blindagem-partes style={{ fontSize: 12, color: C.textSecondary, marginTop: 4, lineHeight: 1.45 }}>
          {selo.partes.join(" · ")}
        </div>
      )}
    </div>
  );
}

/**
 * O REPASSE AO CLIENTE (27/11): o que foi pago e o que está por pagar de
 * repasse ao cliente, com a data de cada lançamento. Só os repasses: a comissão
 * do advogado associado e as outras despesas não entram (a conta é do Vantoro,
 * `danf.repasses`, desde 05/12). Sem `repasse` na resposta, nada. Ver src/repasse.js.
 */
function CaixaDoRepasse({ cliente, C }) {
  const r = repasseNaFicha(cliente.repasse);
  if (!r) return null;
  const cor = r.temAberto ? C.ambarTexto : C.verdeTexto;
  return (
    <div data-repasse-na-ficha={r.temAberto ? "aberto" : "pago"}
         title="Só os lançamentos de repasse ao cliente da aba Repasses (DANF) do Vantoro (o saldo a abater não entra)."
         style={{ background: C.listActive, borderRadius: 9, padding: "9px 12px", marginBottom: 14,
                  borderLeft: `3px solid ${cor}` }}>
      <b style={{ fontSize: 13, color: C.textPrimary }}>Repasse ao cliente</b>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 4, fontSize: 12.5 }}>
        <span>Pago: <b data-repasse-pago style={{ color: C.verdeTexto }}>{r.pago}</b></span>
        <span>A pagar: <b data-repasse-a-pagar style={{ color: r.temAberto ? C.ambarTexto : C.textSecondary }}>{r.aberto}</b></span>
      </div>
      {r.lancamentos.length > 0 && (
        <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 3 }}>
          {r.lancamentos.map((l, i) => (
            <div key={i} data-repasse-lancamento={l.pago ? "pago" : "aberto"}
                 style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 12, color: C.textSecondary, flexWrap: "wrap" }}>
              <span data-repasse-data style={{ minWidth: 74 }}>{l.data || "sem data"}</span>
              <span data-repasse-valor style={{ color: C.textPrimary, fontWeight: 600 }}>{l.valor}</span>
              <span style={{ color: l.pago ? C.verdeTexto : C.ambarTexto }}>{l.pago ? "pago" : (l.situacao || "a pagar")}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function FichaVantoro({ numero, nomeContato, C, estreito, sobreposta = false, quem = "", onFechar, onAviso, aoLigarCadastro, aoConversarPor }) {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [cliente, setCliente] = useState(null);
  // OS OUTROS CADASTROS QUE TAMBÉM ATENDEM POR ESTE NÚMERO.
  //
  // Mãe e filho, marido e mulher, o escritório inteiro num telefone de empresa:
  // um número serve mais de um cliente, e isso é normal. A ficha ficava com o
  // PRIMEIRO da lista e jogava fora o resto, sem dizer nada — e a API sempre
  // devolveu até cinco, exatamente porque isso acontece.
  const [candidatos, setCandidatos] = useState([]);
  const [edicao, setEdicao] = useState({});
  const [salvando, setSalvando] = useState(false);
  // A FICHA ABRIU COM O QUE TINHA FICADO POR SALVAR — é o que muda a frase
  // do pé: "você deixou isto sem salvar" não é o mesmo que "está mudando".
  const [rascunhoVoltou, setRascunhoVoltou] = useState(false);
  // O ERRO DA ÚLTIMA TENTATIVA DE LIGAR O CADASTRO AO CONTATO.
  //
  // Num espelho, e não em estado: ele é lido no mesmo passo em que é escrito
  // (quem chamou compõe a frase logo depois), e estado só chega no desenho
  // seguinte — a frase sairia sem o código na primeira vez e com o código
  // antigo na segunda, que é pior do que não ter.
  const erroDoVinculo = useRef(null);
  // A LISTA DE TELEFONES DO CADASTRO.
  //
  // Vem da ficha (`cliente.telefones`) e é trocada inteira a cada gesto: as
  // rotas devolvem a lista já refeita pelo Vantoro, que é quem sabe as regras
  // (quem é o principal, o que não pode sair). Remontá-la aqui a partir do que
  // foi clicado daria duas versões da mesma verdade, e a da tela seria a
  // errada no primeiro caso que eu não tivesse previsto.
  // ------------------------------------------------------------
  //  DE QUEM É ESTE CPF — perguntado ENQUANTO se digita
  //
  //  Relato do escritório, em 08/09: "está sendo permitido cadastrar o mesmo
  //  cliente com o mesmo CPF... o ideal é que ao digitar o CPF o sistema avise
  //  que já existe o cadastro e se o usuário quer ver a ficha".
  //
  //  O Vantoro passou a RECUSAR (vantoro#232). Mas recusar no fim é tarde: a
  //  pessoa preencheu nome, nascimento, endereço e profissão, e só então
  //  descobre que o cadastro já existia — o trabalho todo refeito à toa, e o
  //  cadastro certo continuando sem o que ela digitou.
  //
  //  `null` quer dizer "ainda não sei" e desenha nada. É diferente de "não
  //  achei", e a diferença importa: um aviso que pisca a cada tecla ensina a
  //  ignorar avisos.
  const [cpfDeOutro, setCpfDeOutro] = useState(null);
  // O ANDAMENTO DA PROCURA PELO CPF, para quem está SEM cadastro.
  //
  // `cpfDeOutro` só fala quando acha — e isso basta na ficha aberta, onde o
  // silêncio quer dizer "este CPF é livre". No número sem cadastro a pergunta
  // é outra ("ele já é cliente?"), e ali silêncio não responde nada: quem
  // digitou o CPF precisa saber se a busca foi feita e não achou, se ainda
  // está indo, ou se não deu para perguntar. Três respostas diferentes, que
  // pedem três gestos diferentes.
  //   null · "procurando" · "nao-achou" · "falhou"
  const [cpfProcura, setCpfProcura] = useState(null);
  // A PROCURA NO VANTORO, no número sem cadastro (24/11) — ver
  // `desenharBuscaNoVantoro`. O termo é o que a pessoa escreveu; a resposta
  // diz de qual termo ela é, e a de outro termo não é desenhada.
  //   estado: null · "curta" · "procurando" · "nada" · "falhou" · "achou"
  const [termoDaBusca, setTermoDaBusca] = useState("");
  const [busca, setBusca] = useState({ estado: null });
  const [tentativaDaBusca, setTentativaDaBusca] = useState(0);
  const [telefones, setTelefones] = useState([]);
  const [novoNumero, setNovoNumero] = useState("");
  const [mexendoTel, setMexendoTel] = useState(false);
  // Cliente ou parte contrária. Nasce em "cliente" porque é o caso de quase
  // todo lead — e porque um pré-cadastro sem escolha nenhuma faria o Vantoro
  // voltar a deduzir pelo documento, que é o defeito que isto conserta.
  const [papel, setPapel] = useState("cliente");
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [opcoes, setOpcoes] = useState({ estado_civil: ESTADO_CIVIL_RESERVA });
  // AS SEÇÕES ABERTAS SOBREVIVEM À TROCA DE CONVERSA. A ficha é remontada a
  // cada conversa (ver o `key` no Painel), e sem isto quem abriu "Endereço"
  // o veria fechar a cada clique na lista.
  const [abertas, setAbertas] = useState(
    () => new Set(secoesAbertas || SECOES.filter((s) => s.aberta).map((s) => s.id))
  );

  function alternar(id) {
    setAbertas((atual) => {
      const nova = new Set(atual);
      if (nova.has(id)) nova.delete(id); else nova.add(id);
      secoesAbertas = [...nova];
      return nova;
    });
  }

  // O NOME DO CADASTRO PRECISA VOLTAR PARA O CONTATO DO ZORVIN.
  //
  // O título da conversa sai de `nomeDoContato`, que já prefere
  // `contatos.vantoro_nome` ao nome que veio do WhatsApp. Só que esse campo era
  // gravado num único lugar: na ponte, quando chega mensagem E a classificação
  // em cache já venceu (sete dias). Quem preenchia a ficha aqui via o cadastro
  // certo do lado direito e o apelido do WhatsApp — "Deus", "Eu", o nome da
  // loja — continuar no cabeçalho por até uma semana.
  //
  // Agora a ficha grava na hora. É o mesmo campo, escrito pelo lado que acabou
  // de saber o nome.
  /** Liga o cadastro do Vantoro a este contato do Zorvin.
   *
   *  Devolve `true` quando o vínculo ficou gravado e `false` quando não —
   *  inclusive no caso silencioso, em que o banco responde "pronto" sem ter
   *  mexido em nenhuma linha (ver `naoGravouNada`, em `gravar.js`). */
  async function ligarContatoAoCadastro(dadosCliente) {
    const nome = (dadosCliente?.nome || "").trim();
    if (!numero || !nome) return;
    const campos = { vantoro_nome: nome };
    if (dadosCliente.id) campos.vantoro_cliente_id = dadosCliente.id;

    // COMO ESTAVA ANTES, para saber se isto é uma ESTREIA ou uma revisita.
    //
    // Sem esta leitura não há como distinguir "acabou de virar cliente" de
    // "abriu a ficha de alguém que já era". A ficha se liga ao cadastro toda
    // vez que é aberta — mandar as notas subirem em todas seria uma ida à rede
    // por abertura, à toa, para uma resposta que quase sempre é "nenhuma".
    const { data: antes } = await supabase
      .from("contatos").select("id, vantoro_cliente_id").eq("numero", numero).maybeSingle();

    // Instalação sem as colunas de vínculo: perder o vínculo é aceitável, a
    // ficha ter falhado por causa dele não é. É a mesma tolerância que a ponte
    // já tem do outro lado ao gravar.
    const r = await supabase.from("contatos")
      .update(campos).eq("numero", numero).select("id");
    if (r.error && /vantoro_/i.test(r.error.message || "")) return false;
    // O ERRO FICA GUARDADO PARA QUEM CHAMOU.
    //
    // A função devolve só um sim/não de propósito (ver logo abaixo: avisar por
    // conta própria fazia a frase ser apagada pela de quem chamou). Mas o
    // `error` é a única pista de POR QUE não ligou, e jogá-lo fora é o defeito
    // que custou uma rodada de scripts em 24/09. Ele fica aqui, e quem compõe
    // a frase final o põe nela.
    if (r.error) { erroDoVinculo.current = r.error; return false; }
    // E SE O BANCO NÃO MEXEU EM NENHUMA LINHA, o vínculo NÃO existe.
    //
    // Sem esta pergunta a ficha seguia como se tivesse ligado o cadastro ao
    // contato: avisava quem chamou, mandava as notas subirem e se desenhava
    // inteira — com `vantoro_cliente_id` continuando vazio no banco. Na
    // abertura seguinte o contato não tinha cadastro nenhum, e o relato que
    // chegou foi "faço o pré-cadastro e a ficha não aparece".
    //
    // Um `update` barrado pela regra de acesso volta SEM erro e com zero
    // linhas (ver `naoGravouNada`, em `gravar.js`) — e é justamente por isso
    // que o `if (error)` de cima não bastava.
    // ELA DEVOLVE SE LIGOU, e não avisa por conta própria.
    //
    // Escrevi primeiro com um `onAviso` aqui dentro, e a prova pegou: quem
    // chama mostra a SUA frase logo depois ("Pré-cadastro criado no Vantoro."),
    // e ela apagava a minha em menos de um segundo. A pessoa via a mensagem de
    // sucesso e ia embora — que é exatamente o defeito, com um passo a mais.
    //
    // Quem sabe qual é a frase final da ação é quem começou a ação.
    if (naoGravouNada(r)) { erroDoVinculo.current = null; return false; }
    aoLigarCadastro && aoLigarCadastro({ numero, nome, clienteId: dadosCliente.id || null });

    // O CONTATO ACABOU DE GANHAR FICHA: o que ele já tinha anotado sobe.
    //
    // Enquanto ele não era cliente, as notas internas ficavam só na conversa —
    // não havia ficha para recebê-las. Agora há, e o que foi anotado antes é
    // justamente o que alguém vai procurar: como o caso chegou, o que foi
    // combinado no primeiro contato.
    //
    // SÓ NA ESTREIA. Se já havia vínculo, não há nada de novo para subir: as
    // notas antigas já subiram quando ele virou cliente, e as novas sobem uma a
    // uma, na hora em que são escritas.
    if (antes?.id && !antes.vantoro_cliente_id && dadosCliente.id) {
      subirNotasAntigas(antes.id);
    }
    // LIGOU. Sem este `return`, a função devolveria `undefined` — falso — e o
    // caminho de sucesso passaria a mostrar a frase da falha. A prova pegou.
    erroDoVinculo.current = null;
    return true;
  }

  // SEM `await`, E DE PROPÓSITO.
  //
  // A pessoa acabou de criar o cadastro; o que ela espera ver é a ficha pronta.
  // Segurar a tela esperando o histórico subir transformaria uma consequência
  // num obstáculo — e a ponte hiberna no plano free, então essa espera pode ser
  // de quase um minuto.
  //
  // E FALHAR AQUI NÃO DESFAZ NADA. O vínculo é o que a pessoa fez; a subida é
  // consequência dele. Se a ponte estiver fora, o vínculo fica de pé e o
  // retroativo do administrador pega estas notas depois — ele é idempotente, o
  // que já subiu é reconhecido e não duplica.
  async function subirNotasAntigas(contatoId) {
    try {
      const r = await chamarPonte(`/vantoro/contato/${encodeURIComponent(contatoId)}/subir-notas`,
                                  { method: "POST" });
      // SÓ AVISA SE HOUVE O QUE SUBIR. "0 notas subiram" é ruído para quem só
      // queria cadastrar o cliente, e este aviso divide espaço com o de
      // cadastro criado, que é o que ela está esperando ler.
      if (r?.subiram > 0 && onAviso) {
        onAviso(r.subiram === 1
          ? "1 nota interna foi para o histórico do cliente."
          : `${r.subiram} notas internas foram para o histórico do cliente.`);
      }
    } catch (_e) {
      // Calado por escolha: o cadastro deu certo, e é isso que a pessoa precisa
      // saber agora. Um erro sobre notas antigas, logo depois do aviso de
      // cadastro criado, pareceria que o cadastro falhou.
    }
  }

  /** Quem já foi escolhido para ESTA conversa, ou null. */
  async function clienteJaLigado() {
    if (!numero) return null;
    // Um erro aqui não pode derrubar a ficha: numa base sem a coluna de
    // vínculo, a ficha continua funcionando — só sem a memória da escolha.
    const { data } = await supabase
      .from("contatos").select("vantoro_cliente_id").eq("numero", numero).maybeSingle();
    return data?.vantoro_cliente_id ?? null;
  }

  /** A pessoa escolheu qual dos cadastros é o desta conversa. */
  // A PERGUNTA SÓ SAI QUANDO A PESSOA PARA DE DIGITAR.
  //
  // 400ms é a pausa que separa "ainda escrevendo" de "terminei". Perguntar a
  // cada tecla seriam onze idas à rede por CPF, num serviço que hiberna — e as
  // respostas chegariam fora de ordem, fazendo o aviso aparecer e sumir.
  //
  // E O PEDIDO ANTERIOR É ABANDONADO: sem isso, a resposta de "3985066183"
  // (dez dígitos, ainda faltando um) poderia chegar DEPOIS da de "39850661836"
  // e apagar um aviso verdadeiro.
  useEffect(() => {
    const digitado = String(edicao.cpf || "").replace(/\D/g, "");
    if (digitado.length !== 11 && digitado.length !== 14) {
      setCpfDeOutro(null); setCpfProcura(null); return;
    }
    // O CPF QUE JÁ É DESTE CADASTRO NÃO É AVISO. Abrir a ficha de alguém e ver
    // "este CPF já existe" apontando para ele mesmo seria alarme falso na
    // ficha inteira, o tempo todo.
    if (cliente && String(cliente.cpf || "").replace(/\D/g, "") === digitado) {
      setCpfDeOutro(null); setCpfProcura(null); return;
    }
    let valeu = true;
    const relogio = setTimeout(async () => {
      setCpfProcura("procurando");
      try {
        const r = await chamarPonte(`/vantoro/cpf-existe?cpf=${encodeURIComponent(digitado)}`);
        if (!valeu) return;
        const achado = r && r.encontrado ? r.cliente : null;
        // O PRÓPRIO CADASTRO NÃO CONTA, de novo aqui: entre a digitação e a
        // resposta a ficha pode ter sido trocada.
        const deOutro = achado && (!cliente || String(achado.id) !== String(cliente.id))
                        ? achado : null;
        setCpfDeOutro(deOutro);
        setCpfProcura(deOutro ? null : "nao-achou");
      } catch (_) {
        // A ponte hiberna. Sem resposta, nenhum aviso — e a gravação continua
        // recusando o duplicado do lado do Vantoro, que é a trava de verdade.
        //
        // No número SEM cadastro, porém, a falha é dita: ali o CPF foi
        // digitado para PROCURAR alguém, e calar faria "não deu para
        // perguntar" parecer "ele não é cliente" — e a pessoa criaria o
        // duplicado que esta busca existe para evitar.
        if (valeu) { setCpfDeOutro(null); setCpfProcura("falhou"); }
      }
    }, 400);
    return () => { valeu = false; clearTimeout(relogio); };
  }, [edicao.cpf, cliente]);

  // ============================================================
  //  A PROCURA NO VANTORO, NO NÚMERO SEM CADASTRO (24/11)
  //
  //  Pedido do Rodrigo, com a foto do campo de CPF: "na Ficha do Vantoro,
  //  tenha a opção de pesquisa igual do Vantoro, onde podemos localizar o
  //  cliente pelo nome, CPF, e-mail, etc." O campo só achava pelo CPF, e o
  //  cliente que trocou de número nem sempre tem o CPF à mão de quem atende.
  //
  //  É A BUSCA DO PRÓPRIO VANTORO (`/vantoro/buscar`, a mesma da "Nova
  //  conversa"): nome, CPF, telefone, e-mail ou número do processo, com os
  //  números comparados só pelos dígitos. Uma segunda regra de busca aqui
  //  acharia uma coisa e o Vantoro outra.
  //
  //  A PERGUNTA SÓ SAI QUANDO A PESSOA PARA DE DIGITAR (400ms), e a resposta
  //  de um termo antigo é abandonada: "mar" chegando depois de "maria" poria
  //  na tela a lista de outra pergunta.
  //
  //  O CPF QUE NINGUÉM TEM VAI PARA O PRÉ-CADASTRO: quem procurou pelo CPF e
  //  não achou vai criar o cadastro com ele, e digitar de novo seria trabalho
  //  à toa. Só se o CPF do pré-cadastro estiver vazio: o que a pessoa já
  //  escreveu lá é dela.
  // ============================================================
  useEffect(() => {
    const termo = termoDaBusca.trim();
    if (!termo) { setBusca({ estado: null }); return undefined; }
    if (termo.length < 3) { setBusca({ estado: "curta", termo }); return undefined; }
    // "PROCURANDO" JÁ NA TECLA, e não só quando a pergunta sai: nos 400ms de
    // espera, a lista de antes ficaria na tela com cara de resposta do termo
    // novo.
    setBusca({ estado: "procurando", termo });
    let valeu = true;
    const relogio = setTimeout(async () => {
      try {
        const r = await chamarPonte(`/vantoro/buscar?q=${encodeURIComponent(termo)}`);
        if (!valeu) return;
        const achados = Array.isArray(r && r.clientes) ? r.clientes : [];
        const soltos = Array.isArray(r && r.processos_sem_cliente) ? r.processos_sem_cliente : [];
        setBusca({ estado: achados.length ? "achou" : "nada", termo, achados, soltos });
        if (!achados.length && ehCpfOuCnpj(termo)) {
          setEdicao((e) => (String(e.cpf || "").trim() ? e : { ...e, cpf: termo }));
        }
      } catch (e) {
        // A FALHA É DITA, e nunca vira "nenhum cadastro": calada, ela teria a
        // cara de "não é cliente", e a pessoa criaria o duplicado.
        if (valeu) setBusca({ estado: "falhou", termo, erro: (e && e.message) || "" });
      }
    }, 400);
    return () => { valeu = false; clearTimeout(relogio); };
  }, [termoDaBusca, tentativaDaBusca]);

  // ABRIR O CADASTRO QUE JÁ TEM ESTE CPF.
  //
  // `cpf-existe` responde POUCO de propósito — id, nome e as contagens —,
  // porque é chamado enquanto a pessoa digita. Passar esse resumo direto para
  // `escolher` desenharia uma ficha pela metade: sem processos, sem ordem de
  // serviço, sem endereço, com os campos vazios parecendo cadastro incompleto.
  //
  // Então a ficha INTEIRA é buscada aqui, e só então trocamos.
  async function abrirCadastroDeOutro(resumo) {
    if (!resumo) return;
    try {
      const r = await chamarPonte(`/vantoro/cliente/${resumo.id}`);
      const inteiro = (r && r.cliente) || null;
      if (!inteiro) throw new Error("não veio a ficha");
      setCpfDeOutro(null);
      setTermoDaBusca("");
      // ABRIR NÃO LIGA (auditoria de 27/10). Este é o "não é ele" — a mãe
      // falando pelo celular do filho, com o CPF dele na mão —, e por baixo
      // ele gravava o vínculo: a conversa dela ganhava o nome do filho e as
      // notas subiam para a ficha dele, enquanto a ficha, na abertura
      // seguinte, voltava a dizer que este número não tem cadastro (ela
      // procura pelo número). Quem quer ligar usa o "Acrescentar".
      await escolher(inteiro, { ligar: false });
      onAviso && onAviso(`Abri o cadastro de ${inteiro.nome}, só para ver — esta conversa não foi ligada a ele.`);
    } catch (e) {
      // Sem a ficha inteira NÃO SE TROCA NADA. Trocar com o resumo deixaria a
      // pessoa olhando campos vazios e concluindo que o cadastro está incompleto
      // — e ela preencheria de novo o que já existe.
      onAviso && onAviso(e.message || "Não consegui abrir o outro cadastro.");
    }
  }

  // ============================================================
  //  O CLIENTE QUE VOLTOU POR UM NÚMERO NOVO (29/09)
  //
  //  Relato do Rodrigo, com duas fotos: o CRISTIANO RIBEIRO DE JESUS tem
  //  cadastro no Vantoro com (71) 8425-3304, formatou o celular e voltou a
  //  escrever por (19) 98209-4819. A ficha procura pelo NÚMERO da conversa,
  //  então disse — corretamente — que "este número ainda não tem cadastro", e
  //  ofereceu criar um. Criar seria o duplicado: o histórico do cliente
  //  partido em dois, e a ordem de serviço dele numa ficha que não é a dele.
  //
  //  O CPF é o que não muda quando o telefone muda. Então, sem cadastro pelo
  //  número, a ficha procura pelo CPF — a mesma pergunta que já existia para
  //  avisar do CPF repetido (`cpf-existe`) — e, achando, PERGUNTA se o número
  //  novo entra no cadastro achado.
  //
  //  A ORDEM DOS PASSOS É A DECISÃO:
  //    1. a ficha INTEIRA é buscada primeiro. Se ela não vier, nada mudou —
  //       nenhum número foi pendurado num cadastro que a tela não consegue
  //       mostrar;
  //    2. o número entra no cadastro, pela mesma rota do "+ Acrescentar";
  //    3. só então esta conversa é ligada ao cadastro.
  //  Ao contrário, uma conversa ligada a um cadastro que não tem o número dela
  //  voltaria a dizer "não tem cadastro" na abertura seguinte — a ficha
  //  procura pelo número, e o vínculo sozinho não basta para ela achar.
  //
  //  O NÚMERO ENTRA COMO MAIS UM, e não como o WhatsApp principal. Trocar o
  //  principal é decisão que já tem botão próprio ("usar este como WhatsApp"),
  //  e fazê-la calada aqui mudaria por onde saem os avisos de audiência de um
  //  cliente sem ninguém ter escolhido isso.
  // ============================================================
  async function acrescentarEsteNumeroAoCadastro(resumo) {
    if (!resumo || salvando) return;
    setSalvando(true);
    esquecerFicha(numero);   // ver `criar`
    const legivel = telefoneLegivel(numero);
    try {
      // A FRASE DIZ QUE NADA MUDOU, e não só o erro da ponte. "O Vantoro não
      // respondeu" sozinho deixa a dúvida que faz clicar de novo: o número
      // entrou ou não entrou?
      let inteiro = null;
      try {
        const r0 = await chamarPonte(`/vantoro/cliente/${resumo.id}`);
        inteiro = (r0 && r0.cliente) || null;
      } catch (e) {
        throw new Error(`Não consegui abrir o cadastro de ${resumo.nome} — ${e.message} `
                        + "Nada foi alterado.");
      }
      if (!inteiro) throw new Error(`Não consegui abrir o cadastro de ${resumo.nome}. Nada foi alterado.`);

      // O NÚMERO JÁ ESTÁ LÁ — com ou sem o nono dígito, que no WhatsApp são a
      // mesma conta. Aí não há o que acrescentar, só o que ligar; mandar de
      // novo criaria a segunda escrita do mesmo número (relato de 28/09).
      const lista = listaDeTelefones(inteiro);
      const jaTinha = lista.some((t) => chaveDoNumero(t.digitos || t.numero) === chaveDoNumero(numero));
      let novaLista = lista;
      if (!jaTinha) {
        let r = null;
        try {
          r = await chamarPonte(`/vantoro/cliente/${inteiro.id}/telefones`,
                                { method: "POST", body: JSON.stringify({ numero: legivel }) });
        } catch (e) {
          throw new Error(`Não consegui acrescentar ${legivel} ao cadastro de ${inteiro.nome} — `
                          + `${e.message} Esta conversa continua sem ficha.`);
        }
        if (r && Array.isArray(r.telefones)) novaLista = r.telefones;
      }

      setCpfDeOutro(null);
      setCpfProcura(null);
      setTermoDaBusca("");
      setCliente(inteiro);
      const comOGuardado = comRascunho(inteiro, quem);
      setEdicao(comOGuardado.edicao);
      setRascunhoVoltou(comOGuardado.voltou);
      setTelefones(novaLista);
      const ligou = await ligarContatoAoCadastro(inteiro);
      const feito = jaTinha
        ? `${legivel} já estava no cadastro de ${inteiro.nome}.`
        : `Acrescentei ${legivel} ao cadastro de ${inteiro.nome}.`;
      const naoLigou = `${feito} Mas não consegui ligar esta conversa a esse cadastro aqui — `
                     + "a ficha pode não aparecer sozinha na próxima vez.";
      onAviso && onAviso(ligou
        ? `${feito} Esta conversa agora abre essa ficha.`
        : erroDoVinculo.current
            ? comOCodigo(naoLigou, erroDoVinculo.current, "ligar o cadastro ao contato")
            : naoLigou);
    } catch (e) {
      onAviso && onAviso(e.message || "Não consegui acrescentar o número ao cadastro.");
    } finally {
      setSalvando(false);
    }
  }

  async function escolher(c, { ligar = true } = {}) {
    setCliente(c);
    const comOGuardado = comRascunho(c, quem);
    setEdicao(comOGuardado.edicao);
    setRascunhoVoltou(comOGuardado.voltou);
    // A LISTA DE TELEFONES VEM JUNTO. Só `buscar` a preenchia, e escolher um
    // cadastro por outro caminho (a lista de candidatos, o CPF de outro)
    // desenhava a ficha nova com a lista de telefones da ANTERIOR — ou vazia.
    setTelefones(listaDeTelefones(c));
    // A ESCOLHA FICA GRAVADA, e é o que faz a pergunta não voltar amanhã. É o
    // mesmo campo que já guardava o vínculo; a diferença é que agora ele é uma
    // resposta de alguém, e não um sorteio.
    // O retorno é ignorado aqui de propósito: esta é a resposta a uma pergunta
    // de escolha de cadastro, e a frase que interessa já foi dada. Falhando o
    // vínculo, quem cria ou salva logo em seguida é que avisa.
    if (ligar) await ligarContatoAoCadastro(c);
  }

  async function buscar(forcar = false) {
    setCarregando(true);
    setErro("");
    try {
      // O GUARDADO SÓ VALE NA ABERTURA. `forcar` é o botão de atualizar, e
      // também o que qualquer conserto futuro deve usar depois de gravar.
      let r = forcar ? null : fichaGuardada(numero);
      if (!r) {
        const geracao = geracaoDaFicha.get(numero) || 0;
        r = await (forcar
          ? chamarPonte(`/vantoro/cliente?telefone=${encodeURIComponent(numero || "")}`)
          : perguntarFicha(numero, () => chamarPonte(`/vantoro/cliente?telefone=${encodeURIComponent(numero || "")}`)));
        // SÓ GUARDA O QUE DEU CERTO: um erro cai no `catch` e não chega aqui,
        // senão uma oscilação de rede ficaria grudada por cinco minutos. E
        // só o que foi perguntado DEPOIS da última gravação (`geracaoDaFicha`).
        if ((geracaoDaFicha.get(numero) || 0) === geracao) guardarFicha(numero, r);
      }
      const todos = r.clientes || [];
      if (r.opcoes?.estado_civil?.length) setOpcoes(r.opcoes);
      setCandidatos(todos);

      // QUAL DELES É O DESTA CONVERSA.
      //
      // Antes era `clientes[0]` — o primeiro da lista, que a API ordena pelo
      // cadastro mais recente. Com mãe e filho no mesmo número, isso quer dizer
      // "quem foi cadastrado por último", que não é uma resposta: é um sorteio.
      // E o sorteio decidia para QUEM iam as notas internas daquela conversa.
      //
      // A regra agora tem três degraus, do mais confiável ao menos:
      //   1. quem já foi ESCOLHIDO nesta conversa (fica gravado no contato);
      //   2. havendo um só candidato, é ele — nada a decidir;
      //   3. havendo vários e nenhum escolhido, NÃO SE ESCOLHE. A ficha
      //      pergunta.
      const jaEscolhido = await clienteJaLigado();
      let casa = todos.find((c) => String(c.id) === String(jaEscolhido));
      // A CONVERSA LIGADA A UM CADASTRO QUE NÃO TEM ESTE NÚMERO (22/12).
      // Relato do Rodrigo: a conversa estava ligada à ficha (pelo CPF, pela
      // "Acrescentar", pelo Quazar), as etiquetas e a faixa da OS vinham dela,
      // e a coluna dizia "não tem cadastro" — porque a busca é pelo telefone,
      // e o telefone não está na ficha. O vínculo gravado vale: a ficha
      // inteira é lida pelo id. Falhando, segue a busca pelo telefone.
      if (!casa && jaEscolhido) {
        try {
          const f = await lerFichaInteira(jaEscolhido, (id) => chamarPonte(`/vantoro/cliente/${encodeURIComponent(id)}`));
          if (f && f.cliente) { casa = f.cliente; setCandidatos([...todos, f.cliente]); }
        } catch (_) { /* sem a ficha pelo vínculo, vale o que o telefone achou */ }
      }
      const achado = casa || (todos.length === 1 ? todos[0] : null);

      setCliente(achado);
      setTelefones(listaDeTelefones(achado));
      // O QUE FICOU POR SALVAR VOLTA — menos no Atualizar (`forcar`), que é
      // justamente o gesto de trocar o digitado pelo que está no Vantoro, e
      // que pergunta antes.
      const comOGuardado = achado && !forcar ? comRascunho(achado, quem) : { edicao: achado ? { ...achado } : {}, voltou: false };
      setEdicao(comOGuardado.edicao);
      setRascunhoVoltou(comOGuardado.voltou);
      // Só ABRIR a ficha já conserta o nome da conversa. Sem isto, os contatos
      // que ficaram para trás só se acertariam quando alguém os editasse — e
      // ninguém edita uma ficha que já está certa.
      if (achado) ligarContatoAoCadastro(achado);
      if (achado) completarComAFichaInteira(achado);
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }

  // O REPASSE E A BLINDAGEM VÊM DA FICHA INTEIRA (27/11). A busca por telefone
  // (`/clientes/buscar`) devolve o resumo de cada achado, e o resumo não leva
  // nenhum dos dois: seria uma ida ao Andon e ao banco por achado. Achado o
  // cliente desta conversa, a ficha inteira (`/vantoro/cliente/:id`, a mesma
  // pergunta da faixa do repasse, guardada por cinco minutos em repasse.js)
  // completa os dois, sem tocar no que se edita. Falhando, a ficha fica como
  // estava: sem a caixa, e sem dizer "não tem repasse".
  async function completarComAFichaInteira(achado) {
    if (!achado || !achado.id || ("repasse" in achado && "blindagem" in achado)) return;
    try {
      const r = await lerFichaInteira(achado.id, (id) => chamarPonte(`/vantoro/cliente/${encodeURIComponent(id)}`));
      const inteiro = r && r.cliente;
      if (!inteiro) return;
      setCliente((atual) => (atual && String(atual.id) === String(achado.id)
        ? { ...atual, ...(inteiro.repasse !== undefined ? { repasse: inteiro.repasse } : {}),
            ...(inteiro.blindagem !== undefined ? { blindagem: inteiro.blindagem } : {}) }
        : atual));
    } catch (_) { /* a ficha fica como estava */ }
  }

  // TROCOU DE NÚMERO, A ESCOLHA DE PAPEL VOLTA AO PADRÃO.
  //
  // HOJE ISTO NUNCA DISPARA, e está aqui de propósito. Quem garante a escolha
  // limpa é o painel, que REMONTA a ficha a cada troca de conversa (`key` pelo
  // número) — um detalhe de OUTRO arquivo, a 6.000 linhas daqui.
  //
  // O que não pode acontecer é a marca "parte contrária" sobrar para o próximo
  // atendimento: o lead seguinte nasceria como réu, sem ordem de serviço, sem
  // tarefa no pool e sem aviso nenhum — quem atendeu juraria ter criado um
  // cliente. Uma garantia desse tamanho não fica pendurada num detalhe alheio
  // que ninguém lembra de conferir ao mexer.
  //
  // A CAIXA DA TAREFA VOLTA DESMARCADA PELO MESMO MOTIVO: marcada num
  // atendimento e esquecida, ela abriria ordem com tarefa no pool para o lead
  // seguinte sem ninguém ter pedido.
  useEffect(() => { setPapel("cliente"); if (numero) buscar(); /* eslint-disable-next-line */ }, [numero]);

  // O RASCUNHO ACOMPANHA A TELA: a cada tecla, o que difere do cadastro fica
  // guardado; nada diferindo (salvou, descartou, desfez à mão), ele some.
  //
  // E SÓ AQUI, com a ficha montada, ele some. `salvar` não o apaga por conta
  // própria, e não é descuido: se a pessoa trocou de conversa com o "Salvar"
  // a caminho e voltou antes de ele terminar, a ficha nova pode ter lido o
  // cadastro de ANTES da gravação — e é o rascunho que faz o texto
  // continuar na tela, com o aviso de salvar, em vez de sumir.
  useEffect(() => {
    if (!cliente || cliente.id == null) return;
    const mudou = camposMudados(edicao, cliente);
    if (Object.keys(mudou).length) rascunhosDaFicha.set(chaveDoRascunho(quem, cliente.id), { campos: mudou });
    else rascunhosDaFicha.delete(chaveDoRascunho(quem, cliente.id));
  }, [edicao, cliente, quem]);

  // A TAREFA "Cadastro de ações do cliente" NÃO NASCE DO PRÉ-CADASTRO (24/11,
  // pedido do Rodrigo: "essa tarefa só deve ser criada automaticamente após o
  // lançamento de uma nova venda"). A caixa que a pedia saiu, e o pedido leva
  // sempre `criar_tarefa_cadastro: false`. A frase só fala da tarefa se o
  // Vantoro disser que a criou mesmo assim (`tarefa_cadastro: true`): aí ela
  // está na fila sem venda nenhuma, e quem criou precisa saber.
  function fraseDoCriado(tarefa) {
    return "Pré-cadastro criado no Vantoro."
      + (tarefa === true ? " O Vantoro criou também a tarefa “Cadastro de ações do cliente”, que deveria nascer só com a venda — confira na ficha de lá." : "");
  }

  async function criar() {
    setSalvando(true);
    // GRAVOU, ESQUECE O GUARDADO. Sem isto, voltar a esta conversa dentro dos
    // cinco minutos mostraria o cadastro de ANTES — a tela desmentindo o que a
    // pessoa acabou de fazer.
    esquecerFicha(numero);
    try {
      const r = await chamarPonte("/vantoro/cliente", {
        method: "POST",
        body: JSON.stringify({
          nome: (edicao.nome || nomeContato || "").trim() || "Sem nome",
          telefone: numero,
          cpf: edicao.cpf || "",
          // O PAPEL DECIDE SE NASCE UMA ORDEM DE SERVIÇO.
          //
          // Pedido do escritório: "ao fazer o pré-cadastro do Lead pelo Zorvin,
          // precisa ter a opção de cliente ou réu". Antes o Vantoro deduzia
          // pelo documento — CPF virava cliente, CNPJ virava parte contrária —,
          // e errava nos dois sentidos: a empresa cliente ficava sem ordem de
          // serviço, e a pessoa que é réu ganhava uma, com tarefa no pool para
          // alguém trabalhar o adversário como se fosse cliente.
          //
          // Quem está falando com o lead é o único, em todo o sistema, que sabe
          // a resposta. É aqui que ela é dada.
          papel,
          // SEMPRE false, e escrito (24/11): a tarefa "Cadastro de ações do
          // cliente" nasce com o lançamento da venda, no Vantoro. Escrito, e
          // não omitido: sem a chave, o Vantoro decidiria sozinho.
          criar_tarefa_cadastro: false,
        }),
      });
      setCliente(r.cliente);
      setEdicao({ ...r.cliente });
      // A LISTA DE TELEFONES DO QUE NASCEU (auditoria de 27/10), pela régua de
      // `escolher`: sem ela, a ficha nova desenhava a lista de antes — vazia,
      // num pré-cadastro —, e o "conversar por este" e o "+ Acrescentar"
      // trabalhavam sobre um cadastro que a tela não mostrava.
      setTelefones(listaDeTelefones(r.cliente));
      const ligou = await ligarContatoAoCadastro(r.cliente);
      // O CADASTRO NASCEU LÁ; O VÍNCULO É DAQUI. Dizer só "criado" quando o
      // segundo não gravou é o relato de 24/09: o pré-cadastro existe no
      // Vantoro, e na abertura seguinte o contato não tem ficha nenhuma.
      const naoLigou = "Criei no Vantoro, mas não consegui ligá-lo a este contato aqui — "
                     + "a ficha não vai aparecer sozinha.";
      onAviso && onAviso(
        !ligou ? (erroDoVinculo.current
                   ? comOCodigo(naoLigou, erroDoVinculo.current, "ligar o pré-cadastro ao contato")
                   : naoLigou)
        : r.criado ? fraseDoCriado(r.tarefa_cadastro)
        : "Já existia no Vantoro.");
    } catch (e) {
      onAviso && onAviso(e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function salvar() {
    if (!cliente) return;
    setSalvando(true);
    esquecerFicha(numero);   // ver `criar`
    // O QUE ESTAVA NA TELA NO CLIQUE — é o que vai ao Vantoro, e é contra
    // ele que a volta mede o que foi digitado DEPOIS (ver abaixo).
    const enviado = edicao;
    try {
      const mudou = camposMudados(edicao, cliente);
      if (!Object.keys(mudou).length) { onAviso && onAviso("Nada foi alterado."); return; }
      const r = await chamarPonte(`/vantoro/cliente/${cliente.id}`, {
        method: "PATCH",
        body: JSON.stringify(mudou),
      });
      // DE NOVO, DEPOIS: uma ficha aberta enquanto a gravação ia (a pessoa
      // trocou de conversa e voltou) guardou o cadastro de ANTES dela.
      esquecerFicha(numero);
      setCliente(r.cliente);
      // O QUE FOI DIGITADO COM A GRAVAÇÃO NO AR FICA (auditoria de 28/10).
      // Os campos não travam enquanto salva, e a ponte que hiberna leva
      // segundos: trocar a tela inteira pelo cadastro gravado apagava o
      // acréscimo — e o rascunho junto, porque a tela ficava igual ao
      // cadastro —, com a frase dizendo "Cadastro atualizado". Agora só o
      // que não mudou depois do clique vem do Vantoro; o resto continua por
      // salvar, com o aviso do pé.
      setEdicao((atual) => ({ ...r.cliente, ...camposMudados(atual, enviado) }));
      setRascunhoVoltou(false);
      const ligou = await ligarContatoAoCadastro(r.cliente);
      const naoLigou = "Atualizei no Vantoro, mas não consegui ligá-lo a este contato aqui.";
      onAviso && onAviso(ligou ? "Cadastro atualizado no Vantoro."
        : erroDoVinculo.current
            ? comOCodigo(naoLigou, erroDoVinculo.current, "ligar o cadastro ao contato")
            : naoLigou);
    } catch (e) {
      onAviso && onAviso(e.message);
    } finally {
      setSalvando(false);
    }
  }

  // CEP completo: puxa o endereço e preenche o resto. Falhou? Segue sem avisar
  // com alarde — os campos continuam lá para digitar.
  async function aoDigitarCep(valor) {
    const mascarado = mascaraCep(valor);
    setEdicao((e) => ({ ...e, cep: mascarado }));
    if (mascarado.replace(/\D/g, "").length !== 8) return;
    setBuscandoCep(true);
    try {
      const achado = await buscarCep(mascarado);
      if (achado) setEdicao((e) => ({ ...e, ...achado }));
      else onAviso && onAviso("CEP não encontrado. Preencha o endereço à mão.");
    } catch {
      onAviso && onAviso("Não consegui consultar o CEP agora. Preencha à mão.");
    } finally {
      setBuscandoCep(false);
    }
  }

  // O QUE FOI DIGITADO E AINDA NÃO FOI GRAVADO.
  //
  // Esta ficha é um formulário: CPF, endereço, nascimento, profissão, senhas.
  // Fechar descartava tudo, calado. Quem preencheu meia ficha e tocou no X sem
  // querer perdia o trabalho e não recebia nem um aviso — e nem sabia que
  // tinha perdido, porque a coluna simplesmente sumia.
  //
  // A comparação é a MESMA que `salvar()` usa para decidir o que mandar ao
  // Vantoro. Duas contas diferentes de "mudou" acabariam discordando, e a
  // pergunta apareceria na hora errada — que é o jeito de ensinar as pessoas a
  // clicar em "sim" sem ler.
  function mudouAlgumaCoisa() {
    if (!cliente) return false;
    return Object.keys(camposMudados(edicao, cliente)).length > 0;
  }

  // RECOLHER NÃO DESCARTA MAIS, e por isso não pergunta: o que não foi salvo
  // fica guardado (`rascunhosDaFicha`) e volta quando a ficha é aberta de
  // novo. A pergunta antiga dizia "fechar agora descarta o que foi digitado",
  // e passaria a mentir.
  function tentarFechar() {
    onFechar();
  }

  // DESCARTAR É O ÚNICO GESTO QUE APAGA O QUE FOI DIGITADO — e pergunta,
  // porque mora ao lado do "Salvar" e um clique errado ali perderia um
  // parágrafo de observações.
  function descartar() {
    if (!cliente) return;
    if (!window.confirm("Descartar o que foi digitado nesta ficha e voltar ao que está no Vantoro?")) return;
    setEdicao({ ...cliente });
    setRascunhoVoltou(false);
  }

  const rotulo = { fontSize: 11, color: C.textSecondary, marginBottom: 3, display: "block" };
  const campo = {
    width: "100%", boxSizing: "border-box", background: C.inputBg, color: C.textPrimary,
    border: `1px solid ${C.divider}`, borderRadius: 7, padding: "7px 9px", fontSize: 13.5,
  };
  const botao = {
    display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
    border: "none", borderRadius: 8, padding: "9px 14px", fontSize: 13.5,
    fontWeight: 600, cursor: "pointer", background: C.botao, color: "#fff",
  };
  const cabecalhoSecao = {
    display: "flex", alignItems: "center", gap: 6, width: "100%", border: "none",
    background: "transparent", color: C.textPrimary, cursor: "pointer",
    padding: "9px 0", fontSize: 12.5, fontWeight: 600, textAlign: "left",
  };

  // O CAMPO QUE NÃO VEIO NÃO VIRA CAMPO VAZIO. Um cadastro aberto sem a
  // chave desenharia a caixa em branco — e o que se digitasse ali
  // SOBRESCREVERIA no Vantoro o que existe e não chegou. Vale para as
  // observações (um Vantoro mais antigo, um resumo curto) e para as senhas,
  // que o Vantoro não manda a quem não pode vê-las: elas não vêm vazias,
  // não vêm. Os outros campos ficam como sempre foram.
  function naoVeio(c) {
    return Boolean((c.multilinha || c.senha) && cliente
      && !Object.prototype.hasOwnProperty.call(cliente, c.chave));
  }

  function desenharCampo(c) {
    // O CAMPO "OUTRO WHATSAPP" VIRA A LISTA num cadastro que já existe. Deixar
    // os dois na tela mostraria o mesmo número em dois lugares, com regras
    // diferentes — e a pessoa não teria como saber qual dos dois vale.
    if (c.chave === "telefone2" && cliente) return desenharTelefones();
    // A SENHA QUE NÃO VEIO É UMA CAIXA CINZA, no desenho do "WhatsApp desta
    // conversa", que é o jeito desta ficha de dizer "isto não se edita
    // aqui". Uma frase de três linhas por senha, no alto da ficha de toda
    // conversa de quem não pode vê-las, seria ruído que se aprende a pular.
    if (c.senha && naoVeio(c)) {
      return (
        <div key={c.chave} data-campo-ausente={c.chave} style={{ marginBottom: 10 }}>
          <label style={rotulo}>{c.rotulo}</label>
          <div style={{ ...campo, background: C.headerBar, color: C.textSecondary }}
               title="O Vantoro só manda as senhas a quem pode vê-las. Para não apagar a senha que estiver lá, ela não pode ser editada daqui.">
            Não veio do Vantoro
          </div>
        </div>
      );
    }
    if (naoVeio(c)) {
      return (
        <div key={c.chave} data-campo-ausente={c.chave} style={{ marginBottom: 10 }}>
          <label style={rotulo}>{c.rotulo}</label>
          <div style={{ fontSize: 12.5, color: C.textSecondary, lineHeight: 1.5 }}>
            O Vantoro não mandou este campo agora. Para não apagar o que está
            lá, ele não pode ser editado daqui — veja no Vantoro.
          </div>
        </div>
      );
    }
    const lista = c.opcoes ? (opcoes[c.opcoes] || []) : null;
    return (
      <div key={c.chave} style={{ marginBottom: 10 }}>
        <label style={rotulo}>{c.rotulo}{c.dica ? ` (${c.dica})` : ""}</label>
        {lista ? (
          <select data-campo={c.chave} style={campo} value={edicao[c.chave] || ""}
                  onChange={(e) => setEdicao({ ...edicao, [c.chave]: e.target.value })}>
            <option value="">—</option>
            {lista.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
          </select>
        ) : c.multilinha ? (
          // QUEBRA DE LINHA É CONTEÚDO aqui: as observações vêm do Vantoro
          // escritas em parágrafos, e um <input> as juntaria numa linha só —
          // e gravaria assim de volta, apagando os parágrafos de quem
          // escreveu lá.
          <textarea data-campo={c.chave} rows={5}
                    style={{ ...campo, resize: "vertical", minHeight: 90, lineHeight: 1.45,
                             fontFamily: "inherit", whiteSpace: "pre-wrap" }}
                    value={edicao[c.chave] || ""}
                    onChange={(e) => setEdicao({ ...edicao, [c.chave]: e.target.value })} />
        ) : (
          <input data-campo={c.chave} style={campo} value={edicao[c.chave] || ""}
                 inputMode={(c.data || c.cep) ? "numeric" : undefined}
                 placeholder={c.data ? "DD/MM/AAAA" : c.cep ? "00000-000" : undefined}
                 onChange={(e) => {
                   const v = e.target.value;
                   if (c.cep) { aoDigitarCep(v); return; }
                   setEdicao({
                     ...edicao,
                     [c.chave]: c.data ? mascaraData(v) : c.minusculo ? v.toLowerCase() : v,
                   });
                 }} />
        )}
        {c.cep && buscandoCep && (
          <div style={{ fontSize: 11, color: C.textSecondary, marginTop: 3 }}>Buscando endereço…</div>
        )}
        {c.chave === "cpf" && desenharCpfDeOutro()}
        {c.chave === "telefone2" && desenharOutrosNumeros()}
      </div>
    );
  }

  // "CONVERSAR POR ESTE NÚMERO".
  //
  // Quem tem dois números tem dois WhatsApp, e o atendimento continua no que
  // responder. Antes disto, falar pelo outro número era sair da conversa, abrir
  // "Novo contato", copiar o número da ficha e colar — quatro passos para uma
  // coisa que a ficha já sabia.
  //
  // Sai da lista o que já é ESTA conversa. O cadastro guarda o mesmo aparelho
  // escrito de jeitos diferentes o tempo todo — "(11) 99730-3331" num campo e
  // "5511997303331" no outro —, e sem comparar por chave o botão apareceria
  // oferecendo abrir a conversa em que a pessoa já está.
  //
  // Vale para os DOIS lados: a ficha abre pelo número da conversa, que tanto
  // pode ser o principal do cadastro quanto o segundo. Olhar só `telefone2`
  // deixaria sem botão justamente quem já está falando pelo segundo.
  //
  // Lê de `edicao`, e não de `cliente`: é o que está escrito na tela. Quem
  // acabou de digitar o número do filho não precisa salvar antes de ligar para
  // ele — e o botão diz qual número vai abrir, então não há dúvida sobre o que
  // o clique faz.
  // ------------------------------------------------------------
  //  OS TRÊS GESTOS DOS TELEFONES
  //
  //  Todos passam pela ponte, e todos recebem A LISTA REFEITA de volta. Quem
  //  decide o que aconteceu é o Vantoro: ele é que sabe que o último número
  //  não sai, que só há um principal, e que trocar o WhatsApp não apaga o
  //  número velho. A tela desenha a resposta em vez de adivinhá-la.
  //
  //  O ERRO APARECE EM LETRAS. Um gesto que falha em silêncio faz a pessoa
  //  clicar de novo, e de novo — e concluir que o sistema não grava telefone.
  // ------------------------------------------------------------
  async function mexerNosTelefones(caminho, opcoes, aviso) {
    if (!cliente || mexendoTel) return;
    setMexendoTel(true);
    esquecerFicha(numero);   // ver `criar`
    try {
      const r = await chamarPonte(`/vantoro/cliente/${cliente.id}/telefones${caminho}`, opcoes);
      if (r && Array.isArray(r.telefones)) setTelefones(r.telefones);
      if (r && r.aviso) onAviso && onAviso(r.aviso);
      else if (aviso) onAviso && onAviso(aviso);
    } catch (e) {
      onAviso && onAviso(e.message || "Não consegui mexer nos telefones.");
    } finally {
      setMexendoTel(false);
    }
  }

  // ============================================================
  //  ACRESCENTAR UM NÚMERO QUE JÁ ESTÁ AÍ, COM OUTRA ROUPA
  //
  //  RELATO DE 28/09, e a tela ficou calada do começo ao fim. O Rodrigo
  //  acrescentou (71) 99001-2345 numa ficha que já tinha (71) 9001-2345, o
  //  número novo apareceu na lista, e não havia como conversar por ele. Ele
  //  procurou o defeito; não havia nenhum.
  //
  //  AS DUAS SÃO A MESMA LINHA. O painel sabe disso — `chaveDoNumero` junta
  //  as formas com e sem o nono dígito de propósito, e é o que impede o mesmo
  //  cliente de virar duas conversas. Por isso o botão "conversar por este"
  //  não aparece: ele abriria a conversa em que a pessoa já está.
  //
  //  O CÓDIGO ESTAVA CERTO E A TELA ESTAVA ERRADA. Esta é a forma que este
  //  projeto já encontrou três vezes, agora numa quarta roupa: antes ela
  //  desenhou ausência no lugar de falha, sucesso no lugar de falha, e falha
  //  sem causa; aqui ela desenha SILÊNCIO no lugar de uma explicação. O
  //  resultado é o mesmo — alguém procura defeito onde não há.
  //
  //  Então a ficha passa a DIZER. E ela diz ANTES de gravar: acrescentar uma
  //  segunda escrita do mesmo número não conserta nada e deixa a lista com
  //  duas linhas que parecem dois telefones.
  // ============================================================
  async function acrescentarTelefone() {
    const numero = (novoNumero || "").trim();
    if (!numero) return;

    // A COMPARAÇÃO É PELA CHAVE, e não pelo texto: é justamente a diferença
    // de escrita que engana o olho, e a chave é o que o resto do painel usa
    // para decidir se dois números são a mesma pessoa.
    const chaveNova = chaveDoNumero(numero);
    const igual = telefones.find((t) => chaveDoNumero(t.digitos || t.numero) === chaveNova);
    if (igual) {
      const jaEsta = telefoneLegivel(igual.digitos || igual.numero);
      const novo = telefoneLegivel(numero);
      onAviso && onAviso(novo === jaEsta
        ? `${jaEsta} já está nesta ficha.`
        // A FRASE DIZ O PORQUÊ, e não só "não dá". Sem o motivo, quem lê
        // conclui que o programa recusou por implicância e tenta de novo
        // escrevendo de outro jeito — que foi o caminho do relato.
        : `${novo} é a MESMA linha de ${jaEsta} — no WhatsApp o nono dígito `
          + `não muda a conta, e o Zorvin já trata as duas como uma só. `
          + `Não há uma segunda conversa para acrescentar.`);
      setNovoNumero("");
      return;
    }

    await mexerNosTelefones("", { method: "POST", body: JSON.stringify({ numero }) },
                            "Número acrescentado.");
    setNovoNumero("");
  }

  const editarTelefone = (t, campos, aviso) =>
    mexerNosTelefones(`/${t.id}`, { method: "PATCH", body: JSON.stringify(campos) }, aviso);

  function tirarTelefone(t) {
    // CONFIRMAR ANTES DE TIRAR. O número é o que liga a conversa ao cadastro:
    // tirar o errado não quebra nada na hora, e a falta só aparece dias depois,
    // quando a pessoa escrever por ele e a ficha não abrir.
    if (!window.confirm(`Tirar ${telefoneLegivel(t.digitos || t.numero)} deste cadastro?`)) return;
    return mexerNosTelefones(`/${t.id}`, { method: "DELETE" }, "Número removido.");
  }

  // ------------------------------------------------------------
  //  A LISTA DE TELEFONES NA FICHA
  //
  //  Os três pedidos de 04/09 aparecem aqui, e é a única tela em que eles são
  //  visíveis para quem atende:
  //
  //    1. "está cadastrado em dois ou mais CPF, e poder escolher de quem é o
  //        telefone" -> o aviso âmbar e o botão "não é dela".
  //    2. "o principal e pelo menos mais dois" -> a lista cresce.
  //    3. "alteração do número de WhatsApp pelo Zorvin" -> "usar este".
  //
  //  SÓ EM CADASTRO QUE JÁ EXISTE. Num pré-cadastro não há id para pendurar
  //  telefone nenhum, e o campo de sempre continua servindo.
  // ------------------------------------------------------------
  // ------------------------------------------------------------
  //  A LISTA, MESMO CONTRA UM VANTORO ANTIGO
  //
  //  `cliente.telefones` só existe depois do #228. O painel e o Vantoro são
  //  publicados por caminhos diferentes, e o painel pode subir primeiro — numa
  //  publicação atrasada, numa reversão, num dia em que a Render falhe num e
  //  não no outro.
  //
  //  Sem esta queda, nesse intervalo a ficha ficaria SEM TELEFONE NENHUM: os
  //  campos antigos deixaram de ser desenhados (a lista tomou o lugar deles) e
  //  a lista viria vazia. O cliente pareceria não ter número.
  //
  //  Quem cai aqui não tem `id` de linha, e por isso não ganha os botões que
  //  precisam de um: trocar o principal, dizer de quem é o aparelho, tirar.
  //  Mostrar botão que vai falhar é pior do que não mostrar — a pessoa clica,
  //  nada acontece, e ela conclui que o sistema não grava telefone.
  //
  //  Foi a suíte que apontou isto: a prova da ficha responde com um cadastro
  //  sem `telefones`, e o botão de conversar pelo outro número sumiu.
  function listaDeTelefones(c) {
    if (!c) return [];
    if (Array.isArray(c.telefones) && c.telefones.length) return c.telefones;
    const vistos = new Set();
    const saida = [];
    for (const [bruto, principal] of [[c.telefone, true], [c.telefone2, false]]) {
      const d = chaveDoNumero(bruto);
      if (!d || vistos.has(d)) continue;
      vistos.add(d);
      saida.push({ id: null, numero: bruto, digitos: d, principal,
                   proprio: true, dono: "", observacao: "", usado_por: [] });
    }
    return saida;
  }

  // ------------------------------------------------------------
  //  "ESTE CPF JÁ É DE OUTRO CADASTRO" — e o botão de ir até ele
  //
  //  O pedido tinha duas metades, e a segunda é a que evita o duplicado: "e se
  //  o usuário quer ver a ficha do cadastro". Avisar sem oferecer o caminho faz
  //  a pessoa procurar quem é na outra tela — e o mais provável é que ela
  //  desista e crie o duplicado por outro caminho.
  //
  //  O QUE FAZ RECONHECER O CADASTRO vai junto: quem tem 17 processos é cliente
  //  antigo, quem tem zero pode ser um pré-cadastro esquecido. É o que decide se
  //  vale abrir a ficha ou se foi engano de digitação.
  // ------------------------------------------------------------
  function desenharCpfDeOutro() {
    if (!cpfDeOutro) return null;
    // AS CORES SAEM DA PALETA (`C`), e nao de um `modo` claro/escuro.
    //
    // Eu escrevi `modo === "escuro"` aqui, copiando de uma parte do Painel — e
    // essa variavel NAO EXISTE neste arquivo. O resultado nao era um aviso
    // feio: era `modo is not defined`, e a FICHA INTEIRA deixava de desenhar.
    // A prova pegou pelo `pageerror`; sem ela, isso chegaria ao escritorio
    // como "a ficha do cliente parou de abrir".
    //
    // Ambar na borda e no texto funciona nos dois temas, e o fundo e o do
    // proprio painel — que ja acompanha o tema.
    const AMBAR = "#d4a017";
    const pedacos = [];
    if (cpfDeOutro.processos) pedacos.push(`${cpfDeOutro.processos} ação(ões)`);
    if (cpfDeOutro.documentos) pedacos.push(`${cpfDeOutro.documentos} documento(s)`);
    if (cpfDeOutro.telefone) pedacos.push(telefoneLegivel(cpfDeOutro.telefone));
    return (
      <div data-cpf-de-outro={cpfDeOutro.id}
           style={{ marginTop: 6, borderRadius: 8, padding: "8px 10px",
                    border: `1px solid ${AMBAR}`,
                    background: C.panel, color: C.textPrimary,
                    fontSize: 12.5, lineHeight: 1.5 }}>
        <div>
          Este CPF já é do cadastro de <b>{cpfDeOutro.nome}</b>
          {pedacos.length ? ` — ${pedacos.join(" · ")}` : ""}.
        </div>
        <div style={{ marginTop: 3 }}>
          Dois cadastros da mesma pessoa partem o histórico em dois.
        </div>
        <button data-ver-cadastro={cpfDeOutro.id}
                onClick={() => abrirCadastroDeOutro(cpfDeOutro)}
                style={{ marginTop: 6, border: `1px solid ${AMBAR}`, borderRadius: 7,
                         background: "transparent", color: AMBAR, cursor: "pointer",
                         fontSize: 12.5, fontWeight: 700, padding: "5px 10px" }}>
          Abrir o cadastro de {cpfDeOutro.nome}
        </button>
      </div>
    );
  }

  // ------------------------------------------------------------
  //  A PROCURA NO VANTORO (24/11): o que ela respondeu
  //
  //  Cada resposta diz o que fazer a seguir, como a do CPF:
  //    procurando → espere;
  //    achou      → é a mesma pessoa? acrescente este número, ou só abra;
  //    nada       → pode criar o pré-cadastro;
  //    falhou     → NÃO conclua que não é cliente: tente de novo.
  // ------------------------------------------------------------
  function desenharBuscaNoVantoro() {
    const miudo = { fontSize: 12, lineHeight: 1.45, color: C.textSecondary, marginTop: 4 };
    const b = busca;
    if (!b.estado) return null;
    // A RESPOSTA DE OUTRO TERMO NÃO É DESENHADA: entre a tecla e os 400ms, a
    // lista de antes diria que é a resposta do que acabou de ser escrito.
    if (b.estado !== "curta" && b.termo !== termoDaBusca.trim()) {
      return <div data-busca-no-vantoro="procurando" style={miudo}>Procurando no Vantoro…</div>;
    }
    if (b.estado === "curta") {
      return <div data-busca-no-vantoro="curta" style={miudo}>Escreva ao menos 3 letras ou números.</div>;
    }
    if (b.estado === "procurando") {
      return <div data-busca-no-vantoro="procurando" style={miudo}>Procurando no Vantoro…</div>;
    }
    const nomesNosProcessos = (b.soltos || []).slice(0, 3).map((p) => p.nome_no_processo).filter(Boolean);
    const soltos = (b.soltos || []).length ? (
      <div data-processos-sem-cliente={b.soltos.length} style={{ ...miudo, marginTop: 8 }}>
        {b.soltos.length === 1 ? "Há 1 processo" : `Há ${b.soltos.length} processos`} com
        “{b.termo}” no Vantoro sem cliente ligado
        {nomesNosProcessos.length ? ` (o nome no processo: ${nomesNosProcessos.join("; ")})` : ""}
        . Para ligar um deles a um cadastro, abra o processo no Vantoro.
      </div>
    ) : null;
    if (b.estado === "falhou") {
      return (
        <div data-busca-no-vantoro="falhou" style={{ ...miudo, color: C.erroTexto || "#e5695a" }}>
          Não consegui procurar no Vantoro agora — isto não quer dizer que a
          pessoa não seja cliente. Tente de novo antes de criar um cadastro.
          {b.erro ? <div data-busca-motivo style={{ marginTop: 2 }}>{b.erro}</div> : null}
          <button data-busca-tentar-de-novo onClick={() => setTentativaDaBusca((n) => n + 1)}
                  style={{ marginTop: 6, border: `1px solid ${C.divider}`, borderRadius: 7,
                           background: "transparent", color: C.textPrimary, cursor: "pointer",
                           fontSize: 12.5, fontWeight: 600, padding: "5px 10px" }}>
            Tentar de novo
          </button>
        </div>
      );
    }
    if (b.estado === "nada") {
      const foiParaOPreCadastro = ehCpfOuCnpj(b.termo)
        && String(edicao.cpf || "").replace(/\D/g, "") === b.termo.replace(/\D/g, "");
      return (
        <div data-busca-no-vantoro="nada" style={miudo}>
          Nenhum cadastro com “{b.termo}” no Vantoro.
          {foiParaOPreCadastro ? " O CPF já foi para o pré-cadastro, logo abaixo." : ""}
          {soltos}
        </div>
      );
    }
    const esteNumero = telefoneLegivel(numero);
    const linhaDe = (c) => {
      const tels = [];
      const vistos = new Set();
      for (const t of [c.telefone, c.telefone2]) {
        const chave = chaveDoNumero(t || "");
        if (!chave || vistos.has(chave)) continue;
        vistos.add(chave);
        tels.push(telefoneLegivel(t));
      }
      return [c.cpf ? `CPF ${c.cpf}` : null, ...tels, c.email || null].filter(Boolean).join(" · ");
    };
    const botaoMiudo = {
      border: `1px solid ${C.divider}`, borderRadius: 7, background: "transparent",
      color: C.textPrimary, cursor: "pointer", fontSize: 12.5, fontWeight: 600, padding: "6px 10px",
    };
    return (
      <div data-busca-no-vantoro="achou">
        <div style={miudo}>
          {b.achados.length >= 20
            ? `Mostrando os 20 primeiros com “${b.termo}” — escreva mais para afinar.`
            : `${b.achados.length === 1 ? "1 cadastro" : `${b.achados.length} cadastros`} com “${b.termo}”.`}
          {" "}É a mesma pessoa, escrevendo por um número novo? O número entra como
          mais um telefone do cadastro — o WhatsApp principal continua o de antes.
        </div>
        {b.achados.map((c) => (
          <div key={c.id} data-achado-na-busca={c.id}
               style={{ marginTop: 8, borderRadius: 9, padding: "9px 11px",
                        border: `1px solid ${C.divider}`, background: C.panel,
                        color: C.textPrimary, fontSize: 13, lineHeight: 1.45,
                        overflowWrap: "anywhere" }}>
            <b>{c.nome}</b>
            <div style={{ fontSize: 12, color: C.textSecondary, marginTop: 2 }}>
              {linhaDe(c) || "sem outros dados"}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              <button data-acrescentar-ao-achado-da-busca={c.id} disabled={salvando}
                      onClick={() => acrescentarEsteNumeroAoCadastro(c)}
                      title={`Acrescentar ${esteNumero} ao cadastro de ${c.nome}, e ligar esta conversa a ele`}
                      style={{ ...botao, padding: "6px 10px", fontSize: 12.5, opacity: salvando ? 0.6 : 1 }}>
                <Plus size={14} /> {salvando ? "Acrescentando…" : `Acrescentar ${esteNumero}`}
              </button>
              <button data-so-abrir-achado-da-busca={c.id} onClick={() => abrirCadastroDeOutro(c)}
                      title={`Abrir o cadastro de ${c.nome} só para ver, sem acrescentar este número`}
                      style={botaoMiudo}>
                Só abrir
              </button>
            </div>
          </div>
        ))}
        {soltos}
      </div>
    );
  }

  // ------------------------------------------------------------
  //  A PROCURA PELO CPF, NO NÚMERO SEM CADASTRO
  //
  //  Quatro respostas, e cada uma diz o que fazer a seguir:
  //    procurando → espere;
  //    achou      → é ele? acrescente este número ao cadastro dele;
  //    não achou  → pode criar o pré-cadastro;
  //    falhou     → NÃO conclua que não é cliente: tente de novo.
  //  A última é a que evita o duplicado no dia em que a ponte tossir — sem
  //  ela, "não consegui perguntar" teria a mesma cara de "não achei".
  // ------------------------------------------------------------
  function desenharProcuraPeloCpf() {
    const miudo = { fontSize: 12, lineHeight: 1.45, color: C.textSecondary, marginTop: 2 };
    if (cpfProcura === "procurando") {
      return <div data-procura-cpf="procurando" style={miudo}>Procurando este CPF no Vantoro…</div>;
    }
    if (cpfProcura === "nao-achou") {
      return (
        <div data-procura-cpf="nao-achou" style={miudo}>
          Nenhum cadastro com este CPF no Vantoro.
        </div>
      );
    }
    if (cpfProcura === "falhou") {
      return (
        <div data-procura-cpf="falhou" style={{ ...miudo, color: "#e5695a" }}>
          Não consegui perguntar ao Vantoro agora — isto não quer dizer que a
          pessoa não seja cliente. Tente de novo daqui a pouco antes de criar
          um cadastro.
        </div>
      );
    }
    if (!cpfDeOutro) return null;
    const VERDE = C.green;
    const pedacos = [];
    if (cpfDeOutro.processos) pedacos.push(`${cpfDeOutro.processos} ação(ões)`);
    if (cpfDeOutro.documentos) pedacos.push(`${cpfDeOutro.documentos} documento(s)`);
    if (cpfDeOutro.telefone) pedacos.push(telefoneLegivel(cpfDeOutro.telefone));
    const esteNumero = telefoneLegivel(numero);
    return (
      <div data-procura-cpf="achou" data-achado-pelo-cpf={cpfDeOutro.id}
           style={{ marginTop: 8, borderRadius: 9, padding: "10px 12px",
                    border: `1px solid ${VERDE}`, background: C.panel,
                    color: C.textPrimary, fontSize: 13, lineHeight: 1.5 }}>
        <div>
          Achei pelo CPF: <b>{cpfDeOutro.nome}</b>
          {pedacos.length ? <span style={{ color: C.textSecondary }}> — {pedacos.join(" · ")}</span> : null}
        </div>
        <div style={{ marginTop: 4, color: C.textSecondary, fontSize: 12.5 }}>
          É a mesma pessoa, escrevendo por um número novo? O número entra como
          mais um telefone do cadastro — o WhatsApp principal continua o de antes.
        </div>
        <button data-acrescentar-ao-achado onClick={() => acrescentarEsteNumeroAoCadastro(cpfDeOutro)}
                disabled={salvando}
                style={{ ...botao, width: "100%", marginTop: 10, opacity: salvando ? 0.6 : 1 }}>
          <Plus size={15} /> {salvando ? "Acrescentando…" : `Acrescentar ${esteNumero} ao cadastro`}
        </button>
        {/* O "NÃO" TAMBÉM TEM SAÍDA, e ela não é criar outro cadastro: pode
            ser a mãe falando pelo filho, com o CPF dele na mão. Abrir sem
            acrescentar é o caminho que já existia na ficha aberta. */}
        <button data-so-abrir-achado onClick={() => abrirCadastroDeOutro(cpfDeOutro)}
                disabled={salvando}
                style={{ width: "100%", marginTop: 6, border: "none", background: "transparent",
                         color: C.textSecondary, cursor: "pointer", fontSize: 12.5,
                         textDecoration: "underline", padding: 4 }}>
          Só abrir o cadastro, sem acrescentar este número
        </button>
      </div>
    );
  }

  function desenharTelefones() {
    if (!cliente) return null;
    const AMBAR = "#d4a017";
    // AS CHAVES (auditoria de 28/10): este bloco entra na lista dos campos da
    // Identificação no lugar do "Outro WhatsApp", e sem `key` o React
    // reclamava a cada ficha aberta; e a linha que não tem `id` (a lista
    // montada para um Vantoro antigo) leva a chave pelo número — todas com
    // `null` eram "duas crianças com a mesma chave", que o React pode
    // duplicar ou sumir.
    return (
      <div key="telefone2" data-telefones style={{ marginBottom: 10 }}>
        <label style={rotulo}>Telefones</label>
        {telefones.map((t) => (
          <div key={t.id ?? `sem-id-${t.digitos || t.numero}`} // `data-telefone-do-cliente`, e não `data-telefone`: este último já existe no
               // painel, no seletor de telefones do escritório na barra lateral. A
               // colisão fez uma prova contar 6 linhas onde havia 3 — e o nome curto
               // ia continuar mentindo para quem escrevesse a próxima.
               data-telefone-do-cliente={t.digitos || t.numero}
               style={{ border: `1px solid ${C.divider}`, borderRadius: 8,
                        padding: "8px 10px", marginBottom: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
              <b style={{ fontSize: 13.5 }}>{telefoneLegivel(t.digitos || t.numero)}</b>
              {t.principal && (
                <span data-principal style={{ fontSize: 10.5, fontWeight: 700, color: C.verdeTexto,
                               border: `1px solid ${C.green}`, borderRadius: 5, padding: "1px 5px" }}>
                  WhatsApp
                </span>
              )}
            </div>

            {/* DE QUEM É O APARELHO. É o pedido 1: a mãe que atende no telefone
                do filho não é dona dele, e sem isto os dois cadastros dizem ser
                donos do mesmo número. */}
            {!t.proprio && (
              <div data-nao-e-dela style={{ fontSize: 12, color: C.textSecondary, marginTop: 4 }}>
                O aparelho não é desta pessoa{t.dono ? ` — ${t.dono}` : ""}.
              </div>
            )}

            {/* ESTÁ EM OUTROS CADASTROS. O aviso que faltava: a ficha aberta
                não dizia nada, e quem atendia não tinha como saber que o mesmo
                número serve outra pessoa. */}
            {(t.usado_por || []).length > 0 && (
              <div data-usado-por={(t.usado_por || []).length}
                   style={{ fontSize: 12, color: AMBAR, marginTop: 4, lineHeight: 1.45 }}>
                Também cadastrado em {(t.usado_por || []).length} outro(s):{" "}
                {(t.usado_por || []).map((o) => o.nome + (o.cpf ? ` (${o.cpf})` : "")).join(" · ")}
              </div>
            )}

            <div style={{ display: "flex", gap: 10, marginTop: 6, flexWrap: "wrap" }}>
              {!t.principal && t.id != null && (
                <button data-usar-este onClick={() => editarTelefone(t, { principal: true },
                          "Este passou a ser o WhatsApp do cadastro. O número anterior continua na lista.")}
                        disabled={mexendoTel}
                        style={{ border: "none", background: "transparent", color: C.verdeTexto,
                                 cursor: "pointer", fontSize: 12, fontWeight: 600, padding: 0 }}>
                  usar este como WhatsApp
                </button>
              )}
              {t.id != null && (
              <button data-alternar-dono
                      onClick={() => {
                        if (t.proprio) {
                          const dono = window.prompt(
                            "De quem é este aparelho?\n\nEx.: do filho, JOÃO DA SILVA", t.dono || "");
                          if (dono === null) return;
                          editarTelefone(t, { proprio: false, dono }, "Anotado de quem é o aparelho.");
                        } else {
                          editarTelefone(t, { proprio: true }, "Marcado como aparelho da própria pessoa.");
                        }
                      }}
                      disabled={mexendoTel}
                      style={{ border: "none", background: "transparent", color: C.textSecondary,
                               cursor: "pointer", fontSize: 12, padding: 0 }}>
                {t.proprio ? "o aparelho não é dela" : "é o aparelho dela"}
              </button>
              )}
              {/* CONVERSAR POR ESTE NÚMERO.
                  Estava num bloco à parte, desenhado dentro do campo "Outro
                  WhatsApp" — que a lista substituiu. A suíte pegou: o botão
                  simplesmente sumiu para todo cliente que já existe.

                  Trazê-lo para DENTRO da linha é melhor do que devolvê-lo ao
                  lugar antigo: o bloco lia só `telefone` e `telefone2`, então o
                  terceiro número em diante nunca teria botão nenhum. Aqui todo
                  número da lista tem o seu.

                  SAI O DA CONVERSA ABERTA: um botão que oferece abrir a
                  conversa em que a pessoa já está não faz nada e confunde. */}
              {aoConversarPor && chaveDoNumero(t.digitos || t.numero) !== chaveDoNumero(numero) && (
                // A FORMA CANÔNICA (auditoria de 27/10), e não "55" colado na
                // frente: os dígitos que o Vantoro manda nem sempre vêm sem o
                // 55, e "55" + "5571…" abria a conversa com um número que não
                // existe.
                <button data-conversar-por={numeroCanonico(t.digitos || t.numero)}
                        onClick={() => aoConversarPor({
                          numero: numeroCanonico(t.digitos || t.numero),
                          // O nome do CADASTRO, e não o do contato do WhatsApp: é
                          // o mesmo cliente, e é assim que a conversa nova nasce
                          // com o nome certo em vez de um número seco no topo.
                          nome: (edicao.nome || cliente?.nome || nomeContato || "").trim(),
                          clienteId: cliente?.id || null,
                        })}
                        style={{ border: "none", background: "transparent", color: C.verdeTexto,
                                 cursor: "pointer", fontSize: 12, fontWeight: 600, padding: 0 }}>
                  conversar por este
                </button>
              )}
              {telefones.length > 1 && t.id != null && (
                <button data-tirar-telefone onClick={() => tirarTelefone(t)} disabled={mexendoTel}
                        style={{ border: "none", background: "transparent", color: C.textSecondary,
                                 cursor: "pointer", fontSize: 12, padding: 0 }}>
                  tirar
                </button>
              )}
            </div>
          </div>
        ))}

        {telefones.some((t) => t.id != null) || !telefones.length ? (
        <div style={{ display: "flex", gap: 6 }}>
          <input data-novo-telefone style={{ ...campo, flex: 1 }} value={novoNumero}
                 inputMode="numeric" placeholder="Acrescentar outro número"
                 onChange={(e) => setNovoNumero(e.target.value)}
                 onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); acrescentarTelefone(); } }} />
          <button data-acrescentar-telefone onClick={acrescentarTelefone}
                  disabled={mexendoTel || !novoNumero.trim()}
                  style={{ ...botao, padding: "7px 12px", fontSize: 12.5,
                           opacity: (mexendoTel || !novoNumero.trim()) ? 0.5 : 1 }}>
            + Acrescentar
          </button>
        </div>
        ) : null}
      </div>
    );
  }

  function desenharOutrosNumeros() {
    if (!aoConversarPor) return null;
    const fora = outrosNumeros(edicao, numero);
    if (!fora.length) return null;
    return (
      <div data-outros-numeros style={{ marginTop: 6 }}>
        {fora.map((n) => (
          <button
            key={n.chave}
            data-conversar-por={n.cru}
            onClick={() => aoConversarPor({
              numero: n.cru,
              // O nome do cadastro, e não o do contato do WhatsApp: é o mesmo
              // cliente, e é assim que a conversa nova já nasce com o nome
              // certo em vez de um número seco no cabeçalho.
              nome: (edicao.nome || cliente?.nome || nomeContato || "").trim(),
              clienteId: cliente?.id || null,
            })}
            style={{
              display: "flex", alignItems: "center", gap: 7, width: "100%",
              border: `1px solid ${C.divider}`, borderRadius: 8, padding: "8px 10px",
              background: "transparent", color: C.verdeTexto, cursor: "pointer",
              fontSize: 12.5, fontWeight: 600, textAlign: "left",
            }}>
            <MessageSquare size={15} />
            Conversar por {n.legivel}
          </button>
        ))}
      </div>
    );
  }

  // HÁ ALGO POR SALVAR? É o que faz o botão grudar no pé da coluna e dizer isso.
  const porSalvar = mudouAlgumaCoisa();

  return (
    // Coluna de verdade, ao lado da conversa — não uma camada por cima dela.
    // No celular não cabem as duas, então a ficha ocupa a tela inteira.
    //
    // E NAS JANELAS MÉDIAS ELA É UMA GAVETA (27/10): entre 768 e 1170 pontos
    // não cabem três colunas, e a coluna espremia a conversa até a caixa de
    // escrever virar uma letra por linha. Ali ela fica por cima da conversa,
    // encostada à direita, com a lista de conversas à vista.
    <div data-ficha data-ficha-sobreposta={sobreposta ? "sim" : undefined} style={{
      ...(sobreposta ? { position: "absolute", top: 0, right: 0, bottom: 0, zIndex: 45,
                         boxShadow: "-10px 0 28px rgba(0,0,0,0.22)" } : {}),
      width: estreito ? "100%" : 330, flex: estreito ? 1 : "none",
      background: C.panel, borderLeft: `1px solid ${C.divider}`,
      display: "flex", flexDirection: "column", height: "100%", overflow: "hidden",
    }}>
      <div style={{
        background: C.headerBar, padding: "12px 16px", display: "flex",
        alignItems: "center", gap: 10, borderBottom: `1px solid ${C.divider}`,
      }}>
        <span style={{ flex: 1, fontSize: 15, fontWeight: 600, color: C.textPrimary }}>Ficha no Vantoro</span>
        {/* Atualizar relê o cadastro e substitui os campos — descarta o que foi
            digitado do mesmo jeito que fechar. Pergunta pelo mesmo motivo. */}
        <button onClick={() => { if (!mudouAlgumaCoisa()
              || window.confirm("Atualizar descarta o que você digitou e ainda não salvou. Continuar?")) buscar(true); }}
                title="Atualizar" style={{ border: "none", background: "transparent", cursor: "pointer", display: "flex" }}>
          <RefreshCw size={16} color={C.textSecondary} />
        </button>
        {/* "RECOLHER", E NÃO "FECHAR". Desde 28/09 a ficha é uma COLUNA fixa,
            como a lista de conversas — e "fechar" faria pensar que ela não
            volta. No computador a escolha fica guardada no navegador; no
            celular ela é a tela inteira, e aí voltar é o gesto natural. */}
        <button onClick={tentarFechar} data-recolher-ficha
                title={estreito ? "Voltar para a conversa" : sobreposta ? "Fechar a ficha" : "Recolher a ficha"}
                aria-label={estreito ? "Voltar para a conversa" : sobreposta ? "Fechar a ficha" : "Recolher a ficha"}
                style={{ border: "none", background: "transparent", cursor: "pointer", display: "flex" }}>
          {estreito || sobreposta ? <X size={18} color={C.textSecondary} />
                                  : <ChevronRight size={18} color={C.textSecondary} />}
        </button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
        {carregando && <div style={{ color: C.textSecondary, fontSize: 13.5 }}>Consultando o Vantoro…</div>}

        {!carregando && erro && (
          <div style={{ color: "#e5695a", fontSize: 13, lineHeight: 1.5 }}>
            {erro}
            {/* A DICA SÓ APARECE QUANDO ELA É MESMO A EXPLICAÇÃO.
                Antes vinha grudada em QUALQUER erro, e mandava conferir
                VANTORO_API_URL e VANTORO_API_TOKEN mesmo quando o problema era
                o Vantoro fora do ar. Em 21/08 foi o que aconteceu: a
                configuração estava intacta, e a tela mandou conferir a
                configuração. Uma dica errada é pior do que dica nenhuma — ela
                manda a pessoa para o lugar errado com confiança. */}
            {BRIDGE_URL && ehProblemaDeConfiguracao(erro) && (
              <div style={{ color: C.textSecondary, marginTop: 8, fontSize: 12 }}>
                Verifique se a ponte está configurada com VANTORO_API_URL e VANTORO_API_TOKEN.
              </div>
            )}
          </div>
        )}

        {/* MAIS DE UM CADASTRO NESTE NÚMERO: quem escolhe é a pessoa.
            Mãe e filho, marido e mulher, o telefone de uma empresa — um número
            serve mais de um cliente, e isso é normal. Escolher sozinho é
            escolher para quem vão as notas internas daquela conversa, e errar
            aqui põe o caso de um cliente na ficha de outro. */}
        {!carregando && !erro && !cliente && candidatos.length > 1 && (
          <div data-escolher-cadastro>
            <div style={{ color: C.textPrimary, fontSize: 13.5, lineHeight: 1.55, marginBottom: 4 }}>
              <b>{candidatos.length} cadastros</b> atendem por este número.
            </div>
            <div style={{ color: C.textSecondary, fontSize: 12.5, lineHeight: 1.5, marginBottom: 12 }}>
              Escolha de quem é esta conversa. As anotações internas daqui vão para
              a ficha de quem for escolhido — e a escolha fica guardada.
            </div>
            {candidatos.map((c) => (
              <button key={c.id} onClick={() => escolher(c)} data-candidato={c.id}
                      style={{ width: "100%", textAlign: "left", cursor: "pointer",
                               border: `1px solid ${C.divider}`, background: "transparent",
                               color: C.textPrimary, borderRadius: 9, padding: "10px 12px",
                               marginBottom: 8, fontSize: 13.5 }}>
                <b>{c.nome}</b>
                <div style={{ fontSize: 12, color: C.textSecondary, marginTop: 3 }}>
                  {[c.cpf, c.cidade && (c.estado ? `${c.cidade}/${c.estado}` : c.cidade),
                    (c.processos || []).length ? `${(c.processos || []).length} ação(ões)` : null]
                    .filter(Boolean).join(" · ") || "sem outros dados"}
                </div>
              </button>
            ))}
          </div>
        )}

        {!carregando && !erro && !cliente && candidatos.length <= 1 && (
          <div>
            <div style={{ color: C.textSecondary, fontSize: 13.5, lineHeight: 1.55, marginBottom: 14 }}>
              Este número ainda <b>não tem cadastro</b> no Vantoro.
            </div>
            {/* A PROCURA VEM PRIMEIRO (24/11), e é a régua de 29/09 com a
                busca do Vantoro no lugar do CPF: a primeira pergunta é "ele
                já é cliente?", e não "vamos criar". Ela acha pelo nome, CPF,
                e-mail, telefone ou processo, como a busca de lá. */}
            <label style={rotulo}>Já é cliente? Procure no Vantoro</label>
            <input data-busca-sem-cadastro
                   style={{ ...campo, marginBottom: 2, textOverflow: "ellipsis" }} value={termoDaBusca}
                   placeholder="Nome, CPF, e-mail, telefone ou processo"
                   aria-label="Procurar o cliente no Vantoro pelo nome, CPF, e-mail, telefone ou processo"
                   onChange={(e) => setTermoDaBusca(e.target.value)} />
            {desenharBuscaNoVantoro()}
            <div style={{ color: C.textSecondary, fontSize: 12.5, lineHeight: 1.5,
                          margin: "14px 0 10px" }}>
              Não é cliente ainda? Crie o pré-cadastro — o CPF é opcional.
            </div>
            <label style={rotulo}>Nome</label>
            <input style={{ ...campo, marginBottom: 12 }} value={edicao.nome ?? (nomeContato || "")}
                   onChange={(e) => setEdicao({ ...edicao, nome: e.target.value })} />
            {/* O CPF DO PRÉ-CADASTRO CONTINUA CONFERIDO enquanto se digita:
                o CPF de quem já é cliente acha o cadastro aqui também, e o
                "Criar" sai de cena. É a segunda guarda contra o duplicado. */}
            <label style={rotulo}>CPF</label>
            <input data-cpf-sem-cadastro inputMode="numeric"
                   style={{ ...campo, marginBottom: 4 }} value={edicao.cpf || ""}
                   placeholder="Opcional — se já for cliente, a ficha avisa"
                   onChange={(e) => setEdicao({ ...edicao, cpf: e.target.value })} />
            {desenharProcuraPeloCpf()}
            {/* ACHOU O CADASTRO, O PRÉ-CADASTRO SAI DE CENA. Criar ali seria
                o duplicado que a busca acabou de evitar — e o Vantoro recusa
                CPF de outro cadastro de qualquer jeito (vantoro#232), então
                o botão só levaria a um erro depois de a pessoa escolher o
                papel. Trocando o CPF, ele volta. */}
            {!cpfDeOutro && (<>
            <div style={{ height: 10 }} />
            {/* CLIENTE OU RÉU — a escolha que decide a ordem de serviço.
                Dois botões, e não uma lista: são duas opções, e uma lista
                fechada esconderia a segunda atrás de um clique. Quem atende
                precisa VER que existe a escolha, senão ela não é feita.
                "Cliente" já vem marcado porque é o caso de quase todo lead;
                o réu é a exceção, e a exceção precisa estar à vista. */}
            <label style={rotulo}>Quem é esta pessoa para o escritório?</label>
            <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
              {[["cliente", "Cliente"], ["contraria", "Parte contrária (réu)"]].map(([v, r]) => (
                <button key={v} data-papel={v} aria-pressed={papel === v}
                        onClick={() => setPapel(v)}
                        style={{ flex: 1, padding: "9px 8px", borderRadius: 9, cursor: "pointer",
                                 fontSize: 13, fontWeight: 600,
                                 border: `1px solid ${papel === v ? C.botao : C.divider}`,
                                 background: papel === v ? C.botao : "transparent",
                                 color: papel === v ? "#fff" : C.textSecondary }}>
                  {r}
                </button>
              ))}
            </div>
            {/* O QUE A ESCOLHA PROVOCA. A caixa da tarefa "Cadastro de ações
                do cliente" saiu em 24/11: a tarefa nasce com a venda. */}
            <div data-frase-do-papel style={{ color: C.textSecondary, fontSize: 12, lineHeight: 1.45, marginBottom: 14 }}>
              {papel === "contraria"
                ? "A parte contrária entra no cadastro, mas NÃO abre ordem de serviço."
                : "Nasce só o cadastro — a ordem e a tarefa “Cadastro de ações do cliente” nascem quando a venda for lançada."}
            </div>
            <button style={{ ...botao, width: "100%", opacity: salvando ? 0.6 : 1 }} onClick={criar} disabled={salvando}>
              <UserPlus size={15} /> {salvando ? "Criando…" : "Criar pré-cadastro"}
            </button>
            </>)}
          </div>
        )}

        {/* JÁ ESCOLHIDO, MAS NÃO É O ÚNICO. O aviso fica, e não some depois da
            escolha: quem abre a conversa amanhã precisa saber que este número
            serve outra pessoa também — senão anota na ficha errada achando que
            só existe uma. */}
        {!carregando && !erro && cliente && candidatos.length > 1 && (
          <div data-outro-cadastro
               style={{ background: C.searchBg, border: `1px solid ${C.divider}`,
                        borderRadius: 9, padding: "9px 11px", marginBottom: 12,
                        fontSize: 12.5, lineHeight: 1.5, color: C.textSecondary }}>
            Este número atende <b>{candidatos.length} cadastros</b>. Esta conversa está
            ligada a <b>{cliente.nome}</b>.{" "}
            <button onClick={() => { setCliente(null); setEdicao({}); }}
                    data-trocar-cadastro
                    style={{ border: "none", background: "transparent", padding: 0,
                             cursor: "pointer", color: C.verdeTexto, fontWeight: 600,
                             font: "inherit" }}>
              trocar
            </button>
          </div>
        )}

        {!carregando && !erro && cliente && (
          <div>
            <SeloDaBlindagem cliente={cliente} C={C} />
            <CaixaDoRepasse cliente={cliente} C={C} />
            {cliente.ordem_servico && (
              <div data-os-na-ficha style={{
                background: C.listActive, borderRadius: 9, padding: "10px 12px", marginBottom: 14,
              }}>
                {/* O LINK DA OS (11/11): a tela da ordem no Vantoro
                    (`/cadastro/ordem/<id>/`), numa aba nova, como a ficha
                    completa. Só com o número da ordem: o Vantoro manda o `id`
                    junto, e sem ele não há para onde levar. Lá, qualquer pessoa
                    entrada VÊ a ordem; mexer nela é de quem a puxou. */}
                <div style={{ display: "flex", alignItems: "baseline", gap: 8,
                              flexWrap: "wrap", marginBottom: 5 }}>
                  <div style={{ fontSize: 11, color: C.textSecondary }}>
                    ORDEM DE SERVIÇO · {cliente.ordem_servico.status}
                  </div>
                  {cliente.ordem_servico.id != null && cliente.ordem_servico.id !== "" && (
                    <a data-abrir-a-os
                       href={enderecoNoVantoro(`/cadastro/ordem/${encodeURIComponent(cliente.ordem_servico.id)}/`)}
                       target="_blank" rel="noopener noreferrer"
                       title="Abrir a ordem de serviço deste cliente no Vantoro, numa aba nova"
                       style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center",
                                gap: 4, fontSize: 12, color: C.link, textDecoration: "none",
                                whiteSpace: "nowrap" }}>
                      <ExternalLink size={12} /> Abrir a OS
                    </a>
                  )}
                </div>
                {/* `pendencias` pode não vir. Sem esta guarda, `.length` estoura —
                    e no React 18 um erro assim não mostra mensagem nenhuma: ele
                    MATA a árvore onde aconteceu. A ficha inteira sumia, e o que
                    sobrava era uma coluna em branco ao lado da conversa. */}
                {(cliente.ordem_servico.pendencias || []).length ? (
                  (cliente.ordem_servico.pendencias || []).map((p) => (
                    <div key={p.id} data-pendencia-da-os data-atrasada={p.atrasada === true ? "sim" : undefined}
                         style={{ fontSize: 12.5, color: C.textPrimary, marginTop: 3 }}>
                      • {p.titulo}
                      <span style={{ color: C.textSecondary }}>
                        {p.responsavel ? ` — com ${p.responsavel}` : " — disponível no pool"}
                      </span>
                      {/* O PRAZO (02/12): do Vantoro, e a conta do "atrasada"
                          também (no fuso de lá). Atrasada, em vermelho e
                          escrito: a cor sozinha não diz nada a quem não a vê. */}
                      {p.prazo && (
                        <span data-prazo-da-pendencia
                              style={{ color: p.atrasada === true ? C.erroTexto : C.textSecondary,
                                       fontWeight: p.atrasada === true ? 600 : 400 }}>
                          {` · ${p.atrasada === true ? "atrasada, prazo" : "prazo"} ${dataDoPrazo(p.prazo)}`}
                        </span>
                      )}
                    </div>
                  ))
                ) : (
                  <div style={{ fontSize: 12.5, color: C.textSecondary }}>Sem pendências.</div>
                )}
              </div>
            )}

            {/* Atalho para o cadastro inteiro. Fica no topo, junto com o que se
                olha primeiro: aqui cabe só um resumo, e quem precisa do resto
                (processos, documentos, histórico) não deveria ter de rolar a
                ficha inteira para descobrir que existe um caminho. */}
            {/* O endereço vem de `enderecoNoVantoro`, o mesmo do ícone do
                Controle de atendimento. */}
            <a data-ficha-completa href={enderecoNoVantoro(`/cadastro/clientes/${cliente.id}/`)}
               target="_blank" rel="noopener noreferrer"
               style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 14,
                        fontSize: 12.5, color: C.link, textDecoration: "none" }}>
              <ExternalLink size={13} /> Abrir ficha completa no Vantoro
            </a>

            {/* O número desta conversa, só para conferir. Não se edita aqui: é
                por ele que a conversa acha o cadastro, e trocá-lo no meio do
                atendimento desfaria esse vínculo. Se o cliente mudou de número,
                anote no campo abaixo; a troca do principal é feita no Vantoro. */}
            <div style={{ marginBottom: 10 }}>
              <label style={rotulo}>WhatsApp desta conversa</label>
              <div style={{ ...campo, background: C.headerBar, color: C.textSecondary }}>
                {telefoneLegivel(numero)}
              </div>
            </div>

            {/* O NÚMERO DESTA CONVERSA FORA DO CADASTRO (23/12). A conversa
                abriu a ficha pelo vínculo, e o telefone dela não está na lista
                de telefones do cadastro: o aviso diz, e o botão acrescenta como
                mais um telefone (o WhatsApp principal não muda). Não
                acrescenta sozinho: quem escreve pode ser um parente. */}
            {cliente.id != null && numero && !String(numero).startsWith("grupo:")
              && !telefones.some((t) => chaveDoNumero(t.digitos || t.numero) === chaveDoNumero(numero)) && (
              <div data-numero-fora-do-cadastro style={{
                marginBottom: 12, padding: "8px 10px", borderRadius: 8,
                border: `1px solid ${C.ambarTexto}`, color: C.ambarTexto, fontSize: 12.5, lineHeight: 1.4,
              }}>
                Este número não está no cadastro de {cliente.nome || "este cliente"}.
                <button type="button" data-acrescentar-numero-da-conversa disabled={mexendoTel}
                  onClick={() => mexerNosTelefones("", { method: "POST", body: JSON.stringify({ numero: telefoneLegivel(numero) }) },
                    `Acrescentei ${telefoneLegivel(numero)} ao cadastro, como mais um telefone.`)}
                  style={{ display: "block", marginTop: 6, background: "none", border: `1px solid ${C.ambarTexto}`,
                           borderRadius: 6, padding: "4px 10px", color: C.ambarTexto, fontSize: 12.5,
                           cursor: mexendoTel ? "default" : "pointer" }}>
                  {mexendoTel ? "Acrescentando…" : "Acrescentar este número"}
                </button>
              </div>
            )}

            {SECOES.map((secao) => {
              const aberta = abertas.has(secao.id);
              // Quantos campos da seção já têm conteúdo — dá para saber o que
              // falta preencher sem abrir uma por uma. O campo que NÃO VEIO
              // fica fora da conta: ele não se preenche daqui, e contá-lo
              // diria "falta" sobre uma senha que talvez esteja lá.
              const daqui = secao.campos.filter((c) => !naoVeio(c));
              const preenchidos = daqui.filter((c) => (edicao[c.chave] || "").trim()).length;
              return (
                <div key={secao.id} style={{ borderTop: `1px solid ${C.divider}` }}>
                  {/* O `id` da seção sai no HTML para a prova poder abrir uma
                      seção fechada e conferir o que está dentro. Sem isso, a
                      única forma seria procurar pelo TÍTULO — que muda. */}
                  <button data-secao={secao.id} style={cabecalhoSecao}
                          onClick={() => alternar(secao.id)}>
                    {aberta ? <ChevronDown size={15} color={C.textSecondary} />
                            : <ChevronRight size={15} color={C.textSecondary} />}
                    <span style={{ flex: 1 }}>{secao.titulo}</span>
                    {daqui.length > 0 && (
                      <span style={{ fontSize: 11, color: C.textSecondary, fontWeight: 400 }}>
                        {preenchidos}/{daqui.length}
                      </span>
                    )}
                  </button>
                  {aberta && <div style={{ paddingBottom: 6 }}>{secao.campos.map(desenharCampo)}</div>}
                </div>
              );
            })}

            {/* O BOTÃO GRUDA NO PÉ DA COLUNA ENQUANTO HÁ ALGO POR SALVAR. Ele
                fica depois de todas as seções — e quem escreve nas
                observações, lá no alto, não o via: o texto ficava na tela
                com cara de pronto e ia embora na troca de conversa (relato
                de 09/10). Sem nada por salvar, ele volta a ser o botão de
                sempre, no lugar de sempre. */}
            <div data-salvar-ficha={porSalvar ? "pendente" : "em-dia"} style={porSalvar ? {
                   position: "sticky", bottom: -16, zIndex: 2, background: C.panel,
                   margin: "12px -16px -16px", padding: "10px 16px 16px",
                   borderTop: `1px solid ${C.divider}`, boxShadow: "0 -6px 14px rgba(0,0,0,0.10)",
                 } : { marginTop: 12 }}>
              {porSalvar && (
                <div data-ficha-por-salvar
                     style={{ fontSize: 12.5, color: C.textPrimary, lineHeight: 1.45, marginBottom: 8 }}>
                  {rascunhoVoltou
                    ? "Você deixou alterações sem salvar nesta ficha. Elas continuam aqui."
                    : "Há alterações que ainda não foram salvas no Vantoro."}
                </div>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <button style={{ ...botao, flex: 1, opacity: salvando ? 0.6 : 1 }}
                        onClick={salvar} disabled={salvando}>
                  <Save size={15} /> {salvando ? "Salvando…" : "Salvar no Vantoro"}
                </button>
                {porSalvar && (
                  <button data-descartar-ficha onClick={descartar} disabled={salvando}
                          style={{ ...botao, background: "transparent", color: C.textSecondary,
                                   border: `1px solid ${C.divider}`, fontWeight: 500 }}>
                    Descartar
                  </button>
                )}
              </div>
            </div>

            {(cliente.processos || []).length > 0 && (
              <div style={{ marginTop: 16 }}>
                <div style={{ fontSize: 11, color: C.textSecondary, marginBottom: 6 }}>
                  PROCESSOS · {(cliente.processos || []).length}
                </div>
                {(cliente.processos || []).slice(0, 12).map((p) => (
                  <div key={p.id} style={{ fontSize: 12.5, color: C.textPrimary, marginBottom: 6, lineHeight: 1.4 }}>
                    {p.tipo_acao || p.numero || "processo"}
                    <span style={{ display: "block", color: C.textSecondary, fontSize: 11.5 }}>
                      {p.reu ? `Réu: ${p.reu}` : "Sem réu"} · {p.situacao}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: 16, fontSize: 12, color: C.textSecondary }}>
              {cliente.documentos || 0} documento(s) no cadastro.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
