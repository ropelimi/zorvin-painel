// ============================================================
//  ESTA INSTALAÇÃO TEM AS LIGAÇÕES?
//
//  Pedido do Rodrigo (30/12): "para todos os novos clientes, não deve ter o
//  botão de ligação, pois não é uma função que vamos comercializar".
//
//  A RESPOSTA É DA MONTAGEM: `VITE_LIGACOES=desligado` no painel do cliente
//  novo (ver `INSTALAR-UM-CLIENTE.md`, na ponte). SEM A VARIÁVEL, TUDO COMO
//  ANTES: é o que deixa o escritório e a UNG iguais, sem ninguém mexer neles.
//
//  Não dá para usar o `VITE_VANTORO=desligado` no lugar: a UNG também o tem, e
//  perderia o telefone. E não é pergunta à ponte, como a do Vantoro: aqui não
//  há nada do outro lado para saber, e o botão não pode piscar na abertura.
//
//  Desligado, somem: o telefone da conversa (e o "Ligar (voz)" do ⋮ do
//  celular), a tela "Ligações (teste)", a seção Ligações do Painel e do
//  Histórico de atendimento, e as leituras do registro das ligações.
// ============================================================
export const TEM_LIGACOES = !/^deslig/i.test(String(import.meta.env.VITE_LIGACOES || "").trim());
