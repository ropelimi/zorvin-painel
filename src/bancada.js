// BANCADA — um Supabase de mentira, só para ver a tela funcionando.
//
// Não vai para produção: o `supabase.js` só troca por este quando o Vite roda
// com VITE_BANCADA=1. Serve para reproduzir defeito de tela sem tocar no banco
// de verdade e sem precisar de chave nenhuma.
//
// O ATRASO É DE PROPÓSITO. O "pisca" da contagem só existe na janela entre o
// clique e a resposta da consulta; num banco rápido ela dura poucos quadros e
// escapa da medição. Aqui a busca de conversas demora `ATRASO_CONVERSAS` ms,
// que é o mesmo defeito em câmera lenta.
const ATRASO_CONVERSAS = 700;

// E as MENSAGENS também demoram. Sem isto, a bancada respondia num piscar e a
// tela terminava de montar antes de qualquer rolagem automática acontecer —
// escondendo uma corrida que em produção é ganha pelo lado errado. Foi assim
// que "abrir a conversa na mensagem achada" passou no teste e falhou no uso.
const ATRASO_MENSAGENS = 250;

// O TETO DE LINHAS É DE PROPÓSITO, e é o mesmo da API do Supabase: um `select`
// sem paginação devolve no máximo isto e CALA — não vem erro, não vem aviso,
// vem uma lista curta com cara de lista inteira. Enquanto o painel só lia 120
// mensagens por conversa, isso nunca apareceu. A tela de contagem foi a
// primeira a ler em bloco, e sem este teto aqui ela passava em todos os testes
// da bancada e mentia no banco de verdade.
const LIMITE_LINHAS = 1000;

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ============================================================
//  A CONSULTA QUE É INTERROMPIDA, E A QUE NUNCA RESPONDE
//
//  Faltavam as duas, e essa falta escondeu o relato de 01/09: a busca parada
//  em "Procurando…" para sempre, com a lista vazia.
//
//  A bancada respondia TUDO, sempre, em algumas dezenas de milissegundos. Numa
//  bancada assim, uma busca sem prazo nenhum parece perfeita — o defeito que se
//  procura só existe quando alguma consulta demora mais do que a paciência de
//  quem espera, e isso aqui não tinha como acontecer.
//
//  `__PENDURAR = ["mensagens"]` é a consulta que aceita o pedido e não responde
//  nunca. É o pior caso da rede de verdade, e o único que distingue "lento" de
//  "pendurado": uma tela que trate os dois igual fica de pé para sempre
//  esperando o segundo.
// ============================================================

// O TEMA NATALINO (01/12) NA BANCADA: desligado, a não ser que a prova peça
// ("sempre"). Sem isso, toda prova rodada em dezembro veria o gorro do
// Quazar e o fundo de Natal, e mediria outra tela que a de janeiro.
if (typeof globalThis !== "undefined" && globalThis.__NATAL === undefined) globalThis.__NATAL = "nunca";
// O TEMA DE ANO-NOVO (27/12), pela mesma razão.
if (typeof globalThis !== "undefined" && globalThis.__ANO_NOVO === undefined) globalThis.__ANO_NOVO = "nunca";
/** A resposta que o `postgrest-js` devolve quando a consulta é ABORTADA.
 *
 *  Copiada da forma dele, e não inventada: sem CÓDIGO nenhum (`code: ""`) e com
 *  a palavra "abort" na dica. Quem for reconhecer um aborto no painel tem de
 *  reconhecê-lo por onde ele aparece de verdade — se aqui houvesse um código
 *  bonitinho, a prova aprovaria um reconhecimento que a produção não faz. */
function respostaAbortada() {
  // QUANTAS FORAM CORTADAS — o número que prova a tesoura.
  //
  // "A busca velha é abortada, e não só ignorada" é uma afirmação sobre o que
  // acontece FORA da tela: nada nela muda quando um pedido morre. Sem este
  // contador a prova teria de acreditar no código em vez de medir, e uma
  // tesoura que não corta nada passaria igual.
  if (typeof globalThis !== "undefined") {
    globalThis.__ABORTADAS = (globalThis.__ABORTADAS || 0) + 1;
  }
  return { data: null, count: null, error: {
    code: "", message: "AbortError: The operation was aborted.",
    details: "", hint: "Request was aborted (timeout or manual cancellation)" } };
}

/** Espera `ms` — ou até abortarem, o que vier primeiro. Devolve se abortou. */
function esperaOuAborto(ms, sinal) {
  if (sinal && sinal.aborted) return Promise.resolve(true);
  if (!sinal) return espera(ms).then(() => false);
  return new Promise((pronto) => {
    const aoAbortar = () => { clearTimeout(t); pronto(true); };
    const t = setTimeout(() => {
      sinal.removeEventListener("abort", aoAbortar);
      pronto(false);
    }, ms);
    sinal.addEventListener("abort", aoAbortar, { once: true });
  });
}

/** Nunca responde. Só o aborto a tira do lugar — como um pedido que ficou
 *  pendurado numa conexão que o servidor aceitou e esqueceu. */
function pendurarAte(sinal) {
  return new Promise((pronto) => {
    if (!sinal) return;                    // sem sinal, é para sempre mesmo
    if (sinal.aborted) return pronto();
    sinal.addEventListener("abort", () => pronto(), { once: true });
  });
}

/** Esta tabela (ou função) está na lista das que não respondem? */
function estaPendurada(oQue) {
  const lista = (typeof globalThis !== "undefined" && globalThis.__PENDURAR) || [];
  return lista.includes(oQue);
}

/** Quanto esta tabela demora para responder, respeitando o atraso uniforme que
 *  a perfilagem liga. Numa função só porque a chamada de FUNÇÃO no banco
 *  (`rpc`) tem de custar o mesmo que a leitura da tabela que ela substitui —
 *  senão a medição diria que trocar quinze consultas por uma é de graça. */
function atrasoDe(tabela) {
  const uniforme = globalThis.__ATRASO_UNIFORME;
  if (typeof uniforme === "number") return uniforme;
  if (tabela === "conversas") return ATRASO_CONVERSAS;
  if (tabela === "mensagens") return ATRASO_MENSAGENS;
  return 0;
}

/** Registra uma ida ao banco no diário da perfilagem, e devolve como fechá-la. */
function anotarNoDiario(tabela) {
  if (!globalThis.__DIARIO) return null;
  const marca = { tabela, inicio: performance.now() };
  globalThis.__DIARIO.push(marca);
  return marca;
}

const DEPARTAMENTOS = [
  { id: 1, nome: "Interno", slug: "interno", cor: "#a06cd5", ordem: 1, ativo: true },
  { id: 2, nome: "Comercial", slug: "comercial", cor: "#8a8f98", ordem: 2, ativo: true },
  { id: 3, nome: "Sucesso do Cliente", slug: "sdc", cor: "#0f8a6a", ordem: 3, ativo: true },
  { id: 4, nome: "Audiências", slug: "audiencias", cor: "#d99a1e", ordem: 4, ativo: true },
  { id: 5, nome: "Acordos", slug: "acordos", cor: "#3b82f6", ordem: 5, ativo: true },
  { id: 6, nome: "Subsídio", slug: "subsidio", cor: "#e5573f", ordem: 6, ativo: true },
  { id: 7, nome: "Trabalhista", slug: "trabalhista", cor: "#14b8a6", ordem: 7, ativo: true },
  { id: 8, nome: "Financeiro", slug: "financeiro", cor: "#f59e0b", ordem: 8, ativo: true },
];

// Telefones: o suficiente para haver departamento com um só e com vários.
const ADVOGADOS = [
  { id: "a1", nome: "Dr. Jorge Mesquita", numero: "5511976378160", foto_url: null, departamento_id: 1, ativo: true },
  { id: "a2", nome: "Comercial", numero: "5511993289441", foto_url: null, departamento_id: 2, ativo: true },
  { id: "a3", nome: "SDC CCR", numero: "5511950473857", foto_url: null, departamento_id: 3, ativo: true },
  { id: "a4", nome: "Sucesso do Cliente", numero: "5511995941666", foto_url: null, departamento_id: 3, ativo: true },
  { id: "a5", nome: "SAC", numero: "5511969401932", foto_url: null, departamento_id: 3, ativo: true },
  { id: "a6", nome: "Audiências", numero: "5511913559990", foto_url: null, departamento_id: 4, ativo: true },
  { id: "a7", nome: "Acordos 1", numero: "5511911112222", foto_url: null, departamento_id: 5, ativo: true },
  { id: "a8", nome: "Acordos 2", numero: "5511933334444", foto_url: null, departamento_id: 5, ativo: true },
  { id: "a9", nome: "Subsidio Emenda", numero: "5511992057503", foto_url: null, departamento_id: 6, ativo: true },
  { id: "a10", nome: "Trabalhista", numero: "5511955556666", foto_url: null, departamento_id: 7, ativo: true },
  { id: "a11", nome: "Financeiro", numero: "5511977778888", foto_url: null, departamento_id: 8, ativo: true },
  // MUDO de propósito: nenhuma mensagem. O Painel serve para ver qual número
  // está parado, e um telefone parado só aparece se a tela listar os que estão
  // em zero em vez de só os que tiveram movimento.
  { id: "a12", nome: "Plantão", numero: "5511900001111", foto_url: null, departamento_id: 8, ativo: true },
];

// Quantas conversas NÃO LIDAS cada telefone tem. São números bem diferentes de
// propósito: se o selo mostrar o do vizinho, dá para ver a olho nu.
const NAO_LIDAS = { a1: 3, a2: 5, a3: 26, a4: 1, a5: 12, a6: 6, a7: 9, a8: 2, a9: 8, a10: 4, a11: 7 };

const NOMES = ["ANDRE EUGENIO", "PRISCILA DE JESUS FRANCO", "RODRIGO ALVES SOUSA",
  "MARIA APARECIDA DA SILVA", "JOÃO FERREIRA DO CARMO", "BRUNA FERREIRA SOUZA",
  "CAMILA MARTINS", "LUIZ DOS SANTOS SOARES", "VANESSA ALVES DE JESUS",
  "PEDRO COSTA ALMEIDA", "SIMONE ALVES FILHO", "DÉBORA CARVALHO"];

const CONVERSAS = [];
for (const adv of ADVOGADOS) {
  const naoLidas = NAO_LIDAS[adv.id] || 0;
  // Cada telefone tem 4 conversas a mais do que as não lidas, para a lista
  // nunca ser só o contador.
  for (let i = 0; i < naoLidas + 4; i++) {
    CONVERSAS.push({
      id: `${adv.id}-c${i}`,
      advogado_id: adv.id,
      contato_id: `${adv.id}-ct${i}`,
      nao_lidas: i < naoLidas ? 1 : 0,
      arquivada: false, fixada: false, favorita: false,
      ultima_atividade: new Date(Date.now() - i * 3600e3).toISOString(),
      // A COLUNA DA ESPERA EXISTE EM TODA CONVERSA DA BANCADA, nem que seja
      // nula: é a PRESENÇA dela nas linhas que diz ao painel que o SQL foi
      // rodado (ver `temEspera`). Sem isto a ordem nova nunca seria oferecida,
      // e a prova mediria uma tela onde o recurso está desligado.
      //
      // As não lidas nascem esperando, e as outras não — é o retrato de um
      // telefone de verdade no meio do expediente.
      esperando_desde: i < naoLidas
        ? new Date(Date.now() - (i + 1) * 24 * 3600e3).toISOString() : null,
      ultima_mensagem: `Conversa ${i + 1} de ${adv.nome}`,
      frente: null, vantoro_nome: null, digitando_ate: null,
      contato: { nome: `${NOMES[i % NOMES.length]}`, numero: `5511${900000000 + i}`, foto_url: null },
    });
  }
}

// MENSAGENS — e, antes delas, ATENDIMENTOS.
//
// A primeira versão disto tinha 300 mensagens, três autores certinhos e o
// valor "cliente" em `origem`. Passava em tudo e não provava nada: o banco de
// verdade tem MILHARES de linhas, `origem` é "contato", as notas moram noutra
// tabela, e há mensagem enviada que não é de atendente nenhum.
//
// A segunda versão consertou isso e criou outro problema: todas as mensagens
// de uma conversa nasciam no MESMO instante (`Date.now() - (k % 3) * dia`).
// Serve para contar mensagem; não serve para nada que dependa de TEMPO. Numa
// base assim, uma conversa inteira é um atendimento só, o tempo de resposta é
// sempre zero e o mapa de horários tem uma coluna. O Painel novo teria passado
// em todos os testes sem que uma linha dele estivesse certa.
//
// AGORA A BANCADA É CONSTRUÍDA AO CONTRÁRIO: primeiro um ROTEIRO de
// atendimentos — este começou terça às 9h, esperou 15 minutos por resposta,
// teve três idas e vindas, quem atendeu foi a Camila —, e as mensagens NASCEM
// dele. O esperado é o roteiro, e não uma segunda contagem que poderia repetir
// o mesmo engano da primeira.
//
// O que ela continua tendo, porque tudo isso é real:
//
// 1. VOLUME acima do teto de linhas da API do Supabase (ver LIMITE_LINHAS).
// 2. `origem` com os valores REAIS: "contato" e "advogado".
// 3. NOTAS na tabela `notas` — nunca em `mensagens`.
// 4. "WhatsApp" em `enviado_por`: mensagem que saiu pelo aparelho. Não é gente.
// 5. Rótulo de importação assinando mensagem. Também não é gente.
// 6. Atendente antigo sem id, contado só pelo nome.
// 7. Um telefone MUDO, e atendimentos que ninguém respondeu.
const AUTORES = [
  { id: "u1", nome: "Rodrigo Sousa" },
  { id: "u2", nome: "Camila Souza" },
  { id: null, nome: "Atendente Antigo" },   // histórico: só o nome sobrou
];

// RÓTULO QUE NÃO É PESSOA. O importador de histórico assina as mensagens
// enviadas com o nome da LINHA como estava salvo no celular de quem exportou.
// Isso entrava na lista de atendentes como se fosse um colega, e no topo,
// porque são milhares.
const ROTULOS_NAO_PESSOA = ["Cadastro - C&A", "Atendimento Estratégico"];
const APARELHO = { id: null, nome: "WhatsApp", aparelho: true };

// Os tratadores de tempo real que o painel registrou. A prova dispara por
// `globalThis.__EMITIR`, que é o mesmo caminho por onde o Supabase avisaria.
const OUVINTES = [];
/** Tira da lista só os ouvintes DESTE canal — ver a nota em `on`. */
function tirarOuvintesDe(canal) {
  for (let i = OUVINTES.length - 1; i >= 0; i--) {
    // SÓ OS DESTE CANAL. A tentação é acrescentar "ou os sem dono", para o
    // caso de alguém registrar por fora — e aí a saída de um canal levaria
    // junto os ouvintes de outro, que é o defeito que esta função existe para
    // consertar. Todo ouvinte passa por `on`, e `on` sempre põe o dono.
    if (!canal || OUVINTES[i].dono === canal) OUVINTES.splice(i, 1);
  }
}
/** A SAÍDA CHAMA DE VOLTA COM `CLOSED`, como no de verdade (20/10).
 *
 *  `RealtimeChannel.subscribe` registra `_onClose(() => callback(CLOSED))`, e
 *  sair do canal dispara isso — DEPOIS de a saída terminar, quando a tela que
 *  o criou já pode ter sido desmontada. Aqui a saída não chamava nada, e foi
 *  por isso que nenhuma prova viu o relógio órfão: o `CLOSED` da limpeza
 *  armava, num efeito já morto, uma pesca de 20 em 20 segundos que ninguém
 *  fechava, e cada troca de aba deixava mais uma. No escritório, três abas
 *  chegaram a reler tudo de três a cinco vezes por segundo. É a quarta vez
 *  que esta bancada mente por omissão sobre o canal. */
function avisarQueFechou(canal) {
  if (canal && typeof canal.__aoMudar === "function" && !canal.__fechouAviso) {
    canal.__fechouAviso = true;
    canal.__aoMudar("CLOSED");
  }
}
if (typeof globalThis !== "undefined") {
  globalThis.__EMITIR = (evento, tabela, novo, velho = null) => {
    let quantos = 0;
    for (const o of OUVINTES) {
      const f = o.filtro || {};
      if (f.table !== tabela) continue;
      if (f.event && f.event !== "*" && f.event !== evento) continue;
      quantos += 1;
      o.funcao({ eventType: evento, new: novo, old: velho, table: tabela });
    }
    return quantos;   // zero quer dizer "ninguém está ouvindo isto"
  };
}

// A MESMA JANELA DA FUNÇÃO DE VERDADE. Todo atendimento do roteiro cabe em
// menos de 3 horas e dois atendimentos nunca caem no mesmo dia da mesma
// conversa — então cada um é, de fato, um atendimento só.
const JANELA_H = 6;
const dia = 86400e3;
const MENSAGENS = [];
const NOTAS = [];
const ROTEIRO = [];
// Qual atendimento cada mensagem integra. Fica de fora da linha de `mensagens`
// de propósito: a tabela de verdade não tem esta coluna, e o painel não pode
// aprender a depender dela.
const ATEND_DA_MSG = new Map();

// Espera (segundos) até a primeira resposta, e tempo de cada resposta seguinte.
// Listas fixas: o teste precisa de mediana previsível, e `Math.random()` faria
// a bancada mudar de resposta entre duas execuções do mesmo teste.
const ESPERAS = [60, 300, 900, 1800, 3600];
const RESPOSTAS = [30, 120, 600, 1500];

/** Um instante a `dias` atrás, na `hora` cheia, no relógio de quem está
    olhando — que é o mesmo relógio que o teste usa para conferir. */
function quando(dias, hora) {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  d.setHours(hora, 0, 0, 0);
  return d;
}

/** Escreve um atendimento no roteiro E as mensagens dele. */
function atendimento({ adv, conversa, dias, hora, autor, espera, pares, resposta }) {
  const idx = ROTEIRO.length;
  const t0 = quando(dias, hora).getTime();
  const põe = (origem, quem, t) => {
    const id = `m-${idx}-${MENSAGENS.length}`;
    MENSAGENS.push({
      id, conversa_id: conversa, origem, tipo: "texto",
      texto: origem === "contato" ? "Mensagem do cliente" : "Resposta",
      enviado_por: quem ? quem.nome : null,
      enviado_por_id: quem ? quem.id : null,
      criado_em: new Date(t).toISOString(),
    });
    ATEND_DA_MSG.set(id, idx);
    return t;
  };

  põe("contato", null, t0);
  let fim = t0, recebidas = 1, enviadas = 0;

  if (espera != null) {
    fim = põe("advogado", autor, t0 + espera * 1000);
    enviadas = 1;
    // Cada ida e volta a mais: o cliente escreve 45 minutos depois, e a
    // resposta vem em `resposta` segundos. Tudo dentro da janela de 6 horas.
    for (let p = 1; p < pares; p++) {
      const tq = t0 + espera * 1000 + p * 45 * 60e3;
      põe("contato", null, tq);
      fim = põe("advogado", autor, tq + resposta * 1000);
      recebidas++; enviadas++;
    }
  }

  ROTEIRO.push({
    idx, adv, conversa, inicio: t0, fim, recebidas, enviadas,
    espera,                                  // null = ninguém respondeu ainda
    respostas: espera == null ? [] : [espera, ...Array(Math.max(0, pares - 1)).fill(resposta)],
    autor: espera == null ? null : autor,
    // Quem "pegou" o atendimento. O aparelho respondeu, mas não é ninguém: o
    // atendimento fica sem dono, e é isso que a tela precisa saber dizer.
    dono: espera == null || !autor || autor.aparelho ? null : autor,
  });
  return idx;
}

ADVOGADOS.forEach((adv, i) => {
  const daqui = CONVERSAS.filter((c) => c.advogado_id === adv.id);
  const mudo = adv.id === "a12";
  // Volumes bem diferentes entre telefones. `quantos` fica sempre abaixo de
  // 6 × (conversas do telefone), que é o que garante um atendimento por
  // (conversa, dia) — sem isso dois deles cairiam no mesmo dia da mesma
  // conversa e o banco de verdade os leria como UM.
  const quantos = mudo ? 0 : Math.min(5 + i * 3, 6 * daqui.length - 1);

  for (let k = 0; k < quantos; k++) {
    const semResposta = k % 7 === 6;                       // ainda aguardando
    const peloAparelho = !semResposta && k % 11 === 10;    // respondeu o celular
    atendimento({
      adv: adv.id,
      conversa: daqui[k % daqui.length].id,
      dias: Math.floor(k / daqui.length) % 6,
      hora: 8 + ((k * 3) % 9),                             // das 8h às 16h
      autor: peloAparelho ? APARELHO : AUTORES[(i + k) % AUTORES.length],
      espera: semResposta ? null : ESPERAS[k % ESPERAS.length],
      pares: 1 + (k % 3),
      resposta: RESPOSTAS[k % RESPOSTAS.length],
    });
  }

  if (mudo) return;

  // Mensagens que saíram pelo APARELHO, no meio de um atendimento que já
  // existe. Contam como enviadas do telefone e não são de atendente nenhum.
  const primeiro = ROTEIRO.find((a) => a.adv === adv.id);
  for (let k = 0; k < 5 + i; k++) {
    const id = `m-ap-${adv.id}-${k}`;
    MENSAGENS.push({ id, conversa_id: primeiro.conversa, origem: "advogado", tipo: "texto",
      texto: "Pelo aparelho", enviado_por: "WhatsApp", enviado_por_id: null,
      criado_em: new Date(primeiro.inicio + (k + 1) * 60e3).toISOString() });
    ATEND_DA_MSG.set(id, primeiro.idx);
    primeiro.enviadas++;
  }

  for (let k = 0; k < 3; k++) {
    NOTAS.push({ id: `n-${adv.id}-${k}`, conversa_id: daqui[k % daqui.length].id,
      texto: `Nota ${k + 1}`, autor: "Rodrigo Sousa", autor_id: "u1",
      criado_em: new Date(Date.now() - k * 3600e3).toISOString() });
  }
});

// O histórico importado, em volume, só no primeiro telefone — como no banco de
// verdade, onde são milhares e aparecem no topo do ranking.
ROTULOS_NAO_PESSOA.forEach((rotulo, j) => {
  const alvo = ROTEIRO.filter((a) => a.adv === ADVOGADOS[0].id);
  for (let k = 0; k < 40 + j * 20; k++) {
    const a = alvo[k % alvo.length];
    const id = `m-rot${j}-${k}`;
    MENSAGENS.push({ id, conversa_id: a.conversa, origem: "advogado", tipo: "texto",
      texto: "Importada", enviado_por: rotulo, enviado_por_id: null,
      criado_em: new Date(a.inicio + 90e3).toISOString() });
    ATEND_DA_MSG.set(id, a.idx);
    a.enviadas++;
  }
});

// LOTES MAIS ANTIGOS: é o que faz "7 dias", "30", "90" e "Tudo" darem respostas
// diferentes. Sem eles, o filtro de período passaria no teste mesmo se não
// filtrasse nada — e foi o que aconteceu na primeira execução: o lote principal
// cabia todo nos últimos 6 dias, então "7 dias" e "30 dias" davam o mesmo 221.
//
// As bases estão a 5 dias ou mais umas das outras, e cada lote ocupa 5 dias
// seguidos: nunca há dois atendimentos no mesmo dia da mesma conversa, que é o
// que faria o banco de verdade ler os dois como UM.
[10, 18, 40, 45, 200, 210].forEach((diasAtras, j) => {
  const daqui = CONVERSAS.filter((c) => c.advogado_id === ADVOGADOS[1].id);
  for (let k = 0; k < 5; k++) {
    atendimento({
      adv: ADVOGADOS[1].id, conversa: daqui[(j * 5 + k) % daqui.length].id,
      dias: diasAtras + k, hora: 9 + (k % 6),
      autor: AUTORES[k % AUTORES.length],
      espera: ESPERAS[(k + j) % ESPERAS.length], pares: 1 + (k % 2),
      resposta: RESPOSTAS[k % RESPOSTAS.length],
    });
  }
});

// Um atendimento fora do horário comercial, para o mapa de horários não ser um
// bloco só de 8h às 16h.
atendimento({ adv: ADVOGADOS[2].id, conversa: CONVERSAS.find((c) => c.advogado_id === ADVOGADOS[2].id).id,
  dias: 1, hora: 22, autor: AUTORES[0], espera: 300, pares: 1, resposta: 120 });

if (typeof globalThis !== "undefined") {
  // Liga e desliga a função do painel na bancada. Ligada por padrão; o teste
  // desliga para conferir o que a tela mostra num banco onde o SQL ainda não
  // foi rodado — que é um estado real, não hipotético.
  if (globalThis.__TEM_FUNCAO_PAINEL === undefined) globalThis.__TEM_FUNCAO_PAINEL = true;
}

// O CASO DO APELIDO DO WHATSAPP.
//
// O contato mandou mensagem e o WhatsApp devolveu o nome que ELE escreveu no
// aparelho — "Deus". Depois alguém preencheu a ficha no Vantoro com o nome de
// verdade, e o cabeçalho da conversa continuou mostrando o apelido.
//
// `vantoro_nome` começa NULO de propósito: é esse estado que a tela precisa
// consertar. Começando preenchido, o teste passaria sem que nada funcionasse.
const APELIDO = {
  id: "ct-apelido",
  nome: "Deus",
  numero: "5567992183107",
  vantoro_nome: null,
  vantoro_cliente_id: null,
  // O nome que a EQUIPE daria aqui dentro. Começa nulo: é o estado que a tela
  // precisa saber criar, e semeá-lo faria o teste passar sem nada funcionar.
  nome_zorvin: null,
  // COM FOTO, e pequena: é ela que o retrato amplia. Uma foto de perfil de
  // WhatsApp chega com 100 ou 200 pixels de lado, e era esse tamanho que a
  // tela desenhava no meio de uma janela de 1400.
  foto_url: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNjAiIGhlaWdodD0iMTYwIj48cmVjdCB3aWR0aD0iMTYwIiBoZWlnaHQ9IjE2MCIgZmlsbD0iIzBiNmJjYiIvPjwvc3ZnPg==",
};
// O nome que está no cadastro do Vantoro, e que o teste espera ver no
// cabeçalho depois de abrir a ficha.
export const NOME_NO_VANTORO = "ANDREIA CRISTINA MARTINS";

// Entra como uma conversa NOVA, e não por cima de uma existente. Reaproveitar
// uma conversa que já estava ali mudaria o que os outros testes da bancada
// encontram — e um teste que quebra por causa do vizinho não diz nada sobre o
// que ele deveria estar medindo.
//
// No telefone que o painel ABRE: ele pede os telefones com `.order("nome")` e
// abre o primeiro, que por ordem alfabética é "Acordos 1" e não o primeiro do
// array. Preso ao índice 0, o contato de prova nascia numa conversa que a tela
// não mostrava.
//
// `nao_lidas: 0` para não mexer nos contadores que outros testes conferem.
const PRIMEIRO_TELEFONE = ADVOGADOS.slice()
  .sort((a, b) => a.nome.localeCompare(b.nome))[0];
CONVERSAS.push({
  id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  advogado_id: PRIMEIRO_TELEFONE.id,
  contato_id: APELIDO.id,
  nao_lidas: 0,
  arquivada: false, fixada: false, favorita: false,
  ultima_atividade: new Date().toISOString(),
  ultima_mensagem: "Boa tarde, tudo bem?",
  frente: null, vantoro_nome: null, digitando_ate: null,
  contato: { ...APELIDO },
});

// ------------------------------------------------------------------
//  OS NÚMEROS QUE NÃO TÊM COMO RECEBER — os três casos do banco real
// ------------------------------------------------------------------
// Saíram de uma varredura dos 238 envios que falharam no escritório: 16
// celulares gravados sem o nono dígito e 8 telefones fixos, mais um cadastro
// com DDD inexistente. São os números de verdade, com nome trocado.
//
// A conversa de cada um é PRÓPRIA, e não a de sempre: a tarja aparece pelo
// número do contato da conversa aberta, e pendurar isto no APELIDO faria
// metade das outras provas encontrarem uma tarja âmbar que não esperavam.
const NUMEROS_RUINS = [
  { id: "ct-sem-nono", numero: "553187774411", nome: "Alcides (sem o 9)" },
  { id: "ct-fixo",     numero: "551132345678", nome: "PG Advogados (fixo)" },
  { id: "ct-ddd-mau",  numero: "550491234567", nome: "Fontana (DDD 04)" },
  // A TRAVA CONTRA A TARJA QUE APARECE À TOA. Este número está perfeito — ele
  // é que não tem WhatsApp, e isso o número não conta. Se a tarja nascer aqui,
  // ela nasce em toda conversa e vira ruído que se aprende a pular.
  { id: "ct-numero-bom", numero: "5511998765432", nome: "Francisco (número bom)" },
  // A SEGUNDA TRAVA, E ELA VEIO DE UM RELATO. Um escritório parceiro, com
  // doze dígitos na forma antiga (o número aqui é de exemplo; o de verdade não
  // fica no código) — e a conversa FUNCIONA, com
  // mensagens indo e voltando. A primeira versão da tarja anunciava em âmbar
  // que faltava o nono dígito, com a prova do contrário logo abaixo, na mesma
  // tela. Contas antigas continuam atendendo na forma de oito dígitos.
  { id: "ct-antigo-que-funciona", numero: "553186543210", nome: "Dias Costa (antigo, funciona)" },
];

// A FILA DE ERRO DESTES NÚMEROS. As tentativas que falharam moram em
// `fila_envio`, e não em `mensagens` — é assim no banco de verdade: a ponte só
// grava no histórico depois de a Uazapi confirmar. Daí a montagem abaixo:
//
//   quem NUNCA recebeu  ->  linhas em `fila_envio`, nada em `mensagens`
//   quem recebeu        ->  mensagem em `mensagens`, nos dois sentidos
//
// E é exatamente essa diferença que a tarja tem de ler. Dar uma mensagem
// enviada com sucesso ao Alcides seria dizer que o número dele funciona — e
// aí a tarja calaria, com razão, e a prova não provaria nada.
const FILA_DOS_NUMEROS_RUINS = [];

for (const c of NUMEROS_RUINS) {
  const contato = { id: c.id, numero: c.numero, nome: c.nome, foto_url: null,
                    nome_zorvin: null, vantoro_nome: null };
  const funciona = c.id === "ct-antigo-que-funciona";
  CONVERSAS.push({
    id: `conv-${c.id}`,
    advogado_id: PRIMEIRO_TELEFONE.id,
    contato_id: c.id,
    nao_lidas: 0,
    arquivada: false, fixada: false, favorita: false,
    // ANTIGAS DE PROPÓSITO: a lista é ordenada por atividade, e conversas novas
    // empurrariam para baixo as que outras provas abrem pelo topo.
    ultima_atividade: new Date(Date.now() - 400 * 24 * 3600e3).toISOString(),
    ultima_mensagem: "Boa tarde! Somos do escritório Canaverde & Aguiar.",
    frente: null, vantoro_nome: null, digitando_ate: null,
    contato,
  });

  if (funciona) {
    // MENSAGENS NOS DOIS SENTIDOS. A resposta do cliente é a prova mais forte
    // que existe: ninguém responde de um número que não recebe.
    MENSAGENS.push({
      id: `m-${c.id}`, conversa_id: `conv-${c.id}`, origem: "advogado", tipo: "texto",
      texto: "Boa tarde! Somos do escritório Canaverde & Aguiar.",
      criado_em: new Date(Date.now() - 400 * 24 * 3600e3).toISOString(),
      status: "lida", enviado_por: "Rodrigo Sousa", enviado_por_id: "u1",
    });
    MENSAGENS.push({
      id: `m-${c.id}-resposta`, conversa_id: `conv-${c.id}`, origem: "contato", tipo: "texto",
      texto: "boa tarde, tudo bem? poderia verificar",
      criado_em: new Date(Date.now() - 399 * 24 * 3600e3).toISOString(),
    });
  } else {
    // NUNCA CHEGOU: duas tentativas, as duas na fila com erro. É o que o banco
    // do escritório tinha para o Alcides — oito tentativas, nenhuma mensagem.
    for (let i = 0; i < 2; i += 1) {
      FILA_DOS_NUMEROS_RUINS.push({
        id: `fila-${c.id}-${i}`, conversa_id: `conv-${c.id}`, tipo: "texto",
        texto: "Boa tarde! Somos do escritório Canaverde & Aguiar.", status: "erro",
        enviado_por: "Rodrigo Sousa", enviado_por_id: "u1",
        // A FRASE À MÃO, e não a constante `MOTIVO_CONHECIDO`: ela só nasce
        // quatrocentas linhas abaixo, e um `const` usado antes de existir
        // derruba o módulo inteiro na primeira leitura.
        erro_motivo: "Este número não tem conta no WhatsApp, ou está escrito errado.",
        erro_detalhe: null,
        criado_em: new Date(Date.now() - (400 - i) * 24 * 3600e3).toISOString(),
      });
    }
  }
}

// ------------------------------------------------------------------
//  O NOME QUE SE VÊ NÃO É SEMPRE O `nome` DO CONTATO
// ------------------------------------------------------------------
// Três contatos, três origens de nome — e é exatamente aqui que a busca
// falhava: ela procurava só em `contato.nome`, enquanto a lista mostra
// `vantoro_nome` ou `nome_zorvin` quando eles existem. Quem procurava pelo
// nome que estava vendo na tela não achava nada.
const RENOMEADOS = [
  { id: "ct-do-vantoro", numero: "5567991110001", foto_url: null,
    nome: "Deusdete",                       // o apelido do WhatsApp
    vantoro_nome: "MARIA DAS GRAÇAS PEREIRA", // o cadastro manda
    nome_zorvin: null, vantoro_cliente_id: "v-1" },
  { id: "ct-do-zorvin", numero: "5567991110002", foto_url: null,
    nome: null,                             // nunca deixou nome no WhatsApp
    vantoro_nome: null,
    nome_zorvin: "Lead Feira do Livro",     // a equipe batizou aqui dentro
    vantoro_cliente_id: null },
  { id: "ct-so-numero", numero: "5567991110003", foto_url: null,
    nome: "JOSEFA BATISTA DE ANDRADE", vantoro_nome: null, nome_zorvin: null,
    vantoro_cliente_id: null },
];
RENOMEADOS.forEach((ct, i) => {
  CONVERSAS.push({
    id: `${PRIMEIRO_TELEFONE.id}-ren${i}`,
    advogado_id: PRIMEIRO_TELEFONE.id,
    contato_id: ct.id,
    nao_lidas: 0, arquivada: false, fixada: false, favorita: false,
    ultima_atividade: new Date(Date.now() - (i + 2) * 3600e3).toISOString(),
    ultima_mensagem: "Combinado, obrigado",
    frente: null, vantoro_nome: null, digitando_ate: null,
    contato: { ...ct },
  });
});

// ------------------------------------------------------------------
//  O QUE FOI DITO DENTRO DA CONVERSA
// ------------------------------------------------------------------
// No WhatsApp, procurar uma palavra acha a conversa em que ela foi escrita.
// Aqui isso é a diferença entre encontrar um cliente pelo que ele contou e ter
// de lembrar o nome dele.
//
// A palavra é "teste" de propósito: é a que o escritório usou para relatar que
// não funcionava. Ela está numa mensagem ENVIADA pelo escritório, e não
// recebida — foi assim que o relato veio.
export const PALAVRA_NA_CONVERSA = "teste";
// LONGE DO FIM, de propósito. A conversa abre mostrando as 120 mensagens mais
// recentes; esta é de três meses atrás e tem 200 mensagens depois dela. Se o
// teste a pusesse perto do fim, "abrir na mensagem" passaria sem que nada
// tivesse sido feito — a mensagem já estaria na tela.
export const MSG_ACHADA = "m-palavra";
const HA_TRES_MESES = Date.now() - 90 * 24 * 3600e3;
MENSAGENS.push({
  id: MSG_ACHADA, conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "advogado", tipo: "texto",
  texto: "Bom dia, este é um teste de envio pelo sistema",
  enviado_por: "Rodrigo Sousa", enviado_por_id: "u1",
  criado_em: new Date(HA_TRES_MESES).toISOString(),
});
// Antes e depois dela, para haver conversa de verdade em volta.
for (let i = 1; i <= 60; i++) {
  MENSAGENS.push({
    id: `m-antes-${i}`, conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
    origem: i % 2 ? "contato" : "advogado", tipo: "texto",
    texto: `mensagem anterior ${i}`,
    enviado_por: i % 2 ? null : "Rodrigo Sousa", enviado_por_id: i % 2 ? null : "u1",
    criado_em: new Date(HA_TRES_MESES - i * 60e3).toISOString(),
  });
}
// UMA SEGUNDA PALAVRA, NA MESMA CONVERSA.
//
// É o caso do relato: procura-se uma palavra, clica-se e vai; procura-se outra
// palavra da MESMA conversa, clica-se e não vai. Sem duas palavras na mesma
// conversa, nenhum teste chega perto disso.
export const OUTRA_PALAVRA = "dinossauro";
export const MSG_ACHADA_2 = "m-palavra-2";
MENSAGENS.push({
  id: MSG_ACHADA_2, conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "contato", tipo: "texto",
  texto: "meu filho quer ver o dinossauro do museu",
  enviado_por: null, enviado_por_id: null,
  criado_em: new Date(HA_TRES_MESES + 30 * 60e3).toISOString(),
});

for (let i = 1; i <= 200; i++) {
  MENSAGENS.push({
    id: `m-depois-${i}`, conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
    origem: i % 2 ? "contato" : "advogado", tipo: "texto",
    texto: `mensagem posterior ${i}`,
    enviado_por: i % 2 ? null : "Rodrigo Sousa", enviado_por_id: i % 2 ? null : "u1",
    criado_em: new Date(HA_TRES_MESES + i * 60e3).toISOString(),
  });
}

// ------------------------------------------------------------------
//  AS RESPOSTAS QUE CITAM — e os quatro casos que o clique tem de saber tratar
// ------------------------------------------------------------------
//  Todas entram DEPOIS das 200 "posteriores", para caírem dentro das 120 que a
//  conversa carrega ao abrir: é a citação que se vê, e o alvo dela é que muda
//  de caso para caso.
//
//  `id_uazapi` das mensagens da bancada nasce como `uz-<id>` (ver a montagem da
//  tabela `mensagens` mais abaixo), e é por esse nome que a citação aponta.
export const CITA_PERTO = "m-cita-perto";
export const CITA_LONGE = "m-cita-longe";
export const CITA_SEM_ELO = "m-cita-sem-elo";
export const CITA_FANTASMA = "m-cita-fantasma";
/** O alvo da citação longe: três meses atrás, com 200 mensagens depois dele —
 *  fora das 120 que a conversa traz ao abrir. */
export const ALVO_LONGE = MSG_ACHADA;

[
  // 1. O CASO DE TODO DIA: a citada está na tela, a dois dedos de distância.
  [CITA_PERTO, "uz-m-depois-200", "mensagem posterior 200", "contato"],
  // 2. A CITADA ESTÁ FORA DO QUE FOI CARREGADO. É o caso que separa "rolei até
  //    ela" de "fui buscá-la": sem ir ao banco, este clique não tem para onde
  //    levar, e o painel diria "não achei" sobre uma mensagem que existe.
  [CITA_LONGE, `uz-${MSG_ACHADA}`, "Bom dia, este é um teste de envio", "advogado"],
  // 3. A RESPOSTA ANTIGA, SEM ELO. Gravada antes de a ponte aprender o formato
  //    certo da Uazapi: tem a prévia e não tem o id. Não há para onde levar —
  //    e um bloco que parece botão e não faz nada é pior do que um que não
  //    parece botão.
  [CITA_SEM_ELO, null, "uma resposta antiga, sem o elo", "contato"],
  // 4. O ELO APONTA PARA O NADA. A citada foi apagada: o clique tem de DIZER
  //    isso, porque um clique que não faz nada é indistinguível de um que não
  //    funcionou.
  [CITA_FANTASMA, "uz-mensagem-que-nao-existe", "mensagem que foi apagada", "advogado"],
].forEach(([id, elo, previa, autor], i) => {
  MENSAGENS.push({
    id, conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
    origem: "contato", tipo: "texto",
    texto: `resposta que cita (${i + 1})`,
    responder_id_uazapi: elo,
    resposta_previa: previa,
    resposta_autor: autor,
    criado_em: new Date(HA_TRES_MESES + (300 + i) * 60e3).toISOString(),
  });
});

// O NOME VELHO E A FALTA DE FOTO, NA MESMA CONVERSA.
//
// É o relato inteiro numa montagem só. A MESMA pessoa (`u1`) escreveu três
// vezes na conversa fixada:
//
//   • quando se chamava "Rodrigo ADMIN" e não tinha foto  → mensagem e nota
//   • depois de trocar o nome e pôr a foto                → mensagem
//
// O que estava errado: as duas primeiras continuavam assinadas "Rodrigo ADMIN"
// e com a bolinha de iniciais, porque a mensagem guarda o nome e a foto do dia
// do envio. E no grupinho de avatares do topo ela aparecia DUAS vezes — o nome
// era a chave, então "Rodrigo ADMIN" e "Rodrigo Sousa" eram duas pessoas.
//
// O nome de hoje e a foto de hoje estão em `usuarios` (a vista `equipe`), e é
// de lá que a tela tira o que desenha.
export const NOME_VELHO = "Rodrigo ADMIN";
// Uma imagem DE VERDADE, em `data:`, e não um endereço de mentira: o
// `Avatar` cai para as iniciais quando a foto não carrega, então uma URL
// que dá 404 desenharia exatamente o defeito que o teste procura — e a
// prova reprovaria por causa do instrumento.
// 120 pixels de lado de propósito: é o tamanho de uma foto de perfil de
// verdade, e é dele que sai a foto "que abre pequena".
export const FOTO_DE_HOJE = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMjAiIGhlaWdodD0iMTIwIj48cmVjdCB3aWR0aD0iMTIwIiBoZWlnaHQ9IjEyMCIgZmlsbD0iIzAwYTg4NCIvPjwvc3ZnPg==";
export const FOTO_JENIFER = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMjAiIGhlaWdodD0iMTIwIj48cmVjdCB3aWR0aD0iMTIwIiBoZWlnaHQ9IjEyMCIgZmlsbD0iIzdjNWNmZiIvPjwvc3ZnPg==";
export const FOTO_CONTATO = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNjAiIGhlaWdodD0iMTYwIj48cmVjdCB3aWR0aD0iMTYwIiBoZWlnaHQ9IjE2MCIgZmlsbD0iIzBiNmJjYiIvPjwvc3ZnPg==";
MENSAGENS.push({
  id: "m-nome-velho", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "advogado", tipo: "texto",
  texto: "escrevi isto quando eu tinha outro nome e nenhuma foto",
  enviado_por: NOME_VELHO, enviado_por_id: "u1", enviado_por_foto: null,
  criado_em: new Date(Date.now() - 5 * 3600e3).toISOString(),
});
MENSAGENS.push({
  id: "m-nome-novo", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "advogado", tipo: "texto",
  texto: "e isto depois de trocar o nome e pôr a foto",
  enviado_por: "Rodrigo Sousa", enviado_por_id: "u1", enviado_por_foto: FOTO_DE_HOJE,
  criado_em: new Date(Date.now() - 4 * 3600e3).toISOString(),
});
// E UMA MENSAGEM SEM ID NENHUM, do histórico anterior à coluna existir, mas
// assinada com o nome que a pessoa TEM hoje: é o único caso em que dá para
// devolver a foto a uma mensagem antiga, casando pelo nome.
MENSAGENS.push({
  id: "m-so-nome", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "advogado", tipo: "texto",
  texto: "histórico antigo, sem id de quem escreveu",
  enviado_por: "jenifer almeida", enviado_por_id: null, enviado_por_foto: null,
  // ENTRE as duas do Rodrigo, e não depois: mensagens seguidas da mesma pessoa
  // são agrupadas e só a última leva avatar. Coladas uma na outra, a antiga não
  // desenharia avatar nenhum e o teste da foto não teria o que medir.
  criado_em: new Date(Date.now() - 4.5 * 3600e3).toISOString(),
});

// A CONTA QUE FOI APAGADA, e cujas mensagens ficaram.
//
// O relato: "o Rodrigo ADMIN era o usuário administrador, eu alterei para o
// Rodrigo Sousa e excluí o administrador". A mensagem ficou assinada com um id
// que não existe mais em `usuarios` — nem o id acha ninguém, nem o nome, porque
// o nome gravado é justamente o velho. Sem uma terceira pista ela não tem como
// voltar para a pessoa; a pista é `atendentes_de_para`.
export const CONTA_APAGADA = "u-admin-apagado";
MENSAGENS.push({
  id: "m-conta-apagada", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "advogado", tipo: "texto",
  texto: "escrevi isto pela conta de administrador, que depois foi apagada",
  enviado_por: NOME_VELHO, enviado_por_id: CONTA_APAGADA, enviado_por_foto: null,
  criado_em: new Date(Date.now() - 5.5 * 3600e3).toISOString(),
});

// E A MESMA PESSOA ASSINANDO COM O COMEÇO DO E-MAIL — o de-para antigo.
MENSAGENS.push({
  id: "m-de-para-antigo", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "advogado", tipo: "texto",
  texto: "assinei com o começo do e-mail, lá no comeco de tudo",
  enviado_por: "rodrigo", enviado_por_id: null, enviado_por_foto: null,
  criado_em: new Date(Date.now() - 5.7 * 3600e3).toISOString(),
});

// A MENSAGEM QUE SAIU PELO CELULAR, na conversa de prova.
//
// Quando alguém responde pelo aplicativo do WhatsApp em vez de responder pelo
// Zorvin, a ponte assina com o rótulo "WhatsApp" — o WhatsApp não diz qual
// atendente foi. Na base do escritório são 1556 mensagens em quatro semanas,
// e todas apareciam assinadas "WhatsApp", como se fosse um colega com esse
// nome. Entravam até no grupinho de rostos do topo.
MENSAGENS.push({
  id: "m-pelo-aparelho", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "advogado", tipo: "texto",
  texto: "respondi correndo, direto do aplicativo",
  enviado_por: "WhatsApp", enviado_por_id: null, enviado_por_foto: null,
  criado_em: new Date(Date.now() - 2.5 * 3600e3).toISOString(),
});
// E UM RÓTULO DO IMPORTADOR, que também não é gente — o nome da linha como
// estava salvo no celular de quem exportou o histórico.
MENSAGENS.push({
  id: "m-rotulo-import", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "advogado", tipo: "texto",
  texto: "veio do histórico importado",
  enviado_por: "Cadastro - C&A", enviado_por_id: null, enviado_por_foto: null,
  criado_em: new Date(Date.now() - 2.4 * 3600e3).toISOString(),
});

// UMA IMAGEM NA CONVERSA, para o visor em tela cheia ter o que abrir. A regra
// de tamanho dele é diferente da do retrato do contato, e sem uma foto de
// conversa aqui não haveria como provar que uma não estragou a outra.
MENSAGENS.push({
  id: "m-imagem", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "contato", tipo: "imagem", texto: null,
  midia_url: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMjAwIiBoZWlnaHQ9IjgwMCI+PHJlY3Qgd2lkdGg9IjEyMDAiIGhlaWdodD0iODAwIiBmaWxsPSIjYzg2NDFlIi8+PC9zdmc+",
  midia_mime: "image/svg+xml",
  enviado_por: null, enviado_por_id: null,
  criado_em: new Date(Date.now() - 2 * 3600e3).toISOString(),
});

// E UMA SEGUNDA IMAGEM, ENVIADA POR NÓS.
//
// Duas, e não uma, por três motivos que só aparecem com a segunda:
//
//   * a GALERIA (as setas e a fita de baixo) só existe a partir de duas — com
//     uma imagem só, todo esse caminho da tela ficava sem prova nenhuma;
//   * o ZOOM PRECISA ZERAR ao trocar de foto, e "trocar de foto" exige haver
//     para onde trocar. Sem isso, uma ampliação que sobrevivesse à troca
//     mostraria a próxima já cortada num canto qualquer — e quem passa as
//     fotos com a seta acharia que ela veio errada do celular de quem mandou;
//   * o pedido do escritório fala em "uma imagem que eu recebi OU ENVIEI", e
//     até aqui a bancada só tinha recebida. Enviada e recebida desenham de
//     lados diferentes da conversa, e um zoom que só funcionasse num deles
//     passaria despercebido.
//
// Retrato (800 × 1200) de propósito: a de cima é deitada. Uma foto ALTA é a
// que denuncia um limite de arrasto calculado só na horizontal.
MENSAGENS.push({
  id: "m-imagem-2", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "advogado", tipo: "imagem", texto: null,
  midia_url: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4MDAiIGhlaWdodD0iMTIwMCI+PHJlY3Qgd2lkdGg9IjgwMCIgaGVpZ2h0PSIxMjAwIiBmaWxsPSIjMWU2NGM4Ii8+PC9zdmc+",
  midia_mime: "image/svg+xml",
  enviado_por: "Rodrigo Sousa", enviado_por_id: "u1",
  criado_em: new Date(Date.now() - 119 * 60e3).toISOString(),
});

// DOIS DOCUMENTOS NA CONVERSA — um que o navegador desenha e outro que não.
//
// São os dois lados da mesma regra, e sem os DOIS a prova não separa nada: com
// só o PDF, um código que desenhasse prévia para tudo passaria; com só a
// planilha, um que não desenhasse nada passaria também.
MENSAGENS.push({
  id: "m-pdf", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "contato", tipo: "documento", texto: null,
  // Um PDF de uma página, mínimo e válido. Em `data:` para a bancada não
  // depender de rede nenhuma.
  midia_url: "data:application/pdf;base64,JVBERi0xLjEKMSAwIG9iajw8L1R5cGUvQ2F0YWxvZy9QYWdlcyAyIDAgUj4+ZW5kb2JqCjIgMCBvYmo8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PmVuZG9iagozIDAgb2JqPDwvVHlwZS9QYWdlL1BhcmVudCAyIDAgUi9NZWRpYUJveFswIDAgMjAwIDIwMF0+PmVuZG9iagp0cmFpbGVyPDwvUm9vdCAxIDAgUj4+",
  midia_mime: "application/pdf", midia_nome: "procuracao.pdf",
  enviado_por: null, enviado_por_id: null,
  criado_em: new Date(Date.now() - 105 * 60e3).toISOString(),
});
MENSAGENS.push({
  id: "m-planilha", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "contato", tipo: "documento", texto: null,
  midia_url: "data:application/octet-stream;base64,UEsDBAo=",
  midia_mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  midia_nome: "orcamento.xlsx",
  enviado_por: null, enviado_por_id: null,
  criado_em: new Date(Date.now() - 104 * 60e3).toISOString(),
});

// E OS DOIS ANEXOS QUE BAIXAVAM SOZINHOS (29/09).
//
// Relato do Rodrigo: só de abrir a conversa de um cliente, o Chrome pedia para
// salvar vários arquivos. A prévia era um iframe, e um iframe BAIXA o que é
// servido como `text/csv` ou como `application/octet-stream` — medido. São
// exatamente estes dois: o extrato em CSV, e o PDF que o WhatsApp manda sem
// tipo, que o painel reconhece pelo nome. Servidos em `data:` com o tipo que
// o depósito diria, para a bancada reproduzir o que o servidor faz.
MENSAGENS.push({
  id: "m-csv", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "contato", tipo: "documento", texto: null,
  midia_url: "data:text/csv;base64,ZGF0YTtkZXNjcmljYW87dmFsb3IKMDEvMDc7U2FsZG8gaW5pY2lhbDsxMyw4OAowMi8wNztQaXggcmVjZWJpZG87Mi4zNTksMTAK",
  midia_mime: "text/csv", midia_nome: "extrato.csv",
  enviado_por: null, enviado_por_id: null,
  criado_em: new Date(Date.now() - 107 * 60e3).toISOString(),
});
MENSAGENS.push({
  id: "m-pdf-sem-tipo", conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  origem: "contato", tipo: "documento", texto: null,
  midia_url: "data:application/octet-stream;base64,JVBERi0xLjEKMSAwIG9iajw8L1R5cGUvQ2F0YWxvZy9QYWdlcyAyIDAgUj4+ZW5kb2JqCjIgMCBvYmo8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PmVuZG9iagozIDAgb2JqPDwvVHlwZS9QYWdlL1BhcmVudCAyIDAgUi9NZWRpYUJveFswIDAgMjAwIDIwMF0+PmVuZG9iagp0cmFpbGVyPDwvUm9vdCAxIDAgUj4+",
  midia_mime: "application/octet-stream", midia_nome: "comprovante.pdf",
  enviado_por: null, enviado_por_id: null,
  criado_em: new Date(Date.now() - 106 * 60e3).toISOString(),
});

// A MESMA PALAVRA, MUITAS VEZES, EM OUTROS TELEFONES.
//
// A busca por mensagem pedia as 1000 mensagens mais recentes que casassem —
// de TODO o escritório — e só depois descartava as de outros telefones. Uma
// palavra comum enche as mil vagas com conversa alheia, e a conversa certa,
// mais antiga, fica de fora. Some sem erro nenhum: é a outra metade do "às
// vezes acha, às vezes não".
for (let i = 0; i < 1400; i++) {
  MENSAGENS.push({
    id: `m-ruido-${i}`, conversa_id: `a13-c${i % 1200}`,
    origem: "contato", tipo: "texto",
    texto: `mais um teste ${i}`,
    enviado_por: null, enviado_por_id: null,
    // MAIS RECENTES que a de cima: são elas que ocupam as vagas.
    criado_em: new Date(Date.now() - i * 60e3).toISOString(),
  });
}

// ------------------------------------------------------------------
//  UM TELEFONE COM MAIS DE MIL CONVERSAS
// ------------------------------------------------------------------
// A API do Supabase devolve no máximo 1000 linhas por consulta e CALA. A lista
// de conversas para aí — e uma busca feita sobre a lista não alcança ninguém
// que esteja depois disso. Num telefone com dois anos de histórico, isso é a
// maior parte da agenda.
//
// O contato lá no fundo tem nome próprio para o teste poder procurá-lo pelo
// nome, como uma pessoa faria.
// No MESMO departamento do telefone que o painel abre primeiro, para o teste
// alcançá-lo com um clique — a barra lateral só mostra os do departamento atual.
const TELEFONE_FUNDO = { id: "a13", nome: "Arquivo", numero: "5511900002222",
                         foto_url: null, departamento_id: 5, ativo: true };
ADVOGADOS.push(TELEFONE_FUNDO);
export const NOME_LA_NO_FUNDO = "ZULMIRA ANTUNES DO PRADO";
/** Quantas conversas o telefone do fundo tem, e quantas delas são não lidas. */
export const FUNDO_TOTAL = 1200;
export const FUNDO_NAO_LIDAS = 1100;
const FUNDO = [];
for (let i = 0; i < 1200; i++) {
  const ct = {
    id: `ct-fundo-${i}`,
    numero: `55679${String(20000000 + i)}`,
    nome: i === 1150 ? NOME_LA_NO_FUNDO : `${NOMES[i % NOMES.length]} ${i}`,
    vantoro_nome: null, nome_zorvin: null, vantoro_cliente_id: null, foto_url: null,
  };
  FUNDO.push(ct);
  CONVERSAS.push({
    id: `a13-c${i}`,
    advogado_id: "a13",
    contato_id: ct.id,
    // MAIS DE MIL NÃO LIDAS, de propósito. O selo do telefone era contado
    // baixando TODAS as conversas não lidas de TODOS os telefones — e a API
    // para em 1000. Passando disso, o selo mentia para menos: sumia o aviso de
    // que havia gente esperando.
    nao_lidas: i >= 100 ? 1 : 0,
    arquivada: false, fixada: false, favorita: false,
    // O DE TRÁS É O MAIS ANTIGO: a lista vem por `ultima_atividade` desc, então
    // o teto de 1000 corta justamente os do fim.
    ultima_atividade: new Date(Date.now() - i * 3600e3).toISOString(),
    ultima_mensagem: "Conversa arquivada",
    frente: null, vantoro_nome: null, digitando_ate: null,
    contato: { ...ct },
  });
}

export const GRUPO_PERTO = { id: "ct-grupo-perto", numero: "grupo:120363021070929710",
  nome: "ACORDOS — EQUIPE", vantoro_nome: null, nome_zorvin: null,
  vantoro_cliente_id: null, foto_url: null };
export const GRUPO_NO_FUNDO = { id: "ct-grupo-fundo", numero: "grupo:120363099988877766",
  nome: "MUTIRÃO INSS 2024", vantoro_nome: null, nome_zorvin: null,
  vantoro_cliente_id: null, foto_url: null };

// O GRUPO LÁ NO FUNDO — fora das 200 que a primeira página traz.
//
// A posição é a de uma conversa parada há 1150 horas. A lista vem por
// `ultima_atividade` desc em páginas de 200, então ele está a cinco páginas de
// distância: filtrar só o que está carregado não o alcança nunca.
CONVERSAS.push({
  id: "a13-grupo",
  advogado_id: "a13",
  contato_id: GRUPO_NO_FUNDO.id,
  nao_lidas: 0, arquivada: false, fixada: false, favorita: false,
  ultima_atividade: new Date(Date.now() - 1150 * 3600e3).toISOString(),
  ultima_mensagem: "Encerrado",
  frente: null, vantoro_nome: null, digitando_ate: null,
  contato: { ...GRUPO_NO_FUNDO },
});

MENSAGENS.push({
  id: "m-grupo-fundo", conversa_id: "a13-grupo", origem: "contato", tipo: "texto",
  texto: "Encerrado", criado_em: new Date(Date.now() - 1150 * 3600e3).toISOString(),
});

// UMA MENSAGEM COM TEXTO PRÓPRIO, numa conversa que está DEPOIS da milésima.
// Serve para provar as duas coisas de uma vez: que a busca procura dentro das
// mensagens, e que ela alcança conversa que a lista não trouxe.
export const TEXTO_LA_NO_FUNDO = "protocolo 8891 do INSS";
MENSAGENS.push({
  id: "m-fundo-texto", conversa_id: "a13-c1180", origem: "contato", tipo: "texto",
  texto: `Boa tarde, é sobre o ${TEXTO_LA_NO_FUNDO}`,
  enviado_por: null, enviado_por_id: null,
  criado_em: new Date(Date.now() - 1180 * 3600e3).toISOString(),
});

// UMA CONVERSA ARQUIVADA, com nome e texto próprios.
//
// A bancada NÃO TINHA NENHUMA: todas nasciam com `arquivada: false`. Quer
// dizer que a pasta de arquivadas, o selo e — o que motivou isto — a busca
// dentro delas nunca foram exercitados uma vez sequer. Uma bancada onde o
// estado não existe é uma bancada que aprova o defeito.
//
// Relato de quem usa: "a busca não está encontrando as conversas arquivadas".
export const NOME_ARQUIVADA = "OTAVIO ARQUIVADO NEVES";
export const TEXTO_NA_ARQUIVADA = "combinamos o distrato em janeiro";
const CONTATO_ARQUIVADA = {
  id: "ct-arquivada", numero: "5567988887777", nome: NOME_ARQUIVADA,
  vantoro_nome: null, nome_zorvin: null, vantoro_cliente_id: null, foto_url: null,
};
// Ela entra à mão na tabela `contatos` mais abaixo: a linha que deriva os
// contatos das conversas PULA de propósito todo `contato_id` que começa com
// "ct-", e este começa.
export const CONTATOS_EXTRAS = [CONTATO_ARQUIVADA];
CONVERSAS.push({
  id: "a13-arquivada", advogado_id: "a13", contato_id: "ct-arquivada",
  nao_lidas: 0, arquivada: true, fixada: false, favorita: false,
  ultima_atividade: new Date(Date.now() - 200 * 24 * 3600e3).toISOString(),
  ultima_mensagem: TEXTO_NA_ARQUIVADA,
  frente: null, vantoro_nome: null, digitando_ate: null,
  contato: { ...CONTATO_ARQUIVADA },
});
MENSAGENS.push({
  id: "m-arquivada", conversa_id: "a13-arquivada", origem: "contato", tipo: "texto",
  texto: `Doutor, ${TEXTO_NA_ARQUIVADA}`,
  enviado_por: null, enviado_por_id: null,
  criado_em: new Date(Date.now() - 200 * 24 * 3600e3).toISOString(),
});

// ETIQUETAS, E ONDE ELAS ESTÃO PENDURADAS.
//
// A bancada nascia com `tags: []` e `conversa_tags: []` — quer dizer que a
// etiqueta, do filtro ao selo na linha, nunca foi exercitada uma vez sequer.
//
// A "Urgente" está pendurada em cinco conversas do telefone do fundo, e de
// propósito ESPALHADA: duas dentro da primeira página que a tela carrega, três
// depois dela. É a diferença entre um filtro que pergunta ao banco e um que
// filtra a lista que está na tela — este último acha duas e diz que são todas.
export const TAG_URGENTE = "t-urgente";
export const URGENTE_TOTAL = 5;
const CONVERSAS_URGENTES = ["a13-c3", "a13-c40", "a13-c700", "a13-c980", "a13-c1150"];
const TAGS = [
  { id: TAG_URGENTE, nome: "Urgente", cor: "#c0392b" },
  { id: "t-aguardando", nome: "Aguardando cliente", cor: "#2a78d6" },
];
const CONVERSA_TAGS = CONVERSAS_URGENTES.map((cid, i) => ({
  id: `ct-tag-${i}`, conversa_id: cid, tag_id: TAG_URGENTE,
}));
// Uma segunda etiqueta numa conversa das primeiras, para provar que o filtro
// separa uma da outra em vez de mostrar tudo o que tem etiqueta.
CONVERSA_TAGS.push({ id: "ct-tag-x", conversa_id: "a13-c3", tag_id: "t-aguardando" });

// UMA CONVERSA FIXADA LÁ NO FUNDO.
//
// Fixar serve para uma conversa ficar à vista todo dia, acima das outras. A
// ordenação, porém, é feita sobre a lista já carregada — então uma conversa
// fixada que esteja na página 6 do banco só sobe quando alguém rolar até a
// página 6. Que é o mesmo que não estar fixada.
export const NOME_FIXADA = "CONVERSA QUE FOI FIXADA";
{
  const alvo = CONVERSAS.find((c) => c.id === "a13-c1000");
  const contato = FUNDO.find((c) => c.id === alvo.contato_id);
  alvo.fixada = true;
  contato.nome = NOME_FIXADA;
  alvo.contato = { ...contato };
}

// DUAS MENSAGENS QUE NÃO SAÍRAM.
//
// Elas nunca chegam em `mensagens` — ficam na fila de envio, com erro. A
// bancada nascia com a fila vazia, então a bolha vermelha e o motivo da falha
// jamais foram exercitados por teste nenhum.
//
// São duas de propósito: uma com motivo reconhecido (a frase em português que
// a ponte escreveu) e outra sem — porque o caso que mais importa é o do erro
// que a ponte NÃO conhece, em que a tela precisa mostrar o texto cru em vez de
// inventar uma explicação.
export const MOTIVO_CONHECIDO = "Este número não tem conta no WhatsApp, ou está escrito errado.";
export const ERRO_CRU = 'Uazapi respondeu 418: {"error":"sou um bule de cha"}';
const FILA_COM_ERRO = [
  { id: 901, conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`, tipo: "texto",
    texto: "Doutor, segue o documento que combinamos", status: "erro",
    enviado_por: "Rodrigo Sousa", enviado_por_id: "u1",
    erro_motivo: MOTIVO_CONHECIDO,
    erro_detalhe: 'Uazapi respondeu 400: {"error":"number not exists"}',
    criado_em: new Date(Date.now() - 30 * 60e3).toISOString() },
  { id: 902, conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`, tipo: "texto",
    texto: "Consegue confirmar por aqui?", status: "erro",
    enviado_por: "Rodrigo Sousa", enviado_por_id: "u1",
    erro_motivo: null,
    erro_detalhe: ERRO_CRU,
    criado_em: new Date(Date.now() - 20 * 60e3).toISOString() },
];

// O CENÁRIO DO FILTRO POR ATENDENTE — o exemplo do relato, literal.
//
// Duas conversas no mesmo telefone. Na da MARIA falaram RODRIGO e JENIFER; na
// do JOÃO falaram RODRIGO e ISABELA. É a menor montagem que separa os dois
// modos do filtro:
//
//   RODRIGO sozinho            → as duas
//   ISABELA sozinha            → só JOÃO
//   RODRIGO+JENIFER, juntos    → só MARIA (é onde os dois se cruzam)
//   RODRIGO+JENIFER, qualquer  → as duas
//   JENIFER+ISABELA, juntos    → nenhuma (nunca se cruzaram)
//
// E uma terceira, do CARLOS, com mensagem SEM `enviado_por_id` — o histórico
// anterior à coluna existir. Sem ela, "as conversas em que eu participei"
// começaria no dia em que a coluna foi criada, e o recurso serve justamente
// para achar coisa antiga.
export const USUARIOS_FILTRO = [
  { id: "u1", nome: "Rodrigo Sousa" },
  { id: "u-jenifer", nome: "JENIFER ALMEIDA" },
  { id: "u-isabela", nome: "ISABELA GUEDES" },
];
const CONTATOS_FILTRO = [
  { id: "ct-maria",  numero: "5567993330001", nome: "MARIA DO FILTRO",  vantoro_nome: null, nome_zorvin: null, foto_url: null },
  { id: "ct-joao",   numero: "5567993330002", nome: "JOAO DO FILTRO",   vantoro_nome: null, nome_zorvin: null, foto_url: null },
  { id: "ct-carlos", numero: "5567993330003", nome: "CARLOS ANTIGO",    vantoro_nome: null, nome_zorvin: null, foto_url: null },
];
CONTATOS_FILTRO.forEach((ct, i) => {
  CONVERSAS.push({
    id: `${PRIMEIRO_TELEFONE.id}-quem${i}`,
    advogado_id: PRIMEIRO_TELEFONE.id,
    contato_id: ct.id,
    nao_lidas: 0, arquivada: false, fixada: false, favorita: false,
    ultima_atividade: new Date(Date.now() - (i + 6) * 3600e3).toISOString(),
    ultima_mensagem: "Conversa do filtro por atendente",
    frente: null, vantoro_nome: null, digitando_ate: null,
    contato: { ...ct },
  });
});
// ------------------------------------------------------------------
//  OS GRUPOS
// ------------------------------------------------------------------
//  O WhatsApp entrega grupo com um identificador no lugar do telefone, e a
//  ponte grava isso em `contatos.numero` com o prefixo `grupo:`. Não há coluna
//  dizendo "isto é um grupo" — o prefixo É a marca.
//
//  SÃO DOIS, E OS DOIS IMPORTAM:
//
//   • o PERTO está entre as conversas recentes do primeiro telefone. É o caso
//     de todo dia, e o que o filtro resolve olhando a lista que já está na
//     tela;
//
//   • o FUNDO está no telefone de 1200 conversas, na posição 1150 — muito além
//     das 200 que a primeira página traz. É ele que separa "filtrei os grupos"
//     de "filtrei os grupos que por acaso estavam carregados": sem a ida ao
//     banco, este some, e a tela mostra uma lista curta com cara de completa.
CONVERSAS.push({
  id: `${PRIMEIRO_TELEFONE.id}-grupo`,
  advogado_id: PRIMEIRO_TELEFONE.id,
  contato_id: GRUPO_PERTO.id,
  // COM NÃO LIDAS, de propósito: é o número que o menu da setinha mostra ao
  // lado de "Grupos", e um contador que nunca sai de zero passa numa prova
  // sem nunca ter contado nada.
  nao_lidas: 2,
  arquivada: false, fixada: false, favorita: false,
  ultima_atividade: new Date(Date.now() - 2 * 3600e3).toISOString(),
  ultima_mensagem: "Combinado para amanhã",
  frente: null, vantoro_nome: null, digitando_ate: null,
  contato: { ...GRUPO_PERTO },
});

// E AS MENSAGENS DELE. Um grupo sem mensagem nenhuma não é um grupo de
// verdade — e, medido aqui, a lista nem o trazia: a consulta da página pede
// `mensagens(id)` junto, e sem nenhuma linha lá a conversa não vinha. O
// contador de não lidas do menu ficava em zero com o grupo na tela.
["Bom dia a todos", "Combinado para amanhã"].forEach((texto, i) => {
  MENSAGENS.push({
    id: `m-grupo-${i}`,
    conversa_id: `${PRIMEIRO_TELEFONE.id}-grupo`,
    origem: "contato", tipo: "texto", texto,
    criado_em: new Date(Date.now() - (2 - i) * 3600e3).toISOString(),
  });
});

const FALAS = [
  ["quem0", "Rodrigo Sousa", "u1"],
  ["quem0", "JENIFER ALMEIDA", "u-jenifer"],
  ["quem1", "Rodrigo Sousa", "u1"],
  ["quem1", "ISABELA GUEDES", "u-isabela"],
  // O histórico antigo: nome escrito diferente e SEM id.
  ["quem2", "jenifer almeida", null],
];
FALAS.forEach(([conv, nome, id], i) => {
  MENSAGENS.push({
    id: `m-quem-${i}`, conversa_id: `${PRIMEIRO_TELEFONE.id}-${conv}`,
    origem: "advogado", tipo: "texto", texto: `mensagem de ${nome}`,
    enviado_por: nome, enviado_por_id: id,
    criado_em: new Date(Date.now() - (i + 6) * 3600e3).toISOString(),
  });
});

// UM TELEFONE ANTIGO — o caso em que o filtro não aparecia.
//
// Todo o histórico dele é anterior à coluna `enviado_por_id`: as mensagens têm
// só o NOME de quem escreveu. A lista de atendentes olhava apenas o id, então
// vinha vazia; e a tela, que só mostrava o botão com mais de um nome na lista,
// escondia o filtro inteiro. Medido no Postgres de verdade: a função antiga
// devolvia ZERO linha neste telefone, a nova devolve as duas pessoas.
//
// É o "alguns telefones não têm essa opção" do relato, reproduzido.
// "Acordos 2" e não um telefone qualquer: ele divide o departamento com o
// PRIMEIRO_TELEFONE, então aparece na barra lateral sem ter de trocar de
// departamento antes — o teste troca de número em um clique.
export const TELEFONE_ANTIGO = ADVOGADOS.find((a) => a.nome === "Acordos 2");
[["Rodrigo Sousa", 0], ["JENIFER ALMEIDA", 1]].forEach(([nome, i]) => {
  MENSAGENS.push({
    id: `m-antigo-${i}`, conversa_id: `${TELEFONE_ANTIGO.id}-c${i}`,
    origem: "advogado", tipo: "texto", texto: `mensagem antiga de ${nome}`,
    enviado_por: nome.toLowerCase(), enviado_por_id: null,
    criado_em: new Date(Date.now() - 400 * 86400e3).toISOString(),
  });
});

// UMA NOTA NA CONVERSA DE PROVA, escrita pelo próprio usuário logado — é dele
// a permissão de editar e apagar. `apagada_em` nula: é o estado que a tela
// precisa saber mudar.
NOTAS.push({
  id: "nota-de-prova",
  conversa_id: `${PRIMEIRO_TELEFONE.id}-apelido`,
  texto: "Cliente pediu para ligar depois das 18h",
  autor: "Rodrigo Sousa",
  autor_id: "u1",
  autor_foto: null,
  editada_em: null, editada_por: null,
  apagada_em: null, apagada_por: null, apagada_por_id: null,
  criado_em: new Date(Date.now() - 3600e3).toISOString(),
});

// AS PALAVRAS DA CASA. Vazia por padrão, e é isso que faz as provas de antes
// continuarem iguais: sem linha, a tela cai no padrão ("advogado") e a seção
// de administração não aparece — exatamente o banco que ainda não recebeu o
// script 003. A bandeira `__PALAVRAS` põe a linha, para a prova do vocabulário
// poder ver os dois estados.
const PALAVRAS = (typeof globalThis !== "undefined" && globalThis.__PALAVRAS)
  ? [{ id: true, ...globalThis.__PALAVRAS }] : [];

// ============================================================
//  A CONTA DO HORÁRIO DO SCRIPT 021, refeita para a bancada
//
//  Mesma regra do `zorvin_horario_de` do banco: a semana tem `seg`…`dom`,
//  cada dia nulo ou ["08:00","18:00"]; feriado e faixa que não se lê contam
//  como fechado; a hora vale no FUSO do departamento; procura até 31 dias.
// ============================================================
const CHAVES_DOS_DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];   // getUTCDay()
function partesNoFuso(instante, fuso) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(instante).map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`,
           minutos: Number(p.hour) * 60 + Number(p.minute) + Number(p.second) / 60 };
}
function instanteNoFuso(data, minutos, fuso) {
  const [a, m, d] = data.split("-").map(Number);
  const palpite = Date.UTC(a, m - 1, d, Math.floor(minutos / 60), minutos % 60);
  const p = partesNoFuso(new Date(palpite), fuso);
  const [a2, m2, d2] = p.data.split("-").map(Number);
  const local = Date.UTC(a2, m2 - 1, d2, 0, 0) + p.minutos * 60000;
  return new Date(palpite - (local - palpite)).toISOString();
}
function somarDias(data, n) {
  const t = new Date(data + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
const minutosDe = (hhmm) => {
  const x = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
  if (!x || Number(x[1]) > 23 || Number(x[2]) > 59) return null;
  return Number(x[1]) * 60 + Number(x[2]);
};
function expedienteDoDia(semana, data) {
  if (!semana || typeof semana !== "object") return null;
  if ((TABELAS.zorvin_feriados || []).some((f) => f.dia === data)) return null;
  const faixa = semana[CHAVES_DOS_DIAS[new Date(data + "T12:00:00Z").getUTCDay()]];
  if (!Array.isArray(faixa) || faixa.length !== 2) return null;
  const abre = minutosDe(faixa[0]), fecha = minutosDe(faixa[1]);
  if (abre == null || fecha == null || abre >= fecha) return null;
  return { abre, fecha };
}
function horarioDe(semana, fuso, quando) {
  const z = String(fuso || "").trim() || "America/Sao_Paulo";
  const { data: hoje, minutos } = partesNoFuso(quando ? new Date(quando) : new Date(), z);
  const f = expedienteDoDia(semana, hoje);
  if (f && minutos >= f.abre && minutos < f.fecha) {
    return { aberto: true, fecha_em: instanteNoFuso(hoje, f.fecha, z), abre_em: null, fechou_em: null };
  }
  let abre_em = null, fechou_em = null;
  for (let i = 0; i <= 31 && !abre_em; i++) {
    const d = somarDias(hoje, i), g = expedienteDoDia(semana, d);
    if (g && (i > 0 || minutos < g.abre)) abre_em = instanteNoFuso(d, g.abre, z);
  }
  for (let i = 0; i <= 31 && !fechou_em; i++) {
    const d = somarDias(hoje, -i), g = expedienteDoDia(semana, d);
    if (g && (i > 0 || minutos >= g.fecha)) fechou_em = instanteNoFuso(d, g.fecha, z);
  }
  return { aberto: false, fecha_em: null, abre_em, fechou_em };
}
/** O gatilho `zorvin_fora_do_horario_confere`: devolve o erro, ou arruma a
 *  linha (as sete chaves, a hora escrita "08:00") e devolve nulo. */
function conferirForaDoHorario(r) {
  const recusa = (message) => ({ code: "23514", message });
  const NOMES = { seg: "segunda", ter: "terça", qua: "quarta", qui: "quinta", sex: "sexta", sab: "sábado", dom: "domingo" };
  if ("semana" in r) {
    const semana = r.semana;
    if (!semana || typeof semana !== "object" || Array.isArray(semana)) {
      return recusa("O horário da semana precisa dizer, dia a dia, quando abre e quando fecha.");
    }
    const desconhecido = Object.keys(semana).find((k) => !(k in NOMES));
    if (desconhecido) return recusa(`Dia da semana desconhecido no horário: ${desconhecido}.`);
    const limpa = {};
    for (const k of Object.keys(NOMES)) {
      const faixa = semana[k];
      if (faixa == null) { limpa[k] = null; continue; }
      const abre = Array.isArray(faixa) && faixa.length === 2 ? minutosDe(faixa[0]) : null;
      const fecha = Array.isArray(faixa) && faixa.length === 2 ? minutosDe(faixa[1]) : null;
      if (abre == null || fecha == null) {
        return recusa(`O horário de ${NOMES[k]} não se lê: escreva a hora de abrir e a de fechar.`);
      }
      if (abre >= fecha) return recusa(`Em ${NOMES[k]} a hora de fechar precisa ser depois da de abrir.`);
      const hh = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
      limpa[k] = [hh(abre), hh(fecha)];
    }
    r.semana = limpa;
  }
  const atual = (TABELAS.zorvin_fora_do_horario || [])
    .find((l) => String(l.departamento_id) === String(r.departamento_id)) || {};
  const ligada = "ligada" in r ? r.ligada : atual.ligada;
  const texto = "texto" in r ? r.texto : atual.texto;
  const semana = r.semana || atual.semana || {};
  if (ligada && !String(texto || "").trim()) {
    return recusa("Para ligar a resposta automática, escreva o texto que o cliente vai receber.");
  }
  if (ligada && !Object.values(semana).some((f) => Array.isArray(f))) {
    return recusa("Para ligar a resposta automática, abra pelo menos um dia da semana.");
  }
  r.atualizada_em = new Date().toISOString();
  r.atualizada_por = (TABELAS.usuarios[0] || {}).id || null;
  return null;
}

const TABELAS = {
  zorvin_palavras: PALAVRAS,
  // Enchidas por `fichasDoCrm`, na primeira consulta.
  zorvin_crm_pessoas: [], zorvin_crm_telefones: [], zorvin_crm_estado: [],
  advogados: ADVOGADOS,
  departamentos: DEPARTAMENTOS,
  conversas: CONVERSAS,
  // O NOME AQUI É O DO VANTORO — e é de propósito que ele seja DIFERENTE do
  // que está no `user_metadata` logo abaixo. É a situação real de quem entrou
  // antes de o Vantoro ter o nome completo: o cadastro já diz "Rodrigo Sousa",
  // e a conta do Supabase ficou parada em "rodrigo". A tela tem de mostrar o
  // do cadastro.
  // ADMIN OU NÃO — o teste troca por `__SOU_ADMIN`. O Painel agora é de todo
  // mundo, e o que muda entre um caso e outro (o botão de escopo, e o recorte
  // que o banco impõe a quem não administra) só se prova entrando nos dois.
  // `foto_url` mora AQUI, e não só no `user_metadata` da conta. O metadado só
  // o próprio dono lê — era por isso que a foto precisava viajar copiada dentro
  // de cada mensagem, e por isso que trocar de foto não mudava nada no que já
  // estava escrito.
  usuarios: [
    // `__NOME_NOVO_U1` é como o teste renomeia alguém no cadastro. Tem de ser
    // lido AQUI, na montagem: mexer no objeto depois não sobrevive ao F5, e é
    // justamente o F5 que prova que a troca valeu para o histórico inteiro.
    { id: "u1", admin: (typeof globalThis !== "undefined" && globalThis.__SOU_ADMIN === false) ? false : true,
      nome: (typeof globalThis !== "undefined" && globalThis.__NOME_NOVO_U1) || "Rodrigo Sousa",
      foto_url: FOTO_DE_HOJE,
      // A FILA RESTRITA (094): `__SO_ENCAMINHADAS` faz de quem entrou alguém
      // que só vê a fila (o recorte de verdade é do banco).
      ...((typeof globalThis !== "undefined" && globalThis.__SO_ENCAMINHADAS) ? { so_encaminhadas: true } : {}) },
    { id: "u-jenifer", admin: false, nome: "JENIFER ALMEIDA", foto_url: FOTO_JENIFER },
    { id: "u-isabela", admin: false, nome: "ISABELA GUEDES", foto_url: null },
  ],
  permissoes: [],            // vazio + admin = alcança tudo
  // TODA MENSAGEM TEM `id_uazapi`, como no banco de verdade.
  //
  // A bancada nunca punha esse campo, e ele é a condição para a SETA DO MENU DA
  // MENSAGEM existir (responder, encaminhar, editar, apagar, fixar, reagir).
  // Resultado: em nenhuma prova, nunca, essa seta foi desenhada — um recurso
  // inteiro fora do alcance de qualquer conferência.
  //
  // Foi assim que o defeito relatado pelo escritório atravessou tudo: no
  // celular a seta é permanente e o degradê dela era pintado por cima da hora
  // da mensagem. A primeira tentativa de medir isso aqui devolveu "zero horas
  // tapadas" — não porque estivesse certo, mas porque não havia seta na tela.
  //
  // Só o que veio do WhatsApp tem id: a nota interna e a mensagem que ainda
  // está na fila não têm, e é isso que a bancada imita.
  mensagens: MENSAGENS.map((m) => (m.id_uazapi || m.origem === "nota"
    ? m : { ...m, id_uazapi: `uz-${m.id}` })),
  // TODOS OS CONTATOS, e não só o de prova. A tabela de verdade tem uma linha
  // por pessoa, e a busca nova consulta ELA em vez de filtrar a lista que está
  // na tela — que é o que a fazia parar no teto de 1000 linhas.
  contatos: [
    { ...APELIDO },
    ...RENOMEADOS.map((c) => ({ ...c })),
    // Os quatro do teste da tarja. Entram aqui à mão porque a linha logo
    // abaixo pula de propósito todo `contato_id` que começa com "ct-".
    ...NUMEROS_RUINS.map((c) => ({ ...c, foto_url: null,
                                   nome_zorvin: null, vantoro_nome: null })),
    ...FUNDO.map((c) => ({ ...c })),
    ...CONTATOS_EXTRAS.map((c) => ({ ...c })),
    // OS DOIS GRUPOS. Entram aqui à mão pelo mesmo motivo dos números ruins: a
    // linha logo abaixo pula todo `contato_id` que começa com "ct-".
    { ...GRUPO_PERTO }, { ...GRUPO_NO_FUNDO },
    ...CONVERSAS.filter((c) => c.contato && c.contato.numero && !c.contato_id.startsWith("ct-"))
      .map((c) => ({ id: c.contato_id, ...c.contato, vantoro_nome: null, nome_zorvin: null })),
  ],
  notas: NOTAS, tags: TAGS, conversa_tags: CONVERSA_TAGS,
  // OS ASSUNTOS DO "JÁ TRATEI" — os oito que o script 005 semeia, mais um
  // DESATIVADO. O desativado não é enfeite: ele é a única maneira de a prova
  // separar "a janela lista os assuntos" de "a janela lista os assuntos EM
  // USO", e os dois se parecem enquanto todos estão ativos.
  zorvin_assuntos: [
    { id: "as-1", nome: "BLINDAGEM",           ordem: 1, ativo: true },
    { id: "as-2", nome: "SUBSÍDIO EMENDA",     ordem: 2, ativo: true },
    { id: "as-3", nome: "SUBSÍDIO CONDENAÇÃO", ordem: 3, ativo: true },
    { id: "as-4", nome: "SUBSÍDIO CCR",        ordem: 4, ativo: true },
    { id: "as-5", nome: "DOCUMENTOS JG",       ordem: 5, ativo: true },
    { id: "as-6", nome: "ACORDOS",             ordem: 6, ativo: true },
    { id: "as-7", nome: "VENDA CCS",           ordem: 7, ativo: true },
    { id: "as-8", nome: "VENDA LN",            ordem: 8, ativo: true },
    { id: "as-9", nome: "MUTIRÃO 2024",        ordem: 9, ativo: false },
    // O OUTROS, que o script 009 cria com a marca ligada.
    { id: "as-outros", nome: "OUTROS",         ordem: 10, ativo: true, pede_descricao: true },
  ].map((a) => ({ pede_descricao: false, ...a })),
  // COMEÇA VAZIA: as linhas nascem do que se faz na tela. Semear uma aqui
  // esconderia uma tela que não grava nada — a mesma razão de `alteracoes`.
  zorvin_tratamentos: [],
  // OS ATENDIMENTOS (script 028 da ponte), um por protocolo. Começam VAZIOS,
  // pela régua de `zorvin_tratamentos`: as conversas de sempre não têm
  // protocolo (ver a nota em `situacao`, mais abaixo), e os que nascem são dos
  // gatilhos imitados aqui ou da `__SEMENTE` de cada prova.
  zorvin_atendimentos: [],
  // O FUNIL DE ETAPAS (script 017 da ponte). As ETAPAS nascem como o script
  // as semeia — as sete sugeridas, em cada departamento. Os CARTÕES e os
  // MOVIMENTOS começam vazios, pela régua de `zorvin_tratamentos`: as linhas
  // nascem do que se faz na tela (ou da `__SEMENTE` de cada prova), e semear
  // aqui esconderia uma tela que não grava nada.
  zorvin_etapas: DEPARTAMENTOS.flatMap((d) => [
    ["Novo contato", "#53bdeb"], ["Em atendimento", "#00a884"], ["Aguardando cliente", "#ffb02e"],
    ["Proposta/acordo enviado", "#a78bfa"], ["Acordo fechado", "#25d366"], ["Em execução", "#0ea5e9"],
    ["Encerrado", "#8696a0"],
  ].map(([nome, cor], i) => ({ id: `et-${d.id}-${i + 1}`, departamento_id: d.id, nome, cor,
                               ordem: (i + 1) * 10, ativo: true, criado_em: "2026-10-06T10:00:00Z" }))),
  zorvin_cartoes: [],
  zorvin_movimentos: [],
  // O FUNIL DE CADA TELEFONE (script 043 da ponte) começa VAZIO, como o
  // script o entrega: todo telefone usa o funil do departamento até alguém
  // dar a ele um funil próprio.
  zorvin_funis: [],
  // AS TAREFAS (script 018 da ponte) começam VAZIAS, pela mesma régua: nascem
  // do que se faz na tela ou da `__SEMENTE` de cada prova.
  zorvin_tarefas: [],
  // AS REGRAS DO ACOMPANHAMENTO POR ETAPA (script 045 da ponte) começam
  // VAZIAS, como o script as entrega: nenhum lembrete nasce até quem
  // administra escrever a primeira. Os lembretes em si são tarefas com
  // `mensagem`, e quem os cria é o banco — aqui, a `__SEMENTE` de cada prova.
  zorvin_acompanhamentos: [],
  // A RESPOSTA FORA DO HORÁRIO (script 021 da ponte). A configuração começa
  // VAZIA — nenhum departamento ligado, que é como o script a entrega — e o
  // registro também: as linhas dele são da ponte, e cada prova planta as
  // suas pela `__SEMENTE`. Os FERIADOS vêm como o script os semeia (os de
  // 2026 em diante).
  zorvin_fora_do_horario: [],
  zorvin_respostas_automaticas: [],
  // AS LIGAÇÕES (script 087 da ponte): começam VAZIAS. Quem grava é o
  // navegador de quem liga; cada prova planta as suas pela `__SEMENTE`.
  zorvin_ligacoes: [],
  // A COMPARAÇÃO DOS MODELOS (script 089 da ponte, 09/12): vazia, cada prova planta.
  zorvin_quazar_comparacao: [],
  // O ENSAIO DO QUAZAR À NOITE (script 055 da ponte): começa VAZIO. Quem
  // escreve é a ponte; cada prova planta as suas pela `__SEMENTE`.
  zorvin_quazar_noturno: [],
  // OS PEDIDOS AO "SUGERIR RESPOSTA" (script 060 da ponte): só a ponte escreve.
  zorvin_sugestoes: [],
  // A DISTRIBUIÇÃO DAS CONVERSAS NOVAS (script 023 da ponte). As três
  // começam VAZIAS, que é como o script as entrega: nenhum departamento
  // ligado, ninguém com a chave mexida (vale o padrão — quem atende recebe,
  // quem administra não) e nenhuma conversa distribuída. Quem distribui é o
  // banco, chamado pela ponte; cada prova planta o registro pela `__SEMENTE`.
  zorvin_distribuicao: [],
  zorvin_rodizio: [],
  zorvin_distribuicoes: [],
  // O AVISO DE CLIENTE SEM RESPOSTA (script 041 da ponte) começa VAZIO, que é
  // como o script o entrega: sem linha, vale o padrão (ligado, 30 minutos).
  zorvin_aviso_de_espera: [],
  // O MANUAL DO COPILOTO (script 024 da ponte): uma linha só, com o começo
  // do modelo que o script semeia. Quem sugere é a PONTE — cada prova finge a
  // resposta dela por `page.route`; aqui mora só o que a aba de administração
  // lê e grava.
  zorvin_copiloto: [{ id: true, atualizado_em: "2026-10-01T12:00:00Z", atualizado_por: null,
    instrucoes: "QUEM SOMOS\nSomos a equipe de atendimento de um escritório de advocacia." }],
  // O QUE O COPILOTO APRENDEU (script 050 da ponte): as lições da equipe e as
  // notas de cada telefone e departamento. Começam VAZIAS: quem lê as
  // conversas e grava as lições é a ponte, e cada prova planta o que precisa
  // por `__SEMENTE`. `__SEM_COPILOTO_QUE_APRENDE` é o banco sem o 050.
  zorvin_copiloto_licoes: [],
  // A CONTA DA NVOIP GUARDADA PARA A EQUIPE (script 082 da ponte, 03/12):
  // começa VAZIA, como o script a entrega (ninguém guardou ainda). Cada prova
  // planta a sua por `__SEMENTE`; `__SEM_LINHA_GUARDADA` é o banco sem o 082.
  zorvin_linha_de_ligacao: [],
  // QUEM ESTÁ EM CADA GRUPO, para o "@" (script 093 da ponte, 10/12): quem
  // anota é a ponte, a cada mensagem de grupo. Começa VAZIA; cada prova planta
  // os seus por `__SEMENTE`.
  zorvin_participantes_do_grupo: [],
  zorvin_copiloto_aprendido: [],
  zorvin_feriados: [
    ["2026-10-12", "Nossa Senhora Aparecida"], ["2026-11-02", "Finados"],
    ["2026-11-15", "Proclamação da República"], ["2026-11-20", "Consciência Negra"],
    ["2026-12-25", "Natal"], ["2027-01-01", "Confraternização Universal"],
    // Os de 2027, iguais aos da semente do banco. Sem eles, desde 02/01 a lista
    // dos que ainda vêm ficava vazia, e a prova reprovava sem haver defeito.
    ["2027-03-26", "Sexta-feira Santa"], ["2027-04-21", "Tiradentes"],
    ["2027-05-01", "Dia do Trabalho"], ["2027-09-07", "Independência"],
    ["2027-10-12", "Nossa Senhora Aparecida"], ["2027-11-02", "Finados"],
    ["2027-11-15", "Proclamação da República"], ["2027-11-20", "Consciência Negra"],
    ["2027-12-25", "Natal"],
  ].map(([dia, nome]) => ({ dia, nome, criado_em: "2026-10-09T12:00:00Z" })),
  // O histórico de alterações começa VAZIO: as linhas nascem do que se faz na
  // tela, e semear alguma aqui esconderia uma tela que não grava nada.
  alteracoes: [],
  mensagens_rapidas: [], figurinhas_favoritas: [],
  // AS DUAS FILAS JUNTAS: a da conversa de sempre (que a prova de dispensar
  // usa) e a dos números que nunca receberam. São conversas diferentes, e o
  // painel lê a fila por conversa — uma não enxerga a outra.
  fila_envio: [...FILA_COM_ERRO, ...FILA_DOS_NUMEROS_RUINS],
  // O DE-PARA, que já existia para o Painel não contar "rodrigo" e "Rodrigo
  // Sousa" como duas pessoas. A conversa passou a consultá-lo pelo mesmo
  // motivo: é a única pista que sobra quando o id foi apagado e o nome gravado
  // é o antigo. `e_pessoa: false` é o rótulo que não é gente — o nome da linha
  // no celular de quem exportou o histórico — e não pode virar atendente.
  atendentes_de_para: [
    { nome_antigo: NOME_VELHO, usuario_id: "u1", nome_novo: null, e_pessoa: true },
    { nome_antigo: "Cadastro - C&A", usuario_id: null, nome_novo: null, e_pessoa: false },
    // A LINHA ANTIGA, sem `usuario_id`. As primeiras linhas do de-para foram
    // feitas quando só havia texto para comparar: o começo do e-mail
    // ("rodrigo") apontando para o nome por extenso. Ela era o que fazia a
    // MESMA pessoa aparecer duas vezes em "quem participou" — uma vinda do id,
    // com foto, e outra vinda daqui, sem. Aconteceu em produção.
    { nome_antigo: "rodrigo", usuario_id: null, nome_novo: "Rodrigo Sousa", e_pessoa: true },
  ],
  // A VISTA `equipe`: as três colunas que a tela desenha, e nada mais.
  //
  // Um `get`, e não uma cópia: no banco ela é uma vista, então enxerga na hora
  // o que mudar em `usuarios`. Uma cópia congelada aqui faria o teste de
  // trocar a foto passar sem que a troca tivesse chegado a lugar nenhum.
  // `ativo` é do script 047 da ponte (04/11): quem saiu continua na vista, com
  // `ativo` falso. A linha plantada sem a chave está ativa, como no banco
  // (`usuarios.ativo` nasce verdadeiro). `__SEM_COLUNAS = { equipe: ["ativo"] }`
  // é o banco sem o 047.
  get equipe() {
    return this.usuarios.map((u) => ({ id: u.id, nome: u.nome, foto_url: u.foto_url ?? null,
                                       ativo: u.ativo === undefined ? true : u.ativo }));
  },
};

// O CRM DO ZORVIN (30/12), que só a instalação com `sql/crm` tem. O GATILHO
// de lá dá uma ficha a cada contato que não é grupo: aqui elas nascem na
// primeira consulta às tabelas do CRM, e o contato criado depois ganha a dele
// na consulta seguinte. `__SEMENTE` com estas tabelas vem antes, e fica.
function fichasDoCrm() {
  const { zorvin_crm_pessoas: pessoas, zorvin_crm_telefones: telefones } = TABELAS;
  const comFicha = new Set(telefones.map((t) => String(t.contato_id)));
  for (const c of TABELAS.contatos) {
    if (comFicha.has(String(c.id)) || String(c.numero || "").startsWith("grupo:")) continue;
    pessoas.push({ id: `pes-${c.id}`, nome_agenda: null, tipo: null, empresa: null, email: null, observacoes: null });
    telefones.push({ contato_id: c.id, pessoa_id: `pes-${c.id}`, nome_perfil: null });
  }
}

// LINHAS QUE O TESTE PLANTA, E QUE SOBREVIVEM AO F5.
//
// `__SEMENTE = { conversas: [...], contatos: [...], mensagens: [...] }`, posto
// ANTES de a página abrir (`page.addInitScript`), entra aqui na montagem.
//
// Por que não basta empurrar no array depois: `TABELAS` é reconstruída a cada
// carregamento da página, e a prova da conversa fantasma precisa recarregar —
// é recarregando que se vê o que a CONSULTA devolve, em vez do que sobrou na
// tela. Plantando depois, a linha some no `reload` e a conferência fica verde
// por a linha não existir, e não por a tela ter escondido: um verde que fala
// de outro assunto. Foi o que aconteceu na primeira tentativa desta prova.
//
// A mesma razão do `__NOME_NOVO_U1` logo acima, que já dizia isto por escrito.
// UM TELEFONE DESATIVADO, para a prova das conversas invisíveis.
//
// `__DESATIVAR = ["a3"]` marca aquela linha com `ativo: false` — que é o
// estado real de um advogado que saiu do escritório. Sem isto não havia como
// exercitar o que a tela faz com as conversas dele, e o que ela fazia era
// escondê-las.
if (typeof globalThis !== "undefined" && Array.isArray(globalThis.__DESATIVAR)) {
  for (const id of globalThis.__DESATIVAR) {
    const a = ADVOGADOS.find((x) => String(x.id) === String(id));
    if (a) a.ativo = false;
  }
}

// O BANCO ONDE O SQL DA ESPERA NÃO FOI RODADO.
//
// `__SEM_ESPERA` tira a coluna das linhas — não a põe em nulo, TIRA. É a
// diferença que o painel usa para saber se o recurso existe: nulo é "ninguém
// esperando", ausente é "este banco não sabe do que você está falando".
// Sem poder simular isso, a promessa de "sem o SQL, tudo como antes" ficaria
// sem prova, e um painel que oferece uma ordem capaz de derrubar a lista
// inteira passaria verde.
if (typeof globalThis !== "undefined" && globalThis.__SEMENTE) {
  for (const [nome, linhas] of Object.entries(globalThis.__SEMENTE)) {
    if (Array.isArray(TABELAS[nome]) && Array.isArray(linhas)) TABELAS[nome].push(...linhas);
  }
}

// SÓ ESTES DEPARTAMENTOS: `__SO_ESTES_DEPARTAMENTOS = [...]` troca os da bancada.
// A semente só acrescenta, e o cliente de um departamento só não teria como ser
// montado.
if (typeof globalThis !== "undefined" && Array.isArray(globalThis.__SO_ESTES_DEPARTAMENTOS)) {
  DEPARTAMENTOS.splice(0, DEPARTAMENTOS.length, ...globalThis.__SO_ESTES_DEPARTAMENTOS);
}

// MUDAR UM CONTATO QUE A BANCADA JÁ TEM: `__AJUSTAR_CONTATOS = { "ct-apelido":
// { vantoro_cliente_id: 2516 } }`. A semente só ACRESCENTA linhas, e um
// segundo contato com o mesmo número faria a leitura por número falhar.
if (typeof globalThis !== "undefined" && globalThis.__AJUSTAR_CONTATOS) {
  for (const [id, campos] of Object.entries(globalThis.__AJUSTAR_CONTATOS)) {
    const c = (TABELAS.contatos || []).find((x) => String(x.id) === String(id));
    if (c) Object.assign(c, campos);
  }
}

// TODA CONVERSA TEM A COLUNA DA ESPERA, nem que seja nula.
//
// O painel descobre se o SQL foi rodado olhando UMA linha da lista — no banco
// de verdade as linhas são todas iguais, então uma basta. Aqui elas são
// montadas à mão em NOVE lugares, e bastava a primeira do telefone não ter a
// chave para o painel concluir que o recurso não existe.
//
// A prova pegou exatamente isso: o rótulo "esperando há N dias" aparecia nas
// linhas e a ordem nova não era oferecida — duas respostas contrárias sobre a
// mesma coluna, na mesma tela.
for (const c of TABELAS.conversas || []) {
  if (!Object.prototype.hasOwnProperty.call(c, "esperando_desde")) c.esperando_desde = null;
  // `tratada_em` PELA MESMA RAZÃO, e é uma sonda SEPARADA no painel: o script
  // 005 cria a tabela dos assuntos fora do bloco guardado e a coluna dentro
  // dele, então "meio aplicado" é um estado possível de verdade.
  if (!Object.prototype.hasOwnProperty.call(c, "tratada_em")) c.tratada_em = null;
  // O RESPONSÁVEL (script 008), pela mesma razão: o painel pergunta a UMA
  // linha se a coluna existe, e uma conversa montada sem a chave faria o
  // recurso parecer não instalado.
  for (const k of ["responsavel_id", "responsavel_em", "responsavel_por"]) {
    if (!Object.prototype.hasOwnProperty.call(c, k)) c[k] = null;
  }
  // A SITUAÇÃO (script 028 da ponte), pela mesma razão. As conversas de
  // sempre nascem EM ABERTO e sem protocolo, e é decisão: com elas em
  // "aguardando" a lista de toda prova antiga perderia as conversas que nunca
  // tiveram resposta, que a aba de abertura não mostra — e cada prova passaria
  // a medir a aba, e não o que ela foi escrita para medir. O que o 028 faz com
  // cada conversa é provado nas cenas plantadas de `aguardando-em-aberto-e-
  // finalizados`, com os gatilhos imitados logo abaixo.
  if (!Object.prototype.hasOwnProperty.call(c, "situacao")) c.situacao = "aberto";
  if (!Object.prototype.hasOwnProperty.call(c, "protocolo")) c.protocolo = null;
}

// ============================================================
//  O RETRATO DE OUTRA GUIA (02/11)
//
//  Funil, Tarefas, Esperando resposta e Painel abrem numa GUIA
//  PRÓPRIA (`guias.js`), e esta bancada mora na memória de cada página: a guia
//  nova começa da semente, e não do que a guia das conversas acabou de gravar.
//  Em produção as duas guias leem o MESMO banco — o "Já tratei" marcado numa
//  aparece no relatório da outra.
//
//  `__RETRATO = { tabela: [linhas] }`, posto antes de a página abrir, TROCA o
//  conteúdo daquelas tabelas pelo que a prova trouxe da outra guia (lido de
//  `__TABELAS` lá). É a prova que leva as linhas, e por escrito: o caminho
//  inteiro continua sendo "o que a conversa gravou é o que a tela lê", e não
//  "o que a bancada inventou". Troca NO LUGAR, para quem guardou o array
//  continuar olhando o mesmo; e só tabela que é lista (a `equipe` é uma conta
//  sobre `usuarios`, e não se troca).
// ============================================================
if (typeof globalThis !== "undefined" && globalThis.__RETRATO && typeof globalThis.__RETRATO === "object") {
  for (const [nome, linhas] of Object.entries(globalThis.__RETRATO)) {
    const d = Object.getOwnPropertyDescriptor(TABELAS, nome);
    if (!d || !Array.isArray(d.value) || !Array.isArray(linhas)) continue;
    d.value.length = 0;
    d.value.push(...linhas.map((l) => ({ ...l })));
  }
}

// ============================================================
//  OS GATILHOS DO SCRIPT 028, imitados
//
//  A situação da conversa e o protocolo são do BANCO: a tela nunca os grava,
//  fora o Reabrir. Uma bancada que deixasse a tela gravar qualquer coisa
//  aprovaria um painel que finaliza "por fora" do "Já tratei", e uma que não
//  finalizasse nada no clique deixaria as cenas das abas sem o que medir. As
//  regras são as do script (ver o CLAUDE.md da ponte), e cada uma tem a sua
//  conferência num Postgres de verdade, na seção 67 da prova da ponte.
// ============================================================
let PROXIMO_PROTOCOLO = 1;
const ANO_EM_SAO_PAULO = (quando) => new Intl.DateTimeFormat("en",
  { timeZone: "America/Sao_Paulo", year: "numeric" }).format(new Date(quando));
/** Um atendimento novo — `zorvin_atendimento_abre`. Não mexe na conversa. */
function abrirAtendimento(conversaId, quando, origem, por = null, resposta = null) {
  const a = {
    id: `zorvin_atendimentos-${(TABELAS.zorvin_atendimentos || []).length + 1}-${PROXIMO_PROTOCOLO}`,
    protocolo: `${ANO_EM_SAO_PAULO(quando)}-${String(PROXIMO_PROTOCOLO++).padStart(6, "0")}`,
    conversa_id: conversaId, aberto_em: quando, origem, aberto_por: por,
    primeira_resposta_em: resposta, finalizado_em: null, finalizado_por: null,
  };
  (TABELAS.zorvin_atendimentos || (TABELAS.zorvin_atendimentos = [])).push(a);
  return a;
}
const atendimentoDe = (c) => (c && c.protocolo
  ? (TABELAS.zorvin_atendimentos || []).find((a) => a.protocolo === c.protocolo) : null) || null;
/** "aberto" se a equipe já agiu na conversa, "aguardando" se nunca. */
function abertaOuAguardando(conversaId) {
  const agiu = (TABELAS.mensagens || []).some((m) => String(m.conversa_id) === String(conversaId) && m.origem === "advogado")
    || (TABELAS.zorvin_tratamentos || []).some((t) => String(t.conversa_id) === String(conversaId) && !t.desfeito_em);
  return agiu ? "aberto" : "aguardando";
}
const conversaDe = (id) => (TABELAS.conversas || []).find((c) => String(c.id) === String(id));
/** O clique do "Já tratei" que entra — `zorvin_situacao_do_clique`. */
function situacaoDoClique(t) {
  // O GATILHO QUE DESISTE CALADO (`__CLIQUE_NAO_FINALIZA`): no banco, o corpo
  // dele vive num `exception when others`, e o registro entra mesmo quando a
  // finalização tropeça. A tela tem de dizer o que o banco fez — e só uma
  // bancada que sabe fazer isto prova que ela relê a linha em vez de supor.
  if (typeof globalThis !== "undefined" && globalThis.__CLIQUE_NAO_FINALIZA) return;
  const c = conversaDe(t.conversa_id);
  if (!c || !Object.prototype.hasOwnProperty.call(c, "situacao") || t.desfeito_em) return;
  const quando = t.quando || new Date().toISOString();
  let a = atendimentoDe(c);
  if (!a) { a = abrirAtendimento(c.id, quando, "equipe"); c.protocolo = a.protocolo; }
  t.atendimento_id = a.id;
  if (!a.finalizado_em) {
    a.finalizado_em = new Date(Math.max(new Date(quando).getTime(), new Date(a.aberto_em).getTime())).toISOString();
    a.finalizado_por = t.quem || (TABELAS.usuarios[0] || {}).id || null;
    c.situacao = "finalizado";
    c.tratada_em = new Date().toISOString();
    c.esperando_desde = null;
  }
}
/** O clique desfeito — `zorvin_situacao_desfeita`: o MESMO atendimento reabre. */
function situacaoDoDesfeito(t) {
  const c = conversaDe(t.conversa_id);
  const a = atendimentoDe(c);
  if (!a || !a.finalizado_em || t.atendimento_id !== a.id) return;
  const sobrou = (TABELAS.zorvin_tratamentos || [])
    .filter((x) => x.atendimento_id === a.id && !x.desfeito_em)
    .sort((x, y) => new Date(x.quando) - new Date(y.quando))[0];
  if (sobrou) { a.finalizado_em = sobrou.quando; a.finalizado_por = sobrou.quem || null; return; }
  a.finalizado_em = null; a.finalizado_por = null;
  c.situacao = abertaOuAguardando(c.id);
}
/** A guarda — `zorvin_situacao_guardada`. Da tela, só o Reabrir: devolve o
 *  erro do banco (42501) ou, para cada linha reaberta, o protocolo novo. */
/** O gatilho do 087 (`zorvin_ligacao_confere`), na bancada. */
function gatilhoDaLigacao(l) {
  if (l.terminada_em && (!l.desfecho || l.desfecho === "em_andamento")) l.desfecho = l.atendida_em ? "atendida" : "nao_atendida";
  l.duracao_s = l.atendida_em && l.terminada_em
    ? Math.max(0, Math.round((new Date(l.terminada_em) - new Date(l.atendida_em)) / 1000)) : null;
}
function guardaDaSituacao(linhas, patch) {
  const novos = new Map();
  for (const l of linhas) {
    const sit = "situacao" in patch ? patch.situacao : l.situacao;
    const prot = "protocolo" in patch ? patch.protocolo : l.protocolo;
    if (sit === l.situacao && prot === l.protocolo) continue;
    if (l.situacao === "finalizado" && sit === "aberto" && prot === l.protocolo) {
      novos.set(l, abrirAtendimento(l.id, new Date().toISOString(), "reabertura",
                                    (TABELAS.usuarios[0] || {}).id || null).protocolo);
      continue;
    }
    return { erro: { code: "42501",
      message: "A situação da conversa é do banco: ela muda com as mensagens, com o “Já tratei” e com o Reabrir." } };
  }
  return { novos };
}
/** A mensagem que entra — `zorvin_situacao_da_mensagem`. */
function situacaoDaMensagem(m) {
  const c = conversaDe(m.conversa_id);
  if (!c || !Object.prototype.hasOwnProperty.call(c, "situacao")) return;
  if (m.origem !== "contato" && m.origem !== "advogado") return;
  const a = atendimentoDe(c);
  if (m.origem === "contato") {
    if (!a) {
      const novo = abrirAtendimento(c.id, m.criado_em, "cliente");
      c.protocolo = novo.protocolo;
      c.situacao = abertaOuAguardando(c.id);
    } else if (a.finalizado_em && new Date(m.criado_em) > new Date(a.finalizado_em)) {
      c.protocolo = abrirAtendimento(c.id, m.criado_em, "cliente").protocolo;
      c.situacao = "aberto";
    }
    return;
  }
  if (!a) {
    c.protocolo = abrirAtendimento(c.id, m.criado_em, "equipe", null, m.criado_em).protocolo;
    c.situacao = "aberto";
  } else if (!a.finalizado_em) {
    if (!a.primeira_resposta_em && new Date(m.criado_em) >= new Date(a.aberto_em)) a.primeira_resposta_em = m.criado_em;
    c.situacao = "aberto";
  }
}
// A NUMERAÇÃO CONTINUA DEPOIS DO QUE A SEMENTE PLANTOU, como a sequência do
// banco continua depois da montagem.
for (const a of TABELAS.zorvin_atendimentos || []) {
  const n = Number(String(a.protocolo || "").split("-")[1]);
  if (Number.isFinite(n) && n >= PROXIMO_PROTOCOLO) PROXIMO_PROTOCOLO = n + 1;
}
// A MENSAGEM QUE A PONTE GRAVA, com o que os gatilhos do banco fazem junto
// (a prévia e a ordem, a espera, a situação) e os dois avisos do tempo real
// que o Supabase mandaria. É o caminho de "o cliente escreveu" nas provas das
// abas — e não um `__EMITIR` solto, que avisaria de uma mensagem que o banco
// não tem e de uma conversa que não mudou.
if (typeof globalThis !== "undefined") {
  let n = 0;
  globalThis.__MENSAGEM_PELA_PONTE = (conversaId, origem, texto = "", criado_em = new Date().toISOString(), extra = {}) => {
    const m = { id: `m-ponte-${Date.now()}-${++n}`, conversa_id: conversaId, origem, tipo: "texto", texto,
                id_uazapi: `PONTE-${Date.now()}-${n}`, criado_em, ...extra };
    (TABELAS.mensagens || (TABELAS.mensagens = [])).push(m);
    const c = conversaDe(conversaId);
    if (c) {
      if (!c.ultima_atividade || new Date(criado_em) >= new Date(c.ultima_atividade)) {
        c.ultima_mensagem = texto; c.ultima_atividade = criado_em;
      }
      if (origem === "contato") {
        c.nao_lidas = (c.nao_lidas || 0) + 1;
        const coberta = (c.tratada_em && new Date(c.tratada_em) >= new Date(criado_em))
          || (TABELAS.mensagens || []).some((x) => String(x.conversa_id) === String(conversaId)
               && x.origem === "advogado" && new Date(x.criado_em) >= new Date(criado_em));
        if (!coberta && !c.esperando_desde) c.esperando_desde = criado_em;
      } else if (origem === "advogado") {
        c.esperando_desde = null; c.tratada_em = null;
      }
      situacaoDaMensagem(m);
    }
    if (typeof globalThis.__EMITIR === "function") {
      globalThis.__EMITIR("INSERT", "mensagens", { ...m });
      if (c) { const { contato, ...linha } = c; globalThis.__EMITIR("UPDATE", "conversas", { ...linha }); }
    }
    return m;
  };
}

// A TRANSCRIÇÃO QUE A PONTE GRAVA SOZINHA (31/10), com o aviso do tempo real
// que o Supabase mandaria: a linha inteira da mensagem, num UPDATE. É o caminho
// de "a rodada automática transcreveu este áudio" nas provas.
if (typeof globalThis !== "undefined") {
  globalThis.__TRANSCRICAO_PELA_PONTE = (mensagemId, texto) => {
    const m = (TABELAS.mensagens || []).find((x) => String(x.id) === String(mensagemId));
    if (!m) return null;
    m.transcricao = texto; m.transcrita_em = new Date().toISOString();
    if (typeof globalThis.__EMITIR === "function") globalThis.__EMITIR("UPDATE", "mensagens", { ...m });
    return m;
  };
}

// O BANCO SEM O SCRIPT 028. As duas colunas TIRADAS das conversas, e pedidas
// pelo nome — num filtro, numa leitura ou numa gravação — respondem 42703,
// como no Postgres; a tabela dos atendimentos responde "não existe".
if (typeof globalThis !== "undefined" && globalThis.__SEM_SITUACAO) {
  for (const c of TABELAS.conversas || []) { delete c.situacao; delete c.protocolo; }
  const sem = globalThis.__SEM_COLUNAS || (globalThis.__SEM_COLUNAS = {});
  sem.conversas = [...new Set([...(sem.conversas || []), "situacao", "protocolo"])];
}

// O BANCO SEM O SCRIPT 043 (o funil de cada telefone): a coluna do telefone
// falta nas três tabelas do funil, e o filtro ou a gravação que a menciona
// responde 42703, como no Postgres. A tabela `zorvin_funis` responde "não
// existe" (ver `consulta`). Sem isto, um painel que pergunta pelo telefone
// num banco sem a coluna passaria por certo.
if (typeof globalThis !== "undefined" && globalThis.__SEM_FUNIS_DOS_TELEFONES) {
  const sem = globalThis.__SEM_COLUNAS || (globalThis.__SEM_COLUNAS = {});
  for (const t of ["zorvin_etapas", "zorvin_cartoes", "zorvin_movimentos"]) {
    sem[t] = [...new Set([...(sem[t] || []), "advogado_id"])];
  }
}

// O BANCO SEM O SCRIPT 044 (a IA que move o funil): as colunas da IA faltam,
// e quem as pede pelo nome — a chave do funil, a descrição da etapa — ouve
// 42703, como no Postgres. Sem o 043 também não há 044.
if (typeof globalThis !== "undefined" && (globalThis.__SEM_IA_DO_FUNIL || globalThis.__SEM_FUNIS_DOS_TELEFONES)) {
  const sem = globalThis.__SEM_COLUNAS || (globalThis.__SEM_COLUNAS = {});
  const faltam = { zorvin_funis: ["ia_ligada", "ia_mudada_em", "ia_mudada_por"], zorvin_etapas: ["descricao"],
                   zorvin_cartoes: ["ia_leu_ate", "ia_motivo"], zorvin_movimentos: ["pela_ia", "motivo"] };
  for (const [t, cols] of Object.entries(faltam)) {
    sem[t] = [...new Set([...(sem[t] || []), ...cols])];
    for (const l of TABELAS[t] || []) for (const c of cols) delete l[c];
  }
}
const comIaDoFunil = () => !(typeof globalThis !== "undefined"
  && (globalThis.__SEM_IA_DO_FUNIL || globalThis.__SEM_FUNIS_DOS_TELEFONES));

// O BANCO SEM O SCRIPT 045 (o acompanhamento por etapa): a tabela das regras
// não existe (ver `consulta`), e a coluna da mensagem pronta falta nas
// tarefas — quem a pede pelo nome ouve 42703, como no Postgres.
if (typeof globalThis !== "undefined" && globalThis.__SEM_ACOMPANHAMENTO) {
  const sem = globalThis.__SEM_COLUNAS || (globalThis.__SEM_COLUNAS = {});
  sem.zorvin_tarefas = [...new Set([...(sem.zorvin_tarefas || []), "mensagem"])];
  for (const l of TABELAS.zorvin_tarefas || []) delete l.mensagem;
}

/** O que o banco do 045 faz com as regras de acompanhamento antes de gravar:
 *  quem administra escreve (os outros: a inserção recusa, a edição e a
 *  exclusão não acham linha); os dias vão de 1 a 60 e o texto de 1 a 1000;
 *  uma regra por dias em cada etapa (23505). Devolve o erro, ou `{ vazio:
 *  true }` para a recusa calada, ou `null`. */
function conferirAcompanhamento({ gravacao, patch, apagando, linhas }) {
  const quem = TABELAS.usuarios[0] || {};
  const admin = Boolean(quem.admin) && quem.ativo !== false;
  if (!admin) {
    if (gravacao) {
      return { erro: { code: "42501",
        message: 'new row violates row-level security policy for table "zorvin_acompanhamentos"' } };
    }
    return { vazio: true };
  }
  if (apagando) return null;
  const regs = gravacao ? (Array.isArray(gravacao.reg) ? gravacao.reg : [gravacao.reg]) : [patch];
  for (const r of regs) {
    if ("dias" in r && !(Number.isInteger(Number(r.dias)) && Number(r.dias) >= 1 && Number(r.dias) <= 60)) {
      return { erro: { code: "23514",
        message: 'new row for relation "zorvin_acompanhamentos" violates check constraint "zorvin_acompanhamentos_dias_check"' } };
    }
    if ("texto" in r && !(String(r.texto || "").trim() && String(r.texto).length <= 1000)) {
      return { erro: { code: "23514",
        message: 'new row for relation "zorvin_acompanhamentos" violates check constraint "zorvin_acompanhamentos_texto_check"' } };
    }
  }
  const tab = TABELAS.zorvin_acompanhamentos || [];
  const bate = (etapa, dias, menos) => tab.some((l) => !menos.includes(l)
    && String(l.etapa_id) === String(etapa) && Number(l.dias) === Number(dias));
  const duplicada = { code: "23505",
    message: 'duplicate key value violates unique constraint "zorvin_acompanhamentos_etapa_dias"' };
  if (gravacao && regs.some((r) => bate(r.etapa_id, r.dias, []))) return { erro: duplicada };
  if (patch && "dias" in patch && linhas.some((l) => bate(l.etapa_id, patch.dias, linhas))) return { erro: duplicada };
  return null;
}

// DEPOIS DA SEMENTE, e a ordem é o conserto. Tirando a coluna antes, as
// conversas plantadas entravam COM ela logo em seguida — e o banco "sem o
// SQL" passava a ter a coluna em metade das linhas. A prova pegou: o rótulo
// de espera aparecia num cenário que existe para provar que ele some.
if (typeof globalThis !== "undefined" && globalThis.__SEM_ESPERA) {
  for (const c of TABELAS.conversas || []) delete c.esperando_desde;
}

// O BANCO SEM O SCRIPT 005 — e são DUAS bandeiras, porque são duas metades.
//
// `__SEM_TRATADA` tira a coluna; `__SEM_ASSUNTOS` some com a tabela. O script
// cria uma fora do bloco guardado e a outra dentro, então um banco com metade
// aplicada existe — e o painel tem de esconder o botão nas duas situações. Uma
// bandeira só provaria uma delas e deixaria a outra por conta da sorte.
if (typeof globalThis !== "undefined" && globalThis.__SEM_TRATADA) {
  for (const c of TABELAS.conversas || []) delete c.tratada_em;
}

// O BANCO SEM O SCRIPT 009 — o "OUTROS" do "Já tratei". A coluna TIRADA dos
// assuntos e dos registros, e o OUTROS junto: sem o script ele não existe.
if (typeof globalThis !== "undefined" && globalThis.__SEM_DESCRICAO) {
  TABELAS.zorvin_assuntos = (TABELAS.zorvin_assuntos || []).filter((a) => a.id !== "as-outros");
  for (const a of TABELAS.zorvin_assuntos) delete a.pede_descricao;
}

// QUAIS ASSUNTOS PEDEM DESCRIÇÃO, por nome — é como a prova diz "a
// administração ligou a marca em ACORDOS" sem depender de a bancada lembrar
// de uma abertura para a outra (ela é refeita a cada carregamento).
if (typeof globalThis !== "undefined" && Array.isArray(globalThis.__PEDEM_DESCRICAO)) {
  for (const a of TABELAS.zorvin_assuntos || []) {
    if (Object.prototype.hasOwnProperty.call(a, "pede_descricao")) {
      a.pede_descricao = globalThis.__PEDEM_DESCRICAO.includes(a.nome);
    }
  }
}

// O BANCO SEM O SCRIPT 008. A coluna TIRADA, e não posta em nulo: nulo é "sem
// responsável", ausente é "este banco não sabe o que é responsável" — e é a
// segunda que tem de esconder o recurso inteiro.
if (typeof globalThis !== "undefined" && globalThis.__SEM_RESPONSAVEL) {
  for (const c of TABELAS.conversas || []) {
    delete c.responsavel_id; delete c.responsavel_em; delete c.responsavel_por;
  }
}


// O teste troca o nome de alguém no meio da prova — é o que o relato descreve.
if (typeof globalThis !== "undefined") {
  globalThis.__RENOMEAR_USUARIO = (id, nome) => {
    const u = TABELAS.usuarios.find((x) => String(x.id) === String(id));
    if (u) u.nome = nome;
  };
}

// O teste lê a tabela de contatos daqui para conferir o que foi GRAVADO, e não
// só o que apareceu na tela. Uma tela que mostra o nome certo sem ter gravado
// nada volta ao apelido no próximo carregamento.
if (typeof globalThis !== "undefined") {
  globalThis.__TABELAS = TABELAS;
  globalThis.__PALAVRA_NA_CONVERSA = PALAVRA_NA_CONVERSA;
  globalThis.__MSG_ACHADA = MSG_ACHADA;
  globalThis.__OUTRA_PALAVRA = OUTRA_PALAVRA;
  globalThis.__MSG_ACHADA_2 = MSG_ACHADA_2;
  globalThis.__MOTIVO_CONHECIDO = MOTIVO_CONHECIDO;
  globalThis.__ERRO_CRU = ERRO_CRU;
  globalThis.__USUARIOS_FILTRO = USUARIOS_FILTRO;
  // As quatro respostas que citam, para a prova do clique na citação.
  globalThis.__CITACOES = { perto: CITA_PERTO, longe: CITA_LONGE,
                            semElo: CITA_SEM_ELO, fantasma: CITA_FANTASMA,
                            alvoLonge: ALVO_LONGE };
}

/** O `%` do PostgREST vira o `.*` de uma expressão regular, sem diferenciar
    maiúscula de minúscula — e o resto do padrão é escapado, para um ponto de
    CPF não virar "qualquer caractere". */
function comoIlike(padrao) {
  const corpo = String(padrao ?? "")
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/%/g, ".*")
    .replace(/_/g, ".");
  return new RegExp(`^${corpo}$`, "i");
}

/** Separa `a.ilike.%x%,b.eq.1` nos seus pedaços, respeitando parênteses. */
function separarOr(expr) {
  const limpo = expr.startsWith("(") && expr.endsWith(")") ? expr.slice(1, -1) : expr;
  const saida = []; let atual = "", nivel = 0;
  for (const ch of limpo) {
    if (ch === "(") nivel++;
    if (ch === ")") nivel--;
    if (ch === "," && nivel === 0) { saida.push(atual); atual = ""; continue; }
    atual += ch;
  }
  if (atual) saida.push(atual);
  return saida;
}

/** Compara número com número e texto com texto. Data em ISO ordena sozinha
    como texto, que é o que o Postgres faz com `timestamptz` de qualquer jeito. */
function comparar(a, b) {
  const na = Number(a), nb = Number(b);
  if (a !== null && a !== "" && b !== null && b !== "" && !isNaN(na) && !isNaN(nb)) return na - nb;
  const sa = String(a ?? ""), sb = String(b ?? "");
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

// AS TABELAS EM QUE A BANCADA RESPEITA A LISTA DE COLUNAS PEDIDA — ver onde
// ela é usada, em `then`. Poucas de propósito: nas outras o painel pede `*` ou
// junções, e projetar ali seria reescrever o PostgREST.
//
// `equipe` entrou em 04/11, com o `ativo` do script 047: sem a projeção, o
// banco sem o 047 (`__SEM_COLUNAS = { equipe: ["ativo"] }`) recusaria a
// primeira leitura e a segunda, sem a coluna, receberia o `ativo` assim mesmo
// — e a tela esconderia quem saiu num banco que nem sabe quem saiu.
const COM_PROJECAO = new Set(["zorvin_assuntos", "equipe"]);

// AS COLUNAS `not null` SEM PADRÃO, como no banco do escritório — ver onde a
// lista é usada, em `then`. Só as conferidas lá: inventar uma restrição aqui
// reprovaria um painel certo.
const NAO_ACEITAM_NULO = { fila_envio: ["texto"] };

// POR QUAL COLUNA CADA TABELA EMBUTIDA SE LIGA À DE FORA.
//
// Escrito à mão, tabela por tabela, e não deduzido do nome. A dedução
// ("conversas" sem o s, mais "_id") acerta nestes dois casos e passa a errar
// calada no primeiro que fugir da regra — e um "errar calado" aqui vira teste
// verde sobre junção nenhuma, que é pior do que não ter o teste.
//
// Quem embutir uma tabela nova acrescenta a linha aqui. Sem a linha, a
// bancada deixa o campo INDEFINIDO em vez de devolver lista vazia: "não sei"
// é a verdade, e "está vazio" seria uma afirmação que ela não apurou.
const CHAVE_DA_JUNCAO = {
  conversas: { mensagens: "conversa_id", conversa_tags: "conversa_id", notas: "conversa_id" },
  contatos: { conversas: "contato_id" },
};

/** As tabelas pedidas por dentro de um `select`, como `"*, mensagens(id)"`.
 *
 *  Só o que o painel usa: `nome(colunas)`, com ou sem espaço antes do
 *  parêntese. O apelido (`contato:contato_id (…)`) fica de fora de propósito —
 *  aquele já vem pré-colado na linha da amostra, e resolvê-lo aqui trocaria um
 *  caminho que funciona por um caminho novo, de graça. */
function tabelasEmbutidas(cols) {
  const achadas = [];
  const re = /(?:^|,)\s*([a-z_][a-z0-9_]*)\s*\(/gi;
  let m;
  while ((m = re.exec(cols))) achadas.push(m[1]);
  return achadas;
}

/** O CARTÃO GUARDADO DO FUNIL DO DEPARTAMENTO (043) sai da lista, como a
 *  regra de leitura do banco o tira: é o de quem conversa no departamento só
 *  com telefones que têm funil próprio. O cartão de um cliente sem conversa
 *  nenhuma — que as provas de antes plantam — fica. */
function semOGuardadoDoDepartamento(linhas) {
  const proprios = new Set((TABELAS.zorvin_funis || []).filter((f) => f.ativo && f.advogado_id).map((f) => String(f.advogado_id)));
  if (!proprios.size || !linhas.length) return linhas;
  const depDe = new Map((TABELAS.advogados || ADVOGADOS).map((a) => [String(a.id), String(a.departamento_id)]));
  return linhas.filter((k) => {
    if (k.advogado_id) return true;
    const doDep = (TABELAS.conversas || []).filter((c) => String(c.contato_id) === String(k.contato_id)
      && depDe.get(String(c.advogado_id)) === String(k.departamento_id));
    if (!doDep.length) return true;
    return doDep.some((c) => !proprios.has(String(c.advogado_id)));
  });
}

/** Uma consulta encadeável que devolve sempre `{data, error}` no final. */
function consulta(tabela) {
  // A VISTA QUE AINDA NÃO EXISTE. O código sobe antes do script — sempre sobe.
  // Nesse intervalo a tela tem de continuar desenhando o nome e a foto que
  // estão gravados na mensagem, e não uma conversa sem assinatura nenhuma.
  const faltando = (typeof globalThis !== "undefined")
    && ((tabela === "equipe" && globalThis.__SEM_EQUIPE)
        // A TABELA DO SCRIPT 005 QUE AINDA NÃO RODOU. Sem isto ela responderia
        // uma LISTA VAZIA, e o painel não tem como distinguir "não existe" de
        // "existe e está vazia" — ele esconderia o botão pelo motivo errado, e
        // a prova aprovaria um painel que some com a saída da fila no dia em
        // que alguém apagar o último assunto.
        || (tabela === "zorvin_assuntos" && globalThis.__SEM_ASSUNTOS)
        // A TABELA DOS REGISTROS mora DENTRO do bloco guardado do 005, junto
        // da coluna: sem `__SEM_TRATADA` ela responderia lista vazia, e o
        // histórico diria "ninguém marcou" num banco onde o recurso nem existe.
        || (tabela === "zorvin_tratamentos" && (globalThis.__SEM_TRATADA || globalThis.__SEM_ASSUNTOS))
        // O FUNIL (script 017) QUE AINDA NÃO RODOU: as três tabelas respondem
        // "não existe", e não lista vazia — "existe e está vazio" é outro
        // estado, em que o funil APARECE e diz que não há ninguém.
        || (/^zorvin_(etapas|cartoes|movimentos)$/.test(tabela) && globalThis.__SEM_FUNIL)
        // O FUNIL DE CADA TELEFONE (script 043) que ainda não rodou: "não
        // existe" — e a coluna do telefone também falta (ver mais abaixo).
        || (tabela === "zorvin_funis" && (globalThis.__SEM_FUNIS_DOS_TELEFONES || globalThis.__SEM_FUNIL))
        // AS TAREFAS (script 018) QUE AINDA NÃO RODARAM: "não existe", e não
        // lista vazia — vazia é o estado em que a tela aparece e diz que não há.
        || (tabela === "zorvin_tarefas" && globalThis.__SEM_TAREFAS)
        // O ACOMPANHAMENTO POR ETAPA (script 045) que ainda não rodou: "não
        // existe" — e a coluna da mensagem pronta também falta (ver mais
        // abaixo). Vazia é o banco com o script e nenhuma regra escrita.
        || (tabela === "zorvin_acompanhamentos"
            && (globalThis.__SEM_ACOMPANHAMENTO || globalThis.__SEM_FUNIL || globalThis.__SEM_TAREFAS))
        // A RESPOSTA FORA DO HORÁRIO (script 021) que ainda não rodou: as três
        // tabelas respondem "não existe" — vazia é o banco com o script e
        // nenhum departamento configurado, e a tela aparece nesse caso.
        || (/^zorvin_(fora_do_horario|feriados|respostas_automaticas)$/.test(tabela)
            && globalThis.__SEM_FORA_DO_HORARIO)
        // O ENSAIO DO QUAZAR (script 055) que ainda não rodou: "não existe".
        || (tabela === "zorvin_quazar_noturno" && (globalThis.__SEM_ENSAIO_DO_QUAZAR || globalThis.__SEM_FORA_DO_HORARIO))
        // A DISTRIBUIÇÃO (script 023) que ainda não rodou: as três tabelas
        // respondem "não existe". Vazia é o banco com o script e nada ligado,
        // e a aba aparece nesse caso.
        || (/^zorvin_(distribuicao|rodizio|distribuicoes)$/.test(tabela)
            && globalThis.__SEM_DISTRIBUICAO)
        // O MANUAL DO COPILOTO (script 024) que ainda não rodou: "não existe",
        // e a aba de administração some — o botão continua, porque quem decide
        // se ele aparece é a ponte, e ela sugere sem o manual.
        || (tabela === "zorvin_copiloto" && globalThis.__SEM_COPILOTO)
        // A CONTA GUARDADA DA NVOIP (script 082) que ainda não rodou: "não existe".
        || (tabela === "zorvin_linha_de_ligacao" && globalThis.__SEM_LINHA_GUARDADA)
        // O REGISTRO DAS LIGAÇÕES (script 087) que ainda não rodou: a conversa
        // e o Histórico de atendimento leem a tabela, e sem ela não há o que
        // mostrar (08/12).
        || (tabela === "zorvin_ligacoes" && globalThis.__SEM_LIGACOES)
        // A COMPARAÇÃO DOS MODELOS (script 089) que ainda não rodou.
        || (tabela === "zorvin_quazar_comparacao" && globalThis.__SEM_COMPARACAO)
        // O COPILOTO QUE APRENDE (script 050) que ainda não rodou: as duas
        // tabelas respondem "não existe", e as seções da aba somem.
        || (/^zorvin_copiloto_(licoes|aprendido)$/.test(tabela) && globalThis.__SEM_COPILOTO_QUE_APRENDE)
        // O AVISO DE CLIENTE SEM RESPOSTA (script 041) que ainda não rodou:
        // "não existe", e a aba some. Vazia é o banco com o script e ninguém
        // tendo mexido — vale o padrão, e a aba aparece.
        || (tabela === "zorvin_aviso_de_espera" && globalThis.__SEM_AVISO_DE_ESPERA)
        // OS ATENDIMENTOS (script 028) que ainda não rodaram: "não existe", e
        // não lista vazia — vazia é a conversa que ainda não tem protocolo.
        || (tabela === "zorvin_atendimentos" && globalThis.__SEM_SITUACAO));
  if (tabela.startsWith("zorvin_crm_")) fichasDoCrm();
  let linhas = faltando ? [] : (TABELAS[tabela] || []).slice();
  // O CARTÃO GUARDADO DO FUNIL DO DEPARTAMENTO (043): a regra de leitura do
  // banco (`zorvin_ve_no_funil`) esconde o cartão do departamento de quem só
  // conversa com telefones que têm funil próprio. A bancada imita — e só
  // nesse caso: o cartão de um cliente sem conversa nenhuma, que as provas
  // de antes plantam, continua aparecendo como sempre apareceu.
  if (tabela === "zorvin_cartoes") linhas = semOGuardadoDoDepartamento(linhas);
  // A SITUAÇÃO DA CONVERSA (script 028) TEM PADRÃO NO BANCO: 'aberto'. A
  // linha que uma prova planta direto na tabela, sem passar pela gravação,
  // não tem a chave — e no Postgres a coluna existiria com o padrão. Sem isto
  // o filtro da aba não acharia a conversa nova de prova nenhuma, e a lista
  // de "Em aberto" a esconderia por um motivo que o banco de verdade não tem.
  const valorDaColuna = (l, col) => {
    if (tabela === "conversas" && col === "situacao" && l[col] === undefined
        && !(typeof globalThis !== "undefined" && globalThis.__SEM_SITUACAO)) return "aberto";
    // `contatos.busca` É GERADA PELO BANCO (o SQL de agosto da busca): os três
    // nomes e o número, sem acento e em minúscula. A linha plantada não a
    // traz, e no Postgres ela existiria — então ela é calculada aqui, como
    // `zorvin_sem_acento(nome || ' ' || vantoro_nome || ' ' || nome_zorvin
    // || ' ' || numero)`.
    if (tabela === "contatos" && col === "busca" && l[col] === undefined) {
      return [l.nome, l.vantoro_nome, l.nome_zorvin, l.numero].map((v) => v ?? "").join(" ")
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    }
    return l[col];
  };
  // O QUE FOI PEDIDO, e não só o resultado. É por isto que dá para saber se a
  // consulta varreu a tabela inteira ou entrou por um recorte — a diferença
  // entre uma busca que responde e uma que estoura o tempo.
  const pedidos = [];
  let inicio = 0, corte = Infinity, patch = null, contando = false, semLinhas = false, apagando = false;
  // A CONSULTA USOU UMA EXPRESSÃO REGULAR (`imatch`/`match`) — é por ela que
  // `__QUEBRAR_A_BUSCA_NA_CONVERSA` derruba SÓ a busca dentro da conversa, e
  // não a leitura das mensagens que abre a conversa.
  let usouPadrao = false;
  // E EM QUAL COLUNA (31/10): `__QUEBRAR_A_BUSCA_NOS_AUDIOS` derruba só a
  // pergunta pela transcrição, e a do texto continua respondendo.
  let colunaDoPadrao = "";
  let colunas = "";
  // O SINAL DE ABORTO — o mesmo `.abortSignal()` da biblioteca de verdade.
  // Sem ele aqui, o painel que passou a cortar consulta velha quebraria na
  // bancada com "abortSignal is not a function", e o conserto não teria como
  // ser provado no lugar onde ele importa.
  let sinal = null;
  // AS TABELAS PEDIDAS POR DENTRO DA CONSULTA — `mensagens(id)` e afins.
  //
  // A bancada jogava o texto do `select` no lixo (`_cols`) e a conversa já
  // trazia o contato pré-colado na linha da amostra. Enquanto o painel só
  // pedia o contato isso passou; deixou de passar quando ele começou a
  // perguntar "esta conversa tem alguma mensagem?" — a resposta vinha
  // indefinida, e um teste montado sobre ela não prova nada.
  //
  // Pior: `limit(1, { referencedTable: "mensagens" })` caía no `limit` comum e
  // cortava a lista de CONVERSAS em uma. Uma consulta que o painel usa desde a
  // prévia do áudio nunca foi exercitada aqui de verdade.
  let embutidas = [], limitesEmbutidos = {}, ordensEmbutidas = {};
  // AS ORDENS SE ACUMULAM, como no PostgREST: `.order(a).order(b)` é "por a,
  // e no empate por b". A bancada reordenava a cada chamada, e a segunda
  // ordem passava a mandar — um desempate virava a ordem principal.
  const ordensDaConsulta = [];
  let gravacao = null;   // insert/upsert pendente, aplicado depois do atraso
  const eu = {
    // `select("id", { count: "exact", head: true })` — o jeito de pedir só a
    // CONTAGEM. A bancada precisa saber disso desde que os selos de não lidas
    // pararam de baixar mil conversas para somar uma dúzia de números.
    select(cols, opc) {
      if (opc && opc.count) contando = true;
      if (opc && opc.head) semLinhas = true;
      // O `select` FICA GUARDADO para o diário. Três consultas à mesma tabela
      // aparecem iguais no registro, e "conversas, conversas, conversas" não
      // diz qual delas está segurando a partida. As colunas pedidas são a
      // única assinatura que separa uma da outra sem instrumentar o painel.
      colunas = String(cols || "");
      embutidas = tabelasEmbutidas(colunas);
      return eu;
    },
    eq(col, val) { pedidos.push(col); linhas = linhas.filter((l) => String(valorDaColuna(l, col)) === String(val)); return eu; },
    in(col, vals) { pedidos.push(col); linhas = linhas.filter((l) => vals.map(String).includes(String(l[col]))); return eu; },
    // COLUNA NUNCA ESCRITA É NULA, e não ausente.
    //
    // No Postgres a coluna existe em toda linha: quem grava sem mencioná-la
    // deixa ali um `null`, e `is null` a encontra. Aqui as linhas são objetos
    // de JavaScript, e a chave simplesmente não existe — `undefined === null`
    // é falso, e o `is(col, null)` não achava nada.
    //
    // MEDIDO: foi isto que fez o "desfazer" do "Já tratei" carimbar zero
    // linhas. O painel estava certo e a bancada mentia.
    // `is` TAMBÉM CONTA COMO PEDIR A COLUNA (02/11): o PostgREST recusa
    // `advogado_id=is.null` com 42703 num banco sem a coluna. Sem isto, um
    // painel que pergunta pelo funil do departamento ("telefone vazio") num
    // banco sem o 043 passaria por certo — e foi uma sabotagem que mostrou.
    is(col, val) {
      pedidos.push(col);
      linhas = val === null
        ? linhas.filter((l) => l[col] === null || l[col] === undefined)
        : linhas.filter((l) => l[col] === val);
      return eu;
    },
    neq(col, val) { linhas = linhas.filter((l) => String(l[col]) !== String(val)); return eu; },
    // `gt` PRECISA filtrar de verdade: o selo da barra lateral sai de
    // `.gt("nao_lidas", 0)`, e com um cano vazio aqui ele contava também as
    // conversas já lidas — a bancada acusava um defeito que o painel não tem.
    // E precisa comparar TEXTO também: o corte de período do Painel é
    // `.gte("criado_em", "2026-…")`. Passando por `Number()`, aquilo virava
    // NaN >= NaN, que é falso sempre — a bancada devolvia zero mensagem e a
    // tela parecia quebrada quando quem estava quebrado era o instrumento.
    gt(col, val) { linhas = linhas.filter((l) => comparar(l[col], val) > 0); return eu; },
    gte(col, val) { linhas = linhas.filter((l) => comparar(l[col], val) >= 0); return eu; },
    lt(col, val) { linhas = linhas.filter((l) => comparar(l[col], val) < 0); return eu; },
    lte(col, val) { linhas = linhas.filter((l) => comparar(l[col], val) <= 0); return eu; },
    // `not` ERA CANO VAZIO, e mentia contra o aviso de mensagem nova (13/10).
    // O painel pergunta "alguém da EQUIPE já escreveu aqui?" com
    // `.not("enviado_por_id", "is", null)`; devolvendo tudo, a mensagem do
    // próprio cliente contava como resposta da equipe, e o cliente novo —
    // que é quem mais precisa do aviso — deixava de avisar. O painel estava
    // certo. O painel usa `is` e, desde 04/11, `in` (as mensagens de quem
    // saiu do escritório não contam como "alguém da equipe já escreveu"); o
    // resto continua passando, e quem usar outro terá de ensinar a bancada
    // primeiro.
    //
    // `in` vem como o PostgREST o recebe, "(a,b)". E o nulo fica de fora, como
    // no Postgres: `not (col in (...))` com `col` nulo é nulo, e não verdadeiro.
    not(col, op, val) {
      pedidos.push(col);
      if (op === "is") {
        linhas = val === null
          ? linhas.filter((l) => l[col] !== null && l[col] !== undefined)
          : linhas.filter((l) => l[col] !== val);
      } else if (op === "in") {
        const fora = new Set(String(val || "").replace(/^\(|\)$/g, "").split(",")
          .map((x) => x.trim().replace(/^"|"$/g, "")).filter(Boolean));
        linhas = linhas.filter((l) => l[col] !== null && l[col] !== undefined && !fora.has(String(l[col])));
      }
      return eu;
    },
    contains() { return eu; },
    // `ilike` E `or` ERAM CANO VAZIO, e é por isso que o defeito da busca
    // atravessou todos os testes: a bancada devolvia TUDO para qualquer termo,
    // então a tela parecia achar o que na verdade ela nunca procurou.
    ilike(col, padrao) {
      pedidos.push(col);
      const re = comoIlike(padrao);
      linhas = linhas.filter((l) => re.test(String(valorDaColuna(l, col) ?? "")));
      return eu;
    },
    // `imatch` e `match` — a expressão regular do Postgres (`~*` e `~`), que
    // a busca DENTRO da conversa usa para comparar sem acento (26/10). As
    // classes que o painel monta (`[aáàâãä…]`, `\s+`) são as mesmas nas
    // duas linguagens.
    imatch(col, padrao) {
      pedidos.push(col);
      usouPadrao = true;
      colunaDoPadrao = col;
      const re = new RegExp(String(padrao ?? ""), "i");
      linhas = linhas.filter((l) => l[col] != null && re.test(String(l[col])));
      return eu;
    },
    match(col, padrao) {
      pedidos.push(col);
      usouPadrao = true;
      const re = new RegExp(String(padrao ?? ""));
      linhas = linhas.filter((l) => l[col] != null && re.test(String(l[col])));
      return eu;
    },
    // `or("a.ilike.%x%,b.ilike.%x%")` — a mesma forma que o PostgREST aceita.
    // Só o que o painel usa: `ilike`, `eq` e `and(...)` por dentro (26/10: a
    // agenda pede cada palavra em `busca`, todas juntas, OU o número).
    //
    // AS COLUNAS CITADAS ENTRAM EM `pedidos`, como as dos outros filtros: um
    // `or` sobre uma coluna que a base não tem é recusado com 42703 no
    // PostgREST, e a bancada que o deixasse passar aprovaria um painel que
    // nunca cai para o caminho de reserva.
    or(expr) {
      const casa = (l, p) => {
        if (p.startsWith("and(") && p.endsWith(")")) {
          return separarOr(p.slice(3)).every((q) => casa(l, q));
        }
        if (p.startsWith("or(") && p.endsWith(")")) {
          return separarOr(p.slice(2)).some((q) => casa(l, q));
        }
        const [col, op, ...resto] = p.split(".");
        const valor = resto.join(".");
        if (op === "ilike") return comoIlike(valor).test(String(valorDaColuna(l, col) ?? ""));
        if (op === "eq") return String(valorDaColuna(l, col) ?? "") === valor;
        // `in.(a,b)` e `is.null` (04/11): os responsáveis escolhidos no alto
        // da lista, com as conversas sem responsável junto. No Postgres o nulo
        // não casa com nenhum `in`, e é por isso que ele vai pelo `is`.
        if (op === "in") {
          const v = valorDaColuna(l, col);
          if (v === null || v === undefined) return false;
          return valor.replace(/^\(|\)$/g, "").split(",").map((x) => x.replace(/^"|"$/g, "")).includes(String(v));
        }
        if (op === "is") {
          const v = valorDaColuna(l, col);
          return valor === "null" ? v === null || v === undefined : String(v) === valor;
        }
        return false;
      };
      const colunasCitadas = (p) => (p.startsWith("and(") || p.startsWith("or(")
        ? separarOr(p.slice(p.indexOf("("))).flatMap(colunasCitadas)
        : [p.split(".")[0]]);
      const partes = separarOr(String(expr || ""));
      for (const c of partes.flatMap(colunasCitadas)) pedidos.push(c);
      linhas = linhas.filter((l) => partes.some((p) => casa(l, p)));
      return eu;
    },
    // `order`, `limit` e `range` PRECISAM valer, agora que a bancada tem
    // milhares de linhas: são eles que a paginação usa para sair do teto.
    order(col, opc) {
      const cres = !(opc && opc.ascending === false);
      // `referencedTable` ordena a tabela EMBUTIDA, e não esta. Sem distinguir,
      // um `.order("criado_em", { referencedTable: "mensagens" })` reordenava a
      // lista de conversas por uma coluna que ela nem tem.
      if (opc && opc.referencedTable) {
        ordensEmbutidas[opc.referencedTable] = { col, cres };
        return eu;
      }
      // ONDE FICAM OS NULOS — como no Postgres, e não como no comparador.
      //
      // `comparar` trata nulo como texto vazio, então ele ia sempre para a
      // FRENTE numa ordem crescente. No banco é o contrário: subindo, nulo vai
      // para o fim; descendo, para o começo; e `nullsFirst` manda quando vem
      // escrito, que é como o PostgREST o expõe.
      //
      // Sem isto, a fila de espera abriria pelas conversas em que NINGUÉM está
      // esperando (`esperando_desde` nulo) — e a bancada aprovaria uma lista
      // que em produção sai ao contrário.
      const nulosPrimeiro = (opc && typeof opc.nullsFirst === "boolean")
        ? opc.nullsFirst : !cres;
      const vazio = (v) => v === null || v === undefined;
      ordensDaConsulta.push({ col, cres, nulosPrimeiro });
      linhas = linhas.slice().sort((a, b) => {
        for (const o of ordensDaConsulta) {
          const va = a[o.col], vb = b[o.col];
          let r;
          if (vazio(va) || vazio(vb)) {
            r = vazio(va) && vazio(vb) ? 0 : (vazio(va) ? 1 : -1) * (o.nulosPrimeiro ? -1 : 1);
          } else {
            r = (o.cres ? 1 : -1) * comparar(va, vb);
          }
          if (r) return r;
        }
        return 0;
      });
      return eu;
    },
    limit(n, opc) {
      if (opc && opc.referencedTable) { limitesEmbutidos[opc.referencedTable] = n; return eu; }
      corte = Math.min(corte, n);
      return eu;
    },
    range(de, ate) { inicio = de; corte = ate - de + 1; return eu; },
    abortSignal(s) { sinal = s || null; return eu; },
    // `single` E `maybeSingle` PRECISAM DEIXAR O ERRO PASSAR.
    //
    // Elas devolviam `error: null` FIXO e faziam `r.data[0]` — e `data` é
    // `null` quando a consulta falha. Duas consequências, as duas ruins:
    //
    //   o erro sumia. `.maybeSingle()` é como o painel lê o próprio cadastro
    //   (`usuarios`), e é dele que sai o "sou administrador". Quem conferisse
    //   `eu.error` nunca veria nada, aqui — o caminho do erro era invisível
    //   para a bancada inteira;
    //
    //   e `null[0]` ESTOURA, derrubando o `Promise.all` que lê as quatro
    //   consultas do acesso. A tela não ficava sem uma resposta: ficava sem
    //   as quatro.
    //
    // Foi a prova nova que encontrou isto, e ela encontrou porque falhou —
    // com o conserto do painel já no lugar. Uma bancada que engole erro faz
    // conserto de tratamento de erro parecer que não funciona.
    single() { return eu.then((r) => (r.error ? r : { data: (r.data || [])[0] || null, error: null })); },
    maybeSingle() { return eu.then((r) => (r.error ? r : { data: (r.data || [])[0] || null, error: null })); },
    // GRAVAR TAMBÉM É ENCADEÁVEL. O painel escreve `upsert(...).select("id")
    // .single()`, e devolver uma Promise aqui quebrava a corrente com
    // "upsert(...).select is not a function" — a bancada acusava um defeito
    // que o painel não tem. Além de encadear, estas guardam a linha: sem isso
    // o contato criado pelo link não existia na consulta seguinte, e o teste
    // do link nunca chegava ao fim.
    // GRAVA SÓ NO FIM, como o `update` e o `delete` logo abaixo — e pelo mesmo
    // motivo, que aqui é ainda mais grave.
    //
    // `insert` mexia na tabela NO INSTANTE DA CHAMADA, antes do atraso. Com
    // isso a bancada gravava sempre na ordem em que o painel PEDIU, fizesse a
    // rede o que fizesse — e é justamente essa a diferença que se quer medir.
    // Um banco de verdade grava quando o pedido CHEGA: três envios disparados
    // juntos entram na ordem em que ganham a corrida da rede, não na ordem em
    // que a pessoa apertou Enter.
    //
    // Foi assim que a bancada deixou passar o defeito relatado pelo escritório
    // ("enviei 3 mensagens, chegaram fora de ordem"): ela não tinha como
    // reproduzi-lo. Uma bancada que não consegue errar não consegue provar nada.
    insert(reg) { gravacao = { reg, porOnde: null }; return eu; },
    upsert(reg, opc) { gravacao = { reg, porOnde: (opc && opc.onConflict) || null }; return eu; },
    gravar(reg, porOnde = null) {
      // O `default now()` DAS COLUNAS DE DATA, como no banco. Um `insert` só
      // de linhas: todas com o MESMO instante, porque no Postgres `now()` é o
      // da transação — e é por esse instante que o relatório do "Já tratei"
      // junta as linhas de um mesmo clique.
      const agoraDaGravacao = new Date().toISOString();
      const PADRAO_DE_DATA = { zorvin_tratamentos: "quando", zorvin_tarefas: "criada_em" };
      const novos = (Array.isArray(reg) ? reg : [reg]).map((r, i) => ({
        id: r.id || `${tabela}-${(TABELAS[tabela] || []).length + i + 1}`,
        ...(PADRAO_DE_DATA[tabela] ? { [PADRAO_DE_DATA[tabela]]: agoraDaGravacao } : {}),
        ...r,
      }));
      // O GATILHO DO 087: quem liga é sempre quem entrou.
      if (tabela === "zorvin_ligacoes") {
        const eu0 = (TABELAS.usuarios || [])[0] || {};
        for (const n of novos) { n.quem = eu0.id || null; n.desfecho = n.desfecho || "em_andamento"; gatilhoDaLigacao(n); }
      }
      const tab = TABELAS[tabela] || (TABELAS[tabela] = []);
      // AS COLUNAS DO `onConflict`, quando o painel as declara.
      //
      // A bancada casava só por `numero` ou `id`. `conversas` casa por
      // `advogado_id,contato_id` — e como nenhuma das duas era olhada, abrir
      // de novo o mesmo contato criava uma SEGUNDA conversa. Ou seja: a
      // bancada reproduzia, sem querer, o defeito das conversas duplicadas que
      // o índice único do banco existe para impedir, e qualquer prova sobre
      // "abrir a conversa deste contato" media a coisa errada.
      const chaves = String(porOnde || "").split(",").map((c) => c.trim()).filter(Boolean);
      for (const n of novos) {
        const j = tab.findIndex((l) =>
          (chaves.length && chaves.every((c) => String(l[c]) === String(n[c])))
          || (n.numero && l.numero === n.numero) || l.id === n.id);
        if (j >= 0) {
          // A LINHA QUE JÁ EXISTE MANTÉM O SEU ID, e é ele que volta para quem
          // gravou. É o que o `onConflict` faz no banco: abrir de novo o mesmo
          // contato devolve a MESMA conversa, e não uma cópia.
          tab[j] = { ...tab[j], ...n, id: tab[j].id };
          n.id = tab[j].id;
        } else {
          // A CONVERSA NOVA NASCE COM HORÁRIO — o padrão da coluna no banco de
          // verdade. Dá para ver na captura de tela do relato: a conversa
          // recém-criada aparece no TOPO da lista, com a hora do clique.
          //
          // Só na CRIAÇÃO, nunca na atualização. O padrão de uma coluna só vale
          // quando a linha nasce; aplicá-lo também no reencontro faria reabrir
          // um contato empurrar a conversa dele para o topo sem ninguém ter
          // falado nada — um "movimento" que o banco não faz.
          if (tabela === "conversas" && n.ultima_atividade == null) {
            n.ultima_atividade = new Date().toISOString();
          }
          tab.push(n);
        }
      }
      linhas = novos;
      return eu;
    },
    // GRAVA SÓ NO FIM, e não no instante da chamada. O painel escreve
    // `update(campos).eq("numero", n)` — o filtro vem DEPOIS do update, e o
    // Supabase de verdade aplica os dois juntos. Aplicando na hora, a bancada
    // gravava em TODAS as linhas e depois filtrava, o que faria um teste passar
    // mesmo se o painel esquecesse o filtro e reescrevesse o cadastro inteiro.
    update(reg) { patch = { ...(patch || {}), ...reg }; return eu; },
    // APAGAR PRECISA APAGAR. Era um cano vazio: devolvia a corrente e não
    // tirava linha nenhuma. Tirar uma etiqueta de uma conversa, apagar uma
    // etiqueta, apagar uma nota — tudo isso passava na bancada sem que nada
    // saísse da tabela, e um teste que conferisse o resultado passaria mesmo
    // com o painel esquecendo de apagar. Como o `update`, ela guarda a
    // intenção e executa no fim, depois de os filtros terem sido aplicados.
    delete() { apagando = true; return eu; },
    async then(resolver) {
      // O DIÁRIO DAS IDAS AO BANCO — só para medir, e só quando alguém liga.
      //
      // Sem ele não há como responder "por que está lento": as suspeitas são
      // sempre plausíveis (consulta pesada, muitas linhas, rede) e as três
      // pedem consertos diferentes. Aqui fica registrado o que foi pedido,
      // QUANDO começou e quando voltou — e é a sobreposição desses intervalos
      // que separa "três idas em fila indiana" de "três idas juntas".
      const marca = anotarNoDiario(tabela);
      if (marca) marca.colunas = colunas.replace(/\s+/g, " ").slice(0, 90);
      // E POR ONDE ELA FILTROU: a mesma tabela é lida para coisas diferentes,
      // e as colunas do filtro são o que separa a releitura da lista (a das
      // fixadas) da pergunta de um aviso sobre uma conversa só.
      if (marca) marca.pedidos = pedidos.slice();
      // O ORIGINAL FICA GUARDADO ANTES DE TROCAR. Reatribuir `resolver` a uma
      // função que chama `resolver` é a função chamando a si mesma — pilha
      // estourada na primeira consulta.
      const original = resolver;
      resolver = (r) => { if (marca) marca.fim = performance.now(); return original(r); };
      // A vista que ainda não foi criada responde como o PostgREST responde:
      // com erro, e não com uma lista vazia. São coisas diferentes — "não
      // existe" e "existe e está vazia" — e a tela precisa distinguir as duas.
      if (faltando) {
        return resolver({ data: null, count: null,
          error: { code: "42P01", message: `relation "public.${tabela}" does not exist` } });
      }
      // A LEITURA QUE FALHA — a rede que oscilou, o banco que recusou.
      //
      // `__RECUSAR_LEITURA = ["mensagens"]` faz esta tabela responder com erro
      // em vez de linhas, como o PostgREST responde quando a chamada não
      // completa. Precisou existir por causa do relato de 31/08 ("não consigo
      // abrir as mensagens", com o miolo da conversa preto): sem poder REPROVAR
      // a leitura, não havia como provar o que a tela mostra quando ela falha —
      // e o que ela mostrava era nada, igualzinho a "carregando" e a "vazia".
      const recusarLeitura = (typeof globalThis !== "undefined" && globalThis.__RECUSAR_LEITURA) || [];
      if (recusarLeitura.includes(tabela)) {
        return resolver({ data: null, count: null,
          error: { code: "PGRST301", message: "JWT expired" } });
      }
      // O ATRASO PADRÃO PODE SER TROCADO POR UM ÚNICO, IGUAL PARA TODAS.
      //
      // Os dois abaixo existem para a prova de desempenho ter o que medir, e
      // são bem diferentes entre si (700 ms contra 250 ms). Isso é ótimo para
      // aquela prova e péssimo para PERFILAR: com uma tabela custando três
      // vezes a outra, o que aparece no perfil é o atraso escolhido aqui, e não
      // a forma do caminho. Com um atraso igual para todas, o que sobressai é
      // a estrutura — quantas idas, e quantas esperam a anterior.
      // A CONSULTA QUE NÃO RESPONDE NUNCA — só o aborto a tira daqui.
      if (estaPendurada(tabela)) {
        await pendurarAte(sinal);
        return resolver(respostaAbortada());
      }
      const atraso = atrasoDe(tabela);
      if (atraso && await esperaOuAborto(atraso, sinal)) return resolver(respostaAbortada());
      if (sinal && sinal.aborted) return resolver(respostaAbortada());
      // ATRASO SOB ENCOMENDA, POR TABELA. Serve para medir se duas leituras
      // saem JUNTAS ou uma atrás da outra: em fila indiana o custo é a soma
      // dos atrasos; juntas, é o maior deles. Sem isto não há como distinguir
      // as duas coisas numa bancada que responde na hora.
      //
      // E PODE SER UMA LISTA, consumida uma por ida: `{ fila_envio: [300, 20, 20] }`
      // faz a primeira gravação demorar 300 ms e as duas seguintes 20 ms. É a
      // instabilidade da rede de verdade — num 4G do fórum uma ida demora 300 ms
      // e a seguinte 80 —, e é ela que decide quem chega primeiro quando três
      // pedidos saem juntos. Um atraso IGUAL para todas nunca inverte nada, e
      // uma bancada que nunca inverte não prova que a ordem foi mantida.
      const encomendado = (globalThis.__ATRASO_POR_TABELA || {})[tabela];
      const extra = Array.isArray(encomendado)
        ? (encomendado.length > 1 ? encomendado.shift() : encomendado[0])
        : encomendado;
      if (extra && await esperaOuAborto(extra, sinal)) return resolver(respostaAbortada());
      // SÓ A PERGUNTA DAS MINHAS ESPERANDO HÁ 3 DIAS OU MAIS DEMORA (02/11).
      // Na guia nova do "Esperando resposta" a lista e essa pergunta saem
      // quase juntas, e o atraso da tabela inteira atrasaria as duas: a aba das
      // suas conversas nem apareceria enquanto a lista não chegasse, e a cena
      // "enquanto a lista vem, a aba não diz 0" não teria o que medir. A marca
      // da pergunta é a de `__QUEBRAR_AS_QUE_ESPERAM`.
      const atrasoDasQueEsperam = Number(globalThis.__ATRASO_DAS_QUE_ESPERAM) || 0;
      if (atrasoDasQueEsperam && tabela === "conversas" && !gravacao && !patch && !apagando
          && pedidos.includes("responsavel_id") && /esperando_desde/.test(String(colunas || ""))
          && await esperaOuAborto(atrasoDasQueEsperam, sinal)) return resolver(respostaAbortada());
      // A PÁGINA QUE DEMORA (28/10). `__ATRASO_DA_PAGINA = { conversas: {
      // aPartirDe: 300, ms: 3000 } }` atrasa só as leituras paginadas desta
      // tabela que começam daquela linha em diante: é a página 2 da lista em
      // voo enquanto a página 0 é relida. Pelo atraso da tabela, as quatro
      // leituras de `conversas` que saem juntas disputariam o mesmo atraso, e
      // a corrida não teria como ser montada.
      const daPagina = (globalThis.__ATRASO_DA_PAGINA || {})[tabela];
      if (daPagina && inicio >= daPagina.aPartirDe
          && await esperaOuAborto(daPagina.ms, sinal)) return resolver(respostaAbortada());
      // A COLUNA QUE NÃO EXISTE NESTA BASE.
      //
      // `__SEM_COLUNAS = { notas: ["autor_foto"] }` faz a gravação ser RECUSADA
      // com o erro exato do PostgREST quando o pedido menciona essa coluna.
      //
      // Faltava, e a falta custou caro. O painel é escrito para tolerar coluna
      // ausente — "grava sem ela e segue" —, e numa bancada onde toda coluna
      // existe esse caminho INTEIRO nunca roda. Foi por ali que o vínculo da
      // nota com o processo passou semanas sendo descartado em silêncio no
      // banco do escritório, com 289 notas e ZERO processos, enquanto aqui
      // tudo passava.
      //
      // O ERRO É COPIADO DO POSTGREST, e não inventado: é a mensagem que o
      // painel tem de saber ler para descobrir QUAL coluna tirar. Um erro
      // genérico aqui aprovaria um código que desiste de todas.
      const semColunas = ((typeof globalThis !== "undefined" && globalThis.__SEM_COLUNAS) || {})[tabela] || [];
      if (semColunas.length && gravacao) {
        const pedidas = (Array.isArray(gravacao.reg) ? gravacao.reg : [gravacao.reg])
          .flatMap((r) => Object.keys(r || {}));
        const faltando = semColunas.find((c) => pedidas.includes(c));
        if (faltando) {
          return resolver({ data: null, count: null, error: { code: "PGRST204",
            message: `Could not find the '${faltando}' column of '${tabela}' in the schema cache` } });
        }
      }
      if (semColunas.length && patch) {
        const faltando = semColunas.find((c) => c in patch);
        if (faltando) {
          return resolver({ data: null, count: null, error: { code: "PGRST204",
            message: `Could not find the '${faltando}' column of '${tabela}' in the schema cache` } });
        }
      }
      // O BANCO QUE RESPONDE COM ERRO — e com um CÓDIGO.
      //
      // `__ERRO_NA_GRAVACAO = { contatos: { code: "PGRST301", message: "JWT
      // expired" } }` faz a gravação nesta tabela falhar como o PostgREST
      // falha quando o bilhete venceu. Sem código (`{ message: "Failed to
      // fetch" }`) é o outro caso, e é diferente: o pedido não chegou ao
      // banco, e quem lê tem de conferir a CONEXÃO, não as permissões.
      //
      // `__ESCRITA_SEM_EFEITO` não serve para isto: lá o banco aceita e não
      // mexe em nada; aqui ele recusa com todas as letras. As duas falhas
      // pedem frases diferentes, então a bancada precisa saber fazer as duas.
      //
      // VEM ANTES DE GRAVAR, de propósito: um banco que recusa não grava
      // metade — a mesma razão do `__RECUSAR_STATUS` logo abaixo.
      //
      // `apenas: "alteracao"` faz só a ALTERAÇÃO falhar, e não a inserção: é o
      // pedido que se perde no meio de duas idas ao banco (o "reenviar" aposenta
      // a tentativa velha e depois insere a nova — auditoria de 27/10).
      const erroNaGravacao = (typeof globalThis !== "undefined" && globalThis.__ERRO_NA_GRAVACAO) || {};
      const erroDaTabela = erroNaGravacao[tabela];
      if (erroDaTabela && (patch || ((gravacao || apagando) && erroDaTabela.apenas !== "alteracao"))) {
        const { apenas, ...erro } = erroDaTabela;
        void apenas;
        return resolver({ data: null, count: null, error: erro });
      }
      // A COLUNA QUE NÃO ACEITA NULO (auditoria de 27/10). `fila_envio.texto` é
      // `not null`, sem padrão — conferido no banco do escritório —, e a
      // bancada aceitava qualquer coisa: encaminhar uma foto sem legenda
      // (`texto: null`) passava aqui e falhava lá, com "Não consegui
      // encaminhar". O erro é o do Postgres (23502), com a mesma frase.
      if (gravacao && NAO_ACEITAM_NULO[tabela]) {
        const regs = Array.isArray(gravacao.reg) ? gravacao.reg : [gravacao.reg];
        for (const coluna of NAO_ACEITAM_NULO[tabela]) {
          if (regs.some((r) => r && r[coluna] == null)) {
            return resolver({ data: null, count: null, error: { code: "23502",
              message: `null value in column "${coluna}" of relation "${tabela}" violates not-null constraint` } });
          }
        }
      }
      // O REGISTRO SEM ASSUNTO (101) só entra onde a chave está desligada; nos
      // outros o banco o recusa com o código do `not null` de sempre.
      if (gravacao && tabela === "zorvin_tratamentos" && !(PALAVRAS[0] && PALAVRAS[0].finalizar_pede_assunto === false)) {
        const regs = Array.isArray(gravacao.reg) ? gravacao.reg : [gravacao.reg];
        if (regs.some((r) => r && r.assunto_id == null)) {
          return resolver({ data: null, count: null, error: { code: "23502", message: "Escolha o assunto que foi tratado." } });
        }
      }
      // A MARCA 'melhorada' (063): o banco sem o 063 tem a coluna da marca
      // (060) e recusa o valor novo pela regra de verificação.
      // `__SEM_MELHORADA` é esse banco.
      if (gravacao && tabela === "fila_envio" && globalThis.__SEM_MELHORADA) {
        const regs = Array.isArray(gravacao.reg) ? gravacao.reg : [gravacao.reg];
        if (regs.some((r) => r && r.sugestao_quazar === "melhorada")) {
          return resolver({ data: null, count: null, error: { code: "23514",
            message: 'new row for relation "fila_envio" violates check constraint "fila_envio_sugestao_quazar_valida"' } });
        }
      }
      // O HISTÓRICO DO FUNIL É DO GATILHO no banco (script 017): todo cartão
      // que nasce, muda de etapa ou sai deixa uma linha em `zorvin_movimentos`,
      // e mudar de etapa carimba `movido_em`. A bancada imita os dois, senão o
      // relatório do funil só teria o que a `__SEMENTE` plantou — e a prova
      // passaria com uma tela que nunca registra um movimento de verdade.
      const funil = tabela === "zorvin_cartoes";
      // A chave do cartão é o cliente NO FUNIL (043): departamento e telefone.
      const chaveDoCartao = (c) => `${c.contato_id}|${c.departamento_id}|${c.advogado_id || ""}`;
      const etapaAntes = funil
        ? new Map((TABELAS.zorvin_cartoes || []).map((c) => [chaveDoCartao(c), c.etapa_id]))
        : null;
      const movimento = (c, de, para) => (TABELAS.zorvin_movimentos || (TABELAS.zorvin_movimentos = [])).push({
        id: `zorvin_movimentos-${TABELAS.zorvin_movimentos.length + 1}`, contato_id: c.contato_id,
        departamento_id: c.departamento_id, advogado_id: c.advogado_id || null,
        de_etapa: de ?? null, para_etapa: para ?? null,
        quem: (TABELAS.usuarios[0] || {}).id || null, quando: new Date().toISOString(),
        // O PASSO DE GENTE (044): a tela é sempre gente, e nunca a IA.
        ...(comIaDoFunil() ? { pela_ia: false, motivo: null } : {}),
      });
      // A CONFIGURAÇÃO FORA DO HORÁRIO PASSA PELO GATILHO do script 021: ele
      // recusa em português (ligar sem texto, sem dia aberto, fechar antes de
      // abrir) e grava a semana com as sete chaves. A bancada imita os dois,
      // senão a tela seria provada contra um banco que aceita qualquer coisa.
      if (tabela === "zorvin_fora_do_horario" && (gravacao || patch)) {
        const regs = gravacao ? (Array.isArray(gravacao.reg) ? gravacao.reg : [gravacao.reg]) : [patch];
        for (const r of regs) {
          const recusa = conferirForaDoHorario(r);
          if (recusa) return resolver({ data: null, count: null, error: recusa });
        }
      }
      // AS REGRAS DO ACOMPANHAMENTO (045): a regra de acesso e as conferências
      // do banco, antes de gravar — um banco que recusa não grava metade.
      let diasAntes = null;
      if (tabela === "zorvin_acompanhamentos" && (gravacao || patch || apagando)) {
        const c = conferirAcompanhamento({ gravacao, patch, apagando, linhas });
        if (c && c.erro) return resolver({ data: null, count: null, error: c.erro });
        if (c && c.vazio) return resolver({ data: [], count: 0, error: null });
        if (patch) diasAntes = new Map(linhas.map((l) => [l, { ...l }]));
      }
      if (gravacao) {
        eu.gravar(gravacao.reg, gravacao.porOnde);
        if (tabela === "zorvin_tratamentos") for (const n of linhas) situacaoDoClique(n);
        // O GATILHO DO 045: quem criou, quando, e desde quando a regra vale
        // são do banco, e não da tela.
        if (tabela === "zorvin_acompanhamentos") {
          const agoraRegra = new Date().toISOString();
          for (const n of linhas) {
            n.criado_em = agoraRegra; n.vale_desde = agoraRegra;
            n.criado_por = (TABELAS.usuarios[0] || {}).id || null;
            n.mudado_em = null; n.mudado_por = null;
          }
        }
        // A CONVERSA QUE NASCE pela tela ("Nova conversa", a busca que oferece)
        // ganha o padrão da coluna, como no banco.
        if (tabela === "conversas" && !(typeof globalThis !== "undefined" && globalThis.__SEM_SITUACAO)) {
          for (const n of linhas) {
            if (n.situacao === undefined) n.situacao = "aberto";
            if (n.protocolo === undefined) n.protocolo = null;
          }
        }
        if (funil) {
          // O CARTÃO QUE NASCE pela tela ganha o padrão das colunas e o que o
          // gatilho do 017 grava (`criado_em` e `movido_em` em `now()`, e
          // `movido_por` = quem entrou). Sem isso, o relatório do funil leria
          // uma data que não existe — no banco ela sempre existe.
          const agoraCartao = new Date().toISOString();
          for (const n of linhas) {
            if (n.criado_em === undefined) n.criado_em = agoraCartao;
            if (n.movido_em === undefined) n.movido_em = agoraCartao;
            if (n.movido_por === undefined) n.movido_por = (TABELAS.usuarios[0] || {}).id || null;
            // O QUE A IA FEZ, SÓ A PONTE ESCREVE (044): o gatilho desfaz o que
            // a tela mandar nessas duas colunas.
            if (comIaDoFunil()) { n.ia_motivo = null; n.ia_leu_ate = null; }
          }
          for (const n of linhas) {
            const de = etapaAntes.get(chaveDoCartao(n));
            if (de !== n.etapa_id) movimento(n, de, n.etapa_id);
          }
        }
      }
      // A COLUNA COM LISTA FECHADA DE VALORES (`CHECK`).
      //
      // `__RECUSAR_STATUS = ["descartada"]` faz a bancada responder como um
      // Postgres com uma restrição de verificação em `status`: a gravação é
      // RECUSADA, com erro, e a linha não muda. Sem isto não havia como provar
      // o caminho em que "Dispensar este aviso" não conseguia gravar — e era
      // justamente esse o caminho que o escritório estava vivendo.
      //
      // Note que a recusa vem ANTES de aplicar o `patch`: um banco que recusa
      // não grava metade.
      const recusados = (typeof globalThis !== "undefined" && globalThis.__RECUSAR_STATUS) || [];
      if (patch && recusados.length && recusados.includes(patch.status)) {
        return resolver({ data: null, count: null, error: { code: "23514",
          message: `new row for relation "${tabela}" violates check constraint "${tabela}_status_check"` } });
      }
      // A ESCRITA QUE NÃO ACHA LINHA NENHUMA, e não reclama.
      //
      // `__ESCRITA_SEM_EFEITO = ["fila_envio"]` é a regra de acesso que ESCONDE
      // a linha do painel: o banco não devolve erro, ele atualiza zero linhas e
      // responde "tudo certo". É a falha mais traiçoeira das duas, porque a
      // tela não tem nada que a denuncie.
      const semEfeito = (typeof globalThis !== "undefined" && globalThis.__ESCRITA_SEM_EFEITO) || [];
      if (patch && semEfeito.includes(tabela)) {
        return resolver({ data: [], count: 0, error: null });
      }
      // E O MESMO PARA O `delete`, porque ele falha igual.
      //
      // A regra de acesso entra como um `where` a mais no DELETE também: zero
      // linhas saem e o banco responde "pronto". Sem isto a bancada só sabia
      // simular metade da falha — e as telas que APAGAM (etiqueta, resposta
      // pronta) ficariam sem prova justamente onde o sumiço é mais visível,
      // porque o que se mandou apagar volta sozinho na releitura seguinte.
      if (apagando && semEfeito.includes(tabela)) {
        return resolver({ data: [], count: 0, error: null });
      }
      // A GUARDA DA SITUAÇÃO (o gatilho `before update` do 028), DEPOIS das
      // recusas acima e ANTES de gravar. Depois da recusa calada porque, no
      // banco, a regra de acesso esconde a linha antes de qualquer gatilho
      // rodar: um Reabrir recusado não pode deixar um protocolo órfão. E antes
      // de gravar porque um banco que recusa não grava metade.
      let reabertas = null;
      if (tabela === "conversas" && patch && ("situacao" in patch || "protocolo" in patch)) {
        const g = guardaDaSituacao(linhas, patch);
        if (g.erro) return resolver({ data: null, count: null, error: g.erro });
        reabertas = g.novos;
      }
      if (patch) {
        const desfeitoAntes = tabela === "zorvin_tratamentos" ? new Map(linhas.map((l) => [l, l.desfeito_em])) : null;
        linhas.forEach((l) => {
          const de = l.etapa_id;
          const iaAntes = { motivo: l.ia_motivo, leu: l.ia_leu_ate };
          const textoAntes = l.texto;
          Object.assign(l, patch);
          // O GATILHO DO 087: a duração conta do atendimento ao fim, e o fim
          // sem desfecho dito vale atendida (com atendimento) ou não atendida.
          if (tabela === "zorvin_ligacoes") gatilhoDaLigacao(l);
          if (reabertas && reabertas.has(l)) l.protocolo = reabertas.get(l);
          // O GATILHO DO 044: a tela é gente, e gente não escreve o motivo
          // nem a leitura da IA; e quem muda a etapa apaga o motivo dela.
          if (funil && comIaDoFunil()) {
            l.ia_leu_ate = iaAntes.leu ?? null;
            l.ia_motivo = de !== l.etapa_id ? null : (iaAntes.motivo ?? null);
          }
          if (funil && "etapa_id" in patch && de !== l.etapa_id) {
            l.movido_em = new Date().toISOString();
            movimento(l, de, l.etapa_id);
          }
          // O GATILHO DO 024: quem mudou o manual do copiloto e quando são do
          // banco, e não da tela — a tela não manda nenhum dos dois. Sem
          // imitá-lo, "a tela relê depois de salvar" não teria o que medir.
          if (tabela === "zorvin_copiloto") {
            l.atualizado_em = new Date().toISOString();
            l.atualizado_por = (TABELAS.usuarios[0] || {}).id || null;
          }
          // OS GATILHOS DO 050: quem corrigiu à mão e quando são do banco. As
          // notas mudam `atualizado_em` a cada gravação (é por ele que a ponte
          // sabe que alguém corrigiu no meio da leitura); a lição só ganha
          // quem a corrigiu.
          if (tabela === "zorvin_copiloto_aprendido") {
            const agoraNotas = new Date().toISOString();
            l.atualizado_em = agoraNotas;
            if ("texto" in patch && patch.texto !== textoAntes) {
              l.editado_por = (TABELAS.usuarios[0] || {}).id || null;
              l.editado_em = agoraNotas;
            }
          }
          if (tabela === "zorvin_copiloto_licoes" && "texto" in patch && patch.texto !== textoAntes) {
            l.editada_por = (TABELAS.usuarios[0] || {}).id || null;
            l.editada_em = new Date().toISOString();
          }
          // O GATILHO DO 045: mudar os dias recomeça a conta da regra
          // (`vale_desde`), e quem mudou e quando são do banco.
          if (tabela === "zorvin_acompanhamentos" && diasAntes) {
            const antes = diasAntes.get(l) || {};
            const agoraRegra = new Date().toISOString();
            l.criado_em = antes.criado_em; l.criado_por = antes.criado_por;
            l.vale_desde = Number(antes.dias) !== Number(l.dias) ? agoraRegra : antes.vale_desde;
            l.mudado_em = agoraRegra;
            l.mudado_por = (TABELAS.usuarios[0] || {}).id || null;
          }
        });
        // O CLIQUE DESFEITO, depois de TODAS as linhas da gravação: o gatilho
        // de verdade roda no fim do comando, e vê o clique inteiro desfeito.
        if (desfeitoAntes && "desfeito_em" in patch && patch.desfeito_em) {
          for (const l of linhas) if (!desfeitoAntes.get(l)) situacaoDoDesfeito(l);
        }
      }
      if (apagando && funil) linhas.forEach((l) => movimento(l, l.etapa_id, null));
      if (apagando) {
        const tab = TABELAS[tabela] || [];
        for (const l of linhas) { const i = tab.indexOf(l); if (i >= 0) tab.splice(i, 1); }
      }
      // A TABELA QUE NÃO RESPONDE HOJE. `__QUEBRAR = ["permissoes"]` faz esta
      // consulta devolver erro, como o PostgREST devolve num tropeço.
      //
      // Existe porque a tela lia as quatro consultas do acesso com `|| []` e
      // jogava o erro fora — e uma delas falhando virava "Você não tem nenhum
      // número liberado", dito a um administrador que alcança tudo. Sem poder
      // quebrar uma consulta sob encomenda, esse caminho não tem como ser
      // provado, e foi assim que ele chegou em produção.
      //
      // Vem ANTES da junção abaixo de propósito: uma consulta que não respondeu
      // não tem o que juntar, e resolver as tabelas embutidas para depois jogar
      // o resultado fora seria trabalho que o PostgREST nunca faria.
      // A LEITURA QUE PEDE, PELO NOME, UMA COLUNA QUE ESTA BASE NÃO TEM.
      //
      // `__SEM_COLUNAS` só recusava GRAVAÇÃO. Mas é pela leitura que o painel
      // descobre se um script rodou (a mensagem agendada, script 013, pergunta
      // `agendada_para` pelo nome): o PostgREST responde 42703, e sem isto a
      // bancada devolveria as linhas — e um painel que oferece agendar num
      // banco sem a coluna passaria por certo. Só quando a coluna vem ESCRITA
      // no `select`: `*` no banco de verdade também não reclama.
      if (semColunas.length && !gravacao && !patch && !apagando && colunas && colunas.trim() !== "*") {
        const nomes = colunas.split(",").map((c) => c.trim());
        const falta = semColunas.find((c) => nomes.includes(c));
        if (falta) {
          return resolver({ data: null, count: null, error: { code: "42703",
            message: `column ${tabela}.${falta} does not exist` } });
        }
      }
      // E O FILTRO POR UMA COLUNA QUE ESTA BASE NÃO TEM, também. É assim que o
      // painel descobre se a lista pode ser pedida por aba (script 028): o
      // PostgREST recusa `situacao=eq.aberto` com 42703. Sem isto a bancada
      // filtraria linhas sem a chave e devolveria uma LISTA VAZIA — a tela
      // sem o script mostraria "nenhuma conversa" em vez de cair na lista de
      // sempre, e a prova aprovaria o pior dos dois.
      if (semColunas.length && !gravacao && !patch && !apagando) {
        const falta = semColunas.find((c) => pedidos.includes(c));
        if (falta) {
          return resolver({ data: null, count: null, error: { code: "42703",
            message: `column ${tabela}.${falta} does not exist` } });
        }
      }
      // A BUSCA DENTRO DA CONVERSA QUE NÃO RESPONDE (26/10): só ela cai, e a
      // conversa continua abrindo — é o caso em que a tela precisa dizer que
      // procurou só no que tem.
      if (usouPadrao && typeof globalThis !== "undefined" && globalThis.__QUEBRAR_A_BUSCA_NA_CONVERSA) {
        return resolver({ data: null, count: null,
          error: { code: "57014", message: "canceling statement due to statement timeout" } });
      }
      // SÓ A PERGUNTA PELO QUE FOI DITO NOS ÁUDIOS (31/10) — a do texto
      // continua de pé. É o caso em que a tela tem de dizer que procurou o
      // escrito inteiro e os áudios só no que está nela.
      if (usouPadrao && colunaDoPadrao === "transcricao" && typeof globalThis !== "undefined"
          && globalThis.__QUEBRAR_A_BUSCA_NOS_AUDIOS) {
        return resolver({ data: null, count: null,
          error: { code: "57014", message: "canceling statement due to statement timeout" } });
      }
      // SÓ A PERGUNTA DAS MINHAS QUE ESPERAM HÁ DIAS DEMAIS (31/10) — a
      // lista de conversas continua de pé. É o caso em que o resumo e a tela
      // têm de dizer que não conseguiram contar, em vez de "nenhuma".
      if (tabela === "conversas" && !gravacao && !patch && !apagando && typeof globalThis !== "undefined"
          && globalThis.__QUEBRAR_AS_QUE_ESPERAM && pedidos.includes("responsavel_id")
          && /esperando_desde/.test(String(colunas || ""))) {
        return resolver({ data: null, count: null,
          error: { code: "57014", message: "canceling statement due to statement timeout" } });
      }
      const quebradas = (typeof globalThis !== "undefined" && globalThis.__QUEBRAR) || [];
      if (quebradas.includes(tabela)) {
        return resolver({ data: null, count: null,
          error: { code: "57014", message: `a consulta a ${tabela} não respondeu` } });
      }
      // E A LEITURA QUE TROPEÇA LOGO DEPOIS DE UMA GRAVAÇÃO QUE PASSOU.
      // `__QUEBRAR_SO_A_LEITURA = ["conversas"]` quebra só o que LÊ: a "Nova
      // conversa" grava a conversa e depois a lê para abri-la, e é a segunda
      // ida que precisa poder falhar sozinha — com `__QUEBRAR` a gravação
      // falharia antes, e a cena mediria a frase de outro tropeço.
      const soALeitura = (typeof globalThis !== "undefined" && globalThis.__QUEBRAR_SO_A_LEITURA) || [];
      if (soALeitura.includes(tabela) && !gravacao && !patch && !apagando) {
        return resolver({ data: null, count: null,
          error: { code: "57014", message: `a consulta a ${tabela} não respondeu` } });
      }

      // DAQUI PARA BAIXO, CÓPIAS. Até aqui `linhas` são as PRÓPRIAS linhas das
      // tabelas — tem de ser, senão `update` e `delete` mexeriam num retrato e
      // o banco de mentira ficaria igual ao que estava.
      //
      // A junção é o contrário: pendurar `mensagens` na linha da amostra
      // deixaria a lista colada ali para sempre, com o limite e a ordem da
      // consulta que passou. A consulta seguinte herdaria o resultado da
      // anterior — o tipo de bancada que responde bonito e não prova nada.
      linhas = linhas.map((l) => ({ ...l }));

      // AS TABELAS EMBUTIDAS, resolvidas de verdade.
      //
      // Depois dos filtros e da paginação, de propósito: no PostgREST a
      // junção acontece sobre as linhas que sobraram, e resolver antes faria a
      // bancada trabalhar sobre linhas que a consulta nem devolve.
      for (const emb of embutidas) {
        const chave = CHAVE_DA_JUNCAO[tabela] && CHAVE_DA_JUNCAO[tabela][emb];
        // Sem regra escrita, NÃO INVENTA. Adivinhar a coluna por corte de
        // string ("conversas" → "conversa_id") acerta hoje e erra calado no
        // dia em que alguém embutir outra coisa. Deixando indefinido, quem
        // consome vê "não sei" — que é a verdade — em vez de uma lista vazia,
        // que é uma afirmação forte e provavelmente errada.
        if (!chave) continue;
        // O BANCO QUE NÃO DEVOLVE A JUNÇÃO. `__SEM_JUNCAO_MENSAGENS` faz o
        // campo `mensagens` vir INDEFINIDO, que é como um banco sem aquela
        // junção responderia — e é diferente de vir uma lista vazia.
        //
        // A distinção é a espinha do conserto da conversa fantasma: "não tem
        // mensagem" esconde a conversa, "não sei se tem" não pode esconder
        // nada. Sem poder simular o segundo caso, a única maneira de descobrir
        // que a tela some com conversas num banco antigo seria em produção,
        // com alguém procurando um atendimento que a tela engoliu.
        if (emb === "mensagens" && typeof globalThis !== "undefined"
            && globalThis.__SEM_JUNCAO_MENSAGENS) continue;
        const filhas = TABELAS[emb] || [];
        const ord = ordensEmbutidas[emb];
        const teto = limitesEmbutidos[emb];
        for (const l of linhas) {
          let minhas = filhas.filter((f) => String(f[chave]) === String(l.id));
          if (ord) {
            minhas = minhas.slice().sort((a, b) =>
              (ord.cres ? 1 : -1) * comparar(a[ord.col], b[ord.col]));
          }
          if (teto != null) minhas = minhas.slice(0, teto);
          l[emb] = minhas;
        }
      }
      // AS COLUNAS PEDIDAS, e só elas — nas tabelas em que isso decide algo.
      //
      // Até aqui a bancada devolvia a linha INTEIRA, qualquer que fosse a
      // lista pedida. Para os assuntos do "Já tratei" isso mentia a favor do
      // defeito: o painel podia pedir `id, nome, ordem, ativo` e ainda assim
      // receber `pede_descricao` — que o banco de verdade nunca mandaria. A
      // prova do OUTROS passaria com uma tela que, em produção, jamais pede a
      // descrição.
      //
      // E COLUNA QUE NÃO EXISTE É ERRO (42703), como no Postgres: é assim que
      // um banco sem o script 009 responde a quem pede `pede_descricao`.
      if (COM_PROJECAO.has(tabela) && colunas && colunas.trim() !== "*" && !colunas.includes("(")) {
        const pedidas = colunas.split(",").map((c) => c.trim()).filter(Boolean);
        const molde = (TABELAS[tabela] || [])[0];
        const falta = molde && pedidas.find((c) => !Object.prototype.hasOwnProperty.call(molde, c));
        if (falta) {
          return resolver({ data: null, count: null, error: { code: "42703",
            message: `column ${tabela}.${falta} does not exist` } });
        }
        linhas = linhas.map((l) => Object.fromEntries(pedidas.map((c) => [c, l[c] ?? null])));
      }
      // O "join" com contatos, refeito na hora. No Supabase a lista de
      // conversas traz o contato por junção, então uma gravação em `contatos`
      // aparece na consulta seguinte. Aqui o contato era uma CÓPIA presa à
      // conversa, e a lista continuava mostrando o nome velho depois de o
      // cadastro ter sido gravado — a bancada mentia a favor do defeito.
      // AS DUAS JUNÇÕES DA FICHA DO CRM: `contato:contato_id (…)` e
      // `pessoa:pessoa_id (…)`, cada uma só com as colunas pedidas.
      if (tabela === "zorvin_crm_telefones") {
        for (const [emb, chave, de] of [["contato", "contato_id", "contatos"], ["pessoa", "pessoa_id", "zorvin_crm_pessoas"]]) {
          const pedida = new RegExp(`${emb}\\s*:\\s*${chave}\\s*\\(([^)]*)\\)`).exec(colunas || "");
          if (!pedida) continue;
          const nomes = pedida[1].split(",").map((c) => c.trim()).filter(Boolean);
          const porId = new Map(TABELAS[de].map((x) => [String(x.id), x]));
          for (const l of linhas) {
            const x = porId.get(String(l[chave]));
            l[emb] = x ? Object.fromEntries(nomes.map((c) => [c, x[c] ?? null])) : null;
          }
        }
      }
      if (tabela === "conversas") {
        for (const l of linhas) {
          if (!l.contato || !l.contato.numero) continue;
          const atual = (TABELAS.contatos || []).find((c) => c.numero === l.contato.numero);
          if (atual) l.contato = { ...l.contato, ...atual };
        }
        // E SÓ AS COLUNAS DO CONTATO QUE FORAM PEDIDAS (25/11). O painel pede
        // `contato:contato_id (nome, numero, foto_url, …)`, sem o `id`, e o
        // banco devolve só isso. A bancada devolvia o contato inteiro, com o
        // `id`: o "Dar um nome a este contato" gravava por `contato.id` e
        // passava aqui, e no escritório pedia `contatos?id=eq.undefined` e
        // recebia 22P02. Cópias, e não a linha guardada: a próxima consulta
        // pode pedir outras colunas.
        const doContato = /contato\s*:\s*contato_id\s*\(([^)]*)\)/.exec(colunas || "");
        const pedidas = doContato && doContato[1].split(",").map((c) => c.trim()).filter(Boolean);
        if (pedidas && pedidas.length && !pedidas.includes("*")) {
          linhas = linhas.map((l) => (l.contato
            ? { ...l, contato: Object.fromEntries(pedidas.map((c) => [c, l.contato[c] ?? null])) }
            : l));
        }
      }
      // ------------------------------------------------------------
      //  O TEMPO ESTOURA — como estoura no banco de verdade
      //
      //  `ilike '%palavra%'` não usa índice: o `%` na frente obriga a ler a
      //  tabela linha por linha. Em `mensagens`, que é a maior tabela do
      //  sistema, isso é uma varredura completa — e a API do Supabase corta a
      //  consulta em 8 segundos.
      //
      //  O que volta é `data: null` com um erro. Quem não confere o erro vê uma
      //  lista vazia e conclui que não há resultado. Foi exatamente esse o
      //  relato: procurar uma palavra que existe na conversa e não achar nada.
      //
      //  A bancada não tinha como reproduzir isso — ela devolvia as três mil
      //  linhas dela num piscar. Agora ela recusa a mesma consulta que o banco
      //  recusa: varrer `mensagens` inteira sem dizer de qual conversa.
      // Falha sob encomenda, para o teste poder ver o que a tela faz quando a
      // consulta não responde. Sem isto, o caminho do erro nunca é exercitado —
      // e é justamente o caminho em que a tela mentia.
      if (typeof globalThis !== "undefined" && globalThis.__QUEBRAR_BUSCA
          && (tabela === "contatos" || tabela === "mensagens")) {
        return resolver({ data: null, error: {
          code: "57014", message: "canceling statement due to statement timeout" } });
      }
      if (tabela === "mensagens" && pedidos.includes("texto")
          && !pedidos.includes("conversa_id") && linhas.length >= 0
          && !pedidos.some((c) => c !== "texto")) {
        return resolver({ data: null, error: {
          code: "57014",
          message: "canceling statement due to statement timeout",
        } });
      }

      // O EMPATE NÃO TEM ORDEM NO BANCO DE VERDADE (28/10). Linhas iguais em
      // todas as colunas do `order` vêm na ordem que a consulta escolher, e o
      // `range` da página 2 não sabe o que a página 1 trouxe. Aqui a ordem é
      // estável, e uma paginação sem desempate passava calada.
      // `__EMPATE_SEM_ORDEM = ["zorvin_cartoes"]` faz as páginas ímpares
      // verem os empates ao contrário, como uma consulta que o banco montou
      // por outro caminho. Com desempate (`.order("id")`), não há empate.
      const empateSemOrdem = (typeof globalThis !== "undefined" && globalThis.__EMPATE_SEM_ORDEM) || [];
      if (empateSemOrdem.includes(tabela) && ordensDaConsulta.length
          && Math.floor(inicio / LIMITE_LINHAS) % 2 === 1) {
        const empata = (a, b) => ordensDaConsulta.every((o) => comparar(a[o.col], b[o.col]) === 0);
        const reordenadas = [];
        for (let i = 0; i < linhas.length;) {
          let j = i + 1;
          while (j < linhas.length && empata(linhas[i], linhas[j])) j++;
          reordenadas.push(...linhas.slice(i, j).reverse());
          i = j;
        }
        linhas = reordenadas;
      }
      // O teto entra AQUI, no fim, igual à API de verdade: depois de filtrar e
      // ordenar, e sem avisar ninguém de que sobrou coisa para trás.
      // A CONTAGEM NÃO PASSA PELO TETO DE LINHAS, como no banco de verdade: o
      // `count` é feito lá dentro e vem completo.
      const total = linhas.length;
      const fatia = semLinhas ? [] : linhas.slice(inicio, inicio + Math.min(corte, LIMITE_LINHAS));
      return resolver(contando
        ? { data: fatia, count: total, error: null }
        : { data: fatia, error: null });
    },
  };
  return eu;
}

/* ==================================================================
   `painel_dashboard`, de mentira
   ==================================================================
   Ela AGREGA O ROTEIRO — não redescobre os atendimentos a partir das
   mensagens. Redescobrir seria escrever, em JavaScript, a mesma lógica de
   janela de silêncio que já está no SQL; se as duas errassem igual, o teste
   passaria e o painel mentiria. A lógica do SQL é provada onde ela roda, num
   Postgres de verdade (sql/2026-08-painel-completo.sql). O papel da bancada é
   outro: entregar à tela um resultado CERTO e realista, para que o teste
   possa cobrar da tela que ela mostre exatamente isso.

   E, como a de verdade, ela faz A CONTA INTEIRA: não passa pelo teto de
   linhas da API. É o ponto todo da correção que originou esta tela. */
const NAO_PESSOA = new Set(ROTULOS_NAO_PESSOA.map((r) => r.toLowerCase()));
const TEL_DA_CONVERSA = new Map(CONVERSAS.map((c) => [String(c.id), String(c.advogado_id)]));

const mediana = (v) => {
  if (!v.length) return null;
  const s = v.slice().sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const media = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const soDia = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function agregar({ desde, ate, quem, telefone, departamento }) {
  const t0 = desde ? new Date(desde).getTime() : -Infinity;
  const t1 = ate ? new Date(ate).getTime() : Date.now();
  const agora = Date.now(), janela = JANELA_H * 3600e3;
  const meu = (a) => !quem || (a.dono && a.dono.id === quem);

  // OS RECORTES DE LUGAR entram antes de tudo, como no banco: um telefone, ou
  // todos os telefones de um departamento.
  const doDep = new Map(ADVOGADOS.map((a) => [String(a.id), String(a.departamento_id)]));
  const lugar = (advId) =>
    (!telefone || String(advId) === String(telefone)) &&
    (!departamento || doDep.get(String(advId)) === String(departamento));

  const noPeriodo = ROTEIRO.filter((a) => a.inicio >= t0 && a.inicio <= t1 && lugar(a.adv));
  const meus = noPeriodo.filter(meu);
  const tamanho = t0 === -Infinity ? null : t1 - t0;
  const antesDe = tamanho == null ? null : t0 - tamanho;
  const anteriores = tamanho == null ? [] :
    ROTEIRO.filter((a) => a.inicio >= antesDe && a.inicio < t0 && lugar(a.adv)).filter(meu);

  // ---- mensagens ----
  const conta = (de, ateQuando, comEscopo) => {
    let enviadas = 0, recebidas = 0, aparelho = 0, semId = 0;
    const porTel = new Map(), porPessoa = new Map(), porRotulo = new Map();
    for (const m of MENSAGENS) {
      const t = new Date(m.criado_em).getTime();
      if (t < de || t > ateQuando) continue;
      const a = ROTEIRO[ATEND_DA_MSG.get(m.id)];
      if (!lugar(TEL_DA_CONVERSA.get(String(m.conversa_id)))) continue;
      const enviada = m.origem === "advogado";
      const rotulo = (m.enviado_por || "").trim();
      const ehAparelho = rotulo === "WhatsApp";
      const ehRotulo = !m.enviado_por_id && NAO_PESSOA.has(rotulo.toLowerCase());
      const id = m.enviado_por_id || null;

      if (comEscopo && quem) {
        // A minha ENVIADA é a que eu escrevi. A minha RECEBIDA é a que chegou
        // num atendimento que eu peguei — mensagem que chega não tem autor.
        if (enviada && id !== quem) continue;
        if (!enviada && !(a && a.dono && a.dono.id === quem)) continue;
      }
      if (enviada) enviadas++; else recebidas++;

      const tel = TEL_DA_CONVERSA.get(String(m.conversa_id));
      if (tel) {
        const r = porTel.get(tel) || { advogado_id: tel, atendimentos: 0, recebidas: 0, enviadas: 0 };
        r[enviada ? "enviadas" : "recebidas"]++;
        porTel.set(tel, r);
      }
      if (!enviada) continue;
      if (ehAparelho) { aparelho++; continue; }
      if (ehRotulo) { porRotulo.set(rotulo, (porRotulo.get(rotulo) || 0) + 1); continue; }
      if (!id) semId++;
      const chave = id ? `id:${id}` : `nome:${rotulo || "(sem nome)"}`;
      const r = porPessoa.get(chave) || { chave, id, nome: rotulo || "(sem nome)", enviadas: 0 };
      r.enviadas++;
      porPessoa.set(chave, r);
    }
    return { enviadas, recebidas, aparelho, semId, porTel, porPessoa, porRotulo };
  };

  const m = conta(t0, t1, true);            // recortado em mim
  const mTodos = conta(t0, t1, false);      // o escritório, para o ranking
  const mAntes = tamanho == null ? { enviadas: 0, recebidas: 0 } : conta(antesDe, t0 - 1, true);

  // ---- as séries ----
  const dias = tamanho == null
    ? (Date.now() - Math.min(...ROTEIRO.map((a) => a.inicio))) / dia
    : tamanho / dia;
  const passo = dias <= 62 ? "day" : dias <= 400 ? "week" : "month";
  const balde = (t) => {
    const d = soDia(t);
    if (passo === "week") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));   // segunda
    if (passo === "month") d.setDate(1);
    return iso(d);
  };
  const inicioReal = tamanho == null ? Math.min(...ROTEIRO.map((a) => a.inicio)) : t0;
  const serie = new Map();
  for (let d = soDia(inicioReal); d.getTime() <= t1; d.setDate(d.getDate() + 1)) {
    const b = balde(d.getTime());
    if (!serie.has(b)) serie.set(b, { quando: b, atendimentos: 0, enviadas: 0, recebidas: 0, resp: [], esp: [] });
  }
  const pega = (t) => serie.get(balde(t));
  meus.forEach((a) => {
    const s = pega(a.inicio); if (!s) return;
    s.atendimentos++;
    if (a.espera != null) s.esp.push(a.espera);
    a.respostas.forEach((r) => s.resp.push(r));
  });
  for (const msg of MENSAGENS) {
    const t = new Date(msg.criado_em).getTime();
    if (t < t0 || t > t1) continue;
    if (!lugar(TEL_DA_CONVERSA.get(String(msg.conversa_id)))) continue;
    const a = ROTEIRO[ATEND_DA_MSG.get(msg.id)];
    const enviada = msg.origem === "advogado";
    if (quem) {
      if (enviada && msg.enviado_por_id !== quem) continue;
      if (!enviada && !(a && a.dono && a.dono.id === quem)) continue;
    }
    const s = pega(t); if (!s) continue;
    s[enviada ? "enviadas" : "recebidas"]++;
  }
  const por_periodo = [...serie.values()]
    .sort((a, b) => (a.quando < b.quando ? -1 : 1))
    .map((s) => ({ quando: s.quando, atendimentos: s.atendimentos, enviadas: s.enviadas,
                   recebidas: s.recebidas, resposta: mediana(s.resp), espera: mediana(s.esp) }));

  // ---- mapa de horários: a grade inteira, com os zeros ----
  const mapa = [];
  for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) mapa.push({ dia: d, hora: h, atendimentos: 0 });
  meus.forEach((a) => {
    const q = new Date(a.inicio);
    mapa[q.getDay() * 24 + q.getHours()].atendimentos++;
  });

  // ---- telefones ----
  const porTel = m.porTel;
  meus.forEach((a) => {
    const r = porTel.get(a.adv) || { advogado_id: a.adv, atendimentos: 0, recebidas: 0, enviadas: 0 };
    r.atendimentos++;
    porTel.set(a.adv, r);
  });

  // ---- ranking: SEMPRE o escritório inteiro ----
  const rank = new Map();
  noPeriodo.forEach((a) => {
    if (!a.dono) return;
    // A MESMA CHAVE QUE AS MENSAGENS USAM. Com `id:null` para quem não tem id,
    // o "Atendente Antigo" saía DUAS VEZES no ranking — uma com os
    // atendimentos e nenhuma mensagem, outra com as mensagens e nenhum
    // atendimento. É a mesma cara do defeito do "Max Canaverde duplicado", e
    // apareceu na primeira olhada na tela pronta.
    const chave = a.dono.id ? `id:${a.dono.id}` : `nome:${a.dono.nome}`;
    const r = rank.get(chave) || { chave, id: a.dono.id, nome: a.dono.nome, atendimentos: 0, enviadas: 0, esp: [], resp: [] };
    r.atendimentos++;
    if (a.espera != null) r.esp.push(a.espera);
    a.respostas.forEach((x) => r.resp.push(x));
    rank.set(chave, r);
  });
  mTodos.porPessoa.forEach((p, chave) => {
    const r = rank.get(chave) || { chave, id: p.id, nome: p.nome, atendimentos: 0, enviadas: 0, esp: [], resp: [] };
    r.enviadas = p.enviadas;
    if (!r.nome) r.nome = p.nome;
    rank.set(chave, r);
  });

  const esperas = meus.filter((a) => a.espera != null).map((a) => a.espera);
  const respostas = meus.flatMap((a) => a.respostas);

  return {
    de: desde || null, ate: new Date(t1).toISOString(), fuso: "bancada", passo,
    janela_horas: JANELA_H, so_meu: !!quem, quem: quem || null,
    telefone: telefone || null, departamento: departamento || null,
    total: {
      atendimentos: meus.length,
      aguardando: meus.filter((a) => a.espera == null).length,
      em_andamento: meus.filter((a) => a.espera != null && agora - a.fim <= janela).length,
      // `espera != null` também aqui: os três estados são excludentes e têm de
      // somar o total. Sem isso o atendimento sem resposta e já frio entrava em
      // "aguardando" E em "encerrados", e a barra somava mais do que o total.
      encerrados: meus.filter((a) => a.espera != null && agora - a.fim > janela).length,
      enviadas: m.enviadas, recebidas: m.recebidas,
      notas: NOTAS.filter((n) => {
        const t = new Date(n.criado_em).getTime();
        return t >= t0 && t <= t1 && (!quem || n.autor_id === quem);
      }).length,
      respostas: respostas.length, resposta_mediana: mediana(respostas), resposta_media: media(respostas),
      esperas: esperas.length, espera_mediana: mediana(esperas), espera_media: media(esperas),
      sem_atendente: noPeriodo.filter((a) => !a.dono).length,
    },
    antes: {
      atendimentos: anteriores.length, enviadas: mAntes.enviadas, recebidas: mAntes.recebidas,
      // O mesmo teto do SQL: acima de 92 dias a comparação não sai, porque
      // calculá-la obrigaria a ler o dobro do período.
      existe: tamanho != null && tamanho <= 92 * dia
              && antesDe >= Math.min(...ROTEIRO.map((a) => a.inicio)),
    },
    por_periodo,
    por_hora: mapa,
    por_telefone: [...porTel.values()],
    por_atendente: [...rank.values()].map((r) => ({
      chave: r.chave, id: r.id, nome: r.nome, atendimentos: r.atendimentos, enviadas: r.enviadas,
      espera_mediana: mediana(r.esp), resposta_mediana: mediana(r.resp),
    })),
    por_rotulo: [...mTodos.porRotulo.entries()].map(([nome, enviadas]) => ({ nome, enviadas })),
    aparelho: mTodos.aparelho, sem_id: mTodos.semId, outras: 0,
  };
}

// O que a bancada CONTÉM, para o teste conferir contra a tela. Sai do roteiro,
// que é a origem de tudo — e não de uma segunda leitura das mensagens.
export const ESPERADO = {
  totalDeLinhas: MENSAGENS.length,
  atendimentos: ROTEIRO.length,
  // Um autor de cada tipo, para o teste não precisar cravar nome nenhum. Um
  // nome escrito à mão no teste vira reprovação falsa no dia em que a bancada
  // muda — foi o que aconteceu ao trocar "Rodrigo Alves" por "Rodrigo Sousa".
  eu: { id: "u1", nome: AUTORES[0].nome },
  outroAutor: AUTORES[1].nome,
  autorSemId: AUTORES[2].nome,
  rotulos: ROTULOS_NAO_PESSOA,
  telefoneMudo: ADVOGADOS.find((a) => a.id === "a12").nome,
  // O telefone com mais de mil conversas, para os testes que só fazem sentido
  // em base grande. Vem por aqui, e não por `import("/src/bancada.js")`: no
  // build de produção esse caminho não existe, e é justamente o build de
  // produção que a equipe usa.
  fundo: { telefone: TELEFONE_FUNDO.nome, nome: NOME_LA_NO_FUNDO,
           texto: TEXTO_LA_NO_FUNDO, total: FUNDO_TOTAL, naoLidas: FUNDO_NAO_LIDAS },
  janelaHoras: JANELA_H,
  /** O mesmo que a tela vai pedir, para o teste comparar número a número. */
  painel: (dias, quem, telefone, departamento) => agregar({
    desde: dias == null ? null : new Date(Date.now() - dias * dia).toISOString(),
    ate: null, quem: quem || null, telefone: telefone || null,
    departamento: departamento || null,
  }),
  telefones: ADVOGADOS.map((a) => ({ id: a.id, nome: a.nome, departamento_id: a.departamento_id })),
  departamentos: DEPARTAMENTOS.map((x) => ({ id: x.id, nome: x.nome })),
};
if (typeof globalThis !== "undefined") globalThis.__ESPERADO = ESPERADO;
// AS TABELAS À MÃO DA BANCADA. Só para as provas poderem montar um estado que
// nasce do banco, e não da tela — "este contato JÁ tem vínculo gravado" é um
// estado que existe em produção e que nenhuma sequência de cliques cria.
if (typeof globalThis !== "undefined") globalThis.__TABELAS = TABELAS;

// Quem está ouvindo "entrou" / "saiu". Fora do objeto porque `onAuthStateChange`
// e `signInWithPassword` precisam do MESMO conjunto, e um deles avisa o outro.
const ouvintesDaEntrada = new Set();
// QUEM APERTOU "SAIR" nesta página. Antes o `signOut` daqui era um cano vazio,
// e nenhuma prova via a tela de entrada depois de uma saída.
let saiuPeloBotao = false;
// A SAÍDA QUE A BIBLIOTECA FAZ SOZINHA — a renovação recusada de vez (a conta
// desativada, a credencial revogada): ela tira a sessão do armário e avisa
// `SIGNED_OUT`, sem ninguém ter apertado nada. A prova chama isto para ver a
// tela de entrada chegar COM o recado, ao contrário da saída pelo botão.
if (typeof globalThis !== "undefined") {
  globalThis.__SAIDA_DA_BIBLIOTECA = () => {
    globalThis.__SESSAO_SUMIU = true;
    try { localStorage.removeItem("sb-bancada-auth-token"); } catch (_e) { /* sem armário */ }
    for (const ouvir of ouvintesDaEntrada) {
      try { ouvir("SIGNED_OUT", null); } catch (_e) { /* um ouvinte ruim não derruba os outros */ }
    }
  };
  // E A ENTRADA DE NOVO, SEM RECARREGAR — o caminho de sempre: o bilhete de
  // uso único vira sessão e a biblioteca avisa `SIGNED_IN`. O `verifyOtp`
  // daqui não faz isso (a prova `entrar` conta com a tela parada depois de
  // entrar), então a prova que precisa do painel de volta, na MESMA página,
  // chama isto. `quem` é o id da pessoa que entra.
  globalThis.__ENTRADA_DA_BIBLIOTECA = (quem = "u1") => {
    globalThis.__SESSAO_SUMIU = false;
    globalThis.__SESSAO_SEM_RENOVACAO = false;
    globalThis.__SESSAO_REDE = false;
    saiuPeloBotao = false;
    const sessao = {
      access_token: "jwt-de-mentira", refresh_token: "renovacao-de-mentira",
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: quem, email: `${quem}@ropelimi`, user_metadata: { nome: quem } },
    };
    try { localStorage.setItem("sb-bancada-auth-token", JSON.stringify(sessao)); } catch (_e) { /* sem armário */ }
    for (const ouvir of ouvintesDaEntrada) {
      try { ouvir("SIGNED_IN", sessao); } catch (_e) { /* um ouvinte ruim não derruba os outros */ }
    }
  };
}

export const supabase = {
  from: (t) => consulta(t),
  // Quem chamar uma função que não existe recebe o mesmo erro que o Supabase
  // devolve (PGRST202), para o caminho de "falta rodar o SQL" também ser
  // testável em vez de imaginado.
  // A CHAMADA DE FUNÇÃO TAMBÉM É ENCADEÁVEL, e pelo mesmo motivo das outras:
  // o painel escreve `rpc(...).abortSignal(sinal)`, e uma função `async` pura
  // aqui quebraria com "abortSignal is not a function" — a bancada acusando um
  // defeito que o painel não tem. Ela só COMEÇA quando alguém espera por ela,
  // para o `.abortSignal()` chegar antes de o primeiro atraso começar a correr.
  rpc: (nome, args) => {
    // AS CHAMADAS DE FUNÇÃO FICAM ANOTADAS quando a prova pede
    // (`__FUNCOES_CHAMADAS = []`), como o `__DIARIO` das tabelas. O período
    // do Painel só existe nos argumentos (`p_desde`, `p_ate`): o rótulo do
    // botão é uma conta sobre eles, e um período torto por um milissegundo
    // tem o mesmo rótulo de um certo (28/10).
    if (Array.isArray(globalThis.__FUNCOES_CHAMADAS)) globalThis.__FUNCOES_CHAMADAS.push({ nome, args: { ...(args || {}) } });
    let sinal = null, correndo = null;
    const correr = () => (correndo || (correndo = executar()));
    const executar = async () => {
    // A FUNÇÃO QUE EXISTE E FALHA (auditoria de 27/10). `__FUNCAO_FALHA =
    // ["atendentes_do_telefone"]` faz ela responder com o tempo esgotado do
    // banco (57014), e não com "não existe" (PGRST202): são coisas diferentes
    // para a tela — a primeira se diz, a segunda esconde o recurso calada —, e
    // sem poder reprovar a primeira a bancada só provava a segunda.
    if ((globalThis.__FUNCAO_FALHA || []).includes(nome)) {
      return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
    }
    // A FUNÇÃO QUE TROPEÇA, E A QUE DEMORA (28/10).
    //
    // `__QUEBRAR_FUNCAO = ["nao_lidas_por_telefone"]` faz a função responder
    // com ERRO — e não com "não existe" (PGRST202), que a tela trata por
    // outro caminho. Sem isto só dava para tirar a função inteira, e um painel
    // que tratasse qualquer erro como "não existe" passava calado.
    //
    // `__ATRASO_POR_FUNCAO = { nome: ms }` atrasa cada chamada; o valor pode
    // ser uma função dos argumentos (`(a) => a.p_advogado === "a13" ? 2500 :
    // 0`), que é o que monta a corrida entre a resposta de um telefone e a do
    // telefone escolhido depois dele.
    if (((typeof globalThis !== "undefined" && globalThis.__QUEBRAR_FUNCAO) || []).includes(nome)) {
      await espera(40);
      return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
    }
    {
      const pedido = ((typeof globalThis !== "undefined" && globalThis.__ATRASO_POR_FUNCAO) || {})[nome];
      const ms = typeof pedido === "function" ? pedido(args || {}) : pedido;
      if (ms && await esperaOuAborto(ms, sinal)) return respostaAbortada();
    }
    // QUEM JÁ ESCREVEU POR ESTE TELEFONE, e as conversas de quem se escolher.
    //
    // A de verdade casa por id E, no histórico antigo que não tem id, pelo
    // NOME sem acento. As duas coisas precisam estar aqui: uma bancada que
    // casasse só por id deixaria passar um filtro que não acha nada do que foi
    // dito antes de a coluna existir — e isso é a maior parte do histórico.
    const semAcentoN = (t) => String(t ?? "").normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

    // TROCAR A PR\u00d3PRIA FOTO \u2014 s\u00f3 a pr\u00f3pria, s\u00f3 essa coluna. No banco \u00e9 uma
    // fun\u00e7\u00e3o `security definer` com `where id = auth.uid()`, e \u00e9 isso que a
    // bancada imita: `p_url` chega, `auth.uid()` n\u00e3o.
    // OS SINAIS DE QUE ALGO PAROU.
    //
    // A de verdade conta linhas em `fila_envio` e `eventos_recebidos` com os
    // prazos escritos no SQL. Aqui o teste DITA o resultado, e é de propósito:
    // o que esta bancada precisa exercitar é o que a TELA faz com cada sinal —
    // quais frases aparecem, para quem, e o silêncio quando não há nada. Imitar
    // os prazos aqui seria reescrever o SQL em JavaScript e depois testar a
    // cópia, que é o jeito de aprovar as duas com o mesmo engano.
    if (nome === "zorvin_saude") {
      if (globalThis.__SEM_SAUDE) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_saude" } };
      }
      if (globalThis.__SAUDE_RECUSA) {
        return { data: null, error: { code: "42501", message: "permission denied for function zorvin_saude" } };
      }
      await espera(40);
      return { data: globalThis.__SAUDE || [], error: null };
    }

    // A RECONTAGEM DA ESPERA — e sim, ela imita a regra do SQL.
    //
    // O comentário logo acima diz que imitar o SQL aqui é o jeito de aprovar
    // as duas cópias com o mesmo engano, e isso continua valendo para PRAZOS.
    // Este caso é outro: a data que a recontagem devolve é o CONTRATO de que o
    // painel depende — "desfazer devolve a conversa com a espera ORIGINAL, e
    // não com zero dia". Uma bancada que respondesse só "deu certo" deixaria a
    // cena do desfazer sem nada a medir, e o defeito que ela existe para pegar
    // (escrever `esperando_desde = agora` no painel) passaria.
    //
    // E a regra não fica provada só aqui: o mesmo cálculo foi conferido num
    // Postgres de verdade, em onze cenas, no repo da ponte.
    if (nome === "zorvin_recontar_espera") {
      if (globalThis.__SEM_TRATADA || globalThis.__SEM_RECONTAGEM) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_recontar_espera" } };
      }
      await espera(40);
      const alvo = args && args.p_conversa;
      let mudaram = 0;
      for (const c of TABELAS.conversas || []) {
        if (alvo && String(c.id) !== String(alvo)) continue;
        const minhas = (TABELAS.mensagens || []).filter((m) => String(m.conversa_id) === String(c.id));
        const tempo = (x) => new Date(x).getTime();
        const nossas = minhas.filter((m) => m.origem === "advogado").map((m) => tempo(m.criado_em));
        // `greatest` IGNORANDO NULOS, como no Postgres: a última ação nossa é
        // a resposta mais recente OU o tratamento, o que existir e for maior.
        const candidatos = [...(nossas.length ? [Math.max(...nossas)] : []),
                            ...(c.tratada_em ? [tempo(c.tratada_em)] : [])];
        const ultimaAcao = candidatos.length ? Math.max(...candidatos) : -Infinity;
        const deles = minhas.filter((m) => m.origem === "contato" && tempo(m.criado_em) > ultimaAcao)
                            .map((m) => tempo(m.criado_em));
        const novo = deles.length ? new Date(Math.min(...deles)).toISOString() : null;
        if ((c.esperando_desde || null) !== novo) { c.esperando_desde = novo; mudaram += 1; }
      }
      return { data: mudaram, error: null };
    }

    // OS CLIENTES SEM RESPOSTA (script 041). A prova DITA a resposta, pela
    // régua de `zorvin_saude` logo acima: os minutos de expediente são do
    // banco, e a conta foi conferida num Postgres de verdade (seção 86 da
    // ponte). Aqui mora o que a TELA faz com cada linha — para quem avisa,
    // uma vez só, o que escreve. Cada pergunta é contada
    // (`__PERGUNTAS_DA_ESPERA`), para a prova saber quando uma rodada passou.
    if (nome === "zorvin_clientes_sem_resposta") {
      if (globalThis.__SEM_AVISO_DE_ESPERA) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_clientes_sem_resposta" } };
      }
      await espera(40);
      globalThis.__PERGUNTAS_DA_ESPERA = (globalThis.__PERGUNTAS_DA_ESPERA || 0) + 1;
      return { data: (globalThis.__SEM_RESPOSTA || []).map((l) => ({ ...l, contato: l.contato ? { ...l.contato } : l.contato })), error: null };
    }

    // QUANTAS EM CADA ABA (script 028) — o que a lista mostra: sem as
    // arquivadas e sem as conversas que nunca tiveram mensagem.
    if (nome === "zorvin_contar_situacoes") {
      if (globalThis.__SEM_SITUACAO) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_contar_situacoes" } };
      }
      if (globalThis.__CONTAGEM_DAS_ABAS_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      // OS NÚMEROS DO ESCRITÓRIO, e não os da semente: a largura das abas é
      // medida com "Em Atendimento" passando de mil, que é o que o banco de
      // verdade tem — com os poucos da bancada, um nome cortado passaria.
      if (globalThis.__CONTAGEM_DAS_ABAS_FIXA) {
        await espera(40);
        return { data: globalThis.__CONTAGEM_DAS_ABAS_FIXA, error: null };
      }
      // OS RESPONSÁVEIS ESCOLHIDOS NO ALTO (script 046, 04/11). O banco sem o
      // 046 tem só a função de um argumento, e o PostgREST recusa a chamada
      // que manda os outros dois: não acha a função com esses nomes.
      const pelosResponsaveis = args && (Object.prototype.hasOwnProperty.call(args, "p_responsaveis")
        || Object.prototype.hasOwnProperty.call(args, "p_sem_responsavel"));
      if (pelosResponsaveis && globalThis.__SEM_CONTAGEM_POR_RESPONSAVEL) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_contar_situacoes(p_responsaveis, p_sem_responsavel, p_telefone) in the schema cache" } };
      }
      const donos = (args && args.p_responsaveis) || [];
      const semDono = Boolean(args && args.p_sem_responsavel);
      const recorta = donos.length > 0 || semDono;
      // `__ATRASO_DA_CONTAGEM`: a conta que demora, como num banco ocupado — é
      // nesse intervalo que a aba não pode ficar com o número de outra escolha.
      await espera(40 + (Number(globalThis.__ATRASO_DA_CONTAGEM) || 0));
      globalThis.__CONTAGENS_DAS_ABAS = (globalThis.__CONTAGENS_DAS_ABAS || 0) + 1;
      globalThis.__CONTAGENS_PEDIDAS = [...(globalThis.__CONTAGENS_PEDIDAS || []), { ...(args || {}) }];
      const r = { aguardando: 0, aberto: 0, finalizado: 0, nao_lidas: { aguardando: 0, aberto: 0, finalizado: 0 } };
      for (const c of TABELAS.conversas || []) {
        if (String(c.advogado_id) !== String(args && args.p_telefone) || c.arquivada) continue;
        if (recorta) {
          const dono = c.responsavel_id === null || c.responsavel_id === undefined ? "" : String(c.responsavel_id);
          if (!(dono ? donos.map(String).includes(dono) : semDono)) continue;
        }
        if (!(TABELAS.mensagens || []).some((m) => String(m.conversa_id) === String(c.id))) continue;
        // A LINHA SEM A CHAVE conta como o padrão da coluna — ver `valorDaColuna`.
        const sit = c.situacao === undefined ? "aberto" : c.situacao;
        if (!(sit in r.nao_lidas)) continue;
        r[sit] += 1;
        // AS NÃO LIDAS DE CADA ABA, na mesma passada — como no 028.
        if ((c.nao_lidas || 0) > 0) r.nao_lidas[sit] += 1;
      }
      return { data: r, error: null };
    }

    if (nome === "salvar_minha_foto") {
      if (globalThis.__SEM_EQUIPE) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.salvar_minha_foto" } };
      }
      const eu = TABELAS.usuarios[0];
      if (eu) eu.foto_url = String((args && args.p_url) || "").trim() || null;
      await espera(80);
      return { data: null, error: null };
    }

    // OS SELOS DE TODOS OS TELEFONES NUMA IDA SÓ.
    //
    // A de verdade é um `group by advogado_id` com as arquivadas de fora, mais
    // as duas contas das arquivadas do telefone aberto. Aqui a mesma coisa em
    // cima das linhas da bancada — devolvendo as chaves como TEXTO, que é o que
    // o `json_object_agg` faz com um id de qualquer tipo.
    if (nome === "nao_lidas_por_telefone") {
      if (globalThis.__SEM_CONTAGEM_NO_BANCO) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.nao_lidas_por_telefone" } };
      }
      const marca = anotarNoDiario("conversas");
      // QUAL FUNÇÃO, para a prova separar a conta dos selos das leituras da
      // lista — as duas pesam em `conversas` (20/10).
      if (marca) marca.funcao = nome;
      await espera(atrasoDe("conversas"));
      // O RECORTE POR PERMISSÃO TAMBÉM É IMITADO AQUI. Uma bancada que
      // devolvesse todos os telefones deixaria passar o dia em que o painel
      // parasse de mandar a lista — e ninguém veria, porque a tela só desenha
      // os telefones que ela mesma já conhece.
      const podeVer = Array.isArray(args && args.p_telefones)
        ? new Set(args.p_telefones.map(String)) : null;
      const por = {};
      for (const c of TABELAS.conversas) {
        if (!(Number(c.nao_lidas) > 0) || c.arquivada === true) continue;
        if (c.advogado_id == null) continue;
        const k = String(c.advogado_id);
        if (podeVer && !podeVer.has(k)) continue;
        por[k] = (por[k] || 0) + 1;
      }
      const alvo = args && args.p_advogado;
      let arquivadas = null;
      if (alvo != null) {
        const dele = TABELAS.conversas.filter(
          (c) => String(c.advogado_id) === String(alvo) && c.arquivada === true);
        arquivadas = {
          total: dele.length,
          nao_lidas: dele.filter((c) => Number(c.nao_lidas) > 0).length,
        };
      }
      if (marca) marca.fim = performance.now();
      return { data: { por_telefone: por, arquivadas }, error: null };
    }

    if (nome === "atendentes_do_telefone" || nome === "conversas_por_atendente") {
      if (globalThis.__SEM_FILTRO_DE_ATENDENTE) {
        return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${nome}` } };
      }
      const advId = args && args.p_advogado;
      // EM TODOS OS TELEFONES (script 080 da ponte, 02/12): o argumento novo
      // tira o recorte do telefone. `__QUEM_SO_NO_TELEFONE` é o banco sem o
      // 080: a chamada com o argumento novo não acha a função (PGRST202).
      const emTodos = !!(args && Object.prototype.hasOwnProperty.call(args, "p_todos_os_telefones"));
      if (emTodos && globalThis.__QUEM_SO_NO_TELEFONE) {
        return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${nome}(p_advogado, p_todos_os_telefones) in the schema cache` } };
      }
      if (globalThis.__CHAMADAS_DE_QUEM) globalThis.__CHAMADAS_DE_QUEM.push({ nome, args });
      const todosOsTelefones = emTodos && !!args.p_todos_os_telefones;
      const minhas = TABELAS.conversas.filter((c) => todosOsTelefones || String(c.advogado_id) === String(advId));
      const daqui = new Map(minhas.map((c) => [String(c.id), c]));
      const porNomeDoUsuario = new Map(
        (TABELAS.usuarios || []).map((u) => [semAcentoN(u.nome), String(u.id)]));

      /** Quem falou em cada conversa deste telefone — id quando há, e o nome
       *  resolvido para id quando não há. */
      const quemFalou = new Map();   // conversaId → Set(usuarioId)
      // O NOME QUE A MENSAGEM CARREGA, para quem não está em `usuarios`.
      // A função de verdade faz `coalesce(nome do usuário, nome da mensagem)`:
      // há ids em `mensagens` de gente que saiu do escritório, e sem essa queda
      // a lista mostraria "(sem nome)" onde a produção mostra o nome da pessoa.
      const nomeDaMensagem = new Map();
      for (const m of TABELAS.mensagens) {
        const k = String(m.conversa_id);
        if (!daqui.has(k)) continue;
        const id = m.enviado_por_id
          ? String(m.enviado_por_id)
          : porNomeDoUsuario.get(semAcentoN(m.enviado_por));
        if (!id) continue;
        if (m.enviado_por && !nomeDaMensagem.has(id)) nomeDaMensagem.set(id, m.enviado_por);
        if (!quemFalou.has(k)) quemFalou.set(k, new Set());
        quemFalou.get(k).add(id);
      }

      if (nome === "atendentes_do_telefone") {
        const conta = new Map();
        for (const ids of quemFalou.values()) for (const id of ids) conta.set(id, (conta.get(id) || 0) + 1);
        // QUEM ESTÁ LOGADO ENTRA SEMPRE, ainda que com zero. "De quais conversas
        // eu participei" é a pergunta que dá origem ao recurso: ela precisa ter
        // resposta em todo telefone, inclusive quando a resposta é "nenhuma".
        const eu = (TABELAS.usuarios[0] || {}).id;
        if (eu && !conta.has(String(eu))) conta.set(String(eu), 0);
        const lista = [...conta.entries()].map(([id, conversas]) => ({
          id,
          nome: ((TABELAS.usuarios || []).find((u) => String(u.id) === id) || {}).nome
                || nomeDaMensagem.get(id) || "(sem nome)",
          conversas,
        })).sort((a, b) => b.conversas - a.conversas || String(a.nome).localeCompare(String(b.nome)));
        await espera(120);
        return { data: lista, error: null };
      }

      const pedidos = (args && args.p_usuarios) || [];
      const todos = !!(args && args.p_todos);
      const saida = [];
      for (const [k, ids] of quemFalou) {
        const quantos = pedidos.filter((u) => ids.has(String(u))).length;
        if (todos ? quantos === pedidos.length : quantos > 0) {
          saida.push({ id: daqui.get(k).id, ultima_atividade: daqui.get(k).ultima_atividade, advogado_id: daqui.get(k).advogado_id });
        }
      }
      // As do telefone aberto primeiro, como a função do 080.
      saida.sort((a, b) => (String(b.advogado_id) === String(advId)) - (String(a.advogado_id) === String(advId))
        || String(b.ultima_atividade || "").localeCompare(String(a.ultima_atividade || "")));
      await espera(150);
      return { data: saida.slice(0, (args && args.p_limite) || 500), error: null };
    }

    // A BUSCA DO BANCO.
    //
    // A de verdade compara SEM ACENTO (é o `zorvin_sem_acento` do SQL) e nasce
    // recortada no telefone. As duas coisas são o conserto, então as duas
    // precisam estar aqui — uma bancada que compare com acento, ou que olhe o
    // escritório inteiro, deixaria o defeito passar de novo.
    if (nome === "buscar_conversas") {
      if (globalThis.__SEM_BUSCA_NO_BANCO) {
        return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${nome}` } };
      }
      // O BANCO SEM O 049 (04/11): a função existe, mas sem o argumento
      // `p_todos_os_telefones` — o PostgREST não a acha com ele, e responde
      // como responde quando a função não existe. As chamadas são contadas
      // (`__BUSCAS_PEDIDAS`), com os argumentos, para a prova saber o que a
      // tela perguntou.
      (globalThis.__BUSCAS_PEDIDAS = globalThis.__BUSCAS_PEDIDAS || []).push({ ...(args || {}) });
      const emTodos = Boolean(args && Object.prototype.hasOwnProperty.call(args, "p_todos_os_telefones"));
      if (emTodos && globalThis.__BUSCA_SO_NO_TELEFONE) {
        return { data: null, error: { code: "PGRST202",
          message: `Could not find the function public.${nome}(p_advogado, p_limite, p_termo, p_todos_os_telefones) in the schema cache` } };
      }
      // SÓ A FUNÇÃO CAI, e as consultas comuns continuam de pé.
      //
      // `__QUEBRAR_BUSCA` derruba tudo — a função E as tabelas — e isso é um
      // caso real, mas não é O caso: numa base grande a FUNÇÃO estoura o tempo
      // (ela olha as mensagens todas) enquanto uma busca por nome em `contatos`
      // passa folgada. Foi assim que o escritório viu a tela dizer "não
      // consegui" tendo a resposta a uma consulta de distância.
      //
      // Sem poder derrubar só a função, esse caminho não tem como ser provado.
      if (globalThis.__QUEBRAR_BUSCA || globalThis.__QUEBRAR_SO_A_FUNCAO_DA_BUSCA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      // A FUNÇÃO QUE ACEITA O PEDIDO E NÃO RESPONDE NUNCA.
      //
      // É o caso do relato de 01/09, e é diferente de todos os outros knobs
      // daqui: os outros devolvem ERRO, e um erro a tela sabe tratar. Este não
      // devolve nada — e é exatamente por isso que ele deixava o "Procurando…"
      // de pé para sempre. Só o aborto o tira do lugar.
      if (estaPendurada("buscar_conversas")) {
        await pendurarAte(sinal);
        return respostaAbortada();
      }
      const semAcento = (t) => String(t ?? "").normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const termo = semAcento(args && args.p_termo);
      const digitos = String((args && args.p_termo) || "").replace(/\D/g, "");
      const advId = args && args.p_advogado;
      // EM TODOS OS TELEFONES, com o 049 e o argumento ligado — como no banco,
      // a regra de acesso recortaria pelo que a pessoa enxerga; a bancada não
      // tem regra de acesso nas leituras, e quem tira o que não se abre é a
      // tela (`aBuscaAlcanca`).
      const todosOsTelefones = emTodos && args.p_todos_os_telefones === true;
      const minhas = todosOsTelefones ? TABELAS.conversas
        : TABELAS.conversas.filter((c) => String(c.advogado_id) === String(advId));
      const porId = new Map(TABELAS.contatos.map((ct) => [String(ct.id), ct]));
      const saida = new Map();

      for (const c of minhas) {
        const ct = porId.get(String(c.contato_id)) || c.contato || {};
        const campo = semAcento([ct.nome, ct.vantoro_nome, ct.nome_zorvin, ct.numero].join(" "));
        if (termo.length >= 3 && campo.includes(termo)) {
          saida.set(String(c.id), { id: c.id, motivo: "nome", trecho: null,
                                    ultima_atividade: c.ultima_atividade, advogado_id: c.advogado_id });
        } else if (digitos.length >= 4 && String(ct.numero || "").includes(digitos)) {
          saida.set(String(c.id), { id: c.id, motivo: "numero", trecho: null,
                                    ultima_atividade: c.ultima_atividade, advogado_id: c.advogado_id });
        }
      }
      if (termo.length >= 3) {
        const daqui = new Set(minhas.map((c) => String(c.id)));
        // O QUE FOI ESCRITO E O QUE FOI DITO NOS ÁUDIOS (script 040 da ponte):
        // a mensagem casa pelo texto ou pela transcrição, e vale a mais
        // recente da conversa — escrita ou falada —, como na função do banco.
        const recentes = TABELAS.mensagens
          .filter((m) => daqui.has(String(m.conversa_id)))
          .map((m) => (semAcento(m.texto).includes(termo) ? { m, motivo: "mensagem", trecho: m.texto }
            : (m.transcricao && semAcento(m.transcricao).includes(termo) ? { m, motivo: "audio", trecho: m.transcricao } : null)))
          .filter(Boolean)
          .sort((a, b) => String(b.m.criado_em || "").localeCompare(String(a.m.criado_em || "")));
        for (const { m, motivo, trecho } of recentes) {
          const k = String(m.conversa_id);
          if (saida.has(k)) continue;
          const c = minhas.find((x) => String(x.id) === k);
          saida.set(k, { id: m.conversa_id, motivo, trecho,
                         ultima_atividade: c && c.ultima_atividade,
                         mensagem_id: String(m.id), mensagem_em: m.criado_em,
                         advogado_id: c && c.advogado_id });
        }
      }
      // AS DO TELEFONE ABERTO PRIMEIRO, e depois a mais recente — a ordem do
      // 049, que é a que escolhe quais entram no teto.
      const daqui = (x) => (String(x.advogado_id) === String(advId) ? 0 : 1);
      const lista = [...saida.values()]
        .sort((a, b) => daqui(a) - daqui(b)
          || String(b.ultima_atividade || "").localeCompare(String(a.ultima_atividade || "")))
        .slice(0, (args && args.p_limite) || 80)
        // A FUNÇÃO DE ANTES NÃO DEVOLVIA A COLUNA: sem o argumento novo, a
        // resposta sai como a do banco sem o 049.
        .map((x) => (emTodos ? x : (({ advogado_id: _fora, ...resto }) => resto)(x)));
      if (await esperaOuAborto(120, sinal)) return respostaAbortada();
      return { data: lista, error: null };
    }

    // O RELATÓRIO POR RESPONSÁVEL (script 011). Mesma ideia do de baixo: a
    // conta de verdade foi provada num Postgres no repo da ponte; aqui ela é
    // refeita sobre as conversas da bancada — inclusive as que a TELA acabou
    // de passar para alguém —, para a prova cobrar o que a tela mostra.
    if (nome === "zorvin_relatorio_responsaveis") {
      if (globalThis.__SEM_RELATORIO_RESP) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_relatorio_responsaveis" } };
      }
      if (globalThis.__RELATORIO_RESP_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      await espera(40);
      if (globalThis.__SEM_RESPONSAVEL) return { data: { falta: "008" }, error: null };
      // A RÉGUA DAS ATRASADAS (script 051 da ponte, 05/11): 2 dias de
      // calendário, e a resposta diz a régua (`dias_atrasada`).
      // `__SEM_051` é o banco de antes: 3 dias, e a resposta sem a chave.
      const DIAS = globalThis.__SEM_051 ? 3 : 2;
      const eu = TABELAS.usuarios[0] || {};
      const tel = (args && args.p_telefone) || null, dep = (args && args.p_departamento) || null;
      const adv = new Map(ADVOGADOS.map((a) => [String(a.id), a]));
      const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
      const dias = (iso) => { const d = new Date(iso); d.setHours(0, 0, 0, 0); return Math.round((hoje - d) / 86400000); };
      const grupos = new Map();
      for (const c of TABELAS.conversas || []) {
        const a = adv.get(String(c.advogado_id));
        if (c.arquivada || (a && a.ativo === false)) continue;
        if (tel && String(c.advogado_id) !== String(tel)) continue;
        if (dep && (!a || String(a.departamento_id) !== String(dep))) continue;
        const k = c.responsavel_id ? String(c.responsavel_id) : "";
        if (!eu.admin && k && k !== String(eu.id)) continue;
        const g = grupos.get(k) || { id: c.responsavel_id || null, conversas: 0, esperando: 0, atrasadas: 0, mais_antiga: null, nao_lidas: 0 };
        g.conversas++;
        g.nao_lidas += Number(c.nao_lidas || 0);
        if (c.esperando_desde) {
          g.esperando++;
          if (dias(c.esperando_desde) >= DIAS) g.atrasadas++;
          if (!g.mais_antiga || new Date(c.esperando_desde) < new Date(g.mais_antiga)) g.mais_antiga = c.esperando_desde;
        }
        grupos.set(k, g);
      }
      const nomeDe = new Map((TABELAS.equipe || []).map((u) => [String(u.id), u.nome]));
      const semDono = grupos.get("") || null;
      grupos.delete("");
      const linhas = [...grupos.values()].map((g) => ({ ...g, nome: nomeDe.get(String(g.id)) || null }))
        .sort((x, y) => y.atrasadas - x.atrasadas || y.esperando - x.esperando || y.conversas - x.conversas
                        || String(x.nome).localeCompare(String(y.nome)));
      const todos = [...linhas, ...(semDono ? [semDono] : [])];
      const soma = (k) => todos.reduce((n, g) => n + Number(g[k] || 0), 0);
      return { data: {
        so_meu: !eu.admin, agora: new Date().toISOString(), linhas,
        ...(globalThis.__SEM_051 ? {} : { dias_atrasada: DIAS }),
        sem_responsavel: semDono ? (({ id, ...resto }) => resto)(semDono) : null,
        total: { conversas: soma("conversas"), esperando: soma("esperando"), atrasadas: soma("atrasadas") },
      }, error: null };
    }

    // O RELATÓRIO DO "JÁ TRATEI" (script 010). A conta de verdade — agrupar um
    // clique, tirar o desfeito, recortar por quem e por lugar — foi provada
    // num Postgres de verdade, no repo da ponte. Aqui ela é refeita sobre as
    // linhas que a TELA gravou, para a prova poder cobrar da tela o que ela
    // mostra depois de marcar um "Já tratei" de verdade, e não um número que
    // a bancada inventou.
    // A CONTA DO HORÁRIO (script 021). A de verdade é do banco e foi provada
    // num Postgres no repo da ponte (seção 59); esta a refaz sobre os
    // feriados da bancada, porque é ela que escreve a prévia da tela ("volta
    // terça às 08:00") e a prova precisa vê-la mudar com o que se digita.
    if (nome === "zorvin_horario_de") {
      if (globalThis.__SEM_FORA_DO_HORARIO) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_horario_de" } };
      }
      await espera(20);
      return { data: horarioDe(args && args.p_semana, args && args.p_fuso, args && args.p_quando), error: null };
    }

    // A LISTA DO RODÍZIO (script 023): quem recebe as conversas novas. A conta
    // de verdade é do banco e foi provada num Postgres no repo da ponte; esta
    // a refaz sobre as linhas da bancada porque a tela ESCREVE o que ela
    // devolve, e a prova precisa ver a chave de uma pessoa mudar a lista.
    //
    // As mesmas regras: só quem está ativo e vê pelo menos um telefone ativo
    // com departamento; `recebe` é a escolha gravada ou, sem ela, "não
    // administra"; e só quem administra pergunta (42501 para os outros).
    if (nome === "zorvin_rodizio_pessoas") {
      if (globalThis.__SEM_DISTRIBUICAO) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_rodizio_pessoas without parameters in the schema cache" } };
      }
      await espera(30);
      if (globalThis.__RODIZIO_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      const euAqui = TABELAS.usuarios[0] || {};
      if (!euAqui.admin || euAqui.ativo === false) {
        return { data: null, error: { code: "42501", message: "Só quem administra o Zorvin vê quem recebe as conversas novas." } };
      }
      const ve = (u, a) => (u.admin && u.ativo !== false) || (TABELAS.permissoes || []).some((x) =>
        String(x.usuario_id) === String(u.id)
        && (x.departamento_id == null || String(x.departamento_id) === String(a.departamento_id))
        && (x.telefone_id == null || String(x.telefone_id) === String(a.id)));
      // A MEIA-NOITE DE BRASÍLIA, que é o "hoje" do banco (sem horário de
      // verão desde 2019: o deslocamento é sempre -03:00).
      const hojeLa = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric",
        month: "2-digit", day: "2-digit" }).format(new Date());
      const meiaNoite = new Date(`${hojeLa}T00:00:00-03:00`).getTime();
      const linhas = (TABELAS.usuarios || []).filter((u) => u.ativo !== false).map((u) => {
        const escolha = (TABELAS.zorvin_rodizio || []).find((r) => String(r.usuario_id) === String(u.id));
        const deps = [...new Set((TABELAS.advogados || [])
          .filter((a) => a.departamento_id != null && a.ativo !== false && ve(u, a))
          .map((a) => a.departamento_id))].sort((x, y) => x - y);
        const minhas = (TABELAS.zorvin_distribuicoes || []).filter((d) => String(d.usuario_id) === String(u.id));
        const ultima = minhas.map((d) => d.quando).filter(Boolean).sort().pop() || null;
        return {
          usuario_id: u.id, nome: u.nome ?? null, foto_url: u.foto_url ?? null, administra: Boolean(u.admin),
          recebe: escolha ? Boolean(escolha.recebe) : !u.admin, escolhido: Boolean(escolha),
          departamentos: deps, ultima_em: ultima,
          hoje: minhas.filter((d) => new Date(d.quando).getTime() >= meiaNoite).length,
        };
      }).filter((l) => l.departamentos.length)
        .sort((a, b) => String(a.nome || "").toLowerCase().localeCompare(String(b.nome || "").toLowerCase())
                        || String(a.usuario_id).localeCompare(String(b.usuario_id)));
      return { data: linhas, error: null };
    }

    // A JANELA DA CONVERSA EM ANDAMENTO (script 022) é a carência da fila de
    // espera, do 006 — o banco a devolve como intervalo do Postgres. A aba a
    // escreve na explicação, e `__CARENCIA` deixa a prova trocar o número
    // (ou fazê-la falhar, com "falha") e ver a frase acompanhar.
    if (nome === "zorvin_carencia_da_espera") {
      await espera(10);
      if (globalThis.__CARENCIA === "falha") {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      return { data: globalThis.__CARENCIA || "00:30:00", error: null };
    }

    // TRAZER PARA O FUNIL o que já existia — a regra do script 017, imitada
    // porque o NÚMERO que ela devolve é o que a tela escreve ("N clientes
    // entraram"), e os cartões que ela cria são o que a tela passa a mostrar.
    // A mesma conta foi conferida num Postgres de verdade, no repo da ponte.
    if (nome === "zorvin_funil_trazer") {
      if (globalThis.__SEM_FUNIL) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_funil_trazer" } };
      }
      const eu = TABELAS.usuarios[0] || {};
      if (!eu.admin) {
        return { data: null, error: { code: "42501", message: "Só quem administra traz as conversas para o funil." } };
      }
      await espera(40);
      const dep = String(args && args.p_departamento);
      const dias = Number((args && args.p_dias) || 30);
      // O FUNIL DE UM TELEFONE (043): `p_telefone` traz as conversas DELE para
      // o funil dele; sem o argumento, o funil do departamento traz as dos
      // telefones que NÃO têm funil próprio.
      const tel = (args && args.p_telefone) || null;
      const proprios = new Set((TABELAS.zorvin_funis || []).filter((f) => f.ativo && f.advogado_id).map((f) => String(f.advogado_id)));
      if (tel && !proprios.has(String(tel))) {
        return { data: null, error: { code: "22023", message: "Este telefone usa o funil do departamento — traga as conversas por lá." } };
      }
      const primeira = (TABELAS.zorvin_etapas || [])
        .filter((e) => (tel ? String(e.advogado_id) === String(tel) : String(e.departamento_id) === dep && !e.advogado_id) && e.ativo)
        .sort((a, b) => a.ordem - b.ordem)[0];
      if (!primeira) {
        return { data: null, error: { code: "22023", message: tel ? "O funil deste telefone ainda não tem etapa ativa."
                                                                  : "Este departamento ainda não tem etapa ativa no funil." } };
      }
      const telefones = new Set(tel ? [String(tel)] : (TABELAS.advogados || ADVOGADOS)
        .filter((a) => String(a.departamento_id) === dep && !proprios.has(String(a.id))).map((a) => String(a.id)));
      const contato = new Map((TABELAS.contatos || []).map((c) => [String(c.id), c]));
      const desde = Date.now() - dias * 86400000;
      const ja = new Set((TABELAS.zorvin_cartoes || [])
        .filter((c) => String(c.departamento_id) === String(primeira.departamento_id)
                       && String(c.advogado_id || "") === String(tel || ""))
        .map((c) => String(c.contato_id)));
      let n = 0;
      for (const c of TABELAS.conversas || []) {
        if (!telefones.has(String(c.advogado_id))) continue;
        if (new Date(c.ultima_atividade || 0).getTime() < desde) continue;
        const numero = String((contato.get(String(c.contato_id)) || c.contato || {}).numero || "");
        if (numero.startsWith("grupo:") || ja.has(String(c.contato_id))) continue;
        ja.add(String(c.contato_id));
        const agora = new Date().toISOString();
        TABELAS.zorvin_cartoes.push({ id: `zorvin_cartoes-t${TABELAS.zorvin_cartoes.length + 1}`,
          contato_id: c.contato_id, departamento_id: primeira.departamento_id, advogado_id: tel || null,
          etapa_id: primeira.id, criado_em: agora, movido_em: agora, movido_por: eu.id });
        n++;
      }
      return { data: n, error: null };
    }

    // DAR OU TIRAR O FUNIL PRÓPRIO DE UM TELEFONE (script 043) — as regras da
    // função do banco, conferidas num Postgres de verdade (seção 90 da prova
    // da ponte): só quem administra; as etapas nascem copiadas das do
    // departamento; os clientes do funil do departamento que conversam pelo
    // telefone ganham cartão NA ETAPA DE MESMO NOME; desligar devolve ao do
    // departamento quem só estava no do telefone. Imitada porque os NÚMEROS
    // que ela devolve são o que a tela escreve.
    // LIGAR A IA NUM FUNIL (script 044) — as regras da função do banco, que
    // tem as conferências num Postgres de verdade (seção 91 da prova da
    // ponte): só quem administra; o funil de um telefone tem de estar em uso;
    // com menos de duas etapas não liga; o funil do departamento ganha a sua
    // linha; ligar (vindo de desligado) e "ler de novo" zeram a leitura; e o
    // número de clientes sai daqui. As chamadas ficam em
    // `__CHAMADAS_IA_DO_FUNIL`.
    if (nome === "zorvin_ia_do_funil") {
      (globalThis.__CHAMADAS_IA_DO_FUNIL || (globalThis.__CHAMADAS_IA_DO_FUNIL = [])).push({ ...(args || {}) });
      if (!comIaDoFunil()) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_ia_do_funil" } };
      }
      if (globalThis.__IA_DO_FUNIL_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      const eu = TABELAS.usuarios[0] || {};
      if (!eu.admin) return { data: null, error: { code: "42501", message: "Só quem administra liga a IA no funil." } };
      await espera(40);
      const dep = args && args.p_departamento;
      const tel = (args && args.p_telefone) || null;
      const ligar = !(args && args.p_ligar === false);
      const deNovo = !!(args && args.p_de_novo);
      const funis = TABELAS.zorvin_funis || (TABELAS.zorvin_funis = []);
      let f = tel ? funis.find((x) => String(x.advogado_id) === String(tel) && x.ativo !== false)
                  : funis.find((x) => String(x.departamento_id) === String(dep) && !x.advogado_id);
      if (tel && !f) {
        return { data: null, error: { code: "22023", message: "Este telefone usa o funil do departamento — ligue a IA por lá." } };
      }
      const depDoFunil = f ? f.departamento_id : dep;
      const doFunil = (l) => String(l.departamento_id) === String(depDoFunil)
        && String(l.advogado_id || "") === String(tel || "");
      if (ligar && (TABELAS.zorvin_etapas || []).filter((e) => doFunil(e) && e.ativo !== false).length < 2) {
        return { data: null, error: { code: "22023",
          message: "Este funil precisa de pelo menos duas etapas em uso para a IA ter para onde mover." } };
      }
      if (!f) {
        f = { id: `fn-dep-${dep}`, departamento_id: dep, advogado_id: null, ativo: true, ia_ligada: false };
        funis.push(f);
      }
      const antes = !!f.ia_ligada;
      f.ia_ligada = ligar; f.ia_mudada_em = new Date().toISOString(); f.ia_mudada_por = eu.id || null;
      const cartoes = (TABELAS.zorvin_cartoes || []).filter(doFunil);
      if (ligar && (!antes || deNovo)) for (const k of cartoes) k.ia_leu_ate = null;
      const comFunil = new Set(funis.filter((x) => x.ativo !== false && x.advogado_id).map((x) => String(x.advogado_id)));
      const advs = TABELAS.advogados || ADVOGADOS;
      const telefonesDoFunil = new Set((tel ? [String(tel)]
        : advs.filter((a) => String(a.departamento_id) === String(depDoFunil) && !comFunil.has(String(a.id))).map((a) => String(a.id))));
      const grupo = (ct) => String(((TABELAS.contatos || []).find((c) => c.id === ct) || {}).numero || "").startsWith("grupo:");
      const clientes = ligar ? cartoes.filter((k) => !k.ia_leu_ate && !grupo(k.contato_id)
        && (TABELAS.conversas || []).some((c) => c.contato_id === k.contato_id && telefonesDoFunil.has(String(c.advogado_id)))).length : 0;
      globalThis.__ULTIMA_IA_DO_FUNIL = { ligada: ligar, clientes };
      return { data: { ligada: ligar, clientes }, error: null };
    }

    // "LER TUDO DE NOVO" (050): só quem administra; apaga as notas da linha,
    // volta a leitura ao começo e limpa quem corrigiu. Devolve se achou a
    // linha. As chamadas ficam em `__CHAMADAS_LER_DE_NOVO`.
    if (nome === "zorvin_copiloto_ler_de_novo") {
      (globalThis.__CHAMADAS_LER_DE_NOVO || (globalThis.__CHAMADAS_LER_DE_NOVO = [])).push({ ...(args || {}) });
      if (globalThis.__SEM_COPILOTO_QUE_APRENDE) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_copiloto_ler_de_novo" } };
      }
      if (globalThis.__LER_DE_NOVO_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      const eu = TABELAS.usuarios[0] || {};
      if (!eu.admin) {
        return { data: null, error: { code: "42501", message: "Só quem administra pede para o copiloto ler tudo de novo." } };
      }
      await espera(40);
      const l = (TABELAS.zorvin_copiloto_aprendido || []).find((x) => String(x.id) === String(args && args.p_id));
      if (!l) return { data: false, error: null };
      Object.assign(l, { texto: "", leu_ate: null, leu_ate_id: null, mensagens_lidas: 0, aprendido_em: null,
                         editado_por: null, editado_em: null, atualizado_em: new Date().toISOString() });
      return { data: true, error: null };
    }

    if (nome === "zorvin_funil_do_telefone") {
      if (globalThis.__SEM_FUNIL || globalThis.__SEM_FUNIS_DOS_TELEFONES) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_funil_do_telefone" } };
      }
      if (globalThis.__FUNIL_DO_TELEFONE_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      const eu = TABELAS.usuarios[0] || {};
      if (!eu.admin) {
        return { data: null, error: { code: "42501", message: "Só quem administra muda o funil de um telefone." } };
      }
      await espera(40);
      const tel = String((args && args.p_telefone) || "");
      const ligar = !(args && args.p_ligar === false);
      const adv = (TABELAS.advogados || ADVOGADOS).find((a) => String(a.id) === tel);
      if (!adv) return { data: null, error: { code: "22023", message: "Este telefone não existe." } };
      const funis = TABELAS.zorvin_funis || (TABELAS.zorvin_funis = []);
      let f = funis.find((x) => String(x.advogado_id) === tel);
      const agora = new Date().toISOString();
      const etapasDo = (filtro) => (TABELAS.zorvin_etapas || []).filter(filtro);
      const cartoes = TABELAS.zorvin_cartoes || (TABELAS.zorvin_cartoes = []);
      const novoCartao = (contatoId, dep, telId, etapaId) => {
        const c = { id: `zorvin_cartoes-f${cartoes.length + 1}`, contato_id: contatoId, departamento_id: dep,
                    advogado_id: telId, etapa_id: etapaId, criado_em: agora, movido_em: agora, movido_por: eu.id };
        cartoes.push(c);
        (TABELAS.zorvin_movimentos || (TABELAS.zorvin_movimentos = [])).push({
          id: `zorvin_movimentos-${TABELAS.zorvin_movimentos.length + 1}`, contato_id: contatoId,
          departamento_id: dep, advogado_id: telId, de_etapa: null, para_etapa: etapaId, quem: eu.id, quando: agora });
      };
      const mesmoNome = (lista, nome) => lista.find((e) => e.ativo !== false
        && String(e.nome).trim().toLowerCase() === String(nome || "").trim().toLowerCase());
      if (ligar) {
        let nEtapas = 0, nCartoes = 0;
        if (!f) {
          if (adv.departamento_id == null) {
            return { data: null, error: { code: "22023", message: "Este telefone não tem departamento — ponha-o num departamento antes." } };
          }
          f = { id: `zorvin_funis-${funis.length + 1}`, departamento_id: adv.departamento_id, advogado_id: adv.id,
                ativo: true, criado_em: agora, criado_por: eu.id, mudado_em: agora, mudado_por: eu.id };
          funis.push(f);
        } else if (!f.ativo) {
          Object.assign(f, { ativo: true, mudado_em: agora, mudado_por: eu.id });
        }
        const dep = f.departamento_id;
        if (!etapasDo((e) => String(e.advogado_id) === tel).length) {
          let base = etapasDo((e) => String(e.departamento_id) === String(dep) && !e.advogado_id && e.ativo !== false);
          if (!base.length) {
            base = [["Novo contato", "#53bdeb"], ["Em atendimento", "#00a884"], ["Aguardando cliente", "#ffb02e"],
                    ["Proposta/acordo enviado", "#a78bfa"], ["Acordo fechado", "#25d366"], ["Em execução", "#0ea5e9"],
                    ["Encerrado", "#8696a0"]].map(([nome, cor], i) => ({ nome, cor, ordem: (i + 1) * 10 }));
          }
          for (const e of base) {
            TABELAS.zorvin_etapas.push({ id: `et-${dep}-t${tel.slice(-4)}-${TABELAS.zorvin_etapas.length + 1}`,
              departamento_id: dep, advogado_id: adv.id, nome: e.nome, cor: e.cor, ordem: e.ordem, ativo: true, criado_em: agora });
            nEtapas++;
          }
        }
        const dele = etapasDo((e) => String(e.advogado_id) === tel && e.ativo !== false).sort((a, b) => a.ordem - b.ordem);
        if (dele.length) {
          const etapaPorId = new Map((TABELAS.zorvin_etapas || []).map((e) => [String(e.id), e]));
          const jaTem = new Set(cartoes.filter((c) => String(c.advogado_id) === tel).map((c) => String(c.contato_id)));
          const doDep = cartoes.filter((c) => String(c.departamento_id) === String(dep) && !c.advogado_id);
          for (const k of doDep) {
            if (jaTem.has(String(k.contato_id))) continue;
            const fala = (TABELAS.conversas || []).some((c) => String(c.contato_id) === String(k.contato_id) && String(c.advogado_id) === tel);
            if (!fala) continue;
            const alvo = mesmoNome(dele, (etapaPorId.get(String(k.etapa_id)) || {}).nome) || dele[0];
            novoCartao(k.contato_id, dep, adv.id, alvo.id);
            jaTem.add(String(k.contato_id));
            nCartoes++;
          }
        }
        return { data: { funil: f.id, ativo: true, etapas: nEtapas, cartoes: nCartoes }, error: null };
      }
      if (!f || !f.ativo) return { data: { funil: f ? f.id : null, ativo: false, etapas: 0, cartoes: 0 }, error: null };
      Object.assign(f, { ativo: false, mudado_em: agora, mudado_por: eu.id });
      const dep = f.departamento_id;
      const doDep = etapasDo((e) => String(e.departamento_id) === String(dep) && !e.advogado_id && e.ativo !== false)
        .sort((a, b) => a.ordem - b.ordem);
      let nCartoes = 0;
      if (doDep.length) {
        const etapaPorId = new Map((TABELAS.zorvin_etapas || []).map((e) => [String(e.id), e]));
        const jaTem = new Set(cartoes.filter((c) => String(c.departamento_id) === String(dep) && !c.advogado_id)
          .map((c) => String(c.contato_id)));
        for (const k of cartoes.filter((c) => String(c.advogado_id) === tel)) {
          if (jaTem.has(String(k.contato_id))) continue;
          const alvo = mesmoNome(doDep, (etapaPorId.get(String(k.etapa_id)) || {}).nome) || doDep[0];
          novoCartao(k.contato_id, dep, null, alvo.id);
          jaTem.add(String(k.contato_id));
          nCartoes++;
        }
      }
      return { data: { funil: f.id, ativo: false, etapas: 0, cartoes: nCartoes }, error: null };
    }

    // O RELATÓRIO DO FUNIL (script 019). A conta de verdade foi provada num
    // Postgres no repo da ponte; aqui ela é refeita sobre os cartões e os
    // MOVIMENTOS da bancada — que o arraste da tela escreve, como o gatilho
    // do 017 —, para a prova cobrar o caminho inteiro: mover na tela e ver o
    // número mudar no relatório.
    if (nome === "zorvin_relatorio_funil") {
      if (globalThis.__SEM_RELATORIO_FUNIL) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_relatorio_funil" } };
      }
      if (globalThis.__RELATORIO_FUNIL_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      await espera(40);
      if (globalThis.__SEM_FUNIL) return { data: { falta: "017" }, error: null };
      const desde = new Date((args && args.p_desde) || Date.now() - 30 * 86400000).getTime();
      const ate = new Date((args && args.p_ate) || Date.now()).getTime();
      const dep = args && args.p_departamento != null ? String(args.p_departamento) : null;
      const tel = (args && args.p_telefone) || null;
      const advs = TABELAS.advogados || ADVOGADOS;
      const depDoTel = tel ? String((advs.find((a) => String(a.id) === String(tel)) || {}).departamento_id) : null;
      const etapas = TABELAS.zorvin_etapas || [];
      const conversas = TABELAS.conversas || [];
      const depDaConversa = (c) => String((advs.find((a) => String(a.id) === String(c.advogado_id)) || {}).departamento_id);
      const doTelefone = (contato) => !tel || conversas.some((c) => String(c.contato_id) === String(contato)
                                                               && String(c.advogado_id) === String(tel));
      // UM BLOCO POR FUNIL (043): o de cada departamento, com os telefones
      // que não têm funil próprio, e o de cada telefone que tem o seu.
      const proprios = new Set((TABELAS.zorvin_funis || []).filter((f) => f.ativo && f.advogado_id).map((f) => String(f.advogado_id)));
      const telTemFunil = tel && proprios.has(String(tel));
      const deps = [];
      for (const d of DEPARTAMENTOS) {
        if (etapas.some((e) => String(e.departamento_id) === String(d.id) && !e.advogado_id)
            && (!dep || String(d.id) === dep) && (!tel || (!telTemFunil && String(d.id) === depDoTel))
            && conversas.some((c) => depDaConversa(c) === String(d.id) && !proprios.has(String(c.advogado_id)))) {
          deps.push({ id: d.id, nome: d.nome, telefone_id: null, telefone: null });
        }
        for (const f of (TABELAS.zorvin_funis || []).filter((x) => x.ativo && x.advogado_id && String(x.departamento_id) === String(d.id))) {
          const a = advs.find((x) => String(x.id) === String(f.advogado_id));
          if (!a || !etapas.some((e) => String(e.advogado_id) === String(f.advogado_id))) continue;
          if (dep && String(d.id) !== dep) continue;
          if (tel && String(tel) !== String(f.advogado_id)) continue;
          if (!conversas.some((c) => String(c.advogado_id) === String(f.advogado_id))) continue;
          deps.push({ id: d.id, nome: d.nome, telefone_id: f.advogado_id, telefone: a.nome });
        }
      }
      const doFunil = (linha, d) => String(linha.departamento_id) === String(d.id)
        && String(linha.advogado_id || "") === String(d.telefone_id || "");
      const agora = Date.now();
      const mediana = (xs) => {
        if (!xs.length) return null;
        const o = xs.slice().sort((a, b) => a - b), m = Math.floor(o.length / 2);
        return Math.round(o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2);
      };
      const todosMov = TABELAS.zorvin_movimentos || [];
      // O cartão guardado do departamento (o de quem só fala com telefones de
      // funil próprio) não conta: a regra de leitura do banco o esconde.
      const visiveis = semOGuardadoDoDepartamento((TABELAS.zorvin_cartoes || []).slice());
      const saida = deps.map((d) => {
        const k = visiveis.filter((c) => doFunil(c, d) && doTelefone(c.contato_id));
        const movs = todosMov.filter((m) => doFunil(m, d) && doTelefone(m.contato_id)
          && new Date(m.quando).getTime() >= desde && new Date(m.quando).getTime() < ate);
        const passagens = movs.filter((m) => m.de_etapa).map((s) => {
          const chegada = todosMov.filter((c) => c.contato_id === s.contato_id && String(c.departamento_id) === String(s.departamento_id)
            && c.para_etapa === s.de_etapa && new Date(c.quando) <= new Date(s.quando))
            .map((c) => new Date(c.quando).getTime()).sort((a, b) => b - a)[0];
          return { etapa: s.de_etapa, s: chegada == null ? null : (new Date(s.quando).getTime() - chegada) / 1000 };
        }).filter((p) => p.s != null);
        const linhas = etapas.filter((e) => doFunil(e, d))
          .sort((a, b) => a.ordem - b.ordem || String(a.nome).localeCompare(String(b.nome)))
          .map((e) => {
            const aqui = k.filter((c) => c.etapa_id === e.id);
            const tempos = passagens.filter((p) => p.etapa === e.id).map((p) => p.s);
            const movidos = aqui.map((c) => new Date(c.movido_em || c.criado_em).getTime());
            return {
              id: e.id, nome: e.nome, cor: e.cor, ordem: e.ordem, ativo: e.ativo !== false,
              agora: aqui.length,
              agora_mediana_s: mediana(movidos.map((t) => (agora - t) / 1000)),
              mais_antigo: movidos.length ? new Date(Math.min(...movidos)).toISOString() : null,
              entraram: movs.filter((m) => m.para_etapa === e.id).length,
              sairam: movs.filter((m) => m.de_etapa === e.id).length,
              tempo_mediana_s: mediana(tempos),
              tempo_media_s: tempos.length ? Math.round(tempos.reduce((a, b) => a + b, 0) / tempos.length) : null,
              tempo_quantos: tempos.length,
            };
          })
          .filter((e) => e.ativo || e.agora > 0 || e.entraram > 0 || e.sairam > 0);
        return { id: d.id, nome: d.nome, telefone_id: d.telefone_id, telefone: d.telefone, agora: k.length,
                 entraram_no_funil: movs.filter((m) => !m.de_etapa).length,
                 sairam_do_funil: movs.filter((m) => !m.para_etapa).length,
                 movimentos: movs.length, etapas: linhas };
      });
      return { data: { desde: new Date(desde).toISOString(), ate: new Date(ate).toISOString(),
                       agora: new Date().toISOString(), departamentos: saida }, error: null };
    }

    // A CONTABILIZAÇÃO POR PROTOCOLO (script 029) — as regras da função do
    // banco, que tem as suas conferências num Postgres de verdade (seção 68 da
    // prova da ponte): só entra no total o protocolo em que a equipe começou;
    // o período é o da abertura; quem não administra recebe os de que
    // participou, e os tempos são de quem fez.
    if (nome === "zorvin_relatorio_atendimentos") {
      if (globalThis.__SEM_CONTABILIZACAO) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_relatorio_atendimentos" } };
      }
      if (globalThis.__CONTABILIZACAO_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      await espera(40);
      if (globalThis.__SEM_SITUACAO) return { data: { falta: "028" }, error: null };
      const eu = TABELAS.usuarios[0] || {};
      const soMeu = !eu.admin || Boolean(args && args.p_quem);
      const quem = String((eu.admin ? args && args.p_quem : eu.id) || "");
      let t1 = args && args.p_ate ? new Date(args.p_ate).getTime() : Date.now();
      let t0 = args && args.p_desde ? new Date(args.p_desde).getTime() : -Infinity;
      if (t0 > t1) [t0, t1] = [t1, t0];
      const tAntes = Number.isFinite(t0) ? t0 - (t1 - t0) : t0;
      const tel = (args && args.p_telefone) || null, dep = (args && args.p_departamento) || null;
      const conv = new Map((TABELAS.conversas || []).map((c) => [String(c.id), c]));
      const adv = new Map(ADVOGADOS.map((a) => [String(a.id), a]));
      const nomeDe = new Map([...(TABELAS.usuarios || []), ...(TABELAS.equipe || [])].map((u) => [String(u.id), u.nome]));
      const ms = (x) => new Date(x).getTime();
      const seg = (de, ate) => Math.max(0, (ms(ate) - ms(de)) / 1000);
      const base = (TABELAS.zorvin_atendimentos || []).map((a) => {
        const c = conv.get(String(a.conversa_id));
        const q = ms(a.aberto_em);
        if (!c || q < tAntes || q > t1) return null;
        if (tel && String(c.advogado_id) !== String(tel)) return null;
        if (dep && String((adv.get(String(c.advogado_id)) || {}).departamento_id) !== String(dep)) return null;
        // QUEM DEU A PRIMEIRA RESPOSTA: a mensagem da equipe na hora anotada.
        const m = a.primeira_resposta_em ? (TABELAS.mensagens || [])
          .filter((x) => String(x.conversa_id) === String(a.conversa_id) && x.origem === "advogado"
                         && ms(x.criado_em) === ms(a.primeira_resposta_em))
          .sort((x, y) => String(x.id).localeCompare(String(y.id)))[0] : null;
        return { ...a, advogado_id: c.advogado_id, contato_id: c.contato_id, contato: c.contato,
                 iniciado: Boolean(a.primeira_resposta_em || a.finalizado_em || a.origem !== "cliente"),
                 noPeriodo: q >= t0,
                 porId: m && m.enviado_por_id ? String(m.enviado_por_id) : null,
                 rotulo: m && m.enviado_por ? String(m.enviado_por).trim() || null : null };
      }).filter(Boolean);
      // O PRAZO EM HORÁRIO DE EXPEDIENTE (script 052 da ponte, 05/11). A conta
      // de verdade (os minutos de expediente pela semana do departamento, os
      // feriados) está provada num Postgres, na seção 104 da prova da ponte.
      // Aqui ela é a de um departamento SEM semana escrita, que o 052 conta no
      // relógio inteiro: o que a tela tem de provar é o que ela faz com a
      // resposta. O prazo de cada departamento é o da aba "Aviso de espera"
      // (30 sem linha), como lá. `__SEM_052` é o banco de antes: a resposta do
      // 029, sem nenhuma chave nova.
      const com052 = !globalThis.__SEM_052;
      const agoraMs = Date.now();
      const prazoDoDep = new Map((TABELAS.zorvin_aviso_de_espera || []).map((x) => [String(x.departamento_id), Number(x.minutos)]));
      for (const g of base) {
        g.departamento_id = (adv.get(String(g.advogado_id)) || {}).departamento_id ?? null;
        if (g.origem !== "cliente") { g.limite = null; g.minAcao = null; g.minResposta = null; g.prazo = null; continue; }
        g.limite = prazoDoDep.get(String(g.departamento_id)) ?? 30;
        const acoes = [g.primeira_resposta_em, g.finalizado_em].filter(Boolean).map(ms);
        const fim = acoes.length ? Math.min(...acoes) : agoraMs;
        g.minAcao = Math.floor(Math.max(0, fim - ms(g.aberto_em)) / 60000);
        g.minResposta = g.primeira_resposta_em ? Math.floor(Math.max(0, ms(g.primeira_resposta_em) - ms(g.aberto_em)) / 60000) : null;
        // A RÉGUA DO AVISO (041): no minuto em que chega ao prazo, já é fora dele.
        g.prazo = acoes.length ? (g.minAcao < g.limite ? "no_prazo" : "atrasado")
                : g.minAcao >= g.limite ? "sem_acao" : "aguardando";
      }
      const contarPrazo = (lista) => ({
        no_prazo: lista.filter((g) => g.prazo === "no_prazo").length,
        atrasados: lista.filter((g) => g.prazo === "atrasado").length,
        sem_acao: lista.filter((g) => g.prazo === "sem_acao").length,
        aguardando: lista.filter((g) => g.prazo === "aguardando").length,
      });
      const participou = (g) => !soMeu || (Boolean(quem) && (g.porId === quem || String(g.finalizado_por) === quem
                                                             || String(g.aberto_por) === quem));
      const meus = base.filter(participou);
      const agora = meus.filter((g) => g.noPeriodo);
      const tempo = (v) => ({ mediana: mediana(v), media: media(v), quantos: v.length });
      const pessoas = new Map();
      const linha = (k, id, tipo, rotulo) => {
        if (!pessoas.has(k)) pessoas.set(k, { id, tipo, rotulo, p: [], pe: [], f: [] });
        return pessoas.get(k);
      };
      for (const g of base.filter((x) => x.noPeriodo)) {
        if (g.origem === "cliente" && g.primeira_resposta_em) {
          const s = seg(g.aberto_em, g.primeira_resposta_em);
          const l = g.porId ? linha(g.porId, g.porId, "pessoa", null)
            : g.rotulo === "WhatsApp" ? linha("celular", null, "celular", "Pelo celular")
            : g.rotulo ? linha(`rotulo:${g.rotulo.toLowerCase()}`, null, "rotulo", g.rotulo)
            : linha("desconhecido", null, "desconhecido", null);
          l.p.push(s);
          l.pe.push(g.minResposta * 60);
        }
        if (g.finalizado_em) {
          const id = g.finalizado_por ? String(g.finalizado_por) : null;
          linha(id || "desconhecido", id, id ? "pessoa" : "desconhecido", null).f.push(seg(g.aberto_em, g.finalizado_em));
        }
      }
      const porPessoa = [...pessoas.values()]
        .map((x) => ({ id: x.id, tipo: x.tipo, nome: (x.id && nomeDe.get(x.id)) || x.rotulo || "(sem nome)",
                       primeiras: x.p.length, primeira_mediana: mediana(x.p),
                       ...(com052 ? { primeira_mediana_expediente: mediana(x.pe) } : {}),
                       finalizou: x.f.length, finalizar_mediana: mediana(x.f) }))
        .sort((a, b) => (b.primeiras + b.finalizou) - (a.primeiras + a.finalizou) || a.nome.localeCompare(b.nome));
      const dias = new Map();
      for (const g of agora) {
        const k = iso(soDia(g.aberto_em));
        const d = dias.get(k) || { quando: k, atendimentos: 0, sem_resposta: 0,
                                   ...(com052 ? { finalizados: 0, no_prazo: soMeu ? null : 0, prazo_julgados: soMeu ? null : 0 } : {}) };
        if (g.iniciado) d.atendimentos += 1; else d.sem_resposta += 1;
        if (com052) {
          if (g.finalizado_em) d.finalizados += 1;
          if (!soMeu && g.prazo === "no_prazo") d.no_prazo += 1;
          if (!soMeu && ["no_prazo", "atrasado", "sem_acao"].includes(g.prazo)) d.prazo_julgados += 1;
        }
        dias.set(k, d);
      }
      // POR DEPARTAMENTO (052): os mesmos números, departamento a departamento.
      const porDep = new Map();
      for (const g of agora) {
        const k = String(g.departamento_id ?? "");
        if (!porDep.has(k)) porDep.set(k, []);
        porDep.get(k).push(g);
      }
      const porDepartamento = [...porDep.entries()].map(([k, lista]) => {
        const d = DEPARTAMENTOS.find((x) => String(x.id) === k);
        const julgaveis = lista.filter((g) => g.prazo != null);
        return {
          id: d ? d.id : null, nome: d ? d.nome : "(sem departamento)",
          atendimentos: lista.filter((g) => g.iniciado).length,
          em_atendimento: lista.filter((g) => g.iniciado && !g.finalizado_em).length,
          finalizados: lista.filter((g) => g.finalizado_em).length,
          sem_resposta: soMeu ? null : lista.filter((g) => !g.iniciado).length,
          primeira_mediana_expediente: mediana(lista.filter((g) => g.origem === "cliente" && g.primeira_resposta_em
                                                                  && (!soMeu || g.porId === quem)).map((g) => g.minResposta * 60)),
          prazo: soMeu ? null : { ...contarPrazo(lista), limite: julgaveis.length ? Math.max(...julgaveis.map((g) => g.limite)) : null },
        };
      }).sort((a, b) => b.atendimentos - a.atendimentos || String(a.nome).localeCompare(String(b.nome)));
      const registros = agora.slice().sort((a, b) => ms(b.aberto_em) - ms(a.aberto_em) || String(b.protocolo).localeCompare(String(a.protocolo)))
        .slice(0, Math.min(Math.max(Number((args && args.p_limite) || 500), 1), 2000))
        .map((g) => {
          const ct = (TABELAS.contatos || []).find((x) => String(x.id) === String(g.contato_id)) || g.contato || {};
          return {
            protocolo: g.protocolo, conversa_id: g.conversa_id, advogado_id: g.advogado_id,
            contato: { nome: ct.nome, numero: ct.numero, nome_zorvin: ct.nome_zorvin || null, vantoro_nome: ct.vantoro_nome || null },
            origem: g.origem, aberto_em: g.aberto_em,
            aberto_por: g.aberto_por || null, aberto_por_nome: g.aberto_por ? nomeDe.get(String(g.aberto_por)) || null : null,
            primeira_resposta_em: g.primeira_resposta_em || null, respondeu_por: g.porId,
            respondeu_nome: !g.primeira_resposta_em ? null
              : g.porId ? nomeDe.get(g.porId) || "(sem nome)" : g.rotulo === "WhatsApp" ? "Pelo celular" : g.rotulo,
            pelo_celular: !g.porId && g.rotulo === "WhatsApp",
            finalizado_em: g.finalizado_em || null, finalizado_por: g.finalizado_por || null,
            finalizado_nome: g.finalizado_por ? nomeDe.get(String(g.finalizado_por)) || null : null,
            estado: g.finalizado_em ? "finalizado" : g.iniciado ? "em_atendimento" : "sem_resposta",
            ...(com052 ? { prazo: g.prazo, minutos_ate_acao: g.minAcao, limite: g.limite } : {}),
          };
        });
      const comPrazo = agora.filter((g) => g.prazo != null);
      const doCliente = agora.filter((g) => g.origem === "cliente" && g.primeira_resposta_em && (!soMeu || g.porId === quem));
      return { data: {
        so_meu: soMeu,
        desde: Number.isFinite(t0) ? new Date(t0).toISOString() : null, ate: new Date(t1).toISOString(),
        total: {
          atendimentos: agora.filter((g) => g.iniciado).length,
          em_atendimento: agora.filter((g) => g.iniciado && !g.finalizado_em).length,
          finalizados: agora.filter((g) => g.finalizado_em).length,
          sem_resposta: soMeu ? null : agora.filter((g) => !g.iniciado).length,
          ...(com052 ? { do_cliente: soMeu ? null : agora.filter((g) => g.origem === "cliente").length } : {}),
        },
        // O PRAZO É DA EQUIPE: com uma pessoa, nulo (o cabeçalho do 052).
        ...(com052 ? { prazo: soMeu ? null : {
          ...contarPrazo(agora),
          limite_min: comPrazo.length ? Math.min(...comPrazo.map((g) => g.limite)) : null,
          limite_max: comPrazo.length ? Math.max(...comPrazo.map((g) => g.limite)) : null,
        } } : {}),
        tempos: {
          primeira_resposta: {
            ...tempo(doCliente.map((g) => seg(g.aberto_em, g.primeira_resposta_em))),
            ...(com052 ? { mediana_expediente: mediana(doCliente.map((g) => g.minResposta * 60)),
                           media_expediente: media(doCliente.map((g) => g.minResposta * 60)) } : {}),
          },
          finalizar: tempo(agora.filter((g) => g.finalizado_em && (!soMeu || String(g.finalizado_por) === quem))
                                .map((g) => seg(g.aberto_em, g.finalizado_em))),
        },
        antes: { existe: Number.isFinite(t0), atendimentos: meus.filter((g) => !g.noPeriodo && g.iniciado).length,
                 ...(com052 ? { prazo: soMeu || !Number.isFinite(t0) ? null : contarPrazo(meus.filter((g) => !g.noPeriodo)) } : {}) },
        ...(com052 ? { por_departamento: porDepartamento } : {}),
        por_pessoa: porPessoa,
        por_dia: [...dias.values()].sort((a, b) => a.quando.localeCompare(b.quando)),
        total_registros: agora.length, registros,
      }, error: null };
    }

    // AS LIGAÇÕES (script 087 da ponte, 07/12), pela régua da função do
    // banco: as do período, de quem administra todas e de quem atende só as
    // suas; o telefone e o departamento recortam. `__SEM_LIGACOES` é o banco
    // sem o 087; `__LIGACOES_FALHA`, a função que tropeça. Cada pergunta fica
    // em `__LIGACOES_PEDIDAS`.
    if (nome === "zorvin_relatorio_ligacoes") {
      (globalThis.__LIGACOES_PEDIDAS = globalThis.__LIGACOES_PEDIDAS || []).push({ ...(args || {}) });
      if (globalThis.__SEM_LIGACOES) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_relatorio_ligacoes" } };
      }
      if (globalThis.__LIGACOES_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      await espera(30);
      const eu = TABELAS.usuarios[0] || {};
      const soMeu = !eu.admin;
      const quem = soMeu ? eu.id || null : (args && args.p_quem) || null;
      const fuso = (args && args.p_fuso) || "America/Sao_Paulo";
      const diaDe = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
      const t1 = args && args.p_ate ? new Date(args.p_ate).getTime() : Date.now();
      const t0 = args && args.p_desde ? new Date(args.p_desde).getTime() : t1 - 30 * 86400e3;
      const tel = (args && args.p_telefone) || null, dep = (args && args.p_departamento) || null;
      const adv = new Map(ADVOGADOS.map((a) => [String(a.id), a]));
      const nomeDe = new Map([...(TABELAS.usuarios || []), ...(TABELAS.equipe || [])].map((u) => [String(u.id), u.nome]));
      const ok = (l, a, b) => {
        const q = new Date(l.iniciada_em).getTime();
        if (q < a || q >= b) return false;
        if (quem && String(l.quem) !== String(quem)) return false;
        if (tel && String(l.advogado_id) !== String(tel)) return false;
        if (dep && String((adv.get(String(l.advogado_id)) || {}).departamento_id) !== String(dep)) return false;
        return true;
      };
      const mediana = (v) => { if (!v.length) return null; const o = [...v].sort((x, y) => x - y); const m = Math.floor(o.length / 2); return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
      const somar = (l) => {
        const at = l.filter((x) => x.desfecho === "atendida");
        const seg = at.map((x) => Number(x.duracao_s) || 0);
        return { feitas: l.filter((x) => x.direcao !== "entrada").length, recebidas: l.filter((x) => x.direcao === "entrada").length,
                 atendidas: at.length, nao_atendidas: l.filter((x) => ["nao_atendida", "ocupado", "recusada"].includes(x.desfecho)).length,
                 segundos: seg.reduce((a, b) => a + b, 0), media_s: seg.length ? seg.reduce((a, b) => a + b, 0) / seg.length : null,
                 mediana_s: mediana(seg) };
      };
      const todas = TABELAS.zorvin_ligacoes || [];
      const agora = todas.filter((l) => ok(l, t0, t1));
      const antes = todas.filter((l) => ok(l, t0 - (t1 - t0), t0));
      const dias = new Map();
      for (const l of agora) {
        const d = diaDe(new Date(l.iniciada_em).getTime());
        const x = dias.get(d) || { dia: d, ligacoes: 0, atendidas: 0, nao_atendidas: 0, segundos: 0 };
        x.ligacoes += 1;
        if (l.desfecho === "atendida") { x.atendidas += 1; x.segundos += Number(l.duracao_s) || 0; }
        else if (["nao_atendida", "ocupado", "recusada"].includes(l.desfecho)) x.nao_atendidas += 1;
        dias.set(d, x);
      }
      const porPessoa = [...new Set(agora.map((l) => String(l.quem)))].map((id) => {
        const l = agora.filter((x) => String(x.quem) === id);
        return { id, nome: nomeDe.get(id) || "(sem nome)", ligacoes: l.length, ...somar(l) };
      }).sort((a, b) => b.ligacoes - a.ligacoes || String(a.nome).localeCompare(String(b.nome)));
      return { data: { so_meu: soMeu, desde: new Date(t0).toISOString(), ate: new Date(t1).toISOString(),
                       total: somar(agora), antes: somar(antes),
                       por_dia: [...dias.values()].sort((a, b) => a.dia.localeCompare(b.dia)), por_pessoa: porPessoa }, error: null };
    }

    // A JORNADA DA EQUIPE (script 085 da ponte, 07/12): o que cada pessoa
    // fez a cada meia hora, pela régua da função do banco (as mensagens que
    // ela mandou, sem as automáticas, e os cliques de Finalizar; a conversa
    // arquivada não conta). `__SEM_JORNADA` é o banco sem o 085;
    // `__JORNADA_FALHA`, a função que tropeça. Cada pergunta fica em
    // `__JORNADAS_PEDIDAS`, com os argumentos.
    if (nome === "zorvin_relatorio_jornada") {
      (globalThis.__JORNADAS_PEDIDAS = globalThis.__JORNADAS_PEDIDAS || []).push({ ...(args || {}), em: Date.now() });
      if (globalThis.__SEM_JORNADA) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_relatorio_jornada" } };
      }
      if (globalThis.__JORNADA_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      await espera(40);
      const eu = TABELAS.usuarios[0] || {};
      const soMeu = !eu.admin;
      const quem = soMeu ? eu.id || null : (args && args.p_quem) || null;
      const fuso = (args && args.p_fuso) || "America/Sao_Paulo";
      const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit",
                                                     hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
      const local = (ms) => {
        const o = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
        return { dia: `${o.year}-${o.month}-${o.day}`, min: Number(o.hour) * 60 + Number(o.minute) };
      };
      const t1 = args && args.p_ate ? new Date(args.p_ate).getTime() : Date.now();
      const t0 = args && args.p_desde ? new Date(args.p_desde).getTime() : t1 - 86400e3;
      // O PERÍODO DA COMPARAÇÃO (o 086): o dia 1º → os mesmos meses antes;
      // menos de 7 dias → os mesmos dias da semana anterior; senão, os
      // mesmos tantos dias logo antes.
      const tMedia = t0 - 800 * 86400e3;
      const dU = (iso) => new Date(`${iso}T00:00:00Z`);
      const iso = (d) => d.toISOString().slice(0, 10);
      const maisDias = (x, n) => { const d = dU(x); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
      const fimDoMes = (a, m) => iso(new Date(Date.UTC(a, m + 1, 0)));
      const menosMeses = (x, n) => {
        const [a, m, d] = x.split("-").map(Number);
        const alvo = new Date(Date.UTC(a, m - 1 - n, 1));
        const ultimo = Number(fimDoMes(alvo.getUTCFullYear(), alvo.getUTCMonth()).slice(8));
        return iso(new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth(), Math.min(d, ultimo))));
      };
      const d0 = local(t0).dia;
      let d1 = local(Math.max(t0, t1 - 1)).dia;
      let md0, md1;
      if (d0.slice(8) === "01") {
        const [a0, m0] = d0.split("-").map(Number), [a1, m1] = d1.split("-").map(Number);
        const n = (a1 * 12 + m1) - (a0 * 12 + m0) + 1;
        md0 = menosMeses(d0, n);
        md1 = d1 === fimDoMes(a1, m1 - 1) ? fimDoMes(new Date(Date.UTC(a1, m1 - 1 - n, 1)).getUTCFullYear(), new Date(Date.UTC(a1, m1 - 1 - n, 1)).getUTCMonth())
                                          : menosMeses(d1, n);
      } else {
        const len = Math.round((dU(d1) - dU(d0)) / 86400e3) + 1;
        if (len < 7) { md0 = maisDias(d0, -7); md1 = maisDias(d1, -7); }
        else { md0 = maisDias(d0, -len); md1 = maisDias(d0, -1); }
      }
      const tel = (args && args.p_telefone) || null, dep = (args && args.p_departamento) || null;
      const conv = new Map((TABELAS.conversas || []).map((c) => [String(c.id), c]));
      const adv = new Map(ADVOGADOS.map((a) => [String(a.id), a]));
      const nomeDe = new Map((TABELAS.equipe || []).map((u) => [String(u.id), u.nome]));
      const vale = (convId, q, pessoa) => {
        const c = conv.get(String(convId));
        if (!c || c.arquivada || q < tMedia || q > t1) return false;
        if (tel && String(c.advogado_id) !== String(tel)) return false;
        if (dep && String((adv.get(String(c.advogado_id)) || {}).departamento_id) !== String(dep)) return false;
        return !quem || String(pessoa) === String(quem);
      };
      const ev = [];
      for (const m of TABELAS.mensagens || []) {
        const q = new Date(m.criado_em).getTime();
        if (m.origem === "advogado" && m.enviado_por_id && !m.automatica && vale(m.conversa_id, q, m.enviado_por_id)) {
          ev.push({ quem: String(m.enviado_por_id), t: q, c: String(m.conversa_id), k: "m" });
        }
      }
      const vistos = new Set();
      for (const x of TABELAS.zorvin_tratamentos || []) {
        const q = new Date(x.quando || 0).getTime();
        const chave = `${x.quem}|${x.quando}|${x.conversa_id}`;
        if (x.desfeito_em || !x.quem || vistos.has(chave) || !vale(x.conversa_id, q, x.quem)) continue;
        vistos.add(chave);
        ev.push({ quem: String(x.quem), t: q, c: String(x.conversa_id), k: "f" });
      }
      ev.sort((a, b) => a.t - b.t);
      for (const e of ev) Object.assign(e, local(e.t), { agora: e.t >= t0 });
      for (let i = ev.length - 1; i >= 0; i -= 1) {
        if (!ev[i].agora && !(ev[i].dia >= md0 && ev[i].dia <= md1)) ev.splice(i, 1);
      }
      const media = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
      const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      const diasDe = (lista) => {
        const porDia = new Map();
        for (const e of lista) { if (!porDia.has(e.dia)) porDia.set(e.dia, []); porDia.get(e.dia).push(e); }
        return [...porDia.entries()].sort().map(([dia, l]) => {
          let ativo = 0, pausa = 0;
          for (let i = 1; i < l.length; i += 1) {
            const g = (l[i].t - l[i - 1].t) / 60000;
            if (g <= 30) ativo += g;
            pausa = Math.max(pausa, g);
          }
          return { dia, conv: new Set(l.map((e) => e.c)).size, msgs: l.filter((e) => e.k === "m").length,
                   fin: l.filter((e) => e.k === "f").length, pl: l[0].min, ul: l[l.length - 1].min,
                   ativo: Math.round(ativo), pausa: Math.round(pausa) };
        });
      };
      const pessoas = [...new Set(ev.filter((e) => e.agora).map((e) => e.quem))].map((id) => {
        const meus = ev.filter((e) => e.quem === id && e.agora);
        const antes = ev.filter((e) => e.quem === id && !e.agora);
        const dd = diasDe(meus), da = diasDe(antes);
        const slots = {};
        const convNoSlot = {};
        for (const e of meus) {
          const s = Math.floor(e.min / 30);
          slots[s] = slots[s] || [0, 0, 0];
          if (e.k === "m") slots[s][0] += 1; else slots[s][2] += 1;
          (convNoSlot[s] = convNoSlot[s] || new Set()).add(`${e.dia}|${e.c}`);
        }
        for (const s of Object.keys(slots)) slots[s][1] = convNoSlot[s].size;
        let mediaObj = null;
        if (da.length) {
          const ms = {};
          for (const e of antes) if (e.k === "m") { const s = Math.floor(e.min / 30); ms[s] = (ms[s] || 0) + 1; }
          for (const s of Object.keys(ms)) ms[s] = Math.round((ms[s] / da.length) * 100) / 100;
          mediaObj = { dias: da.length, conv: Math.round(media(da.map((x) => x.conv)) * 10) / 10,
                       msgs: Math.round(media(da.map((x) => x.msgs)) * 10) / 10, fin: Math.round(media(da.map((x) => x.fin)) * 10) / 10,
                       ativo: Math.round(media(da.map((x) => x.ativo))), pausa: Math.round(media(da.map((x) => x.pausa))),
                       prim: Math.round(media(da.map((x) => x.pl))), ult: Math.round(media(da.map((x) => x.ul))), slots: ms };
        }
        return {
          id, nome: nomeDe.get(id) || "(sem nome)", dias: dd.length,
          conv: new Set(meus.map((e) => e.c)).size, msgs: meus.filter((e) => e.k === "m").length,
          fin: meus.filter((e) => e.k === "f").length,
          ativo: dd.reduce((a, x) => a + x.ativo, 0), pausa: Math.max(0, ...dd.map((x) => x.pausa)),
          prim: Math.round(media(dd.map((x) => x.pl))), ult: Math.round(media(dd.map((x) => x.ul))), slots,
          por_dia: dd.map((x) => ({ dia: x.dia, conv: x.conv, msgs: x.msgs, fin: x.fin, prim: hhmm(x.pl), ult: hhmm(x.ul),
                                    ativo: x.ativo, pausa: x.pausa })),
          media: mediaObj,
        };
      }).sort((a, b) => b.conv - a.conv || b.msgs - a.msgs || a.nome.localeCompare(b.nome));
      return { data: { so_meu: soMeu, desde: new Date(t0).toISOString(), ate: new Date(t1).toISOString(),
                        media_desde: md0, media_ate: md1, pessoas }, error: null };
    }

    // O "SUGERIR RESPOSTA" DO QUAZAR (script 060 da ponte, 18/11): as
    // pedidas (`zorvin_sugestoes`), as usadas e as escritas (`mensagens`),
    // pela régua da função do banco. `__SEM_SUGESTOES` é o banco sem o 060;
    // `__SUGESTOES_FALHA`, a função que tropeça.
    if (nome === "zorvin_relatorio_sugestoes") {
      if (globalThis.__SEM_SUGESTOES) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_relatorio_sugestoes" } };
      }
      if (globalThis.__SUGESTOES_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      await espera(40);
      const eu = TABELAS.usuarios[0] || {};
      const soMeu = !eu.admin;
      const quem = soMeu ? eu.id || null : (args && args.p_quem) || null;
      const t1 = args && args.p_ate ? new Date(args.p_ate).getTime() : Date.now();
      const t0 = args && args.p_desde ? new Date(args.p_desde).getTime() : t1 - 30 * 86400e3;
      const tAntes = t0 - (t1 - t0);
      const tel = (args && args.p_telefone) || null, dep = (args && args.p_departamento) || null;
      const conv = new Map((TABELAS.conversas || []).map((c) => [String(c.id), c]));
      const adv = new Map(ADVOGADOS.map((a) => [String(a.id), a]));
      const nomeDe = new Map((TABELAS.equipe || []).map((u) => [String(u.id), u.nome]));
      const vale = (convId, q, pessoa) => {
        const c = conv.get(String(convId));
        if (!c || c.arquivada || q < tAntes || q > t1) return false;
        if (tel && String(c.advogado_id) !== String(tel)) return false;
        if (dep && String((adv.get(String(c.advogado_id)) || {}).departamento_id) !== String(dep)) return false;
        return !quem || String(pessoa) === String(quem);
      };
      const msgs = (TABELAS.mensagens || []).filter((m) => m.origem === "advogado" && (m.tipo || "texto") === "texto"
        && m.enviado_por_id && !m.automatica && vale(m.conversa_id, new Date(m.criado_em).getTime(), m.enviado_por_id))
        .map((m) => ({ quem: String(m.enviado_por_id), q: new Date(m.criado_em).getTime(), marca: m.sugestao_quazar || null }));
      const peds = (TABELAS.zorvin_sugestoes || []).filter((x) => vale(x.conversa_id, new Date(x.quando).getTime(), x.quem))
        .map((x) => ({ quem: String(x.quem), q: new Date(x.quando).getTime(), tipo: x.tipo || "sugerir" }));
      const am = msgs.filter((x) => x.q >= t0), ap = peds.filter((x) => x.q >= t0);
      // DESDE O 063: `usadas` é só o "Sugerir resposta" ('igual' e
      // 'editada'); o "Melhorar o texto" vem à parte (`melhorias`, os
      // pedidos; `melhoradas`, as mensagens).
      const doSugerir = (x) => x.marca === "igual" || x.marca === "editada";
      const contas = (m, p) => ({
        pedidas: p.filter((x) => x.tipo === "sugerir").length, ajustes: p.filter((x) => x.tipo === "ajustar").length,
        melhorias: p.filter((x) => x.tipo === "melhorar").length,
        usadas: m.filter(doSugerir).length, iguais: m.filter((x) => x.marca === "igual").length,
        editadas: m.filter((x) => x.marca === "editada").length,
        melhoradas: m.filter((x) => x.marca === "melhorada").length, escritas: m.length });
      const pessoas = [...new Set([...am.filter((x) => x.marca).map((x) => x.quem), ...ap.map((x) => x.quem)])];
      const porPessoa = pessoas.map((id) => ({ id, nome: nomeDe.get(id) || "(sem nome)",
        ...contas(am.filter((x) => x.quem === id), ap.filter((x) => x.quem === id)) }))
        .sort((a, b) => (b.usadas + b.melhoradas) - (a.usadas + a.melhoradas) || a.nome.localeCompare(b.nome));
      return { data: {
        so_meu: soMeu, total: contas(am, ap),
        antes: args && args.p_desde ? { pedidas: peds.filter((x) => x.q < t0 && x.tipo === "sugerir").length,
                                        usadas: msgs.filter((x) => x.q < t0 && doSugerir(x)).length,
                                        melhorias: peds.filter((x) => x.q < t0 && x.tipo === "melhorar").length,
                                        melhoradas: msgs.filter((x) => x.q < t0 && x.marca === "melhorada").length } : null,
        por_pessoa: porPessoa, por_dia: [],
      }, error: null };
    }

    if (nome === "zorvin_relatorio_tratados") {
      if (globalThis.__SEM_RELATORIO) {
        return { data: null, error: { code: "PGRST202", message: "Could not find the function public.zorvin_relatorio_tratados" } };
      }
      if (globalThis.__RELATORIO_FALHA) {
        return { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
      }
      await espera(40);
      const eu = TABELAS.usuarios[0] || {};
      const quem = eu.admin ? (args && args.p_quem) || null : eu.id || null;
      const t0 = args && args.p_desde ? new Date(args.p_desde).getTime() : -Infinity;
      const t1 = args && args.p_ate ? new Date(args.p_ate).getTime() : Date.now();
      const tel = (args && args.p_telefone) || null, dep = (args && args.p_departamento) || null;
      const conv = new Map((TABELAS.conversas || []).map((c) => [String(c.id), c]));
      const adv = new Map(ADVOGADOS.map((a) => [String(a.id), a]));
      const assunto = new Map((TABELAS.zorvin_assuntos || []).map((a) => [String(a.id), a]));
      const nomeDe = new Map((TABELAS.equipe || []).map((u) => [String(u.id), u.nome]));
      const base = (TABELAS.zorvin_tratamentos || []).filter((x) => {
        const q = new Date(x.quando || 0).getTime();
        const c = conv.get(String(x.conversa_id));
        if (!c || q < t0 || q > t1) return false;
        if (tel && String(c.advogado_id) !== String(tel)) return false;
        if (dep && String((adv.get(String(c.advogado_id)) || {}).departamento_id) !== String(dep)) return false;
        return true;
      });
      const grupos = new Map();
      for (const x of base) {
        const k = `${x.conversa_id}|${x.quem}|${x.quando}`;
        const g = grupos.get(k) || { conversa_id: x.conversa_id, quem: x.quem, quando: x.quando,
                                     assuntos: [], observacoes: [], desfeito: false, esperava_desde: null };
        if (x.assunto_id != null) g.assuntos.push(String(x.assunto_id));   // o 101: sem assunto
        if (x.observacao) g.observacoes.push(x.observacao);
        if (x.desfeito_em) g.desfeito = true;
        if (x.esperava_desde && (!g.esperava_desde || x.esperava_desde < g.esperava_desde)) g.esperava_desde = x.esperava_desde;
        grupos.set(k, g);
      }
      const eventos = [...grupos.values()];
      const meus = eventos.filter((e) => !quem || String(e.quem) === String(quem));
      const valendo = meus.filter((e) => !e.desfeito);
      const esperas = valendo.filter((e) => e.esperava_desde)
        .map((e) => (new Date(e.quando) - new Date(e.esperava_desde)) / 86400e3);
      const conta = (lista, chave) => { const m = new Map(); for (const x of lista) { const k = chave(x); m.set(k, (m.get(k) || 0) + 1); } return m; };
      const linhasValendo = base.filter((x) => !x.desfeito_em && (!quem || String(x.quem) === String(quem)));
      const porAssunto = [...conta(linhasValendo.filter((x) => x.assunto_id != null), (x) => String(x.assunto_id)).entries()]
        .map(([id, vezes]) => ({ id, nome: (assunto.get(id) || {}).nome, ativo: (assunto.get(id) || {}).ativo !== false, vezes }))
        .sort((a, b) => b.vezes - a.vezes || String(a.nome).localeCompare(String(b.nome)));
      // SEM PESSOA, `id` nulo e "(sem nome)", como a função do banco devolve.
      const porPessoa = [...conta(eventos.filter((e) => !e.desfeito), (e) => (e.quem == null ? "" : String(e.quem))).entries()]
        .map(([id, n]) => ({ id: id || null, nome: (id && nomeDe.get(id)) || "(sem nome)", tratamentos: n }))
        .sort((a, b) => b.tratamentos - a.tratamentos || a.nome.localeCompare(b.nome));
      const porDia = [...conta(valendo, (e) => iso(soDia(e.quando))).entries()]
        .map(([quando, n]) => ({ quando, tratamentos: n })).sort((a, b) => a.quando.localeCompare(b.quando));
      const ordemDo = (id) => (assunto.get(id) || {}).ordem || 0;
      const registros = meus.slice().sort((a, b) => String(b.quando).localeCompare(String(a.quando)))
        .slice(0, (args && args.p_limite) || 500)
        .map((e) => {
          const c = conv.get(String(e.conversa_id)) || {};
          const ct = (TABELAS.contatos || []).find((x) => String(x.id) === String(c.contato_id)) || c.contato || {};
          return {
            quando: e.quando, quem: e.quem, quem_nome: nomeDe.get(String(e.quem)) || null,
            conversa_id: e.conversa_id, advogado_id: c.advogado_id,
            contato: { nome: ct.nome, numero: ct.numero, nome_zorvin: ct.nome_zorvin || null, vantoro_nome: ct.vantoro_nome || null },
            assuntos: [...new Set(e.assuntos)].sort((a, b) => ordemDo(a) - ordemDo(b)).map((id) => (assunto.get(id) || {}).nome),
            observacao: e.observacoes.length ? e.observacoes.join(" · ") : null,
            esperava_desde: e.esperava_desde, desfeito: e.desfeito,
          };
        });
      return { data: {
        so_meu: !!quem,
        total: {
          tratamentos: valendo.length,
          conversas: new Set(valendo.map((e) => String(e.conversa_id))).size,
          marcacoes: linhasValendo.length,
          desfeitos: meus.filter((e) => e.desfeito).length,
          espera_mediana_dias: mediana(esperas),
          com_espera: esperas.length,
        },
        por_assunto: porAssunto, por_pessoa: porPessoa, por_dia: porDia,
        total_registros: meus.length, registros,
      }, error: null };
    }

    // UM ERRO DE DENTRO DA FUNÇÃO (auditoria de 27/10): a função existe e
    // tropeça — uma coluna que falta lá dentro, uma permissão. É o caso que a
    // tela lia como "falta a função" quando a frase dizia "does not exist".
    if (nome === "painel_dashboard" && globalThis.__ERRO_NO_PAINEL) {
      return { data: null, error: globalThis.__ERRO_NO_PAINEL };
    }
    if (nome !== "painel_dashboard" || !globalThis.__TEM_FUNCAO_PAINEL) {
      return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${nome}` } };
    }
    // O RECORTE É DO BANCO, e não do navegador: quem não administra não
    // escolhe. A função de verdade faz o mesmo, com `zorvin_admin()`.
    const souAdmin = !!(TABELAS.usuarios[0] && TABELAS.usuarios[0].admin);
    const quem = souAdmin ? (args && args.p_quem) || null : (TABELAS.usuarios[0] || {}).id || null;
    return { data: agregar({
      desde: args && args.p_desde, ate: args && args.p_ate, quem,
      telefone: (args && args.p_telefone) || null,
      departamento: (args && args.p_departamento) || null,
    }), error: null };
    };
    return {
      abortSignal(s) { sinal = s || null; return this; },
      then(ok, erro) { return correr().then(ok, erro); },
      catch(f) { return correr().catch(f); },
      finally(f) { return correr().finally(f); },
    };
  },
  auth: {
    // O ARMÁRIO E A CHAVE, iguais aos da biblioteca de verdade.
    //
    // A entrada tem duas maneiras de abrir a sessão: trocar o bilhete de uso
    // único com o Auth do Supabase, e — quando o Auth está fora do ar —
    // guardar aqui uma sessão que a ponte já assinou. A segunda escreve
    // NESTE armário, com ESTA chave, e depois recarrega a página.
    //
    // Sem isto na bancada, esse caminho seria código que ninguém nunca viu
    // funcionar. E ele existe justamente para o dia em que o outro não
    // funciona: é o último lugar do sistema onde se pode aceitar "deve
    // funcionar".
    storageKey: "sb-bancada-auth-token",
    storage: (typeof localStorage !== "undefined") ? localStorage : {
      getItem: () => null, setItem: () => {}, removeItem: () => {},
    },

    // `__DESLOGADO` mostra a TELA DE ENTRADA. Sem ele a bancada já entra
    // logada, e a tela de entrada — que é a primeira que a equipe vê todo dia,
    // e a única que fala com a ponte antes de haver sessão — nunca era
    // exercitada por prova nenhuma.
    //
    // A SESSÃO GUARDADA VEM PRIMEIRO, como vem na de verdade: uma sessão
    // escrita no armário, com prazo em dia, é devolvida sem rede nenhuma.
    // É o que faz a recarga depois da entrada assinada terminar no painel, e
    // não de volta na tela de entrada.
    getSession: async () => {
      // O AUTH QUE NÃO RESPONDE. `__SESSAO_PENDURADA` faz esta promessa nunca
      // voltar — que foi exatamente o que aconteceu em produção: a tela do
      // escritório inteiro parada em "Carregando…", sem erro e sem saída.
      //
      // Uma promessa PENDURADA é o único jeito honesto de provar isto.
      // Devolver um erro provaria outra coisa: erro tem `catch`, e o defeito
      // era não haver caminho nenhum — nem de erro, nem de prazo.
      if (typeof globalThis !== "undefined" && globalThis.__SESSAO_PENDURADA) {
        await new Promise(() => {});
      }
      // A SESSÃO QUE ACABA SEM AVISO — os três jeitos da biblioteca de verdade
      // (22/10). Nenhum deles emite saída; é por isso que o `App` passou a
      // perguntar, e é isto que a prova `a-sessao-que-acaba` precisa imitar:
      //
      //   `__SESSAO_SUMIU`          — "sem sessão", sem erro (a sessão saiu
      //                                do armário por outro caminho);
      //   `__SESSAO_SEM_RENOVACAO`  — ESTOURA, como a biblioteca estoura com a
      //                                sessão assinada pela ponte vencida: ela
      //                                não tem com o que renovar;
      //   `__SESSAO_REDE`           — "sem sessão" COM erro de rede: a
      //                                renovação tropeçou e pode dar certo na
      //                                próxima — o único que pode passar sozinho.
      const g = (typeof globalThis !== "undefined") ? globalThis : {};
      if (g.__SESSAO_SEM_RENOVACAO) {
        throw Object.assign(new Error("Auth session missing!"), { name: "AuthSessionMissingError", status: 400 });
      }
      if (g.__SESSAO_SUMIU || saiuPeloBotao) return { data: { session: null }, error: null };
      if (g.__SESSAO_REDE) {
        return { data: { session: null },
          error: Object.assign(new Error("Failed to fetch"), { name: "AuthRetryableFetchError", status: 0 }) };
      }
      // A MARGEM DE 90 SEGUNDOS da biblioteca de verdade (`EXPIRY_MARGIN_MS`):
      // perto de vencer, ela tenta renovar — e a sessão assinada pela ponte,
      // que vem com `refresh_token` VAZIO de propósito, faz a tentativa
      // ESTOURAR com "Auth session missing!". É assim que essa sessão acaba em
      // produção, e é isto que a bancada imita: sem a margem, a prova veria a
      // sessão durar 90 segundos a mais do que dura.
      let semComoRenovar = false;
      try {
        const guardada = (typeof localStorage !== "undefined")
          && localStorage.getItem("sb-bancada-auth-token");
        if (guardada) {
          const s = JSON.parse(guardada);
          const restaMs = s && s.expires_at ? s.expires_at * 1000 - Date.now() : Infinity;
          if (s && s.access_token && "refresh_token" in s && !s.refresh_token && restaMs < 90000) {
            semComoRenovar = true;
          } else if (s && s.access_token && restaMs > 0) {
            return { data: { session: s } };
          }
        }
      } catch (_e) { /* armário com lixo dentro é o mesmo que armário vazio */ }
      if (semComoRenovar) {
        throw Object.assign(new Error("Auth session missing!"), { name: "AuthSessionMissingError", status: 400 });
      }
      return (typeof globalThis !== "undefined" && globalThis.__DESLOGADO)
        ? { data: { session: null } }
        : { data: { session: { access_token: "jwt-de-mentira", user: { id: "u1", email: "rodrigo@ropelimi",
      // O nome VELHO, congelado na criação da conta. Se a tela mostrar este,
      // a correção não funcionou.
      user_metadata: { nome: "rodrigo" } } } } };
    },
    // OS AVISOS DE ENTRADA E SAÍDA, que até agora eram cano vazio.
    //
    // O `App` troca a tela de entrada pelo painel ouvindo AQUI. Enquanto isto
    // devolvia uma assinatura que nunca era chamada, a entrada que DÁ CERTO
    // pelo caminho próprio (e-mail e senha, sem Vantoro) não tinha como ser
    // provada: a senha era aceita e a tela ficava parada, igualzinho a uma
    // senha recusada.
    onAuthStateChange: (aoMudar) => {
      ouvintesDaEntrada.add(aoMudar);
      return { data: { subscription: { unsubscribe() { ouvintesDaEntrada.delete(aoMudar); } } } };
    },

    // A CONFERÊNCIA DA SENHA PELO PRÓPRIO SUPABASE — o caminho de quem não tem
    // Vantoro. `__SENHA_BOA` diz qual senha passa; qualquer outra é recusada
    // com a MESMA frase do Auth de verdade ("Invalid login credentials"), que
    // ele usa tanto para senha errada quanto para e-mail que não existe — de
    // propósito, para não contar a quem tenta quais e-mails existem.
    //
    // `__AUTH_FORA` faz o serviço responder outra coisa, que é o caso em que a
    // tela tem de mostrar o texto técnico em vez de "senha incorreta": mandar
    // alguém conferir a senha quando o serviço está fora do ar é mandá-la
    // caçar um erro que não existe.
    signInWithPassword: async ({ email, password }) => {
      const g = (typeof globalThis !== "undefined") ? globalThis : {};
      if (g.__AUTH_FORA) {
        return { data: { session: null }, error: { message: "Service temporarily unavailable" } };
      }
      const senhaBoa = g.__SENHA_BOA || "senha-certa";
      if (!email || password !== senhaBoa) {
        return { data: { session: null }, error: { message: "Invalid login credentials" } };
      }
      const sessao = {
        access_token: "jwt-de-mentira", expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "u1", email: String(email), user_metadata: { nome: String(email).split("@")[0] } },
      };
      try { localStorage.setItem("sb-bancada-auth-token", JSON.stringify(sessao)); } catch (_e) { /* sem armário */ }
      saiuPeloBotao = false;
      for (const ouvir of ouvintesDaEntrada) {
        try { ouvir("SIGNED_IN", sessao); } catch (_e) { /* um ouvinte ruim não derruba os outros */ }
      }
      return { data: { session: sessao }, error: null };
    },
    // A SAÍDA DE VERDADE: tira a sessão do armário e avisa quem ouve, como a
    // biblioteca faz. `SIGNED_OUT` chega aos ouvintes ANTES de a promessa
    // voltar — é a mesma ordem da de verdade, e é dela que depende a marca de
    // "saiu porque quis" (`vigiaDaSessao.js`).
    signOut: async () => {
      saiuPeloBotao = true;
      try { localStorage.removeItem("sb-bancada-auth-token"); } catch (_e) { /* sem armário */ }
      for (const ouvir of ouvintesDaEntrada) {
        try { ouvir("SIGNED_OUT", null); } catch (_e) { /* um ouvinte ruim não derruba os outros */ }
      }
      return { error: null };
    },
    updateUser: async () => ({ error: null }),

    // A TROCA DO BILHETE POR UMA SESSÃO. Faltava aqui — e por isso a entrada
    // que DÁ CERTO nunca foi exercitada por prova nenhuma: sem esta função, a
    // tela estourava num erro e caía na mensagem de "não consegui falar com o
    // servidor", que a prova lia como se fosse o caso que ela estava testando.
    // `__OTP_FALHA` faz o Auth recusar, que é a metade que interessa agora.
    verifyOtp: async () => (
      (typeof globalThis !== "undefined" && globalThis.__OTP_FALHA)
        ? { error: { message: "auth indisponível" } }
        : { error: null }),
  },
  // O TEMPO REAL DA BANCADA — que até agora engolia tudo.
  //
  // O painel inteiro depende destes avisos: mensagem que chega, conversa que
  // muda, reação, tiquinho de lida. Eram dezenas de tratadores, e NENHUM tinha
  // prova, porque o canal falso aceitava os `on(...)` e nunca chamava nenhum.
  // Um defeito ali é invisível na bancada e visível na hora, no expediente —
  // foi assim que a prévia da lista passou a mostrar "[anexo]" para um áudio
  // que chegava ao vivo.
  //
  // Agora os tratadores ficam guardados, e a prova dispara o evento pelo
  // mesmo caminho por onde o Supabase dispararia.
  channel: (nome) => {
    // QUANTAS VEZES O PAINEL SE INSCREVEU. Um canal de tempo real desmontado e
    // remontado não é de graça: no Supabase de verdade a nova inscrição leva
    // uma ida e volta para valer, e o `postgres_changes` não repete o que
    // passou — o que chegar nessa fresta não chega nunca. Sem este número não
    // há como provar que trocar de telefone parou de derrubar o canal.
    globalThis.__CANAIS = (globalThis.__CANAIS || 0) + 1;
    // OS NOMES PEDIDOS, e quantas salas nasceram COM OUTRA AINDA SAINDO.
    //
    // São os dois números que revelam o defeito do vigia: ele pedia sempre o
    // MESMO nome e não esperava a saída terminar — contra o servidor de
    // verdade, entrar numa sala da qual ainda se está saindo é uma das formas
    // de receber o "mismatch" que mata o canal, que é justamente o que o vigia
    // existe para consertar.
    globalThis.__NOMES_DE_CANAL = globalThis.__NOMES_DE_CANAL || [];
    globalThis.__NOMES_DE_CANAL.push(nome);
    // O QUE CONTA É A COLISÃO DE NOME, e não qualquer sobreposição.
    //
    // Duas salas DIFERENTES vivas por um instante é o normal: acontece toda vez
    // que a tela é remontada, e não quebra nada. O defeito é entrar numa sala
    // da qual ainda se está SAINDO — mesmo nome —, que é o que devolve o
    // "mismatch" e mata o canal.
    //
    // A primeira versão desta conta somava as duas coisas, e por isso reprovava
    // um painel já consertado. Medir demais é tão ruim quanto medir de menos:
    // as duas fazem a prova falar de outro assunto.
    const saindo = globalThis.__SAINDO_NOMES || [];
    if (saindo.includes(nome)) {
      globalThis.__ENTROU_NUMA_SALA_SAINDO =
        (globalThis.__ENTROU_NUMA_SALA_SAINDO || 0) + 1;
    }
    const canal = {
      // O NOME FICA NO CANAL para `removeChannel` saber de qual sala se está
      // saindo — sem isso não há como ver a colisão de nome.
      __nome: nome,
      // O OUVINTE GUARDA DE QUAL CANAL É, e isto não é enfeite: `OUVINTES` é
      // uma lista só, compartilhada por todos os canais. Com a saída passando
      // a ser assíncrona, um `OUVINTES.length = 0` atrasado apagava a lista
      // INTEIRA — inclusive os ouvintes do canal NOVO, registrados enquanto o
      // velho ainda saía. O painel ficava sem escutar nada, e oito provas
      // reprovaram com "0 tratadores ouvindo". Foi defeito meu, criado ao
      // consertar outra coisa.
      on: (tipo, filtro, funcao) => { OUVINTES.push({ tipo, filtro, funcao, dono: canal }); return canal; },
      // O ESTADO DO CANAL CHEGA A QUEM ASSINOU.
      //
      // Aqui isto era `() => canal`: o retorno de chamada do painel era
      // RECEBIDO E JOGADO FORA. Com isso, o painel podia deixar de olhar o
      // estado do canal e nenhuma prova notaria — a bancada aprovaria os dois
      // comportamentos igualmente, que é o jeito de um teste não testar nada.
      //
      // O de verdade responde depois de uma ida à rede, nunca na mesma
      // batida; um `SUBSCRIBED` síncrono aqui esconderia todo defeito que
      // depende de a tela existir antes de o canal estar de pé.
      subscribe: (aoMudar) => {
        // GUARDADO NO CANAL para a saída chamar de volta com `CLOSED` — ver
        // `removeChannel`, logo abaixo.
        canal.__aoMudar = aoMudar;
        if (typeof aoMudar === "function") {
          // O MOTIVO VAI JUNTO, COMO NO DE VERDADE.
          //
          // Aqui isto chamava `aoMudar(estado)` e mais nada. O
          // `RealtimeChannel.subscribe` do Supabase chama de volta com DOIS
          // argumentos — `(status, err)` —, e uma bancada que só manda o
          // primeiro aprova igualmente o painel que lê o motivo e o que o joga
          // fora. É a terceira vez nesta série que a bancada mente por
          // omissão, e as três vezes o efeito foi o mesmo: a prova mediria
          // outra coisa.
          globalThis.__DERRUBAR_TEMPO_REAL = (estado = "CHANNEL_ERROR", motivo) =>
            aoMudar(estado, motivo ? new Error(motivo) : undefined);
          globalThis.__LEVANTAR_TEMPO_REAL = () => aoMudar("SUBSCRIBED");
          // A bancada pode nascer com o canal já fora, para a prova medir a
          // tela de quem abriu o painel com a internet ruim.
          // QUANTO O CANAL DEMORA A RESPONDER. O de verdade leva uma ida à rede;
          // aqui 30ms bastam para não ser síncrono. A prova alonga por
          // `__DEMORA_DO_CANAL` quando precisa medir o que acontece ENTRE a
          // tela carregar e o canal subir — sem isso, o primeiro `SUBSCRIBED`
          // cai junto com a carga inicial e não há janela para medir nada.
          setTimeout(() => {
            // O CANAL QUE JÁ SAIU NÃO RESPONDE À ENTRADA (20/10). A
            // biblioteca destrói o pedido de entrada ao sair
            // (`joinPush.destroy()`), e a resposta que chegasse depois não
            // chega a ninguém. Aqui ela chegava: o `SUBSCRIBED` atrasado de um
            // canal já removido apagava, por acaso, a carência que o `CLOSED`
            // tinha acabado de armar — e a sabotagem que tira a guarda do
            // canal passava, escondida pela própria bancada.
            if (canal.__saiu) return;
            if (globalThis.__TEMPO_REAL_FORA) {
              const m = globalThis.__MOTIVO_DO_CANAL;
              aoMudar("CHANNEL_ERROR", m ? new Error(m) : undefined);
            } else {
              aoMudar("SUBSCRIBED");
            }
          }, globalThis.__DEMORA_DO_CANAL || 30);
        }
        return canal;
      },
      unsubscribe: () => { canal.__saiu = true; tirarOuvintesDe(canal); avisarQueFechou(canal); },
    };
    return canal;
  },
  // A SAÍDA DO CANAL É ASSÍNCRONA, COMO A DE VERDADE.
  //
  // Isto era `() => { OUVINTES.length = 0; }` — instantâneo. E foi por isso que
  // a prova do vigia aprovou um conserto que não consertava: no Supabase real
  // `removeChannel` manda o pedido de saída e só termina quando o servidor
  // responde, então sair-e-entrar na mesma batida atropela os dois. Com a saída
  // instantânea aqui, a ordem certa e a errada davam no mesmo resultado, e a
  // bancada aprovava as duas igualmente — que é o jeito de um teste não testar
  // nada.
  //
  // `__SAIDA_DO_CANAL_MS` deixa a prova alargar essa janela para medir o que
  // acontece DENTRO dela: é ali que o canal novo não pode nascer.
  removeChannel: (canal) => {
    // NA HORA, e não ao fim da saída: a partir daqui a resposta da entrada
    // que ainda estava a caminho não chega mais — ver `subscribe`.
    if (canal) canal.__saiu = true;
    const nome = (canal && canal.__nome) || "";
    globalThis.__SAINDO_DO_CANAL = (globalThis.__SAINDO_DO_CANAL || 0) + 1;
    globalThis.__SAINDO_NOMES = globalThis.__SAINDO_NOMES || [];
    globalThis.__SAINDO_NOMES.push(nome);
    const demora = (typeof globalThis !== "undefined" && globalThis.__SAIDA_DO_CANAL_MS) || 0;
    return new Promise((pronto) => setTimeout(() => {
      tirarOuvintesDe(canal);
      globalThis.__SAINDO_DO_CANAL -= 1;
      const i = globalThis.__SAINDO_NOMES.indexOf(nome);
      if (i >= 0) globalThis.__SAINDO_NOMES.splice(i, 1);
      // QUANTAS SAÍDAS JÁ TERMINARAM, para a prova conferir a ORDEM: uma sala
      // nova aberta antes de a anterior fechar é o defeito, e sem estes dois
      // números não há como vê-lo.
      globalThis.__SAIDAS_CONCLUIDAS = (globalThis.__SAIDAS_CONCLUIDAS || 0) + 1;
      avisarQueFechou(canal);
      pronto();
    }, demora));
  },
  // O DEPÓSITO devolve endereço VAZIO por padrão — é o que sempre fez, e as
  // provas dos anexos foram escritas sobre isso. `__DEPOSITO_COM_ENDERECO`
  // faz ele devolver um endereço de verdade, para a prova que precisa ver o
  // anexo chegar à fila (a mensagem agendada).
  //
  // E ELE GUARDA O QUE SUBIU (23/10), em `__SUBIDAS`: a prova das rápidas com
  // vídeo confere que usar a rápida NÃO sobe o vídeo de novo, e sem o registro
  // não haveria como ver a diferença — as duas coisas dão a mesma linha na
  // fila. `__SUBIDA_FALHA` faz o depósito recusar, como o de verdade recusa
  // um arquivo grande demais (413).
  storage: { from: (balde) => ({
    upload: async (caminho, arquivo, opcoes = {}) => {
      if (typeof globalThis !== "undefined") {
        (globalThis.__SUBIDAS || (globalThis.__SUBIDAS = [])).push({ balde, caminho,
          tipo: opcoes.contentType || (arquivo && arquivo.type) || null, cache: opcoes.cacheControl || null,
          tamanho: arquivo && typeof arquivo.size === "number" ? arquivo.size : null });
        if (globalThis.__SUBIDA_FALHA) {
          return { data: null, error: { message: "The object exceeded the maximum allowed size", status: 413, statusCode: "413" } };
        }
        // O ARQUIVO MAIOR DEMORA MAIS PARA SUBIR (auditoria de 27/10), como
        // no depósito de verdade: `__SUBIDA_POR_KB` é quantos milissegundos
        // custa cada KB. Sem isto todo anexo subia na hora, e a prova não
        // tinha como ver um anexo pequeno passar na frente de um grande.
        const porKb = globalThis.__SUBIDA_POR_KB;
        if (typeof porKb === "number" && arquivo && typeof arquivo.size === "number") {
          await new Promise((r) => setTimeout(r, Math.round((arquivo.size / 1024) * porKb)));
        }
      }
      return { data: { path: caminho }, error: null };
    },
    getPublicUrl: (caminho) => ({ data: { publicUrl: (typeof globalThis !== "undefined" && globalThis.__DEPOSITO_COM_ENDERECO)
      ? `https://deposito.bancada/${balde}/${caminho}` : "" } }) }) },
};
