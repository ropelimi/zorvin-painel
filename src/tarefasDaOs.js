// ============================================================
//  AS TAREFAS ATRASADAS DA OS, AO ABRIR A CONVERSA (02/12)
//
//  Pedido do Rodrigo: as tarefas do Zorvin saíram (todas apagadas, o
//  "Lembrar" e a tela de Tarefas também), e o lembrete passou a vir do
//  Vantoro: "O Zorvin puxar a OS, que é algo que já faz e mostra na 'Ficha no
//  Vantoro' mas também aparecer se caso houver tarefas atrasadas um lembrete,
//  vinculado a essa opção."
//
//  A ficha completa do cliente (`GET /vantoro/cliente/:id`, a `_ficha` de lá)
//  manda a ordem de serviço com as pendências, e cada pendência diz o prazo
//  (`prazo`, AAAA-MM-DD) e se ele venceu (`atrasada`, conta do Vantoro, no fuso
//  de lá). A conta é do Vantoro: uma segunda conta aqui divergiria dela na
//  virada do dia.
//
//  Um Vantoro de antes não manda `atrasada`: aí não há lembrete (a falta não
//  pode ser lida como "nada atrasado", e por isso o lembrete só fala do que o
//  Vantoro afirmou). A pergunta é a mesma da faixa do repasse
//  (`lerFichaInteira`, em `repasse.js`): uma ida por cliente a cada cinco
//  minutos.
// ============================================================

// As pendências atrasadas da OS, na ordem do prazo (a mais antiga primeiro).
export function atrasadasDaOs(cliente) {
  const os = cliente && cliente.ordem_servico;
  if (!os || !Array.isArray(os.pendencias)) return [];
  return os.pendencias
    .filter((p) => p && p.atrasada === true)
    .slice()
    .sort((a, b) => String(a.prazo || "9999").localeCompare(String(b.prazo || "9999")));
}

// O que o lembrete do alto da conversa diz, ou nulo sem nada atrasado.
export function lembreteDaOs(cliente) {
  const lista = atrasadasDaOs(cliente);
  if (!lista.length) return null;
  const n = lista.length;
  return {
    n,
    os: cliente.ordem_servico.id ?? null,
    titulo: n === 1 ? "1 tarefa atrasada na OS" : `${n} tarefas atrasadas na OS`,
    detalhe: n === 1
      ? `${lista[0].titulo || "Tarefa"}${lista[0].prazo ? `, prazo ${dataDoPrazo(lista[0].prazo)}` : ""}`
      : `a mais antiga: ${lista[0].titulo || "Tarefa"}${lista[0].prazo ? `, prazo ${dataDoPrazo(lista[0].prazo)}` : ""}`,
  };
}

// "2026-11-28" → "28/11/2026".
export function dataDoPrazo(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}
