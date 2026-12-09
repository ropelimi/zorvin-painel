// AS TRÊS ABAS DA LISTA (script 028 da ponte), numa escrita só.
//
// Na ordem do DataCrazy — e na do caminho de uma conversa: o cliente chega,
// alguém atende, alguém finaliza.
//
// OS NOMES SÃO DA TELA, e mudaram em 20/10, a pedido do Rodrigo: "Aguardando"
// virou "Novos" e "Em aberto" virou "Em Atendimento". OS VALORES SÃO DO BANCO
// (`conversas.situacao`) e continuam os do 028: trocar o nome é coisa da tela;
// trocar o valor seria regravar cada conversa, e mexer no gatilho que decide
// em qual aba cada uma mora. E de novo em 02/12: "Novos" e "Finalizados"
// viraram "Novas" e "Finalizadas" (as conversas).
//
// Um lugar só porque três telas dizem o nome da aba — a lista, a janela do
// "Finalizar" e a do "Reabrir". Com três cópias, a próxima troca de nome
// deixaria uma frase mandando procurar uma aba que não existe mais.
export const ABAS_DA_SITUACAO = [["aguardando", "Novas"], ["aberto", "Em Atendimento"], ["finalizado", "Finalizadas"]];

export const NOME_DA_SITUACAO = Object.fromEntries(ABAS_DA_SITUACAO);

// AS SEIS ETAPAS DO QUADRO (09/12) e as cores dos seis ícones da lista, numa
// escrita só: o ícone e a coluna da mesma etapa têm a mesma cor. Mais escuras
// no tema claro, para o desenho passar de 3:1.
export const ETAPAS_DO_QUADRO = [
  ["aguardando", "Novas"], ["naolidas", "Não lidas"], ["aberto", "Em Atendimento"],
  ["finalizado", "Finalizadas"], ["falha", "Falha"], ["arquivadas", "Arquivadas"],
];
export const CORES_DAS_ETAPAS = {
  escuro: { aguardando: "#fb923c", naolidas: "#e3a72f", aberto: "#6ea8fe", finalizado: "#3ecf7a", falha: "#f87171", arquivadas: "#aebac1", tudo: "#3ecf7a" },
  claro: { aguardando: "#c2410c", naolidas: "#a16207", aberto: "#2563eb", finalizado: "#15803d", falha: "#dc2626", arquivadas: "#54656f", tudo: "#15803d" },
};
