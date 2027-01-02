# CLAUDE.md — Zorvin Painel (a interface)

> Contexto do projeto para o Claude Code. Leia antes de qualquer alteração.

## Quem é o usuário

Rodrigo (@ropelimi), gerente comercial de um escritório de advocacia. **Não é desenvolvedor** — se descreve como leigo. Explique em linguagem simples, evite jargão, e dê o passo a passo em vez de assumir conhecimento de terminal, Git ou infraestrutura. Fala português (pt-BR).

**Horários sempre no de Brasília** (pedido dele em 25/11: *"Me fale sempre o
horário de Brasília"*). A máquina destas sessões, o GitHub e os registros do
Supabase falam em UTC, três horas à frente: "05:40" do servidor são 02:40 em
Brasília. Toda hora que vai para ele (quando as provas terminam, a volta
marcada para conferir, a hora de um registro) é convertida antes
(`TZ=America/Sao_Paulo date`), e nunca dita "no horário do servidor".

## O que é o Zorvin

Central de atendimento de WhatsApp da equipe de **Acordos e Execução** do escritório, sob a marca **Ropelimi**. Vários atendentes usam um painel único para responder as conversas de **vários advogados** (hoje ~8, pode crescer até 20).

Sistema **separado** do Vantoro (dashboard comercial do mesmo usuário). Não compartilham banco, login nem código.

## Arquitetura (3 peças)

```
WhatsApp ⇄ Uazapi ⇄ [zorvin-bridge] ⇄ Supabase ⇄ [zorvin-painel]
                     (repo separado)              (ESTE REPO)
```

- **zorvin-painel** (ESTE REPO) — Vite + React. Interface estilo WhatsApp Web. Render **Static Site** (free, não dorme).
- **zorvin-bridge** — Node.js + Express no Render. Faz a ponte com a Uazapi (recebe webhooks, envia mensagens).
- **Supabase** — Postgres + Auth + Realtime + Storage.

## Este repositório

```
index.html
vite.config.js
package.json         — deps: react, @supabase/supabase-js, lucide-react
src/
  main.jsx           — entrada
  App.jsx            — decide entre Login e Painel (checa sessão do Supabase)
  Login.jsx          — e-mail + senha (Supabase Auth)
  Painel.jsx         — a tela principal (99% da lógica está aqui)
  supabase.js        — cliente Supabase (chave anon)
```

Variáveis de ambiente (Render → Static Site):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` — chave **anon** (pública, respeita RLS)
- `VITE_BRIDGE_URL` — o endereço da ponte, sem barra no fim. Sem ela, nada do
  painel fala com a ponte (etiquetas, notas, fotos, a ficha, o Quazar), e a
  tela diz isso (`FALTA_PONTE`, em `src/ponte.js`). Ela faltava nesta lista.
- `VITE_VANTORO` — `desligado` tira o Vantoro da entrada. **Opcional: sem ela,
  tudo como antes.** Ver "A entrada tem dois caminhos" abaixo.
- `VITE_LIGACOES` — `desligado` tira as ligações da tela (o telefone da
  conversa, a tela de teste e as seções Ligações). **Todo cliente novo é montado
  com ela. Sem ela, tudo como antes** (o escritório e a UNG). Ver "O cliente novo
  não tem as ligações (30/12)".
- `VITE_VANTORO_WEB` — o endereço do Vantoro no navegador, para os links que
  abrem telas de lá (a ficha completa e o Controle de atendimento). **Opcional:
  sem ela vale `https://app.vantoro.com.br`.** Ver "O Controle de atendimento do
  Vantoro, a um clique" abaixo.

Build: `npm install && npm run build` · Publish directory: `dist`

**Para instalar o Zorvin de um cliente novo**, o passo a passo está no
repositório da ponte: `INSTALAR-UM-CLIENTE.md` (03/12).

**A PUBLICAÇÃO É AUTOMÁTICA.** A Render republica o site sozinha quando a
`main` recebe o merge — não há passo manual, e dizer ao Rodrigo para ir em
"Manual Deploy → Deploy latest commit" é mandá-lo fazer o que já foi feito.
Dito por ele em 25/09, depois de quatro entregas seguidas terminarem com esse
recado. Mesclou, está no ar. ~~O que resta a pedir, quando faz diferença, é o
**Ctrl+Shift+R** — o navegador pode estar com a versão velha em cache.~~
**Desde 05/11 nem isso:** a aba aberta se atualiza sozinha num momento sem
ninguém (escondida, de madrugada, ou na volta do descanso), e a versão
("v3.15 · 05/11", com 315 o número da PR, em centenas) aparece no pé do menu
⋮. É ela que vai no recado da entrega. Ver "O Zorvin se atualiza sozinho, e
diz a versão".

**Com uma exceção medida em 14/10:** naquele dia a Render não publicou três
PRs da PONTE, e ninguém soube até a manhã seguinte. A regra continua — não
mande o Rodrigo fazer o Manual Deploy por rotina —, mas agora há onde
conferir: a aba **Atualizações do banco** diz qual versão da ponte está no ar,
e a faixa vermelha avisa quem administra quando a Render não publicou. O
Manual Deploy é o conserto quando ELA diz isso. Ver "Qual ponte está no ar".

## O Zorvin se atualiza sozinho, e diz a versão (05/11)

Pedido do Rodrigo: *"Preciso de alguma forma o Zorvin atualizar sozinho para
todos os usuários, porque é ruim ficar pedindo toda hora para todos os
usuários ficarem apertando o Ctrl+Shift+R"*. E: *"veja se dá para em algum
lugar colocar a informação de qual é a versão atual do Zorvin, algo como
'v1.2'"*.

**Por que precisava do Ctrl+Shift+R.** A Render publica sozinha, mas a aba
aberta continua rodando o código que baixou quando abriu, e o painel passa o
dia aberto. E a aba velha quebra aos poucos: os pedaços de código buscados
depois (o pdf.js da prévia) mudam de nome a cada publicação, e o de nome velho
deixa de existir no site.

### Nunca na frente de ninguém (a segunda rodada, no mesmo dia)

A primeira regra (a da PR #313) recarregava com a tela parada há 2 minutos, e
mostrava faixas no meio da tela. O Rodrigo: *"A atualização deve ser mais
sútil, sem atrapalhar a operação"*, e *"não quero nem sonhar em isso
acontecendo"*. Dois minutos sem mexer no mouse pode ser alguém lendo uma
conversa, ou no telefone com o cliente.

**A aba só recarrega sozinha em três momentos** (`momentoSemNinguem`, em
`src/atualizacao.js`):

| o momento | quando | o que segura, além do que se perderia |
|---|---|---|
| **escondida** | a aba das conversas escondida há 2 minutos (outra guia, outro programa, a tela bloqueada) | a conversa rolada para mensagens antigas, a lista rolada para baixo, uma janela aberta por cima |
| **madrugada** | das 0h às 6h, com a aba parada há uma hora, à vista ou não | nada mais |
| **descanso** | o computador acorda (o relógio salta 20 minutos ou mais), nos 2 minutos seguintes, com a aba ainda escondida e ninguém tendo mexido nela | nada mais |

**Com a aba à vista, de dia, nunca.** Para quem quer a novidade na hora, um
**pontinho** no canto do ⋮ (`data-versao-nova`) e o item **"Atualizar o Zorvin
(v3.15 · 05/11)"** no alto do menu (`data-atualizar-agora`). **Nenhuma faixa**,
nem antes nem depois: as duas da primeira rodada (`data-versao-nova` como
faixa, e a do "atualizado") saíram.

**O que mudaria ao voltar** (`useQuandoEscondida`, no Painel) só vale para a
aba escondida de dia. Nada daquilo é trabalho que se perde, mas é a pessoa
voltando e achando a tela diferente. De madrugada e na volta do descanso não
segura. **A guia de uma tela** (Funil, Tarefas, Painel de números) não diz o
que mudaria, e por isso não recarrega escondida de dia: recarrega de
madrugada, na volta do descanso, ou quando alguém a abre de novo.

**A volta traz a tela como estava.** Antes de recarregar, a aba guarda uma
**foto da tela** na guia (`sessionStorage`), e a página nova nasce com ela
(`fotoDaVolta`): a conversa aberta (pelo endereço da guia de uma conversa), a
aba da lista, os filtros da fita, a busca, os responsáveis escolhidos, a pasta
de arquivadas e o filtro de quem participou. **A foto vale uma vez**: o F5 de
depois abre como sempre. E ela vence em 10 minutos.

**O som dos avisos continua depois da recarga.** Medido no Chromium: o
navegador só deixa tocar som depois de a pessoa clicar na página, e a recarga
feita pela própria página guarda esse clique.

**As mensagens que chegam nos segundos da recarga ganham o aviso**
(`recuperarAvisosRef`, no Painel). Entre a página velha sair e a nova assinar
o tempo real passam uns segundos, e o tempo real não repete o que passou.
Então a página que nasceu de uma recarga feita pelo Zorvin (`recargaFeitaEm`)
pergunta ao banco, assim que o canal assina, pelas mensagens de cliente desde
a saída, e passa cada uma pelo mesmo aviso do tempo real
(`avisarMensagemNovaRef`, a mesma conta nos dois caminhos):

- **dois minutos de folga para trás**: a saída é medida no relógio do
  computador, e a mensagem, no do banco. O computador adiantado em um minuto
  pularia justamente a mensagem do meio;
- **o que a página velha já avisou não avisa de novo**: a marca de
  `reivindicarAviso` é da mensagem, e vale 15 minutos. O que ela viu sem
  avisar (a conversa aberta, à vista, ou de outra pessoa) a página nova decide
  igual, porque a conversa volta aberta;
- **as 50 mais recentes**, e até cinco minutos à frente do relógio do
  computador;
- **o F5 da pessoa não confere nada**: só a recarga feita pelo Zorvin deixa a
  foto.

### A versão: em centenas, com a data

Pedido do Rodrigo, no mesmo dia: *"Por que ficou 'v1.313'? Parece que nunca
saiu da versão 1"*, e a regra dele: *"já que é a entrega 313, podemos colocar
como versão 3.13 … até a versão 3.99 e a próxima será uma versão 4.00"*.

| | |
|---|---|
| a versão | no pé do menu ⋮ (`data-versao-do-zorvin`) e na tela de entrada: "Zorvin v3.15 · 05/11" |
| o número | o da PR que entrou por último, em centenas (`rotuloDaEntrega`): a 314 é a v3.14, a 399 a v3.99, a 400 a v4.00. Depois do ponto, sempre dois números (v4.05) |
| a data | a do commit, no fuso de Brasília (`dataDoCommit`), e não a da montagem: ela vai dentro do código, e o mesmo commit tem de dar o mesmo pacote |
| o `title` | "Entrega 315, de 05/11/2026 às 04:40" |
| a conferência | a aba pergunta pelo `versao.json` de 5 em 5 minutos, quando volta à frente, e logo que o computador acorda |

**A montagem escreve a versão em dois lugares** (`vite.config.js`), a partir da
mesma conta: dentro do código (`__ZORVIN_VERSAO__`) e no arquivo `versao.json`.

- **o identificador é o commit publicado**: `RENDER_GIT_COMMIT` na Render, o
  do `git` fora dela, e sem os dois, a hora da montagem;
- **o rótulo sai da mensagem do commit** (`git log -1`): o GitHub termina a
  mensagem da mesclagem em "(#315)". Sem o número da PR, vai o começo do
  commit ("0123456");
- **a hora da montagem fica só no arquivo**: dentro do código, ela mudaria o
  pacote a cada montagem do mesmo commit;
- **no servidor de desenvolvimento**, o mesmo arquivo é servido por uma rota, e
  nunca guardado.

### O que se perderia segura a recarga, em qualquer momento

`motivosParaEsperar`, em `src/atualizacao.js`. Cada tela diz o que é dela
(`useMotivoParaEsperar`):

- **o Painel:** o texto na caixa de escrever (ou a edição de uma mensagem), o
  rascunho de outra conversa, o áudio gravando ou gravado, os anexos escolhidos
  e a mensagem que ainda está saindo;
- **a ficha:** as alterações por salvar, pela mesma conta do botão de salvar;
- **a faxina:** o lote finalizando conversas;
- **e, sem cada janela precisar dizer, o texto que a pessoa DIGITOU** num campo
  (pelo `beforeinput`), enquanto ele diz outra coisa que não o que dizia antes
  da primeira tecla. A ficha fica de fora desta conta (ela diz por si), e os
  campos de procurar também (`data-nao-segura-a-atualizacao`): a busca volta
  escrita depois da recarga;
- **e um áudio tocando.**

**"Atualizar o Zorvin" pergunta antes, dizendo o que se perde** ("Atualizar
agora apaga o texto na caixa de escrever…"). Com a ficha por salvar, o
navegador não pergunta de novo: o `beforeunload` da ficha lê `recargaPedida`.

**A recarga confere antes se o site responde**: um `fetch` do endereço de volta,
com `cache: "reload"`, que também renova o que o navegador guardou daquele
endereço. Sem rede, recarregar trocaria o Zorvin pela página de erro do
navegador.

**A recarga que não trouxe a versão nova não vira um círculo.** Antes de
recarregar, a aba anota para qual versão foi (`sessionStorage`, só nesta guia).
Voltando com o código velho (o site ainda serviu o arquivo antigo), ela não
recarrega sozinha de novo para a mesma versão por uma hora. O pontinho fica
**âmbar**, e o item do menu vira "Carregar a versão nova", com o pedido do
Ctrl+Shift+R, que aí é o que resta; clicado, ele pede o endereço com um
carimbo (`v=`). **Sem conseguir anotar, não há recarga sozinha.**

**Para quem conta as entregas ao Rodrigo:** não peça o Ctrl+Shift+R. A versão
nova entra sozinha num momento sem ninguém, e o número dela aparece no pé do
menu ⋮: é ele que vai no recado ("entrou no ar a v3.15"). Quem quiser na hora
tem o "Atualizar o Zorvin" no ⋮.

**Fica de fora da prova, e é decisão:**

- o áudio gravando, a mensagem saindo e a faxina em lote. Os três seguram a
  recarga por segundos, e montar a cena de cada um custaria mais do que o
  defeito que ela pegaria;
- **o som tocando de verdade depois da recarga.** A ativação guardada foi
  medida uma vez no Chromium; na prova, o espião conta o som pedido, e não o
  ouvido (o navegador de prova não tem alto-falante);
- **a versão perguntada de novo logo depois de acordar**, quando a primeira
  pergunta falhou porque a rede ainda não tinha voltado. A prova não tira a
  rede no meio do descanso.

Prova: `o-zorvin-se-atualiza-sozinho`, 182 conferências em 20 cenas. Ela finge
a publicação: o `versao.json` que a aba pergunta é trocado pela prova, e a
versão que a aba "roda" é dita por `__VERSAO_EM_USO` (o servidor da bancada
não remonta o código). A aba escondida é dita pela prova
(`visibilityState`), a madrugada por `__MADRUGADA` e pelo relógio de mentira
nas horas de verdade (`clock.install`, no fuso de São Paulo), e o descanso
pelo relógio que salta (`clock.fastForward`). Cada recarga deixa anotado o
MOMENTO que a decidiu (a foto da tela o leva), e cada cena confere qual foi.
A cena 18 monta o pacote de verdade, com o `RENDER_GIT_COMMIT` que a Render
daria, e confere o arquivo e o código.

**55 sabotagens, 54 pegas e uma que vaza com razão**, todas rodadas em cópias
e lidas uma a uma:

- o painel de antes inteiro (75 reprovações — a regra dos 2 minutos e as
  faixas);
- **os momentos:**
  - à vista, de dia, recarregando com a tela parada (a regra de antes);
  - escondida sem esperar o tempo, e sem olhar o que mudaria ao voltar;
  - a conversa rolada, a lista rolada e a janela por cima, cada uma deixando
    de contar;
  - de madrugada sem olhar se a tela está parada; a madrugada o dia inteiro;
    a madrugada no relógio de Londres;
  - o descanso com a aba à vista, sem olhar quem mexeu depois e sem a janela
    da volta; sem perceber o relógio que salta;
  - a guia de uma tela sem as duas guardas;
- **a foto da tela:** sem a aba da lista, sem os responsáveis, sem a busca e o
  filtro, sem a pasta de arquivadas, sem quem participou, sem dizer que há o
  responsável (o seletor some), e valendo duas vezes;
- **as mensagens do meio da recarga:** sem conferir; com 15 segundos de folga;
  sem limite para trás; pelas 50 mais antigas; avisando de novo o que já
  avisou; e conferindo em toda abertura (o F5 também);
- **o que se perderia:** o texto na caixa, o rascunho de outra conversa, o
  anexo, a ficha por salvar e o texto digitado numa janela, cada um deixando
  de segurar; e a busca escrita segurando;
- **a recarga:** sem a marca (a recarga em círculo); sem voltar para a
  conversa aberta; "Atualizar o Zorvin" sem perguntar; a ficha perguntando de
  novo; a segunda tentativa sem o carimbo; recarregando sem conferir se o site
  responde;
- **o que a tela mostra:** sem o pontinho; sem o item; o item sem a versão e a
  data; sem a versão no menu e na entrada; a versão sem o `title`;
- **a montagem:** o rótulo de antes (v1.N), na regra e no commit; sem os dois
  números depois do ponto; a data no fuso de Londres; a data da montagem, e
  não a do commit; a hora da montagem dentro do código; sem o `versao.json`; o
  código e o arquivo discordando.

**A que vaza com razão:** tirar a guarda da guia de uma tela
(`if (TELA_DA_GUIA)`, em `useQuandoEscondida`). As telas são desenhadas numa
camada fixa que cobre a janela inteira, e a conferência da janela aberta por
cima (`janelaPorCima`) a segura do mesmo jeito. A guarda fica: ela não depende
de como a tela é desenhada. A sabotagem que tira as duas é pega.

**A rodada foi feita três vezes, e as duas primeiras ensinaram:**

- **o painel de antes estourava a prova**, em vez de reprovar: ela importava
  as regras da versão do `vite.config.js`, e o de antes não as tinha. Hoje a
  cena 18 as importa na hora, guardada, e diz quando faltam;
- **duas sabotagens vazaram, e as duas eram da prova:**
  - sem o limite para trás, a mensagem de quatro minutos antes continuava sem
    avisar, porque a rajada de 55 mensagens a deixava fora das 50 mais
    recentes. A rajada passou para uma janela própria;
  - a conferência em toda abertura (o F5 também) passava por dois motivos: a
    prova olhava o F5 com um relógio fixo, e a mensagem que ela esperava calada
    já tinha sido avisada (e marcada) na abertura de antes. Hoje a abertura de
    sempre também é conferida, o F5 ganha uma mensagem que nenhuma página viu,
    e a ausência só é conferida depois de um aviso que TEM de sair.

**A ausência de um aviso só se confere depois de um aviso que tem de sair.**
Com um relógio fixo, a prova mede a pressa dela, e não o painel.

**E a prova achou um defeito do painel antes da PR:** depois de a aba se
atualizar com um responsável escolhido e a lista vazia, o seletor de
responsáveis sumia, sem como desfazer a escolha. Quem diz se o banco tem o
responsável é a lista de conversas, e a lista vazia não diz nada. A foto
passou a levar isso (`temResponsavel`).

## Como o painel funciona

- **Autenticação**: Supabase Auth (e-mail/senha). Usuários criados manualmente em Authentication → Users. "Confirm email" está desligado.
- **Seletor de advogado** na barra lateral (um círculo por telefone) — troca qual advogado está sendo atendido; a lista de conversas recarrega. No alto da lista, ao lado do número, o **seletor de responsáveis** (04/11), que dizia "ATENDENDO COMO" até então.
- **Lista de conversas**: `conversas` do advogado, ordenadas por `ultima_atividade`, com prévia e contador de não lidas.
- **Conversa aberta**: `mensagens` em ordem cronológica, bolhas verdes à direita (`origem = 'advogado'`) e brancas à esquerda (`origem = 'contato'`).
- **Realtime**: canal Supabase escuta INSERT em `mensagens` e UPDATE em `conversas` — mensagens novas aparecem sem recarregar.
- **Envio**: NÃO chama a Uazapi diretamente. Faz `insert` em `fila_envio` e a ponte cuida do resto.
- **Tema claro/escuro**: objeto `TEMAS` no topo do `Painel.jsx`, alternado pelo ícone lua/sol na barra lateral. Estilos são inline (sem Tailwind/CSS externo).
- **Avatares**: componente `Avatar` mostra `foto_url` se existir; senão a inicial com cor estável derivada do nome.

## A entrada tem dois caminhos — e o segundo é o que permite vender

A tela de entrada pedia **"Usuário do Vantoro"** e mandava usuário e senha para
a ponte, que perguntava ao Vantoro. Para o escritório isso é o certo: é lá que o
cadastro de pessoa mora, e manter duas listas de gente iguais é coisa que
ninguém faz por muito tempo.

Só que **isso era o portão**. Quem comprasse o Zorvin sem ter Vantoro não
conseguia nem abrir o programa — não era uma integração faltando, era a porta
trancada. Medido em 14/09: `src/Login.jsx` pedia o usuário do Vantoro e
`ponte.js` trocava aquilo pelo token de lá.

Com `VITE_VANTORO=desligado`, a senha é conferida pelo **Auth do próprio
Supabase** (`signInWithPassword`), com as contas criadas em Authentication →
Users. É o desenho original deste painel, de antes de o Vantoro entrar. **Sem a
variável, o padrão é `ligado`** e a tela do escritório não muda uma vírgula.

**E três frases mudam junto, porque duas passariam a mentir:**

- "Usuário do Vantoro" vira "E-mail" (e o campo vira `type="email"`, que no
  outro caminho recusaria "rodrigo.sousa" antes de sair da tela);
- "o servidor estava dormindo" é sobre a **ponte** hibernando na Render, e neste
  caminho a ponte não é chamada — repetir aquilo manda esperar por algo que não
  está acontecendo;
- "pode entrar normalmente: o seu login não depende desse serviço" **se
  inverte**. Com o Vantoro, quem confere a senha é ele, e o Auth calado não
  impede ninguém. Sem o Vantoro, quem confere a senha É o Auth — a frase antiga
  deixaria a pessoa repetindo a senha certa contra um serviço fora do ar até
  concluir que esqueceu a senha.

A ponte continua sendo acordada por `/ping` ao abrir a tela, e isso **não** é
resto do caminho antigo: depois de entrar, o painel fala com ela para etiquetas,
notas e fotos. O que não acontece mais é `/auth/login`, e é isso que a prova
confere — uma tela que diz "E-mail" e continua perguntando ao Vantoro por baixo
pareceria consertada e recusaria todo mundo.

**A linha da pessoa em `usuarios`** (quem ela é, se administra) era criada pela
ponte no login, com o que o Vantoro respondia. Sem Vantoro ela nasce por gatilho
no banco — `sql/automaticos/001-quem-entra-vira-gente.sql`, no repo da ponte —,
e **a primeira conta do banco nasce administradora**, senão ninguém nunca
administraria nada.

~~**Ainda em aberto:** sem Vantoro não há tela para cadastrar gente nem dar
permissão.~~ **Feito** — ver "A equipe sem Vantoro" logo abaixo.

Prova: `entrar-sem-vantoro`, que roda num **servidor próprio** servido com
`VITE_VANTORO=desligado` — ver `SEM_VANTORO` em `testes/rodar.mjs`. Uma bandeira
no navegador seria mais barata e provaria a bandeira: o caminho que a variável
liga continuaria sem ninguém nunca ter visto funcionar.

## A equipe sem Vantoro — a mesma aba, outra fonte

A aba **Atendentes** lia a lista de gente do Vantoro e gravava a permissão lá.
Sem Vantoro, o comprador entrava, era o único administrador e não tinha como
cadastrar mais ninguém: um sistema de atendimento em **equipe** com uma pessoa
só.

A aba **não ganhou uma versão paralela**. Ela aprende em qual dos dois mundos
está pelo **`com_vantoro`** que a PONTE devolve na própria lista — e não por uma
variável do painel. Quem tem as variáveis do Vantoro é a ponte; uma variável
própria aqui poderia ser posta em desacordo com as de lá, e a tela ofereceria
cadastrar gente num sistema que manda o cadastro para outro lugar, sem nada na
tela dizendo isso.

`comVantoro` começa em `null` de propósito. Começando em `true`, a tela piscaria
sem o botão a cada abertura no cliente sem Vantoro; em `false`, ofereceria por um
instante, no escritório, um botão que a ponte recusaria.

**O que aparece só sem Vantoro:** o botão *Adicionar pessoa*, e as chaves
*Administra o Zorvin* e *Conta ativa*. Com Vantoro, `admin` é espelhado do
superusuário de lá a cada entrada — uma chave aqui seria desfeita na entrada
seguinte, sem nada dizendo por quê, e chave que volta sozinha é pior do que
chave nenhuma.

**O id da pessoa vai junto do login** em toda gravação. Sem Vantoro o login
nasce do pedaço do e-mail antes do arroba, e duas pessoas de domínios diferentes
podem ter o mesmo — mexer na permissão da pessoa errada é o engano que ninguém
percebe olhando a tela.

**Cadastrando alguém, a lista é RELIDA do servidor**, e a pessoa não é só
encaixada na tela: encaixar à mão mostraria alguém que talvez não tenha entrado
na lista de verdade, e o erro só apareceria na próxima abertura, longe da causa.

**O nome da pessoa se muda aqui (30/12).** Pedido do Rodrigo, na instalação da
Ropelimi: *"Quem é administrador, como é meu caso, precisa ter acesso para
editar o nome do usuário"*. A primeira conta nasce com o pedaço do e-mail como
nome, e "Meu perfil" mandava falar com quem administra, que era ele. Um lápis
(`data-editar-nome`, `NomeDaPessoa.jsx`) aparece em Atendentes, para o nome de
qualquer pessoa, e em Configurações → Perfil, para o próprio. **Só sem
Vantoro**: com ele, o nome é reescrito a cada entrada. Grava por
`POST /permissoes/nome`, e não pela rota das permissões, que marcaria a pessoa
como "definida" e tiraria o acesso de quem ninguém configurou. As mensagens
antigas acompanham, porque a bolha acha a pessoa pelo id. Prova: a cena 6 de
`a-equipe-sem-vantoro`.

A mensagem de recusa do banco dizia "Só quem é administrador **no Vantoro**".
A regra lê `usuarios.admin`, que é a marca **do Zorvin** — com Vantoro ela é
espelhada de lá, sem Vantoro ela se marca nesta tela. A frase antiga mandava
quem não tem Vantoro procurar a chave num sistema que não usa.

~~**Ainda em aberto:** a aba "Notas no Vantoro" continua aparecendo mesmo sem
Vantoro.~~ **Feito** — ver "O que é do Vantoro some" logo abaixo.

Prova: `a-equipe-sem-vantoro`. Ela endereça as linhas da equipe por
`data-pessoa-da-equipe`, e não pelo nome: atrás desse painel está a lista de
conversas do escritório, cheia de gente com nome de gente — procurar por texto
acaba clicando numa conversa.

## O Zorvin Padrão sem Vantoro, e a Ficha do contato (09/12)

Pedido do Rodrigo: *"Onde houver a palavra Vantoro, precisa remover para a UNG
e os próximos clientes, no nosso 'Zorvin Padrão'. E para UNG, o que seria a
'Ficha no Vantoro', crie uma 'Ficha do contato' que são os dados dos contatos
mesmo, puxando da integração com o sistema da UNG."*

| onde | sem Vantoro (`temVantoro !== true`) |
|---|---|
| a mensagem automática na bolha | "Mensagem automática", com um robô (`quem.generica`), e não a Vanda nem "Aviso automático do Vantoro" |
| a Vanda no filtro "Quem participou" | some |
| a cena de Natal | só o Quazar ("O Quazar deseja um feliz Natal") |
| Configurações → Perfil | "É o nome do seu cadastro no Zorvin" |
| a ficha (o botão, o ⋮ e a coluna) | com o sistema de alunos (`captacao: true` em `/vantoro/status`, `useTemCaptacao`), a **Ficha do contato** (`FichaDoContato.jsx`); sem ele, nenhuma ficha, como antes |

- **A Ficha do contato** lê `GET /captacao/ficha?conversa_id=…` da ponte: o
  nome, o WhatsApp, os cursos, o turno, a nota, a bolsa (com os valores), a
  situação da mensagem, o status na UNG e o texto que o aluno recebeu.
  Quatro estados (`data-ficha-do-contato-estado`): procurando, falhou (com
  "Tentar de novo"), vazia (o contato não é aluno) e aluno. É remontada a cada
  conversa (`key`), e usa a mesma largura e a mesma gaveta da ficha do Vantoro.
- **Com Vantoro, tudo como antes** (o escritório). A falha da pergunta conta
  como "tem Vantoro" (a régua de `temVantoro.js`), e a Ficha do contato não
  aparece.

Prova: `a-ficha-do-contato`, 17 conferências.

**Sem Vantoro na montagem, a falha não mostra o Vantoro (29/12).** Relato do
Rodrigo, com a foto da UNG: a ponte não respondia, e a coluna dizia "Ficha no
Vantoro". A régua dos três estados (a falha MOSTRA) é a do escritório; com
`VITE_VANTORO=desligado` (a entrada pelo Auth do Supabase) não há Vantoro
nenhum, e a falha vale "não tem" (`SEM_VANTORO_NA_MONTAGEM`, em
`temVantoro.js`). Sem a variável, tudo como antes. Prova:
`sem-vantoro-a-falha-nao-mostra-o-vantoro` (servidor próprio, `SEM_VANTORO`
em `rodar.mjs`), 13 conferências; o painel de antes reprova 6.

## O que é do Vantoro some quando não há Vantoro

Seis lugares da tela só existem por causa da integração. Sem Vantoro eles
ficavam lá: um botão que abre coluna vazia, um "Procurando no Vantoro…" que não
termina em nada, uma aba que não faz nada. Para quem compra o programa aquilo
não é integração de outro cliente — é o programa quebrado.

| Onde | Sem Vantoro |
|---|---|
| Ficha do cliente — botão da barra, item do menu ⋮ e a coluna | some |
| Busca de cadastro em "Nova conversa" | não é feita nem anunciada |
| Busca de cadastro dentro da busca geral | idem, e some o "Vendo no cadastro…" |
| Aba "Notas no Vantoro" | some |
| Processos que a nota oferece, e a nota que sobe para a ficha | somem |
| Link da Esteira ("por qual telefone falar") | nunca chega — degrada sozinho |
| Ícone do Controle de atendimento, na barra lateral (23/10) | some (e desde 01/12 não existe mais, com ou sem Vantoro) |

**Quem responde é a PONTE**, por `GET /vantoro/status` — que já existia, aberta
e com CORS, e nunca tinha sido chamada. Não é uma variável do painel, pela mesma
razão da aba de atendentes: uma variável daqui poderia ser posta em desacordo
com as de lá, e a tela esconderia a ficha numa instalação que tem Vantoro.

**Pergunta-se uma vez por abertura**, e não uma vez por tela: a promessa fica
guardada em `temVantoro.js`. Seis telas perguntando por si seriam seis idas à
rede para a mesma resposta, numa ponte que hiberna.

**São TRÊS estados, e não dois** — e é isso que evita repetir a armadilha nº 2:

| estado | a tela | por quê |
|---|---|---|
| `null` ainda não perguntei | esconde | é breve, e a resposta vem |
| `false` respondeu que não tem | esconde | é a verdade |
| `true` tem, **ou não consegui** | mostra | ausência no lugar de falha foi o que sumiu com as etiquetas em 04/09 |

Tratar a falha como "não tem" faria o escritório perder a ficha, a busca de
cadastro e a subida da nota sempre que a ponte tossisse, sem uma palavra na
tela. Mostrando, o pior caso é abrir a ficha e ler o erro da própria ponte — que
é uma frase, e não um sumiço.

**Um corte só, na origem.** `clienteDaConversa` e `nomeTravadoPeloCadastro` são
os dois valores derivados de onde saem todos os caminhos. Guardar cada uso
separado seria a mesma decisão escrita em seis lugares, para divergirem no
primeiro conserto.

**E não basta a coluna estar vazia.** Numa instalação que nunca teve Vantoro ela
está mesmo — mas num escritório que **desliga** o Vantoro os `vantoro_cliente_id`
e `vantoro_nome` de antes continuam gravados. Sem o corte, cada nota tentaria
subir para uma ficha que não existe e diria "não subiu agora, tente daqui a
pouco" para sempre; e o lápis de renomear continuaria sumido, mandando usar uma
ficha que agora está escondida — um beco.

**As três frases de erro de `chamarPonte` deixaram de dizer "Vantoro"**, e isso
já era errado antes: aquela função serve etiqueta, nota, foto, histórico e
permissões, e nenhuma passa pelo Vantoro. A etiqueta que não salvava dizia "não
consegui falar com o Vantoro", mandando procurar defeito no sistema errado. Quem
sabe que a chamada era para o Vantoro é a rota que falhou, e o `corpo.erro` da
ponte continua vindo na frente.

**Ainda em aberto:** sem Vantoro não existe ficha de cliente **nenhuma** — nem a
dele, nem uma do Zorvin. Esta etapa esconde; construir a ficha própria (nome,
CPF, telefones, anotações, no banco do Zorvin) é decisão separada e ainda não
tomada.

Prova: `esconder-o-vantoro`. A cena do menu ⋮ roda numa janela **estreita** e
confere os dois mundos — o menu só existe abaixo de 768px, então uma conferência
numa janela larga passaria por não ter achado o menu, e não por o item ter
sumido.

## "Falar por qual telefone?": quem já conversa se destaca (09/11)

Pedido do Rodrigo, com a foto da janela que abre quando se clica no ícone do
Zorvin dentro do Vantoro: *"Preciso que esses telefones que já tiveram
conversa fiquem mais destacados, talvez alguma cor diferente"*. E, logo
depois: *"E sempre sugerir onde teve a resposta do contato mais recente, ou a
nossa última mensagem mais recente caso não tenha sido o contato que enviou a
última mensagem."*

Na janela de antes, "já tem conversa" era só um pedaço da letra miúda, e um
telefone com histórico parecia igual a um sem nada. E a única borda verde era
a do telefone aberto na barra, que não diz nada sobre o cliente.

| | agora |
|---|---|
| os telefones com conversa | um grupo próprio, "Já conversam com este cliente · N", num cartão verde claro com a faixa verde à esquerda, nome em negrito |
| cada um diz a última mensagem | "Cliente respondeu · 08/11" ou "Nossa última mensagem · 23/10", em verde (`data-ultima-mensagem`) |
| o sugerido | o primeiro da lista, com o selo **Sugerido** (`data-selo-sugerido`), a borda verde e o cursor já nele: o **Enter** o escolhe |
| os sem conversa | outro grupo, "Começar conversa nova por", recuados: sem fundo, borda tracejada, "+ Conversa nova" |
| o telefone aberto na barra | "· aberto agora", escrito ao lado do nome, e não mais a borda verde |
| nenhum telefone com conversa | um grupo só, "Nenhum telefone conversou com este cliente ainda", sem Sugerido |
| em qual aba a conversa mora (09/11, a segunda rodada) | um selo antes da última mensagem (`data-situacao-da-conversa`): **Novos** (âmbar) e **Em Atendimento** (verde), com uma bolinha, são as abertas; **Finalizados** e **Arquivada** (cinza), com um tique, as finalizadas |

**A regra do sugerido:** a conversa da mensagem mais recente que alguém
escreveu, de qualquer lado. As duas metades do pedido são a mesma pergunta:
se o cliente escreveu por último, é onde ele respondeu; se fomos nós, é onde
está a nossa mais recente. A linha diz qual das duas foi.

- **O aviso automático não conta** (`automatica`, script 037 da ponte):
  ninguém escreveu, e um aviso de audiência saído ontem pelas Audiências não
  pode tirar a sugestão de onde o cliente conversa. O telefone que só tem o
  aviso continua no grupo com conversa, dizendo "Já tem conversa", depois dos
  que têm mensagem de gente;
- **uma ida por conversa, ao mesmo tempo**, com `limit` (as dez últimas de
  `contato` e `advogado`, a primeira que não é automática): uma conversa cheia
  não esconde a última de outra. `*`, e não as colunas pelo nome: pedir
  `automatica` num banco sem o 037 daria 42703;
- **a leitura que falha é dita** (`data-escolha-sem-sugestao`, âmbar, com o
  código), e não vira sugestão chutada pela última atividade: essa conta
  incluiria o aviso automático. Os telefones com conversa continuam
  destacados.

### Aberta ou finalizada (09/11, a segunda rodada)

Pedido do Rodrigo, logo depois da v3.31: *"Mostrar também se a conversa ainda
está aberta ou já finalizada."*

- **O nome do selo é o da ABA** (`NOME_DA_SITUACAO`), a régua do selo da
  busca: é onde a pessoa vai encontrar a conversa. O `title` diz "Conversa em
  aberto" ou "Conversa finalizada", com a aba;
- **a arquivada diz "Arquivada"**, e não "Finalizados": ela fica finalizada
  (o 057 da ponte), mas mora na pasta de arquivadas;
- **a leitura das conversas do cliente passou a pedir `*`**: a situação (028)
  e a arquivada (feita à mão) pedidas pelo nome dariam 42703 num banco sem
  elas. **Sem o 028, só a arquivada ganha selo**, e a janela é a de antes;
- **a situação não muda a sugestão**, e é decisão: o pedido foi mostrar. A
  conversa finalizada em que o cliente escreveu por último continua sendo a
  sugerida;
- **no celular, o selo e a última mensagem quebram em duas linhas** quando não
  cabem numa.

**Fica de fora, e é decisão:** a sugestão não escolhe sozinha. O link que diz
por onde falar (`de=`, a tela de Audiências do Vantoro) continua abrindo
direto, sem a janela, como antes.

Prova: `o-telefone-que-ja-conversa-se-destaca`, 59 conferências em seis
cenas: o cliente com conversa em três telefones (a nossa por último num, o
cliente noutro, o aviso automático no terceiro; em atendimento, finalizada e
arquivada), o cliente que respondeu por último (novo e finalizada), o cliente
sem conversa, a leitura que falha, o celular a 360 e o banco sem o 028.

**16 sabotagens e 16 pegas**, rodadas em cópias e lidas uma a uma (e a cópia
de controle passou inteira):

- o painel de antes inteiro (33 reprovações — é o pedido reproduzido);
- **a sugestão:** o aviso automático contando; a sugestão pela última
  atividade; só pelo cliente (a nossa não conta); a falha das mensagens
  calada; sem o cursor; sem o selo;
- **o destaque:** o cartão com conversa sem o tingido; sem a faixa à esquerda;
  o sem conversa sem o tracejado; sem o "aberto agora"; uma lista só, sem os
  grupos; o aviso automático antes das mensagens de gente;
- **os títulos:** sem contar; o de nenhum dizendo conversa nova.

**Uma vazou na primeira rodada, com razão, e o código ficou mais simples:** a
regra "a sugerida vem primeiro" era a segunda escrita da mesma conta — a
sugerida já é a de mensagem mais recente, e a ordem a põe no alto sozinha.
Saiu, pela régua de 25/09.

**A segunda rodada (o selo da situação): 11 sabotagens e 11 pegas**, rodadas
em cópias e lidas uma a uma (e a cópia de controle passou inteira): o painel
de antes inteiro (11 reprovações); a situação fora da opção; as colunas pelo
nome; a arquivada dizendo Finalizados; todas como abertas; o Novos com a cor
do Em Atendimento; o selo com o valor do banco ("aguardando"); sem o `title`;
sem o selo; o selo também nos sem conversa; a linha sem quebrar no celular.

**Três vazaram na primeira escrita da prova, e as três eram dela:**

- **as colunas pelo nome passavam porque a bancada devolve a linha inteira de
  `conversas`**, qualquer que seja a coluna pedida. Hoje a prova lê o pedido
  no diário da bancada (`__DIARIO`, as colunas da leitura filtrada por
  `contato_id`);
- **o Novos com a cor do Em Atendimento passava**: a prova comparava o Novos só
  com a finalizada. Hoje compara também com o Em Atendimento da cena 1;
- **a linha sem quebrar no celular passava**: a tela não rolava de lado, porque
  o cartão corta. Hoje a prova confere que o selo e a última mensagem terminam
  dentro do cartão.

## O Controle de atendimento do Vantoro, a um clique (23/10)

**O ícone saiu em 01/12**, a pedido do Rodrigo, com a foto da barra: *"Remova
esse ícone, quase não utilizamos."* A tela continua no Vantoro, e o
`enderecoNoVantoro` continua servindo o link da ficha completa. Com um ícone a
menos embaixo, os telefones da barra ganharam espaço: na tela dele, os círculos
passaram de 34 para 38 pontos. A prova `o-controle-de-atendimento-do-vantoro`
foi INVERTIDA, e não apagada: confere que o ícone não volta (com Vantoro, com a
ponte falhando e no celular) e que a ficha completa continua com o endereço
certo. A cena da faixa de `os-telefones-cabem-na-barra` deixou de comparar com
o 34 escrito à mão e compara com o círculo medido sem a faixa. O que está
escrito abaixo é a história.

Pedido do Rodrigo: *"Preciso de um ícone que leve para a tela de Controle de
Atendimento, do Vantoro"* (`https://app.vantoro.com.br/cadastro/atendimento/`).
É a tela de lá que lista as conversas abertas pela ordem de quem espera há mais
tempo (ver `POST /vantoro/atendimento` no CLAUDE.md da ponte).

**Um ícone de fone na barra lateral** (`data-controle-de-atendimento`), embaixo
do de Mídias. É um **link**, e não uma tela daqui: abre o Vantoro numa **aba
nova**, com o login de lá, e o Zorvin continua aberto onde estava. Leva
`rel="noopener noreferrer"`, para a aba do Vantoro não alcançar a do Zorvin.

**Só com Vantoro**, pela régua dos três estados de `temVantoro.js`: some sem
Vantoro, espera escondido enquanto a ponte não responde, e aparece quando a
pergunta FALHA. É a armadilha nº 2: falha não é ausência.

**O endereço do Vantoro mora num lugar só** (`enderecoNoVantoro`, em
`temVantoro.js`), e o link "Abrir ficha completa no Vantoro" passou a usá-lo.
Antes, sem `VITE_VANTORO_WEB` esse link simplesmente não aparecia. Daqui não dá
para ver se a variável está na Render, e o ícone pedido sumir por causa de uma
variável que ninguém sabe que existe seria o defeito mais difícil de achar.
**Sem a variável, vale o endereço do escritório.** Quem não tem Vantoro não vê
nenhum dos dois links, então esse endereço só é usado onde há o Vantoro do
escritório.

**O proxy desta sessão não alcança o painel no ar** (`zorvin.ropelimi.com.br`
dá 403), e por isso não deu para ler no arquivo publicado se a variável está
lá. O site do painel no ar foi achado pelos registros do Supabase, só lendo
(o `referer` dos pedidos).

Prova: `o-controle-de-atendimento-do-vantoro`, 19 conferências, com o Vantoro
de mentira respondendo a aba nova. **10 sabotagens e 10 pegas**, todas limpas,
rodadas em cópias e lidas uma a uma:

- o painel de antes inteiro (11 reprovações — é o pedido reproduzido);
- sem a guarda do Vantoro;
- o ícone aparecendo enquanto a ponte não respondeu;
- o caminho errado;
- abrindo na mesma aba (o Zorvin some);
- sem o `noopener`;
- sem o endereço padrão (`undefined/cadastro/…`);
- a ficha de antes (o link some sem a variável);
- o ícone sumindo no celular;
- a falha da ponte virando "não tem Vantoro".

**Fica de fora, e é decisão:** a troca do endereço pela variável não é
provada. `VITE_VANTORO_WEB` é lida quando o Vite serve a página, e a bancada
sobe sem ela; provar a troca pediria um servidor só para isso, como o do
`entrar-sem-vantoro`.

## Os telefones da barra lateral cabem na tela (02/11)

Pedido do Rodrigo, com a foto da barra: *"Diminua esses ícones da lateral,
para que fiquem todos à mostra sem precisar fazer a rolagem. Por exemplo, são
8 telefones do departamento "Acordos" e nesse print só estão aparecendo 6
deles, tendo que rolar para ter acesso aos outros 2."*

**A barra rolava sem barra de rolagem à vista** (`sem-scrollbar`): quem não
sabia que havia mais telefones embaixo não os achava. Medido na foto (a tela
dele é de 150%): a barra tem **585 pontos** de altura, os ícones de baixo e os
respiros levavam **266**, e sobravam **319** para a lista — onde os 8
telefones pediam **436** (círculos de 42, com 12 entre eles). Cabiam 6.

| | antes | agora |
|---|---|---|
| o círculo do telefone | 42 | o que couber, **de 26 a 42** — na tela dele, **34** |
| o vão entre os telefones | 12 | na mesma proporção — na tela dele, 9,7 |
| os ícones de baixo (sino, ampulheta, mídias, controle) | 40 | 36 |
| o vão entre os ícones de baixo | 8 | 4 |
| a foto de quem entrou: margem de cima e de baixo | 4 e 14 | 2 e 10 |
| no celular | | como era: ícones de 40, e nenhum círculo abaixo de 40 |

**O tamanho sai da altura, e não de um número menor fixo**
(`src/barraLateral.js`). Com 34 fixos, a conta fecharia hoje e abriria de
novo no dia em que Acordos ganhar mais um telefone, ou numa janela que não
está maximizada. O círculo encolhe só o necessário para caber TODOS, e nunca
passa de 42: numa tela que já cabia, nada muda — a 1360×900, com os três
telefones de Acordos da bancada, continuam 42 e 12, e a prova confere.

**Quem faz a conta é o navegador, e não o React.** A lista dos telefones é
uma caixa que se mede (`container-type: size`), `100cqh` é a altura dela, e
`--tam-telefone` é `clamp(26px, (100cqh − o fixo) / K, 42px)`, com K os
círculos mais os vãos, na proporção de 12 para 42. A conta se refaz sozinha
quando a janela muda de tamanho e quando a faixa vermelha de aviso aparece no
alto e encolhe a barra (na tela dele, aí ficam 30,6) — sem medir nada por
JavaScript, e sem o círculo piscar grande e depois pequeno.

**O vão vai como margem de cada círculo, e não como `gap` da lista.** A caixa
que se mede vale para os de DENTRO: o `cqh` numa propriedade da própria lista
procura uma caixa que se mede FORA dela, não acha, e cai na altura da janela.
A sabotagem que põe o vão no `gap` reproduz isso: o vão volta a 12 com os
círculos em 34, e a lista rola.

**O piso é 26.** Abaixo disso a foto deixa de ser reconhecível e as iniciais
ficam miúdas demais. Na tela dele cabem até **10 telefones**; com 11, a barra
rola, como antes — e aí o pé da lista **esmaece** (`data-telefones-continuam`,
um degradê que gruda no pé com `sticky`) enquanto houver telefone escondido
embaixo. Rolando até o fim, ele volta ao lugar e não cobre mais ninguém; com
tudo cabendo, esmaece o próprio fundo e não se vê. Ele ocupa o lugar do
respiro de baixo que a lista tinha.

**No celular, nada abaixo de 40.** Lá todo botão tem 40 pontos de alvo de
dedo (a regra do `@media` do painel), e um círculo menor do que o botão
viraria uma oval. Os ícones de baixo também continuam com 40. O celular rola
a barra: a tela é alta, e o dedo rola sem pensar.

**As linhas desativadas e o traço entram na conta** (quem administra vê,
embaixo, as linhas desativadas do departamento, depois de um traço).

**As iniciais acompanham o círculo**: o `Avatar` aceita o tamanho como conta
de CSS, e a letra é a mesma conta vezes 0,36 (duas letras) ou 0,42 (uma).

**Fica de fora, e é decisão:** o ponto de folga da conta (`FOLGA`) não é
provado. Ele existe para os arredondamentos de cada caixa, somados, não
passarem da altura e criarem uma rolagem de meio ponto — e nas alturas da
prova eles não chegam a isso.

Prova: `os-telefones-cabem-na-barra`, 46 conferências em sete cenas:

- a tela dele, com os 8 de Acordos: todos inteiros e PINTADOS
  (`elementFromPoint`), o desenho do tamanho do botão, o selo do primeiro sem
  corte, os ícones de baixo e a foto dentro da tela, e o último escolhido com
  o mouse no ponto onde está desenhado, sem a lista rolar;
- a tela alta, onde nada muda;
- a janela que encolhe, e a faixa vermelha que encolhe a barra;
- a linha desativada e o traço;
- 16 telefones: a lista rola e o pé esmaece;
- e o celular, com 16.

**18 sabotagens e 18 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (44 reprovações), e o leiaute de antes só com as
  marcas que a prova procura (17) — é o pedido reproduzido: *"436 de conteúdo
  em 319"*, com "Acordos 7" e "Arquivo" fora da vista;
- **a conta:** o tamanho fixo de 42; sem o teto de 42 (os três telefones da
  tela alta ficam com 183); o piso de 26 também no celular (o círculo vira uma
  oval de 27×40); o vão como `gap` da lista; o vão fixo de 12; sem a caixa que
  se mede; a conta sem o vão do traço; a conta sem o pé que esmaece;
- **o pé:** sem ele; com margem negativa (pinta por cima do último telefone
  mesmo com tudo cabendo); sem o `sticky`;
- **o resto:** sem o respiro de cima da lista (o selo do primeiro telefone é
  cortado); o `Avatar` sem saber de conta (um desenho de 42 dentro de um botão
  de 34); as iniciais sem acompanhar; os ícones de baixo de volta a 40 no
  computador; e com 36 também no celular.

**A cena do celular tem 16 telefones, e não 8, por causa do piso.** Num
celular alto, 8 telefones cabem com os 42 inteiros, e ali o piso não decide
nada: com a primeira escrita da cena, a sabotagem do piso de 26 no celular não
teria o que mostrar. Com 16, a conta pediria uns 27, e o piso tem de valer.

**E a primeira rodada de sabotagens achou um defeito da prova, e não do
painel:** com o painel de antes, a cena dos 16 telefones estourava ao rolar a
lista que não existia, e a prova parava ali — sem dizer o que a cena do
celular via. A rodada foi parada, a prova consertada (o passo de rolar é
guardado), e a rodada refeita inteira: *rodada de sabotagens não convive com
edição*.

## As telas abrem numa guia nova (02/11)

Pedido do Rodrigo: *"Com exceção de "Configurações" e "Departamentos e
acessos" que abrem como popup, todas as outras opções ao clicar devem ser
abertas em uma nova guia."* E duas respostas dele, perguntadas antes: a
conversa clicada dentro de uma tela abre **noutra guia, já nela**; e o sino e
a ampulheta da barra lateral **vão junto com o menu**.

| o quê | abre |
|---|---|
| Funil, Tarefas, Esperando resposta e Painel, no menu ⋮ do topo (a Faxina da fila também, até sair em 12/11) | cada um numa guia nova |
| o sino (Tarefas) e a ampulheta (Esperando resposta), na barra lateral | idem |
| o "Ver quais" do resumo do alto | a guia do Esperando resposta |
| a conversa clicada dentro de uma tela (o cartão do funil, a tarefa, o cliente que espera, a linha da faxina) | noutra guia, já nela |
| Configurações e Departamentos e acessos | por cima, nesta guia, como antes |
| Mídias e "Desconectar" ("Marcar todas como lidas" saiu em 12/11) | como antes: não são telas |

**O endereço diz o que a guia é** (`src/guias.js`), e é por isso que o F5 de
uma guia de tela continua na tela:

- `?tela=funil&linha=<telefone>` — uma tela (a `linha` só no Funil: é o funil
  do telefone aberto na barra da guia que o abriu);
- `?conversa=<id>&linha=<telefone>` — uma conversa;
- `?conversa=…&linha=…&tarefa=<id>` — a conversa com a mensagem pronta do
  lembrete na caixa de escrever.

Os nomes não batem com os do link do Vantoro (`telefone`, `numero`, `nome`):
aquele diz com QUEM falar, e estes dizem QUAL conversa ou tela abrir. Um nome
que não é de tela nenhuma abre as conversas, e não uma guia em branco.

**Cada item é um link de verdade** (`<a target="_blank" rel="noopener">`), e
não um botão que chama `window.open`: o Ctrl+clique, o clique do meio e o
"abrir em nova guia" do botão direito funcionam como em qualquer link. O
`noopener` deixa a guia nova sem alcançar esta, e uma guia pesada não trava a
outra. **No celular, os links ganharam os 40 pontos de alvo de dedo**
(`[data-abre-guia]`): virando link, eles tinham ficado com 39, e a regra dos
botões não os via.

### A guia de uma tela é o Zorvin inteiro, só que mais leve

A tela tira do Zorvin os telefones, a equipe, os assuntos e o que o banco
tem, e por isso a guia monta o painel inteiro (`TELA_DA_GUIA`, uma constante
lida do endereço: o endereço de uma guia não muda enquanto ela vive). Mas:

- **não assina o tempo real.** Cada guia assinada recebe cada gravação do
  escritório, e o limite do Supabase é por segundo, somado entre todas — o
  entupimento de 20/10. Nenhuma tela usa o tempo real: o Funil e as Tarefas
  se releem sozinhos, e a Faxina confere antes de cada finalização;
- **não toca aviso nenhum, não pergunta a saúde do sistema nem os lembretes
  das tarefas**: quem avisa é a guia das conversas, e duas guias avisando
  seriam dois sons por mensagem;
- **só a do Esperando resposta pergunta pelos clientes sem resposta, e na
  hora**: a espera de cinco segundos existe para não atrasar a lista de
  conversas, que aquela guia não mostra;
- **abre no telefone do endereço, e não o guarda** como o "último usado":
  senão o F5 da guia das conversas abriria no telefone que o funil escolheu.
  E com duas guias de conversas em telefones diferentes, o Funil clicado numa
  delas é o do telefone DELA;
- **o título é o da tela** ("Funil · Ropelimi Zorvin"), sem o número de não
  lidas: com três guias abertas, é o nome que diz qual é qual;
- **enquanto não dá para saber se o banco tem a tela, ela diz que está
  abrindo** (`data-guia-abrindo="abrindo"`), e sem o recurso no banco (o
  Funil sem o 017) diz que este Zorvin não tem a tela (`"indisponivel"`), em
  vez de desenhar uma tela vazia — que se leria como "ninguém no funil".

**O botão do alto de cada tela fecha a guia** (`fecharAGuia`,
`data-fechar-a-guia`), com um X no lugar da seta "Voltar". O navegador só
deixa fechar a guia que nasceu de um clique e não navegou para lugar nenhum;
recusando (o endereço aberto à mão, um favorito), a guia vira o Zorvin de
sempre, e o botão continua levando de volta às conversas. **O Esc não tira a
tela**: ele a fechava quando ela abria por cima das conversas, e numa guia
própria a tela É a guia — um Esc sem querer no meio da faxina ou de um
arraste no funil fecharia tudo.

### Um aviso só, com quantas guias estiverem abertas

Cada guia de conversa é um Zorvin inteiro, com o tempo real assinado: a
mensagem do cliente chega a TODAS, e todas tocariam o som e mostrariam a
tarja. São duas guardas:

1. **quem chega primeiro avisa** (`reivindicarAviso`). A marca de cada aviso
   fica no armazenamento do navegador, que as guias dividem, e a conferência
   é feita sob a trava do navegador (`navigator.locks`), que deixa uma guia
   por vez entre "olhei" e "marquei". **A marca é da MENSAGEM**, e não da
   conversa: a próxima mensagem avisa de novo;
2. **a conversa que outra guia está mostrando não avisa** (`outraGuiaVendo`).
   Cada guia diz, enquanto está À VISTA, qual conversa mostra, e o anúncio
   vence em 90 segundos (renovado de 30 em 30): a guia que cai sem se
   despedir não cala ninguém para sempre. **A guia escondida atrás de outra
   não conta** — ela não está mostrando nada a ninguém, e uma guia esquecida
   aberta numa conversa calaria os avisos dela enquanto existisse.

### O que uma guia muda, as outras releem

Quando a tela abria por cima das conversas, fechá-la relia o número das
tarefas e a etapa da conversa aberta. Em guias separadas não há "fechar" que
leve a notícia: a guia que muda AVISA (`avisarAsOutrasGuias`, num
`BroadcastChannel`), e as outras releem só o que é delas. A tarefa concluída
na guia das Tarefas sai do número do sino; o cartão movido na guia do Funil
muda a etapa da conversa aberta na guia das conversas.

### A conversa que se manda abrir

A guia nova de uma conversa espera o primeiro telefone ser escolhido, como o
link do Vantoro, abre a conversa pelo caminho do histórico
(`verConversaDoHistorico`, que já levava a aba e a pasta de arquivadas) e
**limpa o endereço**: o F5 dela, depois de a pessoa ir para outra conversa,
não pode voltar sozinho para esta. Com `tarefa`, ela lê o lembrete pelo
NÚMERO — a mensagem no endereço ficaria no histórico do navegador — e põe a
mensagem pronta na caixa (`usarMensagemPronta`, com as perguntas de sempre).
**O lembrete que não veio é dito** (*"A mensagem do lembrete não veio — a
conversa abriu sem ela."*): calado, a caixa vazia se leria como "o lembrete
não tinha mensagem".

### O que mudou dentro das telas

- **a Faxina deixou de guardar a escolha** (`ULTIMA_ESCOLHA`): ela existia
  para quem abria uma conversa e voltava, e hoje a conversa abre noutra guia;
- **as duas abas do Esperando resposta aparecem desde o primeiro desenho**,
  sem número e dizendo "Procurando…", e a tela não se decide pela leitura que
  chega primeiro (`abaDeComeco`: `podeContarAtrasadas` nulo é "ainda não
  sei"). A guia nasce antes de as duas leituras chegarem, e a aba que
  chegasse depois empurraria a outra debaixo do dedo.

### A bancada aprendeu a abrir guias

**A bancada mora na memória de cada guia: duas guias são dois bancos.** As
cenas que dependem do banco que as guias dividem em produção copiam as
tabelas de uma guia para a outra antes do aviso entre elas (`bancoDividido`
e `copiarTabelas`, em `navegador.mjs`). E ganharam: `guiaQueAbre` (a guia que
um clique abre), `abrirATela` e `levarParaAsGuias`; a contagem dos canais do
tempo real (`__CANAIS`); e o atraso só da leitura das minhas que esperam
(`__ATRASO_DAS_QUE_ESPERAM`).

**As provas que abriam telas foram adaptadas, com as conferências
INVERTIDAS, e não apagadas** — o clique na tarefa fechava a tela e abria a
conversa por baixo, e hoje a conversa abre noutra guia e a tela fica; o Esc
fechava a tela, e hoje não a tira. São 23: `a-auditoria-de-07-10`,
`a-auditoria-de-27-10`, `a-contabilizacao-dos-atendimentos`,
`a-conversa-do-historico-abre`, `a-faxina-da-fila`, `a-ia-move-o-funil`,
`a-ia-sugere-o-assunto`, `a-pesquisa-nos-menus`, `as-abas-da-tela-esperando`,
`celular`, `o-acompanhamento-por-etapa`, `o-aviso-de-quem-espera-demais`,
`o-funil-de-cada-telefone`, `o-funil-de-etapas`,
`o-funil-nao-se-desmancha-sozinho`, `o-periodo-e-a-pessoa-do-painel`,
`o-relatorio-do-funil`, `o-relatorio-do-ja-tratei`,
`o-relatorio-por-responsavel`, `os-rotulos-do-grafico-se-leem`, `painel`,
`tarefas-e-lembretes` e `telas`.

**Fica de fora, e é decisão:** a trava das guias (`navigator.locks`) não é
provada. A corrida que ela fecha — duas guias recebendo a mesma mensagem no
mesmo milissegundo — dura microssegundos, e a prova não a reproduz. Sem a
trava, o pior caso é um aviso dobrado, como era antes das guias.

Prova: `as-telas-abrem-numa-guia-nova`, 102 conferências em 10 cenas. **31
sabotagens e 31 pegas**, todas limpas, rodadas em cópias e lidas uma a uma:

- o painel de antes inteiro (41 reprovações — é o pedido reproduzido);
- **os links:** a Faxina sem guia nova (9); o Funil sem o `noopener`; o Funil
  sem o telefone no endereço; o sino sem guia nova (4); o "Ver quais" sem
  guia nova (pega pela `o-aviso-de-quem-espera-demais`); o celular sem os 40
  pontos nos links (pega pela `celular`);
- **a guia de uma tela é leve:** assinando o tempo real; perguntando a saúde
  do sistema; a das Tarefas perguntando os clientes sem resposta; a do
  Esperando esperando os cinco segundos da abertura (4, pega pela
  `as-abas-da-tela-esperando`); guardando o telefone; ignorando o telefone do
  endereço;
- **fechar:** o X sem o encosto; o Esc fechando a guia;
- **um aviso só:** as guias avisando todas (3); a conversa à vista noutra
  guia avisando (2); o anúncio sem olhar a vista;
- **o que uma guia muda:** a guia do funil sem avisar as outras; a das
  conversas sem ouvir o funil; a das Tarefas sem avisar (pega pela
  `tarefas-e-lembretes`);
- **a conversa que se manda abrir:** abrindo na própria guia da tela (2); sem
  a tarefa no endereço (8, pega pela `o-acompanhamento-por-etapa`); o
  endereço sem limpar; o lembrete que não veio, calado;
- **o endereço e o título:** o título sem o nome da tela (6); qualquer nome
  virando tela; a guia do funil sem o 017 tentando desenhar (pega pela
  `o-funil-de-etapas`);
- **as abas do Esperando resposta:** a dos clientes só depois de saber (3); a
  das suas conversas só depois de saber (31); a tela decidindo a aba antes de
  saber das suas conversas (4).

**A primeira rodada achou dois defeitos da PROVA, e não do painel, e foi
refeita inteira** depois do conserto:

- **o Esc que fecha a guia estourava a prova.** A guia fechava no meio do
  `keyboard.press`, e a prova parava ali sem dizer qual conferência viu o
  defeito. Hoje o `press` é guardado, e a conferência diz "a guia fechou";
- **"o X da tela existe" corria com o fechamento.** A conferência era o
  próprio clique, e o Playwright pode dar como falho o clique que fecha a
  página no meio dele — que é justamente o certo. Com três cópias rodando ao
  mesmo tempo, duas sabotagens que nem mexiam no X reprovaram ali. Hoje a
  existência do X é perguntada antes do clique. **Conferir um gesto pelo
  sucesso do clique, num clique que fecha a página, é medir a pressa da
  máquina.**

## A ficha virou uma coluna fixa — e antes ela ESCONDIA a lista

Pedido do Rodrigo em 28/09, com a tela do DataCrazy ao lado: o cadastro à
vista em toda conversa, numa terceira coluna.

**O que havia não era uma coluna escondida.** O botão da ficha TROCAVA a lista
de conversas pela ficha — eram duas colunas, não três. Quem quisesse ver o
cadastro perdia de vista a fila de quem está esperando, que é a tela inteira
do SAC. Por isso a conferência que mais importa nesta rodada não é *"a ficha
apareceu"*, e sim **"a ficha apareceu E a lista continua lá"**.

**E havia um segundo defeito, mais silencioso:** trocar de conversa FECHAVA a
ficha (um `setFichaAberta(false)` no efeito da conversa). Fixa, isso faria o
pedido valer só até o segundo clique.

### São DOIS estados, e não um — por causa do celular

Abaixo de 768px não cabem três colunas: lá a ficha toma a tela inteira, e
nascer aberta faria **abrir uma conversa mostrar o cadastro no lugar da
conversa**. Então:

| | o que vale |
|---|---|
| computador | `fichaFixa` — preferência guardada no navegador, padrão LIGADO |
| celular | `fichaAberta` — o gesto desta vez, que não se guarda |

`fichaVisivel` é derivado dos dois. **Derivar, em vez de corrigir um estado só
num efeito ao redimensionar**, é o que evita o piscar: girar o celular ou
encostar a janela nos 768px não faz a ficha abrir e fechar sozinha.

**A preferência é por navegador, como o som do aviso:** quem atende do monitor
grande quer a ficha à vista; quem atende do notebook de 1280 talvez não — ali
a conversa cai para ~510px. Padrão **ligado** (`!== "nao"`), pela mesma razão
da chave da tarja: ausência é "ninguém escolheu ainda", e o pedido era que ela
ficasse fixa.

**O "X" virou uma seta.** "Fechar" fazia pensar que ela não volta; ela é uma
coluna, como a lista. No celular continua um X, porque lá voltar é o gesto
natural. E **Esc não a recolhe no computador** — Esc fecha o que está POR
CIMA, e uma coluna não está.

### O cache de cinco minutos, e por que ele não é enfeite

Fixa, a ficha passa a consultar o Vantoro **em toda conversa aberta**: numa
manhã de trinta conversas são trinta idas, contra três ou quatro antes. E
essas idas são caras — o Vantoro fica atrás da ponte, que hiberna na Render, e
demora segundos (foi por isso que a ponte ganhou `/vantoro/tempos` em 14/09).

Cinco minutos sai do uso: quem atende volta à mesma conversa várias vezes
enquanto resolve um caso, e é essa ida repetida que o cache corta. Meia hora
seria mostrar cadastro velho depois de alguém tê-lo corrigido noutra tela.

**O botão Atualizar fura o cache**, senão passaria a devolver a resposta
guardada e pareceria quebrado justamente para quem sabe que o cadastro mudou
agora. **E toda gravação esquece a linha** — sem isso, salvar o CPF e voltar
cinco minutos depois mostraria o CPF antigo, a tela desmentindo o que a pessoa
acabou de fazer.

### Duas armadilhas de prova que esta rodada rendeu

**Abrir a ficha RENOMEIA a linha da conversa.** `ligarContatoAoCadastro` grava
o nome do cadastro no contato e a lista acompanha na hora — a conversa que se
chamava "Deus" passa a se chamar "ANDREIA CRISTINA MARTINS" no instante em que
a ficha carrega. Escrevi a prova endereçando por nome e ela ficou esperando
para sempre por um texto que a própria ficha tinha apagado. **Dentro da lista,
endereçar por posição ou por `data-`.**

**E `.count()` não mede o que se vê.** A sabotagem que devolvia o defeito — a
ficha escondendo a lista — **passou**, porque o painel esconde a coluna com
`display:none` e as linhas continuam no documento. É o mesmo engano registrado
em 16/09 na prova da busca, com outra roupa. Hoje a prova pergunta
`isVisible()`.

**E uma terceira, sobre o meu próprio script de sabotagem:** ele contava
linhas "FALHA" e dizia VAZOU para uma sabotagem que **derrubava a prova
inteira** com um estouro. Prova que estoura também reprovou — e eu quase fui
consertar o painel por causa disso.

Prova: `a-ficha-fica-fixa`, 17 conferências, 7 sabotagens e 7 pegas.

### E a conversa ganhou espaço, dois dias depois de a ficha chegar

Com a ficha fixa, o Rodrigo usou um dia e voltou com duas coisas.

**A lista encolheu de 380 para 360px — e eu tinha escrito 320.** Os 380 foram
medidos em 16/09, quando a tela tinha DUAS colunas; com três, a conversa tinha
caído para ~590px a 1360. Pus 320 afirmando neste arquivo que era *"o menor
valor que ainda não corta nada"*, **e a prova me desmentiu**: a 320 a marca
ficava com 96px para um nome que pede 134, e a tela voltou a dizer
**"Ropelimi Zo"** — o mesmo defeito registrado em 16/09, reintroduzido por eu
não ter medido de novo depois de encolher a coluna.

**Quem manda na largura da coluna é a LINHA DA MARCA**, e a conta é esta, a
1360:

| | px |
|---|---|
| a marca | 134 |
| "Nova conversa" + filtro de quem + menu ⋮ | 34 cada |
| a pílula da ordem, **sem o ícone** | 82 |
| quatro vãos de 3 | 12 |
| **total** | **330**, mais 20 de recheio = **350 de piso** |

**E a pílula da ordem NÃO tem largura fixa:** "Recentes" custa 53 de texto,
"Antigas" 44 e **"Esperando" 62**. Quem manda é a mais larga — medir com a de
hoje e concluir que cabe é o defeito voltando no dia em que alguém trocar a
ordem, sem ninguém ligar uma coisa à outra. A prova passou a somar a
diferença da mais larga antes de comparar.

**O ícone da pílula saiu**, e é ele que paga 17px dos 38 que faltavam. O que
não podia sair é a PALAVRA: o controle sempre escreve a ordem, contrato antigo
com prova própria. O enfeite era o desenho.

**Por que não dá para ir a 320:** não há de onde tirar os 38px. A fita de
filtros tem **18px livres** e a ordem pede 95; a linha da marca já está no
menor tamanho que o ponteiro acerta. Abaixo de 350 é preciso **tirar** algo do
topo, e isso é decisão do Rodrigo.

O número está num lugar só (`LARGURA_DA_LISTA`), porque duas provas o medem.

**E o cabeçalho da conversa invadia a ficha.** Relato com foto: a lupa da busca
aparecia POR BAIXO da coluna. Medido: o bloco do nome **já tinha encolhido a
zero** (na foto vê-se o avatar e nenhum nome) e os botões sozinhos passavam da
borda — os dois ESCRITOS, "Marcar como não lida" e "Já tratei", custam ~280px
dos ~550 que a fila precisa.

Apertado, os dois viram **ícone** (`cabecalhoApertado`). Não somem: continuam
com `title` e `aria-label`, e no celular continuam escritos dentro do menu ⋮.
A conta é de LARGURA, e não de medir o DOM — medir exigiria desenhar, medir e
redesenhar, e os rótulos piscariam a cada conversa aberta.

**E o `overflow: hidden` do cabeçalho é ENCOSTO, não o conserto.** Quem faz
caber é a conta acima; ele existe para que um botão novo, num dia em que
ninguém refez essa conta, seja **cortado na borda** em vez de ir pintar por
cima da ficha — que é o defeito relatado, e que ninguém lê como "falta espaço
aqui".

**E foi ele que fez uma sabotagem VAZAR.** Eu tinha escrito a conferência como
*"o cabeçalho termina antes de a ficha começar"* — e a sabotagem que nunca
aperta **passou**. Duas razões, e as duas dizem a mesma coisa: a fila é
`flex`, então faltando espaço ela **espreme o bloco do nome** em vez de
empurrar alguém para fora; e o que ainda sobrasse o `overflow` cortaria ali
dentro. A borda nunca tem como estourar.

**O que se mede é o NOME**, que é o que a foto mostrava: o avatar e nada ao
lado. Medido a 1280, com os rótulos escritos à força, o último botão terminava
**16px antes** da ficha e o nome tinha ficado com **39px** (apertado ele fica
com 166). É a régua de sempre desta casa — *medir a coisa certa, e não a coisa
próxima* —, e valeu para as duas provas que mediam a borda.

**E a 1360 com a ficha aberta o cabeçalho passou a ser o apertado** — a
conversa fica com 610px, abaixo dos 620. Os dois botões viram ícone, e o
bloco do nome ganha 246px em vez de 119. É a troca certa: o que está nesse
bloco é o número que o cliente vê chegar, e **responder pelo número errado
não tem desfazer**; o que os botões perdem é o rótulo à vista, que continua
no `title`, no `aria-label` e escrito por extenso no menu ⋮ do celular.

**A prova `lida` pegou isso, e ela estava certa.** Ela nasceu antes de existir
a terceira coluna e exige *"a palavra escrita, não só um tique"* a 1360. Hoje
ela roda as cenas de sempre com a ficha **recolhida** — onde a palavra cabe —
e ganhou uma cena com a ficha **aberta**, que confere o outro mundo: o botão
continua lá, continua clicável e continua DIZENDO a palavra. Sem essa cena,
apertar o cabeçalho poderia um dia virar "some o botão" sem nenhuma prova ver
diferença.

### E o cabeçalho passou a cortar coisa — dois relatos no dia seguinte

**O primeiro era o encosto que eu tinha acabado de pôr.** *"Quando clico em
marcar tags não estão aparecendo as tags, está com algum erro no layout."*
O `overflow: hidden` do cabeçalho recorta **todos** os descendentes, e os
menus ancorados nele são descendentes. **Medido:** o menu de etiquetas pedia
**139px de altura e mostrava 21** — só a faixa "MARCAR TAGS".

E ele **nunca chegou a ser necessário**: a fila é `flex` e, faltando espaço,
ela espreme o nome em vez de transbordar (é o que a própria medição de 28/09
já mostrava, com o último botão terminando 16px ANTES da ficha). O encosto só
cobrava. **Régua que fica: `overflow: hidden` não é encosto numa barra que
ancora menus** — ele não escolhe o que corta.

**O segundo:** *"com a ficha aberta o nome do cliente está sendo cortado"* —
a tela dizia **"ELANE GO…"**. E a medição mostrou um degrau que piorava:

| janela | conversa | rótulos | o nome recebia |
|---|---|---|---|
| 1280 | 528 | ícones | **166** |
| 1366 | 614 | ícones | 252 |
| 1440 | 688 | **escritos** | **199** |

**Alargar a janela de 1366 para 1440 PIORAVA o nome**, porque os rótulos
voltavam e custavam ~127px — tirados de quem não podia pagar. O teto de 620
decidia isso sem perguntar nada sobre o nome.

**Hoje a conta parte do nome**, que tem piso de **230px** (medido na fonte da
tela: "ANDREIA CRISTINA MARTINS" pede 225, "ELANE GOMES TEIXEIRA" 194). São
TRÊS formas, e é o piso que escolhe:

| espaço | a fila |
|---|---|
| sobra | os dois botões **escritos** |
| aperta | os mesmos, em **ícone** (`cabecalhoApertado`) |
| não cabe | **recolhe no ⋮** (`cabecalhoRecolhido`) |

```
1180 → conversa  428 | ⋮ recolhido | nome 344
1280 → conversa  528 | ⋮ recolhido | nome 444   (era 166)
1366 → conversa  614 | ícones      | nome 252
1440 → conversa  688 | ícones      | nome 326   (era 199)
1600 → conversa  848 | escritos    | nome 359
1920 → conversa 1168 | escritos    | nome 679
```

**Recolher NÃO é esconder, e essa é a decisão.** O menu ⋮ já existia no
celular com TODAS as ações escritas por extenso; trazê-lo para o computador
troca seis ícones mudos por um menu que diz o nome de cada coisa. O que não
podia continuar sendo espremido é o bloco do nome, porque é nele que está **o
número que o cliente vê chegar**.

**Uma cópia só**, pelo mesmo motivo do controle da ordem: o conteúdo do ⋮ é o
mesmo nos dois mundos. Duas escritas divergiriam, e divergir aqui é uma ação
existir num tamanho de janela e sumir no outro.

**E "recolher não é esconder" foi mais fácil de dizer do que de fazer.** A
prova `o-cliente-e-um-so` roda a 1280 e reprovou: o selo verde do histórico —
o que avisa que **outro telefone atende este mesmo cliente** — ficou de fora
do menu na primeira escrita. Recolhido, ele sumia, e duas pessoas voltariam a
atender a mesma pessoa sem saber uma da outra. Hoje o número vai junto do
item escrito. **Ao mover um controle para o menu, o que precisa ir junto é o
que ele DIZ, e não só o que ele faz.**

### O menu de filtros abria fora da tela

Terceiro relato do dia: *"ao clicar em Grupo e depois clicar novamente para
voltar para Todas as conversas, as opções estão cortadas"* — na foto, lia-se
"…versas", "…Concluída".

**Geometria, e só aparece com a fita QUEBRADA.** O menu era `right: 0`
ancorado na própria pílula. Com as 181 não lidas do escritório a fita quebra
em duas linhas e a pílula passa a começar colada na borda da coluna; um menu
de 250px que TERMINA ali começa fora da tela. **Medido, com a fita forçada a
quebrar: antes `left −63`, agora `left 72`.**

**E `left: 0` na pílula não serve:** com a fita numa linha só ela fica a
~258px da borda, e 258+250 estoura a coluna pelo outro lado. Quem ancora é a
**fita**, que tem a largura da coluna e não se move.

**O menu continua sendo FILHO da pílula no documento** — é isso que faz o
clique dentro dele contar como "dentro" e não fechar o que a pessoa acabou de
abrir. Mudou só o ponto de referência, via `position: relative` na fita.

### Três coisas que as provas me ensinaram nesta rodada

**`null < 70` é verdade em JavaScript.** A conferência de `a-ficha-fica-fixa`
perguntava `larguraDoMarcar < 70` para dizer "o botão virou ícone". Com o
botão recolhido no ⋮ aquilo virou `null < 70`, que é `0 < 70` — ela **passou
sem medir nada**. Hoje pergunta a FORMA, pelo nome.

**Eu escrevi uma conferência que proibia o comportamento certo.** Pedi que
alargar a janela nunca encolhesse o espaço do nome — mas de 1280 para 1366 o
nome cai de 444 para 252, e está certo: ali a fila sai do ⋮ e volta solta.
O que não pode é o nome abaixo do piso, ou a forma ANDAR PARA TRÁS. É isso
que está conferido.

**E um erro meu de processo, que quase me fez consertar o que não estava
quebrado:** rodei `cp src/Painel.jsx /tmp/P.bak` **enquanto** um lote de
sabotagens ainda escrevia nesse arquivo. O backup guardou uma sabotagem, e
todo "restaurar" depois disso a devolvia — a prova passou a reprovar falando
de um botão que a sabotagem tinha tirado. **Backup de sabotagem se tira antes
de começar, de uma cópia conferida, e nunca com outra rodada em voo.**

**E os cliques dela são GUARDADOS**, o que não é zelo: `locator.click()` num
elemento que não existe estoura a prova inteira depois de 30 segundos, e uma
prova que estoura não diz QUAL conferência pegou o defeito — some a lista
toda. Duas das cinco sabotagens tinham "pego" assim, e aquilo é uma pega que
não se pode ler.

Prova: `o-cabecalho-nao-corta-o-que-importa`, 25 conferências, **5 sabotagens
e 5 pegas** (3, 9, 2, 6 e 2 conferências reprovando, todas limpas). Ela mede
**o que está PINTADO** (`elementFromPoint`), e não o retângulo: foi exatamente
por isso que o menu de tags media 139px de altura enquanto a pessoa via 21 —
`getBoundingClientRect` não sabe que um ancestral está recortando.

### O link da OS na ficha (11/11)

Pedido do Rodrigo, com a foto da ficha: *"em 'Ficha no Vantoro', colocar um
link para abrir a OS do Cliente"*. A caixa "ORDEM DE SERVIÇO · ABERTA" dizia as
pendências e não levava a lugar nenhum.

- **"Abrir a OS"** (`data-abrir-a-os`), na linha do status, à direita, abre a
  tela da ordem no Vantoro (`/cadastro/ordem/<id>/`, a `core_ordem` de lá)
  numa aba nova, com `noopener noreferrer`, como a ficha completa;
- **o endereço sai de `enderecoNoVantoro`**, e o número vai escapado;
- **só com o número da ordem**: o Vantoro manda `ordem_servico.id` desde a
  ficha de sempre (`_resumo`). Sem ele (um Vantoro de antes), a caixa fica, e
  o link não;
- **lá, qualquer pessoa entrada vê a ordem** (só `login_required`); mexer nela
  é de quem a puxou, ou de quem administra. Lido no código do Vantoro em 11/11.

Prova: `o-link-da-os-na-ficha`, 30 conferências: o link pintado, na linha do
status e dentro da ficha, o clique que abre a aba nova, sem o número, sem a
ordem, o número escapado, a ficha na gaveta (1100) e o celular (390).

### O repasse pendente ao abrir a conversa (27/11)

**Desde 05/12 a faixa e a caixa vêm do DANF** (a aba Repasses do Vantoro), e
não mais do Andon, a pedido do Rodrigo, como as etiquetas automáticas do
repasse. O formato não mudou (`repasse: { estado, aberto, pago, lancamentos }`,
Vantoro 664, `danf.repasse_do_cliente`): conta só o repasse ao cliente (o
saldo a abater não entra); pago é a situação "pago", e em aberto as outras
("pendente", "aguardando pagamento"); o pago leva a data do pagamento, e o em
aberto, a previsão. A faixa diz "(em aberto no Danf)". O que está escrito
abaixo sobre o Andon é a história.

Pedido do Rodrigo: *"Todos os clientes que tiverem repasse precisa aparecer
ao abrir a conversa, informando que tem repasse pendente e o valor do
repasse. Esse repasse é a "DESPESA EM ABERTO" que é puxada da aba "Andon"
dentro da ficha do cliente no Vantoro."*

- **A ficha completa do Vantoro manda `repasse`** desde o Vantoro 598
  (`GET /vantoro/cliente/:id`, a `_ficha` de lá): `{ estado, aberto, pago }`,
  ou nulo sem o Andon configurado ou com ele fora do ar;
- **ao abrir a conversa de um cliente ligado à ficha**
  (`clienteDaConversa`), o painel pergunta, e com o repasse em aberto mostra
  uma faixa âmbar logo abaixo do alto da conversa (`data-aviso-de-repasse`):
  **"Repasse pendente: R$ 1.234,50"** (despesa em aberto no Andon);
- **só o em aberto ganha faixa**: o pago é dito pela etiqueta automática
  "Repasse pago" (a ponte, script 077), e o nulo é "não sei", e não "não
  tem";
- **uma ida por cliente a cada cinco minutos**, como a ficha, e duas
  aberturas juntas esperam a mesma (`src/repasse.js`);
- **a resposta guarda de qual cliente é**: a de A, chegando atrasada, não
  aparece na conversa de B;
- **sem Vantoro, e no contato sem ficha, nada**: nem faixa, nem pergunta.

Prova: `o-repasse-ao-abrir-a-conversa`, 32 conferências: a conta direto na
função; a faixa pintada com o valor; pago, Andon fora do ar e sem ficha sem
faixa (e sem pergunta); voltar sem perguntar de novo; o celular a 390; e sem
Vantoro. A sabotagem que tira o guardado é pega.

**Na ficha, só o repasse ao cliente, com a data (27/11).** O caso do Rodrigo:
um cliente com "DESPESAS PAGAS" de R$ 2.400, dos quais R$ 400 foram a comissão
do advogado associado; o repasse ao cliente foi R$ 2.000. *"Não leve em
consideração as DESPESAS PAGAS e DESPESAS EM ABERTO, e sim os repasses ao
cliente, pagos ou em aberto, que estão nos lançamentos … junto com a data do
lançamento."*

- **O Vantoro conta só o repasse ao cliente** (Vantoro 600,
  `andon.eh_repasse_ao_cliente`: despesa de origem DANF, ou categoria com
  "repasse" e "cliente"), e manda cada lançamento (`repasse.lancamentos`: a
  data, o valor e a situação; o pago pela data do pagamento, o em aberto pela
  do vencimento). A faixa e as etiquetas seguem a mesma conta, sem mudança aqui;
- **a Ficha no Vantoro ganhou a caixa "Repasse ao cliente"**
  (`data-repasse-na-ficha`, logo depois do selo da blindagem): Pago, A pagar e
  uma linha por lançamento (`data-repasse-lancamento`, com a data dd/mm/aaaa e o
  valor). Sem repasse nenhum, nem a caixa; o Andon fora do ar (nulo), também não;
- **a busca por telefone devolve o resumo, sem repasse nem blindagem**, e por
  isso a ficha completa os dois pela ficha inteira (`/vantoro/cliente/:id`,
  `completarComAFichaInteira`). É a mesma pergunta da faixa, guardada uma vez
  por cinco minutos (`lerFichaInteira`, em `src/repasse.js`): a faixa e a caixa
  não perguntam duas vezes. Só o que se mostra muda; o que se edita, não.

Prova: a cena 6 de `o-repasse-ao-abrir-a-conversa` (a caixa, os dois valores,
as datas e os valores de cada lançamento, pintada).

### O selo da blindagem na ficha (25/11)

Pedido do Rodrigo: *"Preciso de alguma forma saber qual cliente já está
blindado ou não."*

**A regra é do Vantoro**, e não daqui: `core/blindagem.py` e a tela Blindagem
de lá (`/cadastro/blindagem/`), escritas com o escritório em 13/11 e com o
ajuste do Max em 16/11. Blindado é o cliente em que **cada ação distribuída**
(com número de processo, não arquivada) tem a procuração específica
**assinada há menos de um ano** e **juntada no processo** (marcada no Vantoro
por quem protocolou). Só assinada, a ação está "assinada, falta juntar".

**A ficha do Vantoro manda `blindagem`** (`GET /clientes/<id>`, e as respostas
do pré-cadastro e da edição): `estado` (`completa`, `parcial`, `pendente` ou
`sem_acao`), `total`, `blindadas`, `falta_juntar`, `vencidas`,
`sem_procuracao`, `porcentagem` e `validade_dias`. O estado é a mesma conta
das abas da tela de lá (`blindagem.aba`). **A busca não leva a blindagem**:
seria uma ida ao banco por achado. **A ponte não mudou**: ela repassa a ficha
como vem.

| o estado | o selo (`data-blindagem`) |
|---|---|
| `completa` | verde, "Blindagem completa · as 3 ações com a procuração juntada" |
| `parcial` | âmbar, "Blindagem parcial · 1 de 3 ações blindadas", e embaixo o que falta: "1 blindada · 1 assinada, falta juntar · 1 vencida (mais de 1 ano)" |
| `pendente` | vermelho, "Blindagem pendente · nenhuma procuração nas 3 ações" |
| `sem_acao` | cinza, "Sem ação distribuída · nada a blindar por enquanto", sem link |

- **No alto da ficha, antes da ordem de serviço**, com o ícone do escudo, a
  borda da cor do estado e o `title` que explica a regra;
- **"Ver no Vantoro"** (`data-blindagem-link`) abre a **tela Blindagem** de
  lá já pesquisada pelo nome do cliente (`/cadastro/blindagem/?q=<nome>`),
  numa aba nova, com `noopener noreferrer`. Pedido do Rodrigo, no mesmo dia:
  *"quero que abre a tela de Blindagem, já com o cliente pesquisado, para
  facilitar o usuário a clicar e ir direto para o local onde fazemos as
  procurações específicas"*. A primeira escrita abria a ficha do cliente
  (`#juntada`). A busca de lá é **pelo nome**, por trecho, e olha todas as
  abas (`core/views_blindagem.py`): um homônimo aparece junto, com o nome
  inteiro na linha. O nome vai escapado e sem os espaços de sobra; sem nome,
  a tela sem pesquisa. **Nada mudou no Vantoro**;
- **os nomes são os das abas da tela do Vantoro**, para as duas telas dizerem
  a mesma coisa;
- **sem `blindagem` na resposta (um Vantoro de antes), e com um estado que o
  Zorvin não conhece, nenhum selo**: a falta do selo não pode se ler como "não
  blindado";
- **a cor é a de texto do tema** (`verdeTexto`, `ambarTexto`, `erroTexto`),
  que passa no contraste nos dois temas. As contas sem tela moram em
  `src/blindagem.js`.

**Medido no banco do Vantoro em 25/11, só contando:** 1.910 clientes com ação
distribuída e **nenhuma juntada marcada**, ou seja, ninguém com blindagem
completa ainda. 101 têm todas as procurações assinadas e em dia, 316 parte,
138 só vencidas, 1.355 nenhuma. O Rodrigo está automatizando a juntada.

**As etiquetas "Blindagem" (53 clientes) e "Blindagem Concluída" (7)** são a
mesma pergunta respondida à mão, e já discordavam do Vantoro: das 7
concluídas, só 4 tinham todas as procurações assinadas. A recomendação dada
ao Rodrigo é aposentá-las com o selo no ar.

**Fica de fora, e é decisão:** o selo na linha da lista de conversas e no
alto da conversa (pediria a blindagem de cada cliente na lista, uma ida ao
Vantoro por conversa), e um filtro por blindagem.

Prova: `a-blindagem-na-ficha`, 66 conferências em dez cenas: a conta direto
na função; as quatro respostas (com a cor, o resumo, as partes e o link);
o nome na pesquisa (escapado, sem os espaços de sobra, e sem nome);
só assinadas; sem a blindagem e com um estado desconhecido; a gaveta (1100) e
o celular (390 e 360); e o tema escuro. Do lado do Vantoro,
`core/tests_a_blindagem_na_ficha.py` (11 testes).

**11 sabotagens e 11 pegas**, rodadas uma a uma (e a prova sem sabotagem
passou inteira): sem o selo (o painel de antes); o "sem ação distribuída"
com link; a completa em âmbar; as partes sem o "falta juntar"; o selo depois
da ordem de serviço; o estado desconhecido virando selo; a falta da
blindagem virando "pendente"; o link sem `noopener`; a linha sem quebrar (o
link sai da ficha na gaveta e no celular); o resumo da parcial sem o total;
e a cor escrita à mão, sem o tema (no escuro, o verde fica com 2,1:1). E as
duas do link para a tela Blindagem: o link de antes, para a ficha (6
reprovações), e o nome sem arrumar os espaços (1). No
Vantoro, **5 sabotagens e 5 pegas**: sem o "sem_acao"; a busca levando a
blindagem; a aba sem o "parcial"; a edição sem a blindagem; e a conta sem
reaproveitar os processos que a ficha já trouxe (uma ida a mais ao banco).

### As observações do cadastro (01/10)

Pedido do Rodrigo em 30/09: *"Na Ficha do Vantoro, no Zorvin, precisa
aparecer as Observações também"*.

**Não precisou de nada no Vantoro nem na ponte.** Lido no código do Vantoro
antes de mexer: `Cliente.observacoes` já saía na ficha (`_resumo`) e já
estava em `CAMPOS_EDITAVEIS`; a ponte só repassa. O Zorvin simplesmente não
desenhava o campo.

**Uma seção própria, ABERTA**, que nasceu logo depois da identificação e
**subiu para o alto da ficha em 13/10**, a pedido do Rodrigo (ver "A ordem da
ficha", mais abaixo). É onde o escritório escreve o que não cabe em campo
nenhum, e observação que ninguém vê não serve de aviso — uma seção fechada
no fim da ficha seria o mesmo que não ter trazido o campo.

**Caixa de várias linhas** (`multilinha`), e não um campo de uma linha: as
observações vêm do Vantoro em parágrafos, e um `<input>` as juntaria numa
linha só — e gravaria assim de volta, apagando os parágrafos de quem
escreveu lá. A sabotagem que troca a caixa pelo campo de uma linha é pega
por cinco conferências.

**O campo que não veio não vira caixa vazia.** Um cadastro aberto sem a
chave desenharia a caixa em branco, e o que se digitasse ali SOBRESCREVERIA
no Vantoro as observações que existem e não chegaram. Então a ficha diz que
o campo não veio e não deixa editar — a régua das senhas, que para quem não
pode vê-las não vêm vazias: não vêm.

**Gravar manda só o que mudou**, pela conta que já existia (`salvar`):
editar a profissão não regrava as observações, e vice-versa.

Prova: `as-observacoes-na-ficha`, 21 conferências, **6 sabotagens e 6
pegas** (o campo que não existe; a seção fechada; o campo de uma linha; sem
a guarda da chave ausente; gravar mandando tudo; as quebras de linha
sumindo).

**Ainda em aberto, e é decisão:** o visual POR DENTRO da ficha não mudou. Ela
já é sanfonada como a do DataCrazy (hoje Observações, Identificação, Endereço
e Origem — a seção Acessos saiu em 13/10);
apertar as linhas em rótulo-e-valor na mesma linha foi deixado para depois de
o Rodrigo ver a coluna fixa na tela — em vez de eu adivinhar o que "parecido
com o DataCrazy" quer dizer por dentro.

### O que foi digitado na ficha não some na troca de conversa (09/10)

Relato do Rodrigo: *"quando eu salvo algo nas observações dentro da Ficha do
Vantoro, tudo o que eu escrevi não está ficando salvo depois que eu saio da
ficha e entro novamente"*.

**Gravar funcionava**, e isso foi conferido nos três lados antes de mexer: o
Vantoro grava `observacoes` (`editar`, `CAMPOS_EDITAVEIS`), a ponte repassa, e
a prova `as-observacoes-na-ficha` manda o texto inteiro. **O que se perdia era
o que NÃO tinha chegado a ser gravado**, por dois caminhos:

| o caminho | o que acontecia |
|---|---|
| escrever e trocar de conversa sem salvar | a ficha é REMONTADA a cada conversa (07/10), e o digitado ia junto, sem uma palavra — o "Salvar no Vantoro" fica depois de todas as seções, fora da vista de quem escreve nas observações, lá no alto |
| salvar e trocar de conversa ANTES de a gravação terminar | a ficha nova lia o cadastro de antes da gravação, mostrava o texto velho — e o guardava no cache de cinco minutos |

O segundo é exatamente *"saio e entro novamente, e não está salvo"* com o
texto **gravado** no Vantoro — e com a ponte hibernando, a gravação leva
segundos. **Foi a prova que o achou**, ao montar a cena da corrida.

**Hoje o que não foi salvo fica guardado, POR CADASTRO** (`rascunhosDaFicha`),
enquanto a página estiver aberta, e volta quando a ficha abre de novo — com a
frase *"Você deixou alterações sem salvar nesta ficha"*. **O botão de salvar
gruda no pé da coluna** (`data-salvar-ficha="pendente"`) enquanto há algo por
salvar, com **Descartar** ao lado, que pergunta; sem nada por salvar ele volta
a ser o botão de sempre, no lugar de sempre.

**Recolher a ficha não descarta mais, e por isso não pergunta** — a frase
antiga (*"fechar agora descarta o que foi digitado"*) passaria a mentir.
**Atualizar continua descartando, e perguntando**: é o gesto de trocar o
digitado pelo que está no Vantoro.

**Só na memória, e não no navegador:** a ficha tem as senhas do SERASA e do
GOV, e elas não podem ficar no disco de uma máquina do escritório. Recarregar,
fechar a aba ou sair com algo por salvar **pergunta antes** (`beforeunload`) —
de qualquer ficha, mesmo recolhida, porque o rascunho mora no módulo e não
nela.

**O rascunho é do cadastro, e não da conversa:** o da ANDREIA não aparece na
ficha do JOSÉ. **E só voltam os campos que vieram** no cadastro: o que não veio
não vira campo editável (a régua das observações de 01/10), e um rascunho não
pode furar isso.

**"Mudou" é UMA conta** (`camposMudados`): o que vai ao Vantoro ao salvar, o
que o rascunho guarda e quando o botão avisa. Três contas discordariam na hora
errada.

**A corrida tem duas peças, e as duas são provadas:**

- **o rascunho só some com a ficha montada**, quando ela vê o cadastro igual
  ao digitado — `salvar` não o apaga por conta própria. Se a ficha nova leu o
  cadastro de antes, é o rascunho que mantém o texto na tela, com o aviso;
- **a resposta perguntada antes de uma gravação não vai para o cache**
  (`geracaoDaFicha`: cada gravação conta uma, e a resposta que chega depois
  dela é usada pela tela que perguntou, sem ser guardada). E a gravação
  esquece o cache **ao começar e ao terminar**: só no começo, a leitura feita
  no meio dela seria guardada.

Prova: `a-ficha-guarda-o-que-nao-foi-salvo`, 44 conferências, com uma ponte de
mentira que demora (1,2 s para gravar, 2,5 s para ler) e devolve o cadastro
**como estava quando o pedido chegou** — o que um banco faz com uma leitura
começada antes da gravação. **12 sabotagens e 12 pegas**, todas limpas: o
painel de antes inteiro (23 reprovações — é o relato reproduzido); o rascunho
que não volta; o que não é guardado; `salvar` apagando o rascunho (a
corrida); recolher descartando; Descartar sem perguntar; o botão que não
gruda; sair sem perguntar; o rascunho de um cadastro aparecendo noutro; o
Atualizar que não descarta; a resposta de antes da gravação guardada; e a
gravação que só esquece o cache ao começar.

**A cena 3 da prova `ficha` foi INVERTIDA, e não apagada.** Ela exigia que
recolher a ficha com algo digitado perguntasse antes — certo quando recolher
descartava. Hoje ela confere que recolher NÃO pergunta e que o digitado VOLTA
ao abrir de novo: o que ela protege continua o mesmo, o digitado não sumir
sem aviso.

**E uma armadilha de prova que este conserto criou:** com algo por salvar,
recarregar a página pergunta antes (`beforeunload`), e o Playwright RECUSA
essa pergunta sozinho quando ninguém está ouvindo — o `page.reload()` da cena
seguinte esperou 30 segundos por uma página que não ia recarregar, e a prova
estourou. **Cena que deixa a ficha com algo por salvar descarta ao terminar**
(e tira antes o ouvinte de `dialog` que ficou sem uso, senão ele recusa a
pergunta do Descartar primeiro).

### A ordem da ficha: as senhas embaixo do nome, as observações no alto (13/10)

Pedido do Rodrigo: *"em 'Ficha no Vantoro', os acessos preciso colocar
embaixo do Nome completo do cliente, antes do E-mail. As Observações podem
ficar mais acima, antes da Identificação."*

**A ordem agora:** Observações → Identificação (… CPF, Nome completo,
**Senha SERASA, Senha GOV**, E-mail …) → Endereço → Origem. **A seção
"Acessos" saiu**: as duas senhas eram tudo o que ela tinha.

**O que muda para quem olha a tela:** para quem o Vantoro manda as senhas,
elas ficam à vista em toda ficha aberta. Antes era preciso abrir a seção.

**À vista, as senhas precisaram da guarda do campo que não veio.** O Vantoro
não manda as senhas a quem não pode vê-las (a régua de 01/10), e a ficha, no
lugar delas, desenhava uma caixa VAZIA e editável — escondida, até aqui,
numa seção fechada no fim da ficha. No alto, ela convidaria a digitar por
cima da senha que está lá, e o que se digitasse ia ao Vantoro ao salvar. Se
o Vantoro aceita essa gravação de quem não pode ver a senha, não conferi: o
código dele não estava ao alcance desta sessão. A guarda vale do mesmo
jeito.

**A senha que não veio é uma caixa cinza** escrita "Não veio do Vantoro", no
desenho do "WhatsApp desta conversa", que é o jeito da ficha de dizer "isto
não se edita aqui". O porquê vai no `title`. Uma frase de três linhas por
senha, no alto de toda ficha de quem não pode vê-las, seria ruído que se
aprende a pular.

**A conta da seção não conta o que não veio**: "3/7", e não "3/9". Contar
diria "falta preencher" sobre uma senha que talvez esteja lá. Seção sem nada
que se edite daqui não mostra conta.

**Só as senhas e as observações têm a guarda** (`naoVeio`). Estendê-la a
todo campo mudaria a ficha de quem recebe um cadastro sem alguma chave — e,
sem ler o Vantoro, não dá para saber quais chaves ele deixa de mandar.

Prova: `a-ordem-da-ficha`, 29 conferências, **11 sabotagens e 11 pegas**,
todas limpas, rodadas em cópias:

- a ficha de antes inteira (21 reprovações — é o pedido reproduzido);
- as senhas de volta numa seção fechada;
- as senhas depois do e-mail;
- as senhas antes do nome;
- as observações de volta para depois da identificação;
- sem a guarda das senhas;
- a conta contando o que não veio;
- a identificação nascendo fechada;
- a caixa cinza sem o porquê;
- salvar mandando tudo;
- a senha que não veio com a frase longa das observações.

A conferência de `as-observacoes-na-ficha` que pedia a seção logo depois da
identificação foi **INVERTIDA, e não apagada**.

## Finalizar sem assunto, só na Ropelimi (31/12)

Pedido do Rodrigo: *"Apenas para o cliente Ropelimi, ao finalizar uma conversa,
não precisa ter o assunto tratado, não precisa de um motivo, apenas finalizar e
reabrir."* A chave é do banco (`zorvin_palavras.finalizar_pede_assunto`, script
101 da ponte), lida em `vocabulario.js`; só o `false` escrito dispensa a janela.
Sem a coluna, ou sem conseguir ler, a janela aparece, como sempre.

- "Finalizar" grava no clique (`finalizarSemAssunto`), com `assunto_id` nulo: é
  o mesmo registro, então finaliza e conta nos relatórios. "Reabrir" é sempre o
  "para continuar", com protocolo novo (`reabrirSemJanela`).
- **O clique duplo**: os dois são o mesmo botão, no mesmo lugar. O segundo clique
  a menos de 700 ms do primeiro é ignorado, senão reabriria o que acabou de
  finalizar.
- Sem janela, o erro vai para o aviso do alto.
- O histórico diz "finalizou", sem etiqueta. A seção "Assuntos do Já tratei" e o
  cartão "Por assunto" vazio não aparecem onde a chave está desligada.

Prova: `finalizar-sem-assunto`.

## A assinatura nas mensagens (30/12)

Pedido do Rodrigo, ao ver a assinatura num grupo da Ropelimi: *"Por padrão não
pode aparecer a assinatura, pois isso é personalizado para o cliente Canaverde e
Aguiar"*, com a escolha nas configurações. A tela é
`src/AssinaturaDasMensagens.jsx`, em Departamentos e acessos → Departamentos e
telefones: **Desligada**, **Só em grupos**, **Só nas conversas** e **Grupos e
conversas**, para o Zorvin inteiro (`zorvin_palavras.assinatura`), e uma escolha
diferente por departamento (`departamentos.assinatura`; nula = igual), que só
aparece com mais de um departamento. Grava no clique e relê do banco. Quem
assina é a ponte (script 100; ver "A assinatura se escolhe" no CLAUDE.md dela),
que relê a cada 10 segundos. Sem o 100 no banco, a seção não aparece.

Prova: `a-assinatura-das-mensagens`.

## As palavras da casa — "advogado" não serve para todo comprador

O painel dizia **"advogado" em nove frases**. Para o escritório está certo; para
uma clínica, uma imobiliária ou uma equipe de vendas, o programa fala de uma
profissão que não é a deles.

**Onde elas ficam, medido em 15/09:** Configurações → *Importar histórico* e
Configurações → *Contatos*. **Não na primeira tela** — ela dizia "ATENDENDO COMO"
(até 04/11) e lista nomes de telefone. Escrevi a prova supondo o contrário e ela reprovou
três vezes, falando de um rótulo que não existe lá. Ao mexer nisso, **olhe onde
a palavra aparece de verdade antes de escrever a conferência.**

**Uma delas quase ficou para trás:** "No celular **do advogado**: abra a
conversa → ⋮ → Mais…". Um extrator de texto visível baseado em `>…<` não a
pegou, porque ela tem um `<b>` no meio. Varrer por `grep` de `advogado` foi o
que a achou — e é a frase da tela de instruções, onde o comprador mais presta
atenção.

**E o que NÃO se troca:** `origem === "advogado"` aparece vinte vezes no
`Painel.jsx` e é **valor gravado no banco** — é o que separa mensagem da equipe
de mensagem do cliente. Trocar junto quebraria as bolhas de todas as conversas.

A palavra mora em `zorvin_palavras` (script 003, no repo da ponte) e é trocada
numa seção da tela de administração — **não por SQL**, porque quem compra o
programa não cola SQL, e palavra que exige chamar o fornecedor para ser trocada
é palavra fixa.

**Sem a tabela, tudo como antes**: `vocabulario.js` cai em "advogado", e a seção
de administração nem aparece (sem a linha, o "Salvar" não teria o que
atualizar). Esta é a **única** leitura do painel que pode desenhar ausência sem
avisar, e por um motivo que não vale para nenhuma outra: a ausência aqui é uma
palavra igual à de sempre, e não um dado que sumiu.

**O gênero é guardado, não deduzido.** "o advogado" / "a médica", "dono" /
"dona", "selecionado" / "selecionada". Deduzir da terminação erraria em
"gerente", "assistente", "representante".

**"Processo" não entrou, e é decisão**: toda frase visível com essa palavra está
atrás de uma porta do Vantoro, que é o sistema do próprio escritório — onde a
palavra é sempre "processo". Um botão para trocá-la seria um botão que ninguém
pode usar.

**Sobra da etapa anterior, consertada junto:** a caixa de busca dizia "Buscar
por nome, mensagem, CPF ou processo", e CPF e processo vinham **só** do cadastro
do Vantoro (o que vai ao banco é nome, os dois nomes alternativos e número).
Escondido o cadastro, ela prometia duas coisas que não faz — e prometer busca
por CPF é pior do que não oferecer: quem digita o CPF e não acha conclui que o
cliente não está no sistema.

Prova: `o-vocabulario`.

**A palavra de fábrica de uma instalação nova é "telefone" (03/12).** Pedido do
Rodrigo, para vender o Zorvin: *"ao invés de 'advogado' poderia mudar para um
padrão do tipo 'usuário' ou 'telefone'"*. Quem troca é o script 083 da ponte,
só na instalação do zero e só se a palavra continua a de fábrica (ver "O ramo
da instalação (script 083, 03/12)" no CLAUDE.md da ponte, que também tira o
jeito de advocacia das regras do Quazar). **O escritório continua com
"advogado".** "Telefone" e não "usuário": a palavra fala de quem é dono de uma
linha da barra lateral, e "usuário" é a pessoa da equipe. Duas frases não se
liam com ela, e ganharam a forma própria em `comoFalar` (`doCelular`,
`voce`): "No celular desse telefone" e "qual nome é o seu (quem usa o
telefone)". Com qualquer outra palavra, a de sempre. `PADRAO` continua
"advogado": é o que vale num banco sem a tabela, que é o do escritório.
Prova: a cena "A palavra de fábrica de uma instalação nova" de
`o-vocabulario`.

## O aviso de mensagem nova — o som, e a quem ele interessa

Pedido da equipe em 15/09: poder **escolher o som**, e ser avisado **das
conversas em que a pessoa interagiu**.

**O que havia:** um bipe fixo de 880 Hz, e o aviso filtrado pelo **telefone
aberto** na barra lateral. A atendente que respondeu um cliente ontem na linha
do Dr. B não era avisada quando ele voltava a escrever — bastava ela estar
olhando a linha do Dr. A. O aviso chegava a quem estava **à vista**, e não a
quem estava **atendendo**.

### As regras (eram três; a do responsável entrou em 13/10)

| Situação | Avisa? | Por quê |
|---|---|---|
| Eu já respondi nessa conversa | **sim**, em qualquer telefone | é o pedido |
| **A conversa tem responsável** | **só o responsável** | é dele; ver "O aviso vai para o responsável (13/10)", mais abaixo |
| Outra pessoa atende | não | aviso que não pede ação de quem lê se aprende a ignorar, e aí o próximo passa batido junto. **Quem saiu do escritório não conta** (04/11): a conversa em que só ela respondeu avisa todo mundo — ver "E quem sai devolve as conversas, e o aviso a esquece" |
| **Ninguém atendeu ainda, e sem responsável** | **sim, todo mundo** | é a primeira mensagem de um lead: sem dono, e sem aviso ela fica sem resposta |

A última é o **contrapeso**, decidida pelo Rodrigo: "só as minhas" ao pé da
letra calaria justamente a mensagem que ninguém pode perder.

**"Participei" sai das próprias mensagens** (`enviado_por_id`), e não de uma
função nova no banco — que exigiria um script a mais para rodar. No dia em que
isto foi escrito o Supabase estava fora do ar, o que deixa claro o valor de um
recurso de tela não depender de um passo manual.

**Uma pergunta por CONVERSA, não por mensagem**, guardada em
`deQuemEhAConversa`. E o próprio tempo real mantém o guardado em dia: quando um
colega responde, essa mensagem chega a todos os painéis, então dá para marcar
ali que a conversa deixou de ser órfã sem perguntar nada ao banco. Responder
marca na hora (`inserirNaFila`), porque o tempo real levaria segundos e nesse
intervalo o cliente pode responder.

**A leitura que falha AVISA assim mesmo.** Sem saber de quem é a conversa, o
erro barato é um som a mais; o caro é calar a mensagem de um cliente por causa
de uma oscilação de rede. É a armadilha nº 2 aplicada a um aviso.

### O som

`avisos.js`, cinco opções **sintetizadas pelo navegador** — nenhum arquivo,
nenhuma ida à rede. Um MP3 baixado por pessoa a cada abertura é a mesma conta
que zerou a franquia de banda e suspendeu o workspace em 21/08 (armadilha nº 6
do CLAUDE.md da ponte).

A escolha mora no **navegador** (`localStorage`), e não no banco: é preferência
de quem está sentado ali, e responde na hora mesmo com o banco fora do ar.
**"Sem som" não desliga o aviso**, só o barulho — a notificação e o selo
continuam, e é isso que separa a opção de simplesmente baixar o volume da
máquina.

### O pato, e a chave da tarja

Dois pedidos do Rodrigo em 25/09: um **som de pato**, e poder **desligar as
notificações** que aparecem quando chega mensagem.

**O pato obrigou a receita a crescer.** Os quatro sons eram frequências fixas;
um grasnado é uma **descida** de tom — começa agudo e cai depressa. Tocado como
os outros sai um bipe grave, que não é um pato. Entraram dois campos
**opcionais**: `ate` (a descida, por rampa exponencial na frequência) e
`filtro` (um passa-baixa que tira o áspero da onda dente de serra, que sozinha
soa mais a campainha quebrada do que a bicho). **Sem eles, os quatro sons de
sempre saem exatamente como saíam** — e a prova tem uma cena só para isso.

E são **dois** grasnados: "quá-quá" se reconhece, "quá" sozinho não.

Continua valendo o que já estava escrito aqui: **nenhum arquivo**. O pato é
sintetizado como os outros, e custa zero byte — um MP3 por pessoa a cada
abertura é a mesma conta que zerou a franquia de banda em 21/08.

**A chave da tarja NÃO é o "Sem som", e não podia ser.** "Sem som" tira o
barulho e deixa a notificação; a chave tira a notificação e deixa o barulho.
São duas incomodações diferentes — quem trabalha de fone quer o contrário de
quem senta numa sala silenciosa —, e uma opção só obrigaria a desligar as duas
para se livrar de uma. **O selo verde de não lidas continua nos dois casos:**
desligar o aviso é escolher não ser interrompido, não escolher não ser avisado.

**O padrão é LIGADO**, e a leitura é `!== "nao"`: armazenamento vazio (primeira
abertura, janela anônima, cache limpo) é "ninguém escolheu ainda", e isso
avisa. Tratar a ausência como desligado calaria justamente quem nunca pediu
para ser calado.

**A chave é perguntada dentro de `notificarDesktop`**, e não em quem chama: é a
única porta por onde a tarja sai, e num lugar só ela não é esquecida no dia em
que aparecer um segundo motivo para notificar. Ela lê o **armazenamento**, e
não um estado do React — a função vive fora do componente, e vale também para
uma segunda aba do Zorvin aberta na mesma máquina.

**A chave de liga/desliga virou `Chave.jsx`.** Ela morava dentro de
`Departamentos.jsx`; copiá-la para a tela de Avisos seria plantar a próxima
divergência, pela mesma razão que tirou `numeros.js` de dentro do painel.

### O "quac" — a segunda tentativa, e por que a primeira era um bipe

Relato do Rodrigo em 28/09: *"preciso que seja um 'Quac', que é mais parecido
com um pato mesmo"*. Ele estava certo, e dá para dizer o que faltava sem
recorrer a gosto — são **três** coisas que separam um grasnado de um bipe, e a
primeira receita tinha uma:

| | 1ª versão | agora |
|---|---|---|
| onda áspera | dente de serra | igual |
| **contorno do tom** | só **desce** (560→250) | **salta** 240→620 e despenca a 190 |
| **ressonância** | passa-**baixa** | passa-**faixa** em 1 kHz, Q 2 |

**O contorno é o que mais importa.** Num grasnado o tom pula para cima num
piscar e cai — a subida é o "qua", a queda é o "c". Só descendo, o ouvido lê
"bipe grave": é a mesma nota com outra pressa. O `pico` é alcançado em **12%**
da duração, e esse número é o que faz dela um SALTO; esticada, vira sirene.

**E o passa-baixa era o filtro errado para a tarefa.** Ele só abafava — tirava
o áspero e não punha nada no lugar. O que dá o timbre nasalado é uma
ressonância estreita perto de 1 kHz, que realça os harmônicos de cima e apaga
o resto: isso é passa-**faixa**, e o `Q` é a largura dela. O volume subiu
junto, e não é gosto: um passa-faixa joga fora quase toda a energia fora da
banda.

**O espião da prova precisou crescer junto, e nos dois pontos.** Ele guardava
`desceuAte` e **cada rampa sobrescrevia a anterior** — com duas rampas, a
subida ficava invisível. E contava filtros sem olhar o **tipo**, então
passa-baixa e passa-faixa eram a mesma coisa para ele. Sem as duas correções,
a prova aprovaria de volta exatamente o som que o Rodrigo pediu para trocar —
e a sabotagem confirma: devolvendo a receita antiga, as quatro conferências
novas reprovam.

**Um limite que fica escrito: quem escreve isto não ouve.** Dá para garantir
pelos números que a onda, o contorno e a ressonância são os de um grasnado;
não dá para garantir que soa como um. O julgamento é de quem aperta a prévia,
e o volume em especial foi estimado.

Prova: `o-pato-e-a-chave-do-aviso`, 31 conferências, 7 sabotagens e 7 pegas.
Ela **espiona o feitio do som**, e não só "tocou": contar osciladores diria que
houve som, e um bipe também é som — o que separa o pato é a onda, a descida e o
filtro, então é isso que fica registrado. E o vigia `provas-que-reprovam` pegou
uma conferência minha que usava `.every` sem conferir o tamanho: numa lista
vazia ela diria "não houve filtro" num cenário em que não houve nada.

### O pato virou uma gravação, e isso foi uma rendição medida

**Quatro tentativas de sintetizar um grasnado, quatro reprovadas** — e a
rodada das três vozes de uma vez saiu, nas palavras do Rodrigo, *"pior que o
primeiro"*.

A causa não é ajuste de número: um oscilador com filtro faz **tom moldado**, e
um grasnado de verdade é em boa parte **chiado**, que nenhum oscilador produz.
Insistir era continuar na família "campainha" gastando as tentativas de quem
tem de ouvir por mim. **Quando quem escreve o som não pode ouvi-lo, o caminho
é pedir o arquivo.**

**O arquivo que chegou não é o que foi usado.** Medido antes de mexer:

| | |
|---|---|
| duração | **3,0 s** — o grasnado vai de 0,22 s a 0,39 s |
| ou seja | **94% era silêncio** |
| canais | estéreo, inútil num aviso e o dobro do tamanho |
| pico | **0,94**, perto de estourar, contra 0,07–0,20 dos outros avisos |

Ficou: **185 ms, mono, 22 kHz, 8 KB**.

**E é um "quá" SÓ — decisão do Rodrigo, contra o que estava escrito aqui.**
Desde 25/09 este arquivo afirmava, em três lugares, que *"quá-quá se reconhece
e quá sozinho não"*. Era raciocínio meu sobre um som que eu não ouço; ele
ouviu a gravação repetida e pediu um só. As conferências foram **invertidas, e
não apagadas** — escritas ao contrário, são o que impede o segundo grasnado de
voltar numa limpeza futura. **O encosto perdeu o segundo junto**, senão a
falha do arquivo devolveria exatamente o que ele pediu para tirar, e ninguém
ligaria uma coisa à outra.

**Por que um arquivo não repete o desastre de 21/08.** Lá a franquia do
Supabase zerou porque cada atendente rebaixava fotos e áudios **das conversas**
de hora em hora. Aqui são 8 KB servidos pelo **próprio site** — não passa pelo
Supabase —, baixados uma vez e guardados pelo navegador até a próxima
publicação, **e só por quem escolhe o pato**: a busca acontece no primeiro
toque, não na abertura do painel. A régua que fica: **som de aviso pode ser
arquivo, desde que servido daqui, pequeno, e buscado só quando usado.**

**A receita sintetizada FICOU, como encosto.** Falhando a busca — rede caída,
publicação pela metade —, o aviso sai sintetizado em vez de não sair. Aviso
mudo é indistinguível de "ninguém escreveu".

**E os ids que saíram continuam sendo entendidos** (`APELIDOS`): quem tivesse
escolhido uma das três candidatas cairia no "Toque" em silêncio. Som trocado
sem avisar é pequeno e tem um sintoma que não aponta para a causa — "meu som
mudou sozinho".

#### O volume deixou de ser palpite, e me corrigiu DUAS vezes

Para comparar timbres é preciso que todos toquem na **mesma altura**: em
alturas diferentes ganha o mais alto, e não o melhor. Então `montarSom` saiu de
dentro de `tocarAviso`, e a prova `o-volume-dos-avisos` desenha **o mesmo
grafo** num `OfflineAudioContext` — que devolve as amostras em vez de
mandá-las para a caixa de som — e mede RMS e pico. Uma segunda escrita da
receita dentro da prova mediria um som que não é o que toca.

| o que eu estimei | o que era | erro |
|---|---|---|
| `pato-macio` a 0,16 | 0,077 | **2,08x alto** |
| a gravação a 0,12 | 0,051 | **2,35x alto** |

Duas vezes, e nas duas eu errei para o **mesmo lado**. Ouvido não se substitui
por intuição.

**A régua do volume se sustenta sozinha:** a gravação tem de sair na mesma
altura do **encosto**, que é a receita cujo volume o Rodrigo aprovou em 25/09
(o que ele reprovou foi o timbre). Assim o dia em que a busca falhar não é um
susto ao contrário.

E a prova põe um **teto** para o futuro (nada perto de saturar, nada acima de
0,2 de RMS): um som novo com o volume trocado de 0,2 para 2 passa em qualquer
revisão de código e só é descoberto por uma pessoa de fone, no susto.

Provas: `o-volume-dos-avisos` (12 conferências) e `o-pato-e-a-chave-do-aviso`
(37), com **5 sabotagens e 5 pegas**. A conferência que mais importa é *"e
NENHUM oscilador"*: o defeito mais provável agora é o arquivo não sair na
publicação, e **o encosto funciona bem demais para alguém notar sozinho**.

### A galinha — e a quinta tentativa de sintetizar bicho (01/10)

Pedido do Rodrigo depois do pato: vaca, porco, galinha e gato. **A galinha
ele mandou** (um trecho de 4,45 s do clipe "Pó Pó Pó", pedindo "um único
pó"); os outros três ele não tinha, e pediu que eu fizesse.

**Vaca, porco e gato foram reprovados — "não gostei dos sons" — e saíram.**
Desta vez não foram oscilador: foram sintetizados fora do navegador por
**fonte-e-filtro** (pulsos de pregas vocais com o tom subindo e caindo, as
ressonâncias da boca abrindo e fechando, aspereza e sopro), gravados em
arquivo, com o espectro conferido — o arco do "miau", o grave do mugido, as
fungadas do porco. **O feitio estava certo e não bastou.** É a quinta
tentativa de fabricar bicho nesta casa, depois das quatro do pato, e a régua
é a mesma de 28/09, agora sem exceção: **quem não ouve o som não o fabrica —
pede a gravação.** Serve qualquer coisa de onde se ouça o bicho (vídeo,
áudio de WhatsApp, desenho); cortar e limpar é comigo. A prova
`os-bichos-do-aviso` tem uma conferência para eles não voltarem do mesmo
jeito numa limpeza futura.

**Os arquivos foram mandados para ele ouvir ANTES de mesclar**, e é isso que
fica como processo: a reprovação chegou antes de ir para a equipe, e não
depois. (A primeira tentativa de mandar foi como anexo no chat, e ele
perguntou *"como vou ouvir se você ainda não mesclou?"* — o anexo passou
despercebido. Ao mandar som para ouvir, **diga onde ele está**.)

**A galinha é UM "pó", e SÓ A VOZ** — o segundo pedido dele, depois de ouvir
a primeira versão com a música por baixo. A música saiu por um **separador
de voz** (UVR, modelo `Kim_Vocal_2`, rodado pelo `audio-separator` com o
modelo baixado do GitHub), e não por filtro: a voz e as notas da música
ocupam as mesmas frequências, e filtro que tira uma tira a outra.

**E o separador corrigiu uma leitura minha.** O trecho tem dois "pó"
alternados, e eu supus que os dois eram a galinha. A faixa da voz trouxe só
o de ataque seco: **o "ó" grave era instrumento.** Dos sete "pó" da voz
ficou o de 0,91 s — o de mais voz e menos música no original (63%, contra
41% do que eu tinha usado na primeira versão) e que começa depois de
silêncio. **300 ms, mono, 22 kHz, 13 KB.** O trecho inteiro não foi para o
repositório. A receita era `sons/cortar-a-galinha.py`, que refazia o arquivo
**byte por byte** a partir da faixa da voz.

**O volume sai do pato**, que é o volume aprovado: a galinha toca a 1,08x a
altura dele, e o encosto na mesma altura do arquivo (0,99x). A prova
`o-volume-dos-avisos` deixou de conferir "o pato" e passou a conferir **todo
som que é arquivo**, lido da própria receita (`arquivo`): o próximo bicho
entra nas conferências sem ninguém lembrar de acrescentá-lo.

Prova: `os-bichos-do-aviso`, 19 conferências, **8 sabotagens e 8 pegas**
(o arquivo com nome errado; a galinha que some da lista; ela dez vezes mais
alta; o encosto vazio; o "Sem som" antes dela; a vaca sintetizada de volta;
a mensagem nova tocando o pato no lugar do escolhido; **o arquivo antigo,
com música**). A do nome errado importa porque o encosto toca no lugar, e
funciona bem demais para alguém notar sozinho.

**A última vazou primeiro, e ensinou o de sempre:** devolver a galinha com
música passava em tudo — mesma duração, mesmo tamanho, mesmo volume. O que a
separa da certa é o CONTEÚDO, e nenhuma medida de tela o vê. Hoje a prova
confere a **impressão digital** do arquivo que a receita faz; trocá-lo de
propósito é refazer pela receita e trocar o número na prova.

### A galinha e o gato gravados (02/10) — e por que o "pó" saiu

**O "pó" de 01/10 não ficou.** O Rodrigo pediu *"mais agudo"*; mandei três
versões (subindo 3, 5 e 7 semitons) e ele respondeu *"nenhuma ficou boa"* —
e mandou **outra gravação de galinha**, pedindo *"use ele"*. No meio do
trabalho mandou também **uma de gato**. As duas entraram nesta rodada, e o
miado sintetizado de 01/10 voltou como gravação.

**O tratamento é pouco, de propósito.** As duas vêm limpas (fundo 70–80 dB
abaixo do som, sem música) e são o som que ELE escolheu; mexer no timbre seria
trocar o som dele por um palpite de quem não ouve. **Fica o som inteiro** — as
duas partes do cacarejo ("có" curto e "cóóó" longo, 723 ms) e o miado desde o
"m" baixinho (711 ms) —, sai só o silêncio das pontas, estéreo vira mono e
24 kHz vira 22,05. Uma receita só para as duas: `sons/cortar-gravacao.py`,
que refaz os arquivos **byte por byte**.

**As pontas se medem em relação ao trecho mais alto DO PRÓPRIO arquivo**, e
não por uma régua fixa: o gato veio gravado bem mais baixo que a galinha
(pico 0,05 contra 0,14), e a régua fixa da primeira escrita (-50 dB) cortaria
o "m" do miado. Pela régua relativa (32 dB abaixo do mais alto) o miado
começa no "m" e fica de fora um estalinho que a gravação tinha depois dele.

**A lição das tentativas, agora com sete:** quatro do pato, a rodada de
vaca/porco/gato sintetizados, o "pó" cortado de um clipe e as três versões
mais agudas dele — todas reprovadas. **O que ele aprova é gravação que ele
mesmo escolheu.** Quando o pedido for "outro bicho" ou "mudar este", o
primeiro passo é pedir a gravação, e o trabalho daqui é cortar, limpar e
acertar o volume — não fabricar.

**O volume sai do pato**: galinha e gato tocam a 1,19x a altura dele, e cada
encosto na mesma altura do seu arquivo (1,06x e 1,01x). O encosto da galinha
ganhou **duas notas**, como as duas partes do cacarejo.

Prova: `os-bichos-do-aviso`, 29 conferências, **8 sabotagens e 8 pegas** (o
arquivo do gato com nome errado; o gato que some da lista; **os arquivos da
galinha e do gato trocados um pelo outro**; o gato sem encosto; a galinha dez
vezes mais alta; a vaca sintetizada de volta; o "pó" antigo de volta; a
mensagem nova tocando o pato). A troca entre os dois só a impressão digital
pega: eles têm a mesma duração, e tudo o mais que se mede de fora passaria.

**E o assobio, no mesmo dia** — o primeiro aviso que não é bicho, e entrou
pelo mesmo caminho: gravação que ele mandou, cortada pela mesma receita
(`sons/cortar-gravacao.py`), um "fiu-fiuuu" de 771 ms entre 1 e 2,3 kHz.
Toca na altura do pato como os outros (1,19x), com o encosto em duas notas
de onda pura (0,96x). **Um limite que fica escrito:** RMS igual não é altura
igual para o ouvido, que é mais sensível em 1–2 kHz do que no grave do
miado — o assobio pode soar mais agudo de ouvir na mesma medida. Se ele
achar alto, o número é o `volume` da receita, e a prova `o-volume-dos-avisos`
aceita de 0,67x a 1,5x do pato. Na prova `os-bichos-do-aviso` ele entrou na
lista `BICHOS`; trocar o arquivo dele pelo do gato é pego pela duração e
pela impressão digital.

**E o cachorro, logo depois**, pelo mesmo caminho: um latido só, 365 ms — o
rosnadinho grave do começo (~450 Hz) fica, porque é o começo do latido. Na
altura do pato (1,19x), encosto em duas notas ásperas (0,98x). Com ele,
`os-bichos-do-aviso` tem 49 conferências e `o-volume-dos-avisos` 40.

### A etiqueta da notificação

Era `tag: "zorvin"` para tudo: cada aviso **substituía** o anterior, então dois
clientes escrevendo ao mesmo tempo viravam **um** aviso — o segundo apagando o
primeiro sem deixar rastro. Hoje a etiqueta é por conversa, e o título traz o
nome de quem escreveu (dois avisos dizendo "Nova mensagem" não dizem a qual
conversa ir).

Prova: `o-aviso-de-mensagem-nova`, 15 conferências, 5 sabotagens e 5 pegas. Ela
**espiona** o som e a notificação em vez de desligá-los — uma bancada que os
silenciasse aprovaria um painel que nunca avisa ninguém.

**E a cena do cliente novo usa uma conversa que ainda não existe.** Escrevi
primeiro reaproveitando uma conversa da bancada, e ela reprovou: aquela já tinha
histórico com autor, então era de alguém. A conferência dizia medir "cliente
novo" e media outra coisa — e o cenário de verdade é este mesmo, porque cliente
novo escrevendo cria uma conversa que nenhum painel conhece.

### O aviso vai para o responsável (13/10)

Pedido do Rodrigo logo depois de a distribuição entrar: *"pode fazer o aviso
só para quem recebeu"*. Com a distribuição ligada o cliente novo já chega com
dono, e avisar a equipe inteira de uma conversa que tem dono é o aviso que
não pede ação de quem lê.

**Uma pergunta nova entre as de 15/09, e é a ORDEM que decide**
(`esteAvisoMeInteressa`): participei → avisa; tem responsável → só ele;
outra pessoa participou → não; ninguém e sem dono → todo mundo. **Participar
vem primeiro**, porque é o pedido de 15/09: quem respondeu numa conversa da
colega continua sendo avisado nela.

**Vale para TODO responsável**, e não só o que a distribuição pôs — e isso
fechou um buraco que ninguém tinha relatado: quem recebia uma conversa
**passada adiante** ficava calado, porque outra pessoa tinha respondido nela.

**O dono é perguntado a cada aviso, e não guardado** como a participação: ele
muda (passar adiante, assumir, a distribuição), e um dono guardado e velho
calaria a pessoa errada.

#### A corrida, e a espera de 2,5 segundos

A ponte grava a mensagem e **só depois** pergunta ao banco quem a recebe
(até 04/11 ela ainda desarquivava a conversa no meio; desde então a conversa
arquivada continua arquivada — ver o CLAUDE.md da ponte). A primeira mensagem de um
cliente novo chega aos painéis **antes do dono** — e sem cuidado ela avisaria
todo mundo, que é exatamente o que o pedido quer calar.

Então, **num departamento com a distribuição ligada**, a conversa órfã e sem
dono espera `ESPERA_DA_DISTRIBUICAO_MS` e pergunta de novo. Chegou o dono, vale
ele; não chegou (ninguém no rodízio, a ponte lenta), **avisa todo mundo** —
o lead sem aviso é o pior desfecho. **A espera é SÓ onde a distribuição está
ligada**: sem ela o dono não vem, e esperar atrasaria à toa o aviso de todo
cliente novo.

**Os 2,5 s são estimados, e não medidos em produção**: entre a mensagem e o
dono a ponte fazia duas idas ao banco (desarquivar e distribuir), de ~100 a
300 ms cada; desde 04/11 é uma só (a distribuição), e os 2,5 s ficaram, com
mais folga. Errando para menos, o custo é um som a mais para a equipe — o
comportamento de antes —, e não um aviso calado.

**A decisão corre POR FORA do tratador do tempo real**, e sai **antes** da
consulta do telefone. Esperada no tratador, ela seguraria pelos segundos da
espera a entrada da conversa nova na lista — o cliente novo apareceria
atrasado justamente para quem vai atendê-lo. E depois da consulta do telefone,
as duas idas ao banco somariam os seus tempos antes do som: foi a prova de
15/09 (`o-aviso-de-mensagem-nova`) que pegou, na primeira escrita.

**Uma pergunta por conversa de cada vez** (`decisoesEmVoo`). Perguntar o dono
a cada aviso tem um custo: um cliente que manda vinte fotos seguidas seriam
vinte perguntas iguais no mesmo instante, por cada pessoa da equipe. Enquanto
a pergunta de uma conversa está em voo — e ela inclui a espera —, as
mensagens seguintes dela usam a mesma resposta; terminada, a próxima pergunta
de novo. **Juntar não é guardar.** Medido na cena "sem a função" de
`selos-em-rajada` (a que vem depois de recarregar a página): **56 idas** ao
banco para 20 mensagens sem a junção, **18** com ela.

**E a cena principal da `selos-em-rajada` NÃO vê isto**, o que eu supus ao
contrário: a conversa que ela acompanha é uma em que a sessão já respondeu, e
a participação guardada responde sem ir ao banco — 20 mensagens, **2 idas**,
com ou sem a junção. Quem cobra a junção é a cena 9 da prova nova, numa
conversa da colega.

**Aberta durante a espera, a conversa não avisa** — a pessoa já está vendo a
mensagem. **E a leitura que falha avisa**, nas três perguntas: a do dono, a da
participação e a da distribuição (esta não espera: avisa na hora). É a
armadilha nº 2 aplicada a um aviso. **Sem a coluna do 008, a regra de antes.**

**O limite, dito ao Rodrigo:** a conversa de quem está de férias só avisa essa
pessoa. A chave *"recebe conversas novas"* para as NOVAS; as que já são dela
continuam sendo dela — o caminho é passar adiante.

#### Duas mentiras da bancada, e uma minha

**`not()` era cano vazio.** O painel pergunta *"alguém da EQUIPE já escreveu
aqui?"* com `.not("enviado_por_id", "is", null)`; devolvendo tudo, a mensagem
do próprio cliente contava como resposta da equipe, e **o cliente novo deixava
de avisar**. O painel estava certo. A prova de 15/09 nunca viu isso porque o
cliente novo dela nasce sem mensagem nenhuma na tabela.

**A bancada lê a linha ao RESPONDER, e não ao perguntar** — o atraso vem antes
da leitura. Com os 700 ms das conversas, a primeira pergunta pelo dono já
voltava com o dono gravado 400 ms depois da mensagem, e a cena da corrida
passava **sem a espera existir**. Hoje ela roda com `__ATRASO_UNIFORME = 60`
e a ponte de mentira leva 1 s para gravar o dono: só a espera separa o certo
do errado. **Uma corrida só é medida se o evento cair DEPOIS da resposta da
primeira pergunta.**

**E o texto da aba Avisos saiu grudado na primeira escrita**: no JSX a quebra
de linha colada a um `<b>` some, e "numa conversa" + quebra + `<b>sem
responsável</b>` virava **"numa conversasem responsável"**. Uma busca pela
palavra "responsável" passava; a prova confere a frase.

Prova: `o-aviso-vai-para-o-responsavel`, 25 conferências, **12 sabotagens e 12
pegas**, todas limpas, rodadas em cópias junto com `o-aviso-de-mensagem-nova`:

- o dono ignorado;
- sem a espera;
- a espera sempre;
- a decisão esperada no tratador;
- a decisão depois da consulta do telefone;
- a falha do dono calando o aviso;
- sem reler depois da espera;
- o dono perguntado antes da participação;
- o dono guardado;
- sem conferir a conversa aberta;
- o texto antigo da aba;
- a rajada sem junção.

**A decisão depois da consulta do telefone só a prova de 15/09 pega**, com
quatro reprovações. É o defeito da primeira escrita: o aviso chega atrasado e
cai na cena seguinte dela.

## O áudio em 2x (02/10)

Pedido da equipe (Jenifer): *"colocar x2 nos áudios do Zorvin"*. Um botão ao
lado do tocador de cada bolha de áudio, que anda **1x → 1,5x → 2x → 1x**, como
o do WhatsApp, e sempre escreve a velocidade de agora.

**Uma escolha só, para todos os áudios** (`velocidadeDoAudio.js`), guardada no
navegador como o som do aviso. Trocada numa bolha, todas acompanham na hora;
cada bolha com o seu estado faria duas bolhas da mesma conversa tocarem em
velocidades diferentes.

**A velocidade é posta DUAS vezes, e as duas importam juntas:** o navegador
devolve `playbackRate` ao `defaultPlaybackRate` sempre que carrega o arquivo —
e o arquivo só carrega no primeiro play. Então a bolha põe as duas, e põe de
novo no `loadedmetadata`. **As duas sabotagens que tiram uma delas VAZAM, com
razão**: uma cobre a outra. A que tira as duas é pega ("continua em 2x depois
de carregar o arquivo").

Prova: `o-audio-em-2x`, 15 conferências, **7 sabotagens de verdade e 7 pegas**
(o rótulo que muda sem o tocador; sem aplicar ao trocar; sem guardar; só 1x e
2x; qualquer valor guardado aceito; cada bolha por si; as duas camadas do
carregamento tiradas juntas). Os áudios são plantados pela prova
(`__SEMENTE`): a bancada não tem nenhum.

### A transcrição, ao clicar (05/10) — e sozinha desde 31/10

Pedido da equipe junto com o 2x. Decidido com o Rodrigo: pelo **Groq**
(Whisper, ~US$ 0,04 por hora de áudio), **ao clicar** no botão
**"Transcrever"** embaixo do tocador. Quem fala com o Groq é a **ponte**
(`POST /transcrever`), onde mora a chave `GROQ_API_KEY`; a bolha só pede.

**O texto guardado aparece direto.** A ponte grava em `mensagens.transcricao`
(script 015), e a conversa lida com `*` traz o campo: quem abrir depois lê o
texto sem botão e sem pagar de novo. O estado da bolha é só o desta sessão,
para o texto aparecer na hora do clique.

**O erro é dito na bolha**, com a frase da ponte (que diz o que fazer — a chave
que falta, o limite do Groq), e o botão fica, oferecendo tentar de novo. **A
bolha provisória e o áudio sem arquivo não oferecem transcrever**: a ponte não
teria o que ler.

Prova: `transcrever-o-audio`, 22 conferências, com a ponte fingida pela prova.

**E a PR saiu com uma sabotagem dentro — a terceira vez desta forma.** Uma
rodada de sabotagens foi interrompida no meio, e o `catch` da bolha ficou
`void e`: o erro da ponte sumia calado, e o botão continuava dizendo
"Transcrever" como se nada tivesse acontecido. Eu conferi o arquivo depois da
interrupção e não vi; **a integração contínua viu**, nas duas conferências da
cena do erro. A régua escrita em 30/09 vale também para o commit, e não só
para a cópia de referência: **depois de uma rodada de sabotagens
interrompida, rode a prova inteira ANTES de fazer o commit.**

### E sozinha, assim que chega (31/10)

Pedido do Rodrigo, da lista de recomendações: *"Vamos trabalhar nas suas
recomendações! Pode mandar bala na primeira"*. Desde 31/10 **a ponte
transcreve sozinha todo áudio que chega** (os dos últimos sete dias, de 20 em
20 segundos — ver o CLAUDE.md dela). A medição que derrubou o "só ao clicar"
de 05/10: nos 14 dias até 31/10, 161 dos 388 áudios de clientes (41%) já
tinham sido transcritos no clique, e transcrever todos custava uns US$ 0,10.

O painel acompanha em três lugares:

| onde | o que mudou |
|---|---|
| a bolha do áudio | o texto aparece **sozinho**, pelo tempo real: o tratador de UPDATE de `mensagens` passou a copiar `transcricao` (e `transcrita_em`). Sem isso, o texto só apareceria para quem reabrisse a conversa, e o botão continuaria oferecendo pagar de novo |
| a lupa da conversa | procura também no que foi **dito** (`casaNaMensagem`, em `buscaNaConversa.js`): no banco, numa segunda pergunta ao mesmo tempo (`imatch` em `transcricao`), e na tela |
| a busca da lista | a conversa achada por um áudio (o motivo `'audio'` do script 040 da ponte) mostra o trecho com **🎤** no lugar do 💬, e abre no áudio |

**O botão "Transcrever" continua**, para o áudio de antes da janela da rodada
e para quando ela não conseguiu. O clique durante a rodada não paga duas
vezes: a ponte junta os dois pedidos.

**Duas perguntas, e não um `or`.** O padrão sem acento tem colchetes, barras e
vírgulas, que dentro de um `or` do PostgREST precisariam de aspas e escapes —
e um escape errado ali seria uma busca que não acha nada, calada. As duas
respostas viram uma lista só (`juntarAchados`), sem repetir a mesma mensagem.

**Três desfechos da parte dos áudios**, e cada um diz o seu:

| o banco | a lupa |
|---|---|
| sem a coluna (o 015 não rodou) | procura só no texto, **calada** — a coluna que falta não é uma falha (`TRANSCRICAO_NO_BANCO`, pela régua de `TEM_NOME_DO_CADASTRO`) |
| a pergunta dos áudios falha | `data-busca-sem-os-audios`: o escrito foi procurado inteiro, e os áudios só na tela — "procurei só na tela" seria mentira pela metade |
| a do texto falha | a frase de sempre (`data-busca-so-na-tela`) |

**No ícone da lista, o 🎤 sai do banco, e não da tela.** O trecho guardado em
`achadosMsg` já leva o 💬 ou o 🎤, e a linha o mostra como veio: o 💬 escrito
na hora de desenhar daria "💬 🎤 …". **Sem o 040 da ponte, nada muda**: o banco
nunca diz `'audio'`.

Prova: `a-transcricao-chega-sozinha`, 32 conferências, com uma conversa
plantada — um áudio de 400 dias atrás já transcrito, 130 mensagens depois dele
(a conversa abre com as 120 últimas, então ele fica fora da tela), uma
mensagem escrita e um áudio novo sem texto. A bancada ganhou
`__TRANSCRICAO_PELA_PONTE` (a ponte grava a transcrição, com o UPDATE do tempo
real), a busca nos áudios na `buscar_conversas` de mentira e
`__QUEBRAR_A_BUSCA_NOS_AUDIOS` (só a pergunta pela transcrição falha).

**12 sabotagens e 12 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- **a bolha:** o tempo real sem copiar a transcrição;
- **a lupa:** sem a pergunta pela transcrição (7 reprovações); a tela sem a
  transcrição; o contorno da bolha só pelo texto; a coluna que falta virando
  falha; a falha dos áudios calada; a falha dos áudios virando falha inteira
  ("procurei só na tela"); sem procurar na tela quando só os áudios falham;
- **a lista:** o motivo `'audio'` tratado como nome; o áudio com o 💬; o 💬
  junto do 🎤;
- **e a bancada** sem o áudio na busca de mentira: sem ele, as cenas da lista
  não mediriam nada.

## As respostas rápidas com o nome do cliente (08/10)

Pedido do Rodrigo, escolhido da lista de ideias de 08/10: a resposta pronta
que diz o nome de quem está do outro lado. Quatro variáveis, em
`variaveis.js`:

| variável | vira |
|---|---|
| `{saudacao}` | Bom dia (5h às 12h), Boa tarde (12h às 18h), Boa noite |
| `{nome}` | o primeiro nome do cliente |
| `{nome_completo}` | o nome inteiro do cliente |
| `{atendente}` | o primeiro nome de quem está atendendo |

**Preenche-se ao ESCOLHER a rápida, e não ao enviar.** O texto entra na caixa
já preenchido, e a pessoa o lê antes do Enter: o que se vê é o que sai.
Preencher no envio mandaria ao cliente um texto que ninguém leu — e o nome do
WhatsApp nem sempre é nome ("Deus", "Eu", o nome da loja). **O menu do "/" já
mostra a rápida preenchida**, e é ali que se vê o nome antes de escolher.

**O cliente é o nome do ALTO da conversa** (`nomeDoContato`: a ficha, o nome
que a equipe deu, o do WhatsApp, nessa ordem). Uma regra que se vê, em vez de
uma segunda escolha de nome que divergiria da primeira; e quando o nome está
errado, o conserto é o lápis de renomear, que já existe. **Grupo não tem "o
cliente"**: ali a variável fica vazia, e não "Olá, Mutirão!".

**O cadastro grita.** "ANDREIA CRISTINA MARTINS" vira "Andreia", e o nome
inteiro "Maria das Graças de Souza". Só se refaz a palavra TODA maiúscula ou
TODA minúscula: quem escreveu "McDonald" sabia o que escrevia. Emoji, o til de
enfeite e o tratamento saem — "Dr. João" daria "Olá, Dr!".

**O cliente sem nome não vira "Olá, !".** A variável vazia sai levando a
vírgula e o espaço que a prendiam: "Olá!", "Oi, tudo bem?", "Seu documento
chegou.". A limpeza mexe SÓ em volta do que foi tirado (uma marca invisível
fica no lugar dele até a limpeza): o espaço duplo de quem escreveu continua
duplo. **Texto sem variável volta igual, byte por byte** — a rápida de sempre
não pode mudar só porque passou por aqui.

**A saudação tem maiúscula só no começo da frase**: "{saudacao}, {nome}!" dá
"Bom dia, Andreia!", e "Olá, {saudacao}!" dá "Olá, bom dia!". E "{saudação}"
com acento, "{ NOME }", "{nome completo}" e "{{nome}}" (o jeito de outros
programas) também valem: a variável que não pegasse por causa do acento iria
para o cliente com as chaves.

**Na configuração** (Configurações → Mensagens rápidas): as quatro em
botões que põem a variável ONDE ESTÁ O CURSOR; a prévia preenchida, com uma
cliente de exemplo escrita em maiúsculas, como o Vantoro escreve; e o aviso
âmbar da variável que o Zorvin não conhece ("{processo}"), que avisa e não
impede. **A rápida é guardada com a variável, nunca preenchida**: ela é da
equipe inteira.

**O rascunho com o nome não atravessa de conversa.** Os rascunhos já eram por
conversa (`rascunhosRef`), e a prova confere assim mesmo: agora um rascunho
esquecido carrega o nome de um cliente, e ir parar na caixa de outro seria
mandar "Olá, Andreia!" para quem não é a Andreia.

Prova: `as-variaveis-das-respostas-rapidas`, 68 conferências — a conta direto
na função (`../src/variaveis.js`) e a tela com o relógio fixado
(`page.clock`, no fuso de São Paulo, às 9h e às 14h: a saudação depende da
hora, e a prova que roda às 11:59 não pode reprovar às 12:00). **17
sabotagens e 17 pegas**, todas limpas: o texto cru na caixa; o menu mostrando
o cru; o nome em maiúsculas; o "Olá, !"; o meio-dia ainda "bom dia"; a
saudação sempre maiúscula; o grupo emprestando o nome; o texto sem variável
mexido; o aviso da desconhecida calado; a variável no fim em vez do cursor;
o acento na chave; o "Dr." virando nome; o atendente com o nome do cliente;
a rápida guardada preenchida; o rascunho atravessando de conversa; a prévia
sumida; a chave dobrada.

**E a sabotagem que não aplicou achou caractere invisível no código.** A do
acento procurava `/[̀-ͯ]/` e não achou: o arquivo tinha sido gravado
com os PRÓPRIOS caracteres de acento dentro dos colchetes, e não com a
escrita `̀`. Funcionava igual, e era invisível em qualquer editor — o
tipo de linha que um conserto futuro apaga sem saber o que apagou. Hoje está
escrito como no resto do código. **Sabotagem que "não aplicou" é informação:
o código não é o que se pensa que é.**

**E as cópias de sabotagem deixaram 17 servidores de pé.** O script matava só o
`npx`, e o `vite` que ele abre ficava órfão, gastando processador — o mesmo
tropeço que `rodar.mjs` já descreve. A `digitar` rodou em seguida e reprovou a
régua de desempenho (1,92× mais cara na conversa longa); derrubados os 17, a
mesma prova mediu 0,94×. **Ao subir servidor em cópia, mate o GRUPO de
processos** (`start_new_session` e `killpg`), e confira com `ps` que nada ficou
antes de medir tempo.

## A mensagem rápida com vídeo (23/10)

Pedido do Rodrigo: *"Para as mensagens rápidas, precisa ser possível incluir
vídeos."* O vídeo que a equipe manda a todo cliente novo era procurado no
computador e anexado à mão, a cada vez. Agora ele mora na própria rápida:
Configurações → Mensagens rápidas → **Anexar um vídeo (ou foto, documento,
áudio)**. As colunas são do script 034 da ponte (`midia_url`, `midia_tipo`,
`midia_mime`, `midia_nome`), e as contas que não precisam de tela moram em
`src/rapidasComAnexo.js`.

**O arquivo sobe UMA vez, ao salvar a rápida**, para `anexos/rapidas/…`, com
o cache de um ano e `immutable` (a régua da ponte, `CACHE_DA_MIDIA`). Antes
de salvar ele fica na memória: quem escolhe o vídeo errado e troca não deixa
um arquivo a mais no depósito. **Usar a rápida manda à fila o MESMO
endereço**, sem baixar nem subir de novo. Subir a cada cliente seria a conta
de banda de 21/08 (a armadilha nº 6 da ponte) e deixaria quem atende
esperando o upload de um vídeo que já está lá. `enviarArquivo` e
`agendarArquivo` reconhecem o arquivo que já está no depósito (`doDeposito`),
e o "Reenviar" também.

**Escolher a rápida com anexo abre a PRÉVIA do anexo**, com o texto já
preenchido como legenda. É a régua de sempre das rápidas — o que se vê é o que
sai —, e é na prévia que se confere o vídeo e o nome do cliente antes do
Enter. A caixa de escrever fica vazia: deixado ali, o texto sairia duas vezes.
Numa edição de mensagem, só o texto entra.

**A legenda da prévia passou a ter várias linhas**, e isso vale para qualquer
anexo. Ela era um campo de uma linha só, e o navegador TIRA as quebras de
linha de um campo assim. Medido no banco em 23/10: **22 das 32 rápidas têm
parágrafos** — a do vídeo chegaria ao cliente num bloco só. Enter envia, como
antes; Shift+Enter quebra a linha. O cursor vai para o fim da legenda: ela
chega preenchida para ser completada.

**Com anexo, o texto é opcional e o atalho não.** A rápida só com o vídeo
grava `texto = ''` (a coluna continua `not null`).

**O depósito que recusa é dito, e NADA é salvo.** O arquivo sobe antes da
linha: ao contrário, uma gravação que passasse e um arquivo que falhasse
deixariam uma rápida dizendo "com vídeo" sem vídeo nenhum. O 413 ganha a frase
"o arquivo é grande demais para o depósito".

**Só vai na gravação o que MUDOU**: o arquivo novo, ou o anexo tirado. Num
banco sem o 034, a rápida de texto continua sendo gravada sem mencionar coluna
nenhuma do anexo — mencioná-las daria 42703.

**`rapidaComAnexo` tem três estados**, pela régua de `temVantoro.js`, numa
pergunta de uma linha por abertura do painel. Só a coluna que FALTA esconde o
anexo (`semAColunaDoAnexo`, pelo código e pelo nome). A pergunta que falha
por outro motivo o mantém oferecido.

**Tirar o anexo não apaga o arquivo.** O depósito não deixa ninguém apagar
(armadilha nº 7 da ponte), e as mensagens já enviadas apontam para ele.

**O que não foi medido, e fica dito:** o tamanho máximo de uma legenda no
WhatsApp. A maior rápida do escritório tem 1045 caracteres. Se o WhatsApp
cortar uma legenda longa, o caminho é mandar o texto numa mensagem à parte —
e isso se decide depois de ver acontecer.

**A bancada aprendeu duas coisas**: o depósito guarda o que subiu
(`__SUBIDAS`), que é a única diferença visível entre "mandou o endereço
guardado" e "subiu o vídeo de novo", já que as duas dão a mesma linha na fila;
e `__SUBIDA_FALHA` faz ele recusar, como o de verdade recusa um arquivo
grande demais.

Prova: `as-mensagens-rapidas-com-video`, 115 conferências, com o depósito de
mentira guardando cada subida. **24 sabotagens e 24 pegas**, todas limpas,
rodadas em cópias e lidas uma a uma:

- **no formulário:**
  - sem o anexo (41 reprovações);
  - o arquivo subindo ao ESCOLHER, e não ao salvar;
  - sem o cache de um ano;
  - fora da pasta `rapidas/`;
  - o nome higienizado gravado no lugar do de verdade;
  - o texto obrigatório mesmo com anexo;
  - a rápida salva com o depósito recusando;
- **sem o 034:**
  - a gravação mencionando as colunas num banco sem o 034;
  - a pergunta que falha escondendo o anexo;
  - um 42703 de outra coluna tomado como o do anexo;
- **no "/":**
  - escolher pondo só o texto na caixa (17);
  - o texto ficando também na caixa;
  - a legenda com o `{nome}` cru;
- **ao enviar e agendar:**
  - o arquivo subindo de novo ao enviar, e ao agendar;
  - a prévia tentando `createObjectURL` no arquivo do depósito;
- **na legenda:**
  - de uma linha só (as quebras somem);
  - Shift+Enter enviando;
  - o cursor no começo;
- **editar e tirar:**
  - editar esquecendo o anexo guardado;
  - tirar sem limpar as colunas;
- **o que a tela anuncia:**
  - a lista sem dizer que há anexo;
  - o menu do "/" sem dizer que há anexo;
  - o vídeo gravado como documento.

## As notas internas com anexo (05/11)

Pedido do Rodrigo: *"Nas notas internas precisa ter a possibilidade de anexar
documentos."* O comprovante que o cliente mandou por e-mail, o print do
sistema do banco, o contrato conferido: nada disso tinha onde ficar na
conversa sem ir para o cliente. As colunas são do script 053 da ponte
(`midia_url`, `midia_tipo`, `midia_mime`, `midia_nome` em `notas`), e as
contas que não precisam de tela moram em `src/anexoNaNota.js`.

| onde | o quê |
|---|---|
| a caixa com a nota aberta | um **clipe âmbar** (`data-anexar="nota"`), com o título "Anexar arquivo à nota interna". O emoji continua fora da nota, como antes |
| arrastar e colar com a nota aberta | vão para a nota, pelo mesmo caminho do clipe |
| a prévia | **âmbar** (`data-previa-anexo="nota"`), com a faixa *"Nota interna — só a equipe vê. O arquivo não vai ao cliente."*, a caixa "O que anotar sobre o arquivo (opcional)…" e o botão **"Salvar na nota"** no lugar da seta de enviar. Não oferece agendar |
| a bolha da nota | o arquivo com o desenho da conversa (a foto que abre grande, o vídeo, o áudio, o cartão do documento que baixa com o nome), numa moldura clara dentro do âmbar, e o texto embaixo, quando há |
| a ficha do Vantoro | a nota sobe como qualquer nota; a ponte acrescenta *"📎 Anexo no Zorvin: <nome>"*, lendo a nota gravada |

**O arquivo nunca passa pela fila de envio.** Ele sobe para
`anexos/notas/<conversa>/…`, com o cache de um ano e `immutable` (a régua da
ponte, `CACHE_DA_MIDIA`), e fica na nota. O nome de verdade vai em
`midia_nome`, com acento e espaço; o higienizado fica só no endereço (a lição
de 16/10).

**O arquivo sobe ANTES da linha.** Ao contrário, uma nota gravada e um
arquivo que falhasse deixariam uma nota dizendo que tem anexo sem anexo
nenhum. Falhando a subida, **nada é salvo**, a bolha provisória sai e a frase
diz qual arquivo (e, no 413, que ele é grande demais para o depósito).

**Cada arquivo da prévia vira uma nota, UM DE CADA VEZ e na ordem da
prévia**, com o que foi escrito embaixo dele como o texto. Juntos, eles
cairiam na ordem em que cada arquivo terminou de subir. A conversa, o
cadastro do Vantoro e o processo escolhido são os DO CLIQUE: a subida leva o
tempo dela, e a pessoa pode trocar de conversa no meio. A bolha provisória só
aparece na conversa da nota.

**A nota com arquivo pode ficar sem texto**, ao salvar e ao editar: o arquivo
é a nota. A sem arquivo, vazia, continua recusada. **O áudio da nota não
oferece transcrever**: a ponte transcreve o que está em `mensagens`, e a nota
mora em `notas`.

**A provisória é trocada pela gravada pelo texto E pelo nome do arquivo.**
Duas notas que são só um arquivo têm o mesmo texto (vazio), e a nota de uma
colega que chegasse primeiro levaria a minha provisória.

**Um lote é de nota ou de mensagem, nunca dos dois.** A prévia diz para onde
os arquivos vão, e um arquivo do cliente misturado a um da nota sairia pelo
caminho do outro. Com a prévia aberta, o arrastar e o Ctrl+V continuam
ouvindo, e a tela diz por que não juntou.

**`notaComAnexo` tem três estados**, pela régua de `rapidaComAnexo`, numa
pergunta de uma linha. Ela sai na **primeira vez que a caixa vira nota**, e
não na abertura do painel: quem nunca escreve nota não paga a ida, e a
abertura não ganha uma consulta a mais (a prova `partida` mede). Só a coluna
que FALTA esconde o clipe da nota (`semAColunaDoAnexo`); a pergunta que falha
por outro motivo o mantém, e a gravação que descobre a falta do 053 o tira.
**Num banco sem o 053**, o clipe some na nota, como sumia antes, e o
arrastar e o colar são recusados com a frase de `FRASE_DA_NOTA_SEM_ANEXO` —
a trava de antes continua valendo ali: anexado com a nota aberta, o arquivo
ia para o CLIENTE.

**A rápida com anexo não entra numa nota**: o anexo dela é o que a equipe
manda ao cliente (o vídeo do cliente novo), e numa nota ele não iria a
ninguém. A tela diz para fechar a nota.

**Fica de fora, e é decisão:**

- **os arquivos das notas não aparecem em Mídias.** A tela de Mídias lê
  `mensagens`, e misturar as notas ali faria o print do sistema do banco
  aparecer ao lado das fotos do cliente;
- **a subida que dá certo e a gravação que falha deixam um arquivo sem nota
  no depósito.** O depósito não deixa ninguém apagar (a armadilha nº 7 da
  ponte), e é o mesmo caso da rápida com anexo;
- **a guarda da rápida com anexo na nota e a provisória só na conversa da
  nota não têm cena própria na prova.** As duas pedem montar uma troca de
  conversa no meio de uma subida, ou uma rápida com anexo plantada, e o que
  elas evitam aparece na tela na hora.

**`nota-no-alto` foi INVERTIDA, e não apagada.** Ela conferia que a nota não
tinha clipe e que arrastar e colar com a nota aberta não abriam prévia
nenhuma. Hoje ela confere que o clipe é o DA NOTA (`data-anexar="nota"`) e que
arrastar e colar abrem a prévia da nota, sem nada na fila; e um bloco novo, num
banco sem o 053, confere o mundo de antes: sem clipe, e arrastar e colar
recusados com a frase.

Prova: `as-notas-com-anexo`, 93 conferências em nove cenas, com o depósito de
mentira guardando cada subida e a ponte de mentira guardando as notas que
sobem à ficha.

**26 sabotagens, 25 pegas e uma que vaza com razão**, todas rodadas em
cópias e lidas uma a uma:

- o painel de antes inteiro (53 reprovações — é o pedido reproduzido);
- **o 053:** o clipe da nota sem a guarda; a guarda tirada do arrastar e do
  colar; a recusa calada; a pergunta que falha escondendo o clipe; a gravação
  que descobre a falta do 053 sem tirar o clipe;
- **o lote:** indo para a fila (14); o arquivo da nota marcado para o cliente
  (23); o lote misturado; as notas salvas todas juntas;
- **a subida e a gravação:** sem o cache de um ano; fora da pasta `notas/`; o
  nome higienizado no lugar do de verdade; a falha do depósito gravando a nota
  assim mesmo; a subida à ficha sem o id;
- **a bolha:** a troca da provisória só pelo texto; o áudio oferecendo
  transcrever; o bloco do texto vazio; a bolha sem o anexo; a edição recusando
  a nota vazia com arquivo, e aceitando a vazia sem arquivo;
- **a prévia:** sem a faixa; oferecendo agendar; com o botão de enviar; o clipe
  com o título de mandar ao cliente;
- **e a que vaza:** o clipe pequeno no celular. A regra geral do painel para o
  celular já dá 40 pontos a todo botão que é só ícone
  (`button:has(> svg:only-child)`, com `!important`), e o estilo do clipe não a
  vence — a régua da faxina: ninguém tem de lembrar caso a caso.

**A primeira rodada ensinou duas coisas, e as duas eram da prova:**

- **o painel de antes estourava a prova**, em vez de reprovar: ela apertava
  Enter num campo da prévia que o painel de antes não tem, e o Playwright
  esperou 30 segundos e parou ali. Hoje as teclas e os `fill` são guardados;
- **as notas salvas todas juntas passavam**, porque a foto da cena era menor que
  o áudio e a subida era instantânea: juntas, elas entravam na mesma ordem. Hoje
  a foto leva 8 KB de enchimento depois do fim (o navegador ignora o que vem
  depois do IEND) e a subida custa 300 ms por KB: um de cada vez, a foto entra
  primeiro; juntas, o áudio. A rodada foi refeita inteira sobre a prova final.

**E o vigia `provas-que-reprovam` pegou o filtro de cenas** antes da PR: ele
reconhece `vale("2")`, com o nome da cena entre aspas, e a prova chamava
`vale(2)`. As cenas pedidas que não existem reprovam, pelo conjunto das cenas
que a prova perguntou, como em `a-auditoria-de-27-10`.

## O topo da coluna — 283px para dizer o que cabe em 188

Pedido do Rodrigo em 16/09, com as duas telas lado a lado: o topo do Zorvin
ocupava quase o dobro do topo do WhatsApp Web, e a equipe conhece o segundo.

**Medido, a 1360×900:** do alto da coluna até a primeira conversa iam **283px**;
hoje são **188**. No WhatsApp Web são ~147, em três faixas — título, busca,
filtros. O Zorvin tinha **seis**, e a sexta era a fita de filtros **quebrada em
duas linhas**. No celular (390×844) foram de **315 para 281**.

De onde saíam os 283:

| O que | Antes | Agora | Por quê |
|---|---|---|---|
| Fita de filtros | 78 | 37 | cinco pílulas não cabem em 357px — a ordem saiu |
| "ATENDENDO COMO" + nome + número | 37 | 15 | rótulo e valor na MESMA linha (o rótulo saiu em 04/11, e o lugar virou o seletor de responsáveis) |
| Traço horizontal dentro do bloco | 1 + folgas | 0 | o bloco já termina num traço |
| Recheios e alturas | — | −30 | aperto, sem tirar nada |

### O controle da ordem tem DOIS endereços, e é a decisão principal

`controleDaOrdem` é **uma definição só**, renderizada num lugar ou no outro
conforme o layout — porque a folga está em lugares diferentes em cada um.

- **No computador ele fica na linha da marca.** A fita comporta QUATRO pílulas
  em 357px; com esta ela virava cinco e quebrava. O comentário do filtro de
  atendentes já dizia, quando ELE subiu, que *"era a quinta pílula de uma linha
  que já quebrava em duas"* — e continuou quebrando, porque a ordem tomou o
  lugar vago. Subir a ordem terminou aquele serviço.
- **No celular ele fica na fita**, de onde veio. Lá em cima não cabe: abaixo de
  768px uma regra desta tela força todo botão a **40px de alvo de dedo**, e com
  quatro botões de 40 a marca ficava com 100px para um nome que pede 134. Na
  fita do celular ele não custa nada — ela já usa duas linhas, e a segunda tem
  307px de vão com só as etiquetas dentro. **Desde 25/11 a fita do celular é
  uma linha só**, com a ordem e a seta lado a lado — ver "A seta dos filtros
  na linha do "Recentes", no celular (25/11)".

**Duas cópias do controle divergiriam no primeiro conserto**, e divergir aqui é
a lista virar do avesso num layout e não no outro, com a tela dizendo a mesma
coisa nos dois.

**Ele sempre ESCREVE a ordem**, nos dois lugares — contrato antigo, com prova
própria (`ordem`): um botão que só troca e não conta em que estado está
transforma "achei estranho" em "está quebrado". O que mudou foi o tamanho da
palavra, "Recentes" no lugar de "Mais recentes"; o menu segue dizendo as duas
por extenso, com a explicação de cada uma.

### Três coisas que só apareceram medindo

**A marca ficou cortada, e isso aconteceu de verdade nesta mudança.** Com a
ordem na linha da marca sobraram 130px para um nome que pede 134, e a tela
passou a dizer "Ropelimi Zo" — cortado no meio da palavra, sem nem as
reticências que avisariam que faltou pedaço. Ninguém reclamaria; ficaria só com
cara de programa mal feito.

**O celular tem régua própria, e a prova a 1360px não a enxerga.** A primeira
correção que tentei (encolher os botões para 34px) **desobedecia aos 40px de
alvo de dedo** — trocaria um defeito que se vê por um que se sente, no
aparelho onde errar o toque abre a conversa errada. A segunda (marca a 17px no
celular) passava num iPhone de 390 e **cortava num Android de 360**: dois pixels
de folga não são projeto, são coincidência. O conserto que ficou é o dos dois
endereços acima, que dá 16px de folga a 360 e 31 a 375.

**O teto da prova começou em 215 e desceu para 205.** Com 215, a sabotagem que
devolvia os recheios antigos media 215 cravados e PASSAVA. Teto que não reprova
o defeito que motivou a mudança é decoração.

**E uma sabotagem vazou:** eu media se o menu da ordem cabe na **janela**. Um
menu de 244px em `left: 120` termina em 364px, que cabe numa janela de 1360 com
folga — só que a coluna acaba em 380, e o menu estaria derramando por cima da
conversa aberta, que é o defeito. **A régua é a coluna, não a janela.**

### A prova tem duas metades, e a segunda importa mais

A primeira mede que encolheu. Sozinha, ela aprovaria a tela que encolheu
**apagando** coisa — e o jeito mais fácil de baixar um cabeçalho é jogar fora o
que ele diz. A segunda confere que cada informação continua na tela: o número
que o cliente vê chegar (o mais grave dos três, porque responder pelo número
errado não tem desfazer), o departamento, e a ordem da lista.

Prova: `o-topo-mais-baixo`, 31 conferências em duas larguras, 6 sabotagens e
6 pegas.

### E a pílula da ordem passou a PARECER escolhida (29/09)

Relato do Rodrigo, com três fotos: *"'Recentes' e 'Esperando' quando estão
selecionados, não parece que estão selecionados, pois não possuem cor de
fundo"*.

Ela pintava de verde **só o `antigas`** — sobra de quando havia DUAS ordens e
o verde queria dizer *"não é a de sempre"*. Com três, a conta não fecha:
**`esperando` é a que mais vira a lista do avesso e era a que menos
aparecia**.

**A régua já estava escrita ao lado**, na fita de filtros: a pílula escolhida
é verde cheia, **inclusive a padrão ("Tudo")**. Este controle sempre tem um
valor escolhido, então está sempre cheio. Inventar um segundo jeito de dizer
"escolhida" — um enchimento neutro para a padrão e verde para as outras —
seria uma linguagem visual que não existe em nenhum outro lugar desta tela.

**E não se perde sinal nenhum:** quem diz que a lista está fora da ordem de
sempre é a **palavra**, que a pílula sempre escreve — o contrato antigo, com
prova própria. Cor some para quem é daltônico; palavra, não.

**A conferência compara com a própria tela**, e não com um valor copiado: ela
lê o fundo da pílula ATIVA da fita e exige o mesmo nas três ordens. Escrever
a cor à mão na prova seria uma segunda definição dela, para divergir no dia
em que o tema mudar. Duas sabotagens, duas pegas — devolver o verde só para
"Antigas", e usar uma cor que não é a da fita.

## A busca que empurrava para fora da tela o que ela tinha achado

Relato do escritório em 16/09, com foto: *"a conversa do nome que eu pesquiso
aparece e em segundos some, e ficam aparecendo outros contatos todos sem
conversa"*.

**A conversa não sumia.** A busca pergunta em dois lugares e em dois tempos: o
banco responde em milissegundos, o cadastro do Vantoro leva segundos (ele fica
atrás da ponte, que hiberna na Render). O bloco *"No cadastro do Vantoro, ainda
sem conversa por este número"* era desenhado **acima** das conversas — então,
quando o cadastro chegava com doze homônimos, a conversa achada ia parar 800px
abaixo da dobra.

**Medido na bancada**, com doze homônimos: aos 900ms, 1 conversa e 0 ofertas;
aos 2100ms, as MESMAS 3 conversas com 12 ofertas na frente. A primeira conversa
saía de 0 para **868px** abaixo do alto da lista.

**A ordem certa sai da pergunta que a pessoa fez.** Ela procurou um nome: se HÁ
conversa com ele, essa é a resposta. "Comece uma conversa com alguém com quem
você nunca falou" é o que sobra quando não há — e aí o bloco fica no alto
sozinho, porque não há nada acima dele. O conserto é de ORDEM, e não de
conteúdo: a oferta continua inteira, com o telefone e o "Começar conversa".

**Descer não podia virar apagar.** A oferta existe por um relato anterior deste
mesmo escritório (a ELIANA, que o Vantoro conhece e o Zorvin nunca viu), e a
prova tem uma conferência só para isso: sem conversa nenhuma, ela aparece.

**A prova mede o que se VÊ, e não a ordem no HTML.** Conferir só "o bloco vem
depois" aprovaria uma tela em que a conversa está logo abaixo de doze ofertas
dentro de um quadro que rola: no HTML a ordem estaria certa e na tela a
conversa continuaria fora da vista. E a medida sai do alto do **quadro que
rola**, não da janela — medindo da janela, os 188px do cabeçalho entram na
conta e a régua passa a falar de outra coisa.

Prova: `a-busca-nao-empurra-a-conversa`, 11 conferências, 2 sabotagens e 2
pegas.

**E a nota do teto de 80 desceu pelo mesmo motivo (04/11)**: ela também chega
depois de a conversa estar à vista, e no alto a empurrava 100 pontos para
baixo. Foi esta prova que pegou, quando a busca passou a procurar em todos os
telefones — ver "A busca procura em todos os telefones".
## A fila restrita: o núcleo da UNG (10/12)

Pedido da UNG: a captação qualifica o aluno e o passa para o **núcleo**, que só
vê as conversas passadas (o recorte é do banco, script 094 da ponte; ver o
CLAUDE.md dela). O recurso só existe com o nome da fila no banco
(`zorvin_palavras.nome_da_fila_restrita`, lido com `*` em `src/filaRestrita.js`,
uma vez por abertura); sem ele (o escritório), nada aparece.

| onde | o quê |
|---|---|
| o menu do responsável | **Passar para o núcleo** / **Tirar do núcleo** (`data-passar-para-a-fila`), pela régua das marcas (`gravarMarcaDaConversa`). Quem é do núcleo não tem o gesto |
| o alto da conversa | o selo **No núcleo** (`data-selo-da-fila`), com quem passou e quando no `title` |
| Departamentos e acessos → Atendentes (sem Vantoro) | a chave **Só vê as conversas do núcleo** (`data-so-a-fila`) |

- **O artigo sai do nome** (`comArtigo`: "o núcleo", "a célula");
- **o tempo real traz a marca** pela presença da chave (tirar grava nulo);
- **o aviso diz que o Quazar não responde mais nela**: a ponte pula as
  conversas passadas nas três rodadas que falam com o cliente.
- **quem é do núcleo não tem o Quazar (11/12)**, pedido do Rodrigo: para quem
  só vê a fila, o estado do Quazar vale "desligado" (`QUAZAR_FORA_DA_FILA`), e
  somem o "Sugerir resposta", o "Melhorar o texto", o "Resumir", a voz e
  "Conversas do Quazar" no ⋮. A ponte também recusa (a segunda guarda).

Prova: `a-fila-restrita`, 15 conferências (sem o nome, nada; passar e tirar,
com o banco e o selo; quem é da fila sem o gesto). A bancada aprendeu
`__SO_ENCAMINHADAS`.

## O "@" nos grupos, e a assinatura (10/12)

Pedido do Rodrigo: nos grupos (de qualquer telefone) e em toda conversa do
Acordos, a mensagem sai no WhatsApp com o nome de quem escreveu ("Rodrigo
Sousa:" na primeira linha); e, só nos grupos, marcar alguém com "@", como no
WhatsApp.

- **A assinatura é da ponte** (script 093 e `textoQueSai`, ver o CLAUDE.md
  dela): o painel não muda nada para ela, e a bolha da conversa continua com o
  texto como foi escrito (ela já diz quem mandou).
- **O "@" é do painel**: na caixa de um grupo (`grupo:` no número do contato),
  o "@" no começo de uma palavra abre o menu "MARCAR NO GRUPO"
  (`data-menu-mencao`, um botão por pessoa em `data-participante`), filtrado
  pelo que se escreve depois dele (a conta dos menus, sem acento). Setas, Enter
  ou Tab escolhem; o clique também; o Esc fecha só o menu e apaga o "@" que se
  escrevia. Escolher põe "@Nome " no texto.
- **Quem está no grupo** vem de `zorvin_participantes_do_grupo` (093), lida ao
  abrir o grupo: quem a ponte viu escrever nele, com nome. Os números dos
  nossos telefones não entram. Sem a tabela, ou com a leitura falhando, a lista
  fica vazia e o "@" é só texto.
- **Na fila vai `mencoes`** (`[{numero, nome}]`), só com quem ainda está no
  texto quando a mensagem sai; a ponte troca "@Nome" pelo número e avisa o
  WhatsApp. Num banco sem o 093, a fila recusa a coluna, e a mensagem sai sem
  ela (`FILA_SEM_MENCOES`).
- **Fora dos grupos, o "@" é só texto.** Na nota interna e na edição, também.

~~**Fica de fora, e é decisão:** a menção na legenda de um anexo (a legenda
assina, mas não marca ninguém).~~ **Feito em 11/12**, pelo relato da equipe
(Isabelle: *"como faz pra funcionar? não tô conseguindo mencionar"*, escrevendo
"@G" na legenda de uma foto): a legenda da prévia (`data-legenda-do-anexo`)
abre o mesmo menu (`data-menu-mencao="legenda"`), com as setas, Enter, Tab, o
clique e o Esc; cada arquivo vai à fila com `mencoes` de quem está na legenda
dele. Só nos grupos, e nunca na nota. A ponte troca o nome pelo número na
legenda e manda `mentions` no `/send/media`.

Prova: `a-mencao-nos-grupos`, 19 conferências (a cena da legenda: o painel de antes reprova 3).

## O campo de grupos — a setinha do fim da fita

Pedido do Rodrigo em 16/09, com a tela do WhatsApp Web ao lado: lá a fita de
filtros termina numa seta que abre "Grupos". A equipe já conhece o gesto.

**Não precisou de SQL.** O WhatsApp entrega grupo com um identificador no lugar
do telefone, e a ponte grava isso em `contatos.numero` com o prefixo `grupo:`.
Não existe coluna dizendo "isto é um grupo" — **o prefixo É a marca**, e o
painel já se servia dela em dois lugares. Agora são três, e por isso ela virou
`ehGrupo()`: a terceira cópia é onde uma regra escrita à mão começa a divergir.

### A seta ABSORVEU as etiquetas, e não ficou ao lado delas

A fita tem **356px de vão e comporta quatro pílulas** — foi medido em 15/09, e é
o motivo de a ordem da lista ter subido para o alto da coluna. Medido de novo
com a seta ao lado da pílula de etiquetas: **379px, e a fita quebrou em duas
linhas outra vez**. Nenhum aperto de recheio dá os 23px que faltam sem ficar a
um pixel de quebrar no primeiro contador de três dígitos.

É também o que o WhatsApp Web faz: aquela seta é a **gaveta** dos filtros que
não cabem na linha, e não um filtro a mais.

**Um controle, três formas:**

| estado | a fita mostra |
|---|---|
| nada escolhido | só a seta (32px) |
| grupos escolhido | "Grupos", verde |
| etiqueta escolhida | o nome dela, na cor dela |

**O que mudou para quem usa etiqueta:** um clique na seta em vez de um clique na
pílula — o mesmo menu, com o mesmo conteúdo. A prova `etiquetas` passou a
endereçar o controle por `data-mais-filtros`, e não pela palavra: o rótulo
visível mudou uma vez e pode mudar de novo.

**O desfazer mora no menu**, e não num "×" na pílula: ela é o gatilho do menu
desde sempre (é assim que se comporta com uma etiqueta escolhida), e dar a ela
dois significados conforme o filtro ligado faria o mesmo clique abrir um menu
num caso e apagar o filtro no outro.

### O grupo que está a cinco páginas de distância

A lista vem do banco em páginas de 200, das mais recentes para as mais antigas.
Um grupo parado há dois meses está fora delas — e filtrar só o que está na tela
mostraria *"os grupos entre as 200 conversas mais recentes"* com cara de *"os
grupos"*. É a armadilha nº 2 com outra roupa: uma lista curta que se lê como
completa. Quem procura o grupo do mutirão e não acha conclui que ele não existe
no Zorvin.

Então `extrasGrupo` pergunta ao banco, no mesmo desenho do filtro de etiquetas:
primeiro os contatos cujo número começa com `grupo:`, depois as conversas deste
telefone com eles. **Falhando, não apaga o que já está na tela** — os grupos das
páginas lidas aparecem por `passaNoFiltro`, que não depende dessa ida.

**A bancada ganhou DOIS grupos**, e os dois importam: um entre as conversas
recentes do primeiro telefone (o caso de todo dia) e um na posição ~1150 do
telefone de 1200 conversas (o que separa "filtrei os grupos" de "filtrei os
grupos que por acaso estavam carregados").

**E eles precisaram de mensagens.** Medido: sem nenhuma linha em `mensagens`, a
conversa não vinha na lista — a consulta da página pede `mensagens(id)` junto —,
e o contador de não lidas do menu ficava em zero com o grupo na tela.

Prova: `o-campo-de-grupos`, 20 conferências, 5 sabotagens e 5 pegas.
## As etiquetas que vêm do Vantoro só servem para filtrar (27/11)

Pedido do Rodrigo: as etiquetas "Blindagem completa", "Blindagem parcial",
"Blindagem pendente" e uma por tipo de subsídio aberto ("SUBSÍDIO EMENDA"…),
mantidas pelo Vantoro, e *"não pode ser possível a equipe editar essas
etiquetas, não deve ser permitido excluir ou incluir. As etiquetas devem
aparecer apenas para serem filtradas."* Quem põe e tira é a ponte (script 075
e a rodada `etiquetarPeloVantoro`; ver o CLAUDE.md dela), e o banco recusa
(42501) quem tentar mexer pela tela. A etiqueta automática é a que tem
`tags.automatica` preenchida.

| onde | a etiqueta automática |
|---|---|
| o menu "Etiquetas" da conversa (`data-menu-marcar-tags`) | não é oferecida para marcar |
| o filtro da seta | é oferecida, e filtra como as outras |
| o alto da conversa | aparece, como as outras |
| Configurações → Etiquetas | diz "Vem do Vantoro", com um cadeado (`data-etiqueta-do-vantoro`), sem editar nem apagar |

`apagarTag` e o salvar da etiqueta recusam a automática com uma frase, a
segunda guarda.

Prova: `as-etiquetas-que-vem-do-vantoro`, 17 conferências. O painel de antes
reprova 4 (o menu oferece a automática; a configuração tem editar e apagar).

## As etiquetas saíram da lista de conversas (02/11)

Pedido do Rodrigo, com a foto da lista (a etiqueta de três conversas riscada):
*"As etiquetas não devem mais aparecer na lista de conversas, porque ocupa
espaço da tela e isso tem incomodado os usuários."*

**Cada linha perdeu a faixa das etiquetas.** Medido na bancada, a faixa custava
**19 pontos** numa linha com o "esperando há N dias", como as da foto, e 8
numa linha sem ele (ali quem dá a altura é a foto do contato); etiquetas
longas, quebrando em duas linhas, custavam o dobro.

| onde | as etiquetas |
|---|---|
| a linha da lista | não aparecem, e a linha não guarda o lugar delas |
| o alto da conversa aberta, no computador | continuam (`data-etiquetas-do-alto`) |
| o menu "Etiquetas" da conversa | continuam, marcadas |
| o filtro da seta | continua filtrando por etiqueta |
| o alto da conversa no celular | ~~como antes: não aparecem (não cabem)~~ **aparecem desde 27/11**, cortadas com reticências e o nome inteiro no `title` (pedido do Rodrigo: *"Na versão mobile não está aparecendo as etiquetas na conversa"*); a prova `as-etiquetas-saem-da-lista` foi INVERTIDA no celular |

~~**No celular, a etiqueta passou a aparecer só no menu "Etiquetas"**~~ (desde 27/11 ela aparece no alto da conversa também no celular) da
conversa: o alto da conversa no celular nunca a mostrou, e a linha da lista
era o único lugar onde ela se via de relance. Dito ao Rodrigo.

**A leitura das etiquetas da lista continua de pé**, e não é sobra: é dela que
saem o alto da conversa aberta, o menu e o filtro das conversas já carregadas.

**E a das conversas de fora das páginas (`idsDosExtras`) mudou de serventia.**
Ela nasceu na auditoria de 27/10 para a linha da conversa achada pela busca ou
pelo filtro não aparecer sem etiqueta. Sem a etiqueta na linha, ela serve ao
alto da conversa aberta — e só ao primeiro desenho dele. Abrir uma conversa a
põe na lista (`abrirConversa`), e a leitura da lista a pegaria um instante
depois: sem as de fora, o alto nasceria sem a etiqueta e a ganharia logo em
seguida. **Foi a sabotagem que mostrou isso:** a que tira as de fora da leitura
passou pela prova inteira enquanto ela conferia o alto um segundo e meio depois
do clique. Hoje um vigia (`MutationObserver`) anota o alto no PRIMEIRO desenho
da conversa aberta, e a mesma sabotagem é pega por ali.

**As provas que pediam a etiqueta na linha foram INVERTIDAS, e não apagadas:**

- `as-linhas-de-fora-tem-etiqueta` virou `as-conversas-de-fora-tem-etiqueta`:
  a linha não escreve a etiqueta, e o alto da conversa aberta escreve, já no
  primeiro desenho — pelo filtro "Urgente" e pela busca, cada cena numa janela
  nova (aberta numa cena, a conversa continuaria aberta na seguinte);
- a cena 13e de `a-auditoria-de-27-10`, do mesmo jeito.

Prova: `as-etiquetas-saem-da-lista`, 18 conferências, com duas conversas
iguais plantadas — uma com duas etiquetas, outra sem nenhuma — que têm de ter
a MESMA altura: esconder a etiqueta e deixar a faixa vazia cumpriria a letra
do pedido, e não o motivo. A cena do computador roda a 1600: com a ficha
aberta, abaixo disso o botão "Etiquetas" vai para o ⋮ do alto da conversa.

**7 sabotagens e 7 pegas**, todas limpas, rodadas em cópias e lidas uma a uma:

- a linha de antes, com as etiquetas;
- a faixa escondida, mas guardando o lugar (só a altura pega);
- as etiquetas por cima da linha, sem ocupar lugar (só o texto pega);
- as etiquetas de volta só no celular, e só no computador;
- o alto da conversa sem as etiquetas;
- a leitura das etiquetas sem as conversas de fora (o primeiro desenho pega).

## A pesquisa nos menus (23/10)

Pedido do Rodrigo, com a foto do menu da seta: *"quando eu clico na seta e
aparece a lista de etiquetas, precisa ter a opção de também pesquisar por nome
para facilitar encontrar a etiqueta correta, e quando eu clico em 'Assumir' ou
'Etiquetas' dentro da conversa, também é bom ter o campo de pesquisa. Se tiver
mais algum local que você encontre que seja necessário ter esse campo de
pesquisa, pode incluir também."* Medido no banco em 23/10: **32 etiquetas e 23
pessoas**.

| onde | o campo filtra |
|---|---|
| a seta da fita (o pedido) | as etiquetas **e** as opções fixas (Minhas, Tarefas, Grupos, Todas); "Gerenciar etiquetas" fica |
| "Marcar tags" da conversa (o pedido) | as etiquetas |
| "Assumir" (o pedido) | só as pessoas de "Passar para"; "Assumir esta conversa" e "Deixar sem responsável" ficam |
| "Quem participou da conversa" | as pessoas; quem já foi marcado continua marcado |
| Configurações → Mensagens rápidas | pelo título **e** pelo texto |
| Configurações → Etiquetas | pelo nome |

E as pesquisas que já existiam passaram a usar a mesma conta: o "/" das
rápidas, o Encaminhar, a lista de departamentos, a do Funil e a da equipe em
Departamentos e acessos. O campo da lista de departamentos virou o mesmo
componente.

**Uma conta só** (`src/pesquisaNosMenus.js`): sem acento, sem maiúscula, e
cada palavra em qualquer lugar — "minuta acordo" acha "Acordo Fechado - Ag.
Minuta". Escrita em cada menu, o "joao" que acha "João" num deixaria de achar
no vizinho, e quem não acha conclui que a etiqueta não existe e cria outra
igual. **Um campo só** (`src/CampoDePesquisa.jsx`), pela régua de `Chave.jsx`.

**A partir de 7 itens** (`PESQUISA_A_PARTIR_DE`). A régua já estava escrita no
menu de departamentos: *"com quatro departamentos, um campo de busca é mais
trabalho do que correr o olho"*. Com as duas etiquetas da bancada não há campo
nenhum, e quem compra o programa com três etiquetas não ganha um campo que não
serve.

**O comportamento, e o porquê de cada parte:**

- **o cursor já vem no campo no computador, e não no celular.** Lá o teclado
  subiria por cima da lista que a pessoa abriu para tocar;
- **o primeiro Esc apaga o que foi escrito, e só o segundo fecha o menu.** A
  escada do Esc ouve a janela, e o campo chega antes dela;
- **fechado o menu, a pesquisa vai junto** (`ComPesquisa` mora dentro do
  menu). Guardada, a pesquisa de "minuta" de dez minutos atrás reabriria o
  menu com uma etiqueta só, e quem não lembra de ter escrito aquilo acha que as
  outras sumiram. A lista de departamentos, que guardava, passou a apagar ao
  fechar;
- **nas Configurações, ao contrário, a pesquisa sobrevive ao lápis.** Editar
  troca a lista pelo formulário, e quem pesquisou para corrigir três rápidas
  volta do "Salvar" para a lista filtrada. Trocar de aba a apaga;
- **marcar uma etiqueta não apaga a pesquisa**: o "Marcar tags" escolhe
  várias;
- **o campo fica no alto que não rola** (`sticky`), e a prova mede o que está
  pintado (`elementFromPoint`), com a lista rolada até o fim;
- **nada achado, o menu repete o que foi escrito** ("Nenhuma etiqueta com
  “minta”."). É ali que se vê o erro de digitação.

**E um tropeço que este arquivo já registrou:** o `\u0300-\u036f` da conta
foi gravado com os PRÓPRIOS caracteres de acento dentro dos colchetes.
Funciona igual, e é invisível. Quem achou foi, de novo, a montagem das
sabotagens: a troca procurava a escrita `\u0300` e não a encontrou.
Corrigido antes do commit.

**E dois da prova:**

- **marcar a etiqueta da conversa passa pela ponte** (`/etiqueta/contato`), e
  não pela tabela. A primeira escrita conferia `conversa_tags` e reprovava o
  painel certo. Hoje ela confere o pedido à ponte de mentira — a etiqueta
  ACHADA, e não a que fica por baixo dela na lista inteira;
- **`inputValue()` num campo que não está na tela espera 30 segundos.** As
  sabotagens que tiravam o campo levavam minutos cada uma; os ajudantes passaram
  a perguntar antes se o campo existe.

Prova: `a-pesquisa-nos-menus`, 133 conferências, com 30 etiquetas, 10 colegas
e 8 rápidas plantadas. **31 sabotagens e 31 pegas**, rodadas em cópias e
lidas uma a uma:

- a conta com acento, a frase colada (fora de ordem não acha), o campo que
  nunca aparece e o que aparece com dois itens, a frase sem o que foi escrito;
- o Esc que fecha de primeira, o cursor que nunca vem, o X que não limpa, a
  pesquisa guardada entre uma abertura e outra;
- na seta: sem o campo, só as etiquetas filtradas, sem a frase de nada achado,
  o campo que rola junto, o cursor no celular;
- no "Marcar tags": sem filtro, o clique marcando a etiqueta de baixo da
  lista inteira, a pesquisa apagada ao marcar;
- no "Assumir": o "Assumir" sumindo ao pesquisar, sem filtro;
- em "Quem participou": sem filtro, e quem estava marcado desmarcado ao
  pesquisar;
- em Configurações: o lápis apagando a pesquisa, a aba herdando a da outra,
  as rápidas só pelo título, as etiquetas sem filtro;
- e as cinco pesquisas de antes de volta: o "/", o Encaminhar, os
  departamentos (e eles guardando a pesquisa), o Funil e a equipe.

**Duas precisaram ser refeitas, e as duas eram minhas.** A do lápis
estourava a prova: ela citava `rapidaForm` antes de a variável existir, e o
painel inteiro caía. Não era um defeito, era outro programa. E a da equipe
vazou: a conta de antes juntava nome, login e e-mail numa frase só ("josé
ribeiro jose jose@x"), e a cena pesquisava "ribeiro jose" — que aparecia ali
colado. Hoje ela pesquisa "jose ribeiro".


## A busca e o histórico inteiro (26/10)

Pedido do Rodrigo: *"Verifica para mim e me explica como está funcionando o
campo de pesquisa no Zorvin. Corrija possíveis bugs. Veja também se todos os
históricos de conversas estão presentes, se não existem erros referente a
isso."*

### As quatro buscas, e quem responde cada uma

| onde | o que procura | quem responde |
|---|---|---|
| a lupa da lista | o nome (os três), o número, o texto das mensagens, o que foi dito nos áudios (desde 31/10) e o cadastro do Vantoro — em todos os telefones da pessoa desde 04/11 (ver "A busca procura em todos os telefones") | o banco, por dois caminhos ao mesmo tempo: `buscar_conversas` (sem acento, até 80 conversas) e os nomes e o número em `contatos`; o Vantoro chega depois |
| "Nova conversa" | a agenda de contatos | `contatos`, pela coluna `busca` (sem acento) e pelo número |
| a lupa da conversa aberta | o texto das mensagens daquela conversa, e o que foi dito nos áudios (desde 31/10) | o banco, até 500 achados |
| os menus | etiquetas, pessoas, rápidas… | a tela (`pesquisaNosMenus.js`, 23/10) |

### O que estava errado, medido antes de mexer

1. **O número na forma antiga não era achado.** `chaveDoNumero` devolve sempre
   a forma COM o nono dígito, e o banco guarda o celular como o WhatsApp
   mandou. **Medido: 504 contatos (840 conversas) na forma antiga.** Quem
   digitava "(71) 99001-2345" não achava o cliente gravado como 557190012345.
   `formasDoNumeroNaBusca` (`numeros.js`) pergunta pelas duas formas, na lupa
   da lista e na agenda — só para celular, pela régua da chave.
2. **O caminho dos nomes era jogado fora quando o completo chegava antes.** Os
   dois caminhos correm juntos, e o dos nomes só desenhava se o completo ainda
   não tivesse respondido. Era invisível enquanto os dois achavam a mesma coisa
   — e deixou de ser quando só o dos nomes passou a achar o número na forma
   antiga. Hoje os dois SOMAM (`achadas`), e quem chega por último não apaga
   quem chegou antes. Foi a prova que achou, com o "(71) 9001-2346".
3. **A agenda da "Nova conversa" procurava a frase inteira, com acento.**
   "maria gracas" não achava "Maria das Graças", nem "gracas pereira" a
   "Maria das Graças Pereira". Agora ela pergunta pela coluna `busca` de
   `contatos` (sem acento, a mesma da lupa da lista), **cada palavra em
   qualquer lugar**, e o filtro da tela usa a régua dos menus
   (`casaComAPesquisa`). Num banco sem a coluna, volta ao jeito de antes
   (`TEM_BUSCA_DO_CONTATO`, pelo 42703 com o nome dela).
4. **No teto, a lista não dizia que podia haver mais.** `buscar_conversas`
   devolve no máximo 80 conversas, e 80 se lia como "todas": quem não achava o
   cliente entre elas concluía que ele não está no Zorvin. Hoje a nota
   `data-corte-da-busca` diz que pode haver outras, e manda escrever mais
   palavras.
5. **A lupa da conversa só olhava a tela — e com acento.** A conversa abre com
   as 120 últimas, e a lupa dizia "0" para uma palavra dita no começo; e
   "conciliacao" não achava "CONCILIAÇÃO". **Medido: 84 conversas com mais de
   120 mensagens; a maior tem 2.178.** Agora ela pergunta ao banco, numa
   conversa só, por uma expressão em que cada letra aceita as suas versões com
   acento (`buscaNaConversa.js`, `imatch`) — sem script novo. "Anterior" e
   "Próxima" levam até a achada que não está na tela, carregando o pedaço da
   conversa em volta dela. A contagem diz "500+" no teto, e a busca que falha
   diz, com o código, que procurou só no que está na tela. As notas, as
   respostas automáticas e as bolhas que não saíram, que não moram em
   `mensagens`, continuam sendo procuradas na tela.
6. **"Carregar anteriores" pulava as mensagens com o mesmo horário.** Ele
   pedia as de ANTES da mais antiga na tela (`lt`), e as que tinham EXATAMENTE
   aquele horário e não tinham cabido na página nunca vinham. **Medido: 1.298
   grupos de mensagens com o mesmo horário numa conversa** (o álbum de fotos, o
   histórico importado com minuto cheio), e 8 mensagens em 3 conversas caíam na
   borda de uma página. Hoje é `lte`, pedindo a mais as que já estão na tela
   com aquele horário, e tirando as repetidas.
7. **Quem abria a conversa numa mensagem antiga perdia o fim.** O salto (a
   achada da busca, a citação) trazia 40 mensagens antes e 120 depois — e mais
   nada: as mais recentes não estavam na tela, e nada dizia isso. **40
   conversas têm mais de 160 mensagens.** Agora o salto traz também as 120
   mais recentes, e entre os dois pedaços aparece *"Há mensagens entre estas e
   as mais recentes que ainda não estão na tela"* (`data-lacuna`), com o botão
   **"↓ Carregar as mensagens do meio"**, que vai preenchendo até encostar.
8. **A mensagem antiga que entra agora tocava o aviso** e trocava o rótulo da
   lista ("🎤 Mensagem de voz" virava o "[anexo]" cru). A importação de
   histórico e o resgate da ponte gravam cada mensagem com a data em que foi
   escrita. Hoje, a que tem **mais de um dia** (`ehHistoricoChegando`) entra na
   conversa sem som, sem notificação e sem mexer no rótulo. Um dia, e não
   minutos: o cliente que escreveu sem sinal e reconectou de manhã ainda avisa.

### O histórico no banco

Dos 64 mil avisos que a ponte recebeu desde 08/09, nenhum ficou sem processar.
Mas **36 mensagens nunca entraram no histórico**: 27 de três tipos que a ponte
não sabia ler (mensagem com botões, resposta a um modelo, convite de grupo) e
9 que a equipe mandou e que saíram depois do prazo da ponte. O conserto e o
resgate são da ponte — ver o CLAUDE.md dela, "O que não entrava no histórico
(26/10)".

**Esta PR tem de ser mesclada ANTES da da ponte**: o resgate grava mensagens
antigas, e com o painel de antes cada uma tocaria o som.

### A bancada aprendeu quatro coisas

- a coluna `busca` de `contatos`, calculada como a do banco (sem acento);
- o `or` com `and()` e `or()` dentro, e as colunas dele conferidas como as de
  qualquer filtro — sem isso, `__SEM_COLUNAS` não recusava uma busca pela
  coluna que falta, e o caminho de volta nunca rodava;
- `imatch` e `match`, a expressão do PostgREST;
- `__QUEBRAR_A_BUSCA_NA_CONVERSA`, que faz a busca por expressão falhar (57014,
  o tempo esgotado do banco), para provar a frase de quem procurou só na tela.

Provas: `a-busca-acha-o-que-existe` (30 conferências) e
`o-historico-inteiro-na-conversa` (46), com uma conversa de 400 mensagens,
quatro delas com o mesmo horário na borda da primeira página. **14 sabotagens
e 14 pegas**, todas limpas, rodadas em cópias e lidas uma a uma:

- o painel de antes inteiro (11 reprovações na busca e 21 no histórico — é o
  pedido reproduzido);
- **na busca:** o número só na forma com o 9; o caminho dos nomes jogado fora
  quando o completo chega antes; sem a nota do corte; a agenda com a frase
  inteira; a agenda sem o caminho de volta (o banco sem a coluna `busca`);
- **na conversa:** a lupa só no que está na tela (12); a lupa com acento;
  "Carregar anteriores" com `lt`; o salto sem a lacuna; o meio que não enche;
  o salto da lupa que não carrega o pedaço em volta da achada;
- **e o histórico chegando:** o som e a notificação para a mensagem de três
  dias atrás; o rótulo da lista trocado por ela.

## A busca procura em todos os telefones (04/11)

Pedido do Rodrigo, com duas fotos: *"Quando eu faço uma pesquisa, precisa ser
pesquisado em todos os telefones. Exemplo da Jessica Maressa, que é apenas um
"lead", que não tem ficha cadastrada no Vantoro. Veja que temos conversa com
ela apenas no telefone SAC, então ao pesquisar aparece, mas por não ter
conversa no telefone de Audiências, por exemplo, não está aparecendo a
conversa ao ser pesquisado. Então corrija isso, pois não importa em qual
telefone o usuário esteja, a busca deve encontrar todas as conversas, com ou
sem ficha do Vantoro."*

**A busca da lista recortava no telefone aberto**, nos três caminhos: a função
do banco (`buscar_conversas`), a busca pelos nomes em `contatos` e a do
cadastro do Vantoro. Hoje os três procuram em todos os telefones que a pessoa
enxerga — **quem decide o que cada pessoa enxerga continua sendo a regra de
acesso de `conversas`**. A função do banco ganhou o argumento
`p_todos_os_telefones` no script 049 da ponte (ver o CLAUDE.md dela). As contas
sem tela moram em `src/buscaEmTodosOsTelefones.js`.

| | |
|---|---|
| a linha de outro telefone | ganha um **selo com o nome do telefone** (`data-selo-do-telefone`), verde, antes dos outros selos — é o que muda o que o clique faz |
| a ordem | **as do telefone aberto primeiro**, depois as dos outros, cada grupo na ordem de sempre (`oTelefoneAbertoPrimeiro`). O banco usa a mesma ordem para escolher as 80 que devolve |
| o clique numa de outro telefone | **vai ao telefone dela**, já com a conversa aberta, pela porta do histórico (`verConversaDoHistorico`): lê a linha, troca de telefone, leva a lista à aba dela e apaga a busca |
| a busca que casou no texto | o clique abre a conversa **na mensagem achada**, também no outro telefone: o alvo vale pelo id da conversa (`alvoDe`), e não pelo telefone |
| a oferta do Vantoro | continua sendo **deste telefone**: o cliente que só conversa com o SAC, procurado das Audiências, aparece com a conversa do SAC **e** com o "Começar conversa" pelas Audiências, como antes |

**A tela tira o que um clique não abre** (`aBuscaAlcanca`). A regra de acesso
já recorta pelos telefones da pessoa, e esta é a segunda guarda, pelo que a
regra não sabe: a **linha desativada**. A regra deixa ver as conversas de um
telefone desativado a quem tem permissão nele, e a barra não o oferece a quem
não administra — o clique terminaria em "Você não tem acesso a este telefone".
Ficam: a do telefone aberto, a de um telefone que a barra oferece, e, **só para
quem administra**, a de uma linha desativada (de qualquer departamento).

**E quem administra abre a linha desativada pela busca** (e pelo histórico):
`verConversaDoHistorico` aceita a linha desativada quando quem clica
administra. Ela abre só para leitura, com a explicação no lugar da caixa de
escrever, como pela barra.

**O banco sem o 049** (a ponte que a Render não publicou, um comprador com a
ponte antiga): a chamada com o argumento novo não acha a função (PGRST202), e
a busca pergunta de novo sem ele, só neste telefone, sem aviso de falha. **Só a
segunda resposta decide** (`BUSCA_EM_TODOS_NO_BANCO`): respondendo, é o banco
sem o 049, e não se pergunta de novo nesta sessão; sem a função também, é o
banco sem busca nenhuma, e vale o caminho de reserva de sempre. Nesse banco, o
nome continua sendo achado em todos os telefones (a busca pelos nomes é uma
leitura de `contatos` e `conversas`, e não depende do 049); o texto das
mensagens, só no telefone aberto.

**Duas linhas com o mesmo nome**: durante a busca, o mesmo cliente pode
aparecer uma vez em cada telefone, pelo mesmo número. O selo do telefone entra
na chave do que se vê (`chaveDoQueSeVe`), e o número só aparece onde ele é o
que separa duas linhas — inclusive dois homônimos de um mesmo telefone de fora.

**A nota do teto ("Mostrando as 80 conversas mais recentes…") desceu para
depois das conversas**, e diz que as deste telefone vêm primeiro. Ela chega
com a resposta completa, depois de a dos nomes já ter desenhado a conversa
achada, e no alto ela a empurrava 100 pontos para baixo debaixo do olho de quem
já a via — a régua de 16/09, da oferta do cadastro. Procurando em todos os
telefones, uma palavra comum chega às 80 muito mais vezes: foi a prova
`a-busca-nao-empurra-a-conversa` que pegou, com "rodrigo", na primeira rodada.

**A bancada aprendeu o 049**: `buscar_conversas` com `p_todos_os_telefones`
procura em todas as conversas, devolve `advogado_id` e põe as do telefone
aberto primeiro; `__BUSCA_SO_NO_TELEFONE` é o banco sem o 049 (PGRST202 com o
argumento novo); e as chamadas ficam em `__BUSCAS_PEDIDAS`, com os argumentos.
**A bancada não tem regra de acesso nas leituras**: quem tira o telefone que a
pessoa não atende, nas provas, é a guarda da tela — que é exatamente o que a
cena de quem não administra confere.

Prova: `a-busca-procura-em-todos-os-telefones`, 69 conferências em nove cenas:
o lead do relato (o selo, pintado, e o clique que leva até o telefone dela); a
mensagem achada noutro telefone, fora das 120 últimas; o mesmo cliente nos dois
telefones e os homônimos de fora; o teto de 80, com as deste telefone primeiro e
a nota depois; quem não administra; a linha desativada para quem administra; o
banco sem o 049; a oferta do Vantoro; e o celular a 360.

**20 sabotagens e 20 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (46 reprovações — é o pedido reproduzido);
- **as três buscas:** a do banco sem o argumento novo (15); a dos nomes só no
  telefone aberto; as conversas que o banco achou lidas só no telefone aberto
  (8);
- **o selo:** sem ele (17); também nas deste telefone;
- **o clique:** abrindo aqui, sem ir ao telefone dela (6); o de fora sem o
  alvo da mensagem achada (3);
- **a ordem e a nota:** sem as deste telefone primeiro (2); a nota do teto de
  volta no alto (2);
- **o que um clique abre:** sem tirar o que ele não abre (2); a linha
  desativada também para quem não administra; a linha desativada fora da busca
  de quem administra (6); o clique nela recusado a quem administra (4);
- **o banco sem o 049:** sem a segunda pergunta (3); sem lembrar, perguntando
  duas vezes a cada busca;
- **o resto:** a oferta do Vantoro contando as conversas de outros telefones;
  o número que separa sem o selo na chave;
- **e a bancada:** sem o telefone aberto primeiro no teto; sem o argumento novo
  (12).

**A busca pelos nomes só no telefone aberto é pega só na cena do banco sem o
049**, e está certo: com o 049, a função do banco também acha pelo nome, em
todos os telefones, e cobre a falta. Num banco sem o 049, o nome é o único
caminho que atravessa os telefones.

**A rodada foi interrompida no meio** (a máquina reiniciou depois da décima
sabotagem) e retomada da décima primeira, sobre o mesmo código: as sabotagens
rodam em cópias, e o repositório não foi tocado. A prova inteira rodou de novo
antes do commit.

## "Quem participou da conversa" procura em todos os telefones (02/12)

Pedido do Rodrigo, com a foto do menu: *"Em 'Quem participou da conversa' deve
listar as conversas em todos os telefones, igual funciona com o campo de
busca."*

- **As duas funções do filtro ganharam `p_todos_os_telefones`** (script 080 da
  ponte, a régua do 049): `atendentes_do_telefone` conta as conversas de cada
  pessoa em todos os telefones, e `conversas_por_atendente` devolve as dela em
  todos, com `advogado_id` e as do telefone aberto primeiro. Quem decide o que
  cada pessoa vê continua sendo a regra de acesso de `conversas`;
- **o painel pergunta com o argumento novo** (`chamarFuncaoDeQuem`) e, num banco
  sem o 080 (PGRST202), pergunta de novo sem ele, só neste telefone, sem faixa
  de falha (`QUEM_EM_TODOS_NO_BANCO`, lembrado na sessão);
- **a leitura das conversas de fora da lista** (`extrasQuem`) deixa de recortar
  no telefone com o 080, e a tela tira o que um clique não abre
  (`aBuscaAlcanca`) e a conversa em branco (`conversaQueExiste`);
- **a lista é de todos os telefones também com quem participou escolhido**
  (`listaDeTodosOsTelefones`): o selo do telefone, as deste telefone primeiro, e
  o clique que leva ao telefone dela;
- **o número do Quazar e da Vanda** conta todos os telefones, com o 080.
- **o número de cada um é "deste telefone/de todos"** (02/12, pedido do
  Rodrigo: *"algo como 30/100 que significa 30 conversas no telefone que está
  selecionado … e 100 conversas no total em todos os telefones"*), no Quazar,
  na Vanda e em cada pessoa (`data-numero-de-quem`, com
  `data-conversas-no-telefone` e `data-conversas-total`), com o `title` dizendo
  os dois por extenso. A lista das pessoas pede `atendentes_do_telefone` duas
  vezes (todos os telefones, e depois só este); a segunda que falha deixa só o
  total. **A ordem continua pelo total.** Num banco sem o 080, um número só,
  deste telefone. A abertura do painel não ganha rodada de rede (a `partida`
  passou);

Prova: `quem-participou-em-todos-os-telefones`, 18 conferências (a colega com
conversas em dois telefones: o número, as três linhas com o selo, a deste
primeiro, as funções perguntadas com o argumento, o clique que leva ao Arquivo;
e o banco sem o 080). O painel de antes reprova 8. Foram INVERTIDAS, e não
apagadas: `quem-saiu-fica-no-fim-do-filtro` (as conversas da semente vêm de
todos os telefones), `o-filtro-de-atendentes-nao-some` (as de outros telefones
aparecem depois das deste) e `as-conversas-do-quazar` (o Quazar conta 4, com a
do SAC).

## O filtro por etiqueta procura em todos os telefones (27/11)

Pedido do Rodrigo: *"O filtro por etiqueta deve aparecer as conversas de todos
os telefones, igual funciona o campo de busca."*

- **A leitura das conversas da etiqueta não recorta mais no telefone aberto**
  (`extrasEtiqueta`, sem o `.eq("advogado_id")`). Quem decide o que cada pessoa
  vê continua sendo a regra de acesso de `conversas`;
- **a tela tira o que um clique não abre** (`aBuscaAlcanca`, a linha desativada
  para quem não administra) e a conversa em branco (`conversaQueExiste`, com
  `mensagens(id)` e teto de uma), pelas réguas da busca;
- **a linha de outro telefone leva o selo dele** (`data-selo-do-telefone`), as
  deste telefone vêm primeiro (`oTelefoneAbertoPrimeiro`), e o clique abre no
  telefone dela, como na busca. Uma régua só diz quando a lista é de todos os
  telefones (`listaDeTodosOsTelefones`: com busca escrita ou etiqueta escolhida);
- **sem filtro, a lista volta a ser só deste telefone**, sem selo.

Prova: `o-filtro-de-etiqueta-em-todos-os-telefones`, 13 conferências (a
"Urgente" filtrada de outro telefone: as cinco do Arquivo com o selo, a deste
telefone primeiro e sem selo, e o clique que leva ao Arquivo). O painel de
antes reprova 6.

## A busca não mostra a conversa em branco (12/11)

Relato do Rodrigo, com foto: procurando "ADRIANA AMARAL", a lista mostrava
uma conversa zerada no SAC, sem prévia, que abria em "Nenhuma mensagem nesta
conversa ainda". Com essa cliente nunca houve mensagem ali. *"Corrija isso,
para aparecer apenas as conversas que realmente existem, que possuem
mensagens. E quando não tem conversas com mensagens, já está correto,
aparecendo apenas o resultado com o contato para 'Começar conversa'."*

**Medido em 12/11, só contando:** 407 das 2.483 conversas não têm mensagem
nenhuma. A linha nasce de um "Nova conversa" que não chegou a mandar nada,
do link do Vantoro, de um aviso que não saiu.

**A lista de sempre já as escondia** (`semMensagem`, em `carregarConversas`).
A busca lê `conversas` por conta própria, em três lugares, e não perguntava:

| o caminho | o que mudou |
|---|---|
| os nomes e o número (`procurarSoPelosNomes`) | pede `mensagens(id)` com teto de uma, e esconde a vazia |
| as conversas que `buscar_conversas` achou | o mesmo |
| as que o cadastro do Vantoro achou | o mesmo, e assim a oferta "Começar conversa" aparece para quem só tinha a vazia neste telefone |

- **Uma regra só** (`conversaQueExiste`, em `buscaEmTodosOsTelefones.js`),
  a mesma da lista: só a lista de mensagens que VEIO e está vazia esconde (sem
  o campo, mostra); a fixada fica; a conversa aberta fica;
- **as conversas achadas pelo texto não mudaram**: quem casou numa mensagem
  tem mensagem;
- **nada no banco**: a busca do banco continua devolvendo a vazia pelo nome,
  e a tela a tira. É decisão: mexer na `buscar_conversas` seria um script na
  ponte para o mesmo efeito.

**Fica de fora, e é decisão:** a conversa vazia aberta continuar na busca não
tem cena (abrir uma conversa vazia pede o "Nova conversa", e a regra é a da
lista, que já existia).

Prova: `a-busca-nao-mostra-conversa-vazia`, 16 conferências em duas cenas: o
caso do relato (a vazia neste telefone e a de verdade noutro), pelo nome e
pelo número; o contraste com mensagem; a vazia fixada; e, com o Vantoro, a
oferta de começar conversa para quem só tinha a vazia, e nenhuma oferta para
quem tem conversa com mensagem neste telefone.

**Três provas antigas acharam conversas da bancada com prévia e nenhuma
mensagem**, o que o banco de verdade não tem, e foram ajustadas, e não
apagadas: `busca` e `esconder-o-vantoro` dão uma mensagem aos três contatos
renomeados (pela semente de cada prova: na bancada, eles entrariam na lista de
sempre de toda prova), e `numero-que-nao-recebe` marca como fixadas as
conversas dos números ruins, que só têm envios que falharam (nada em
`mensagens`, como no banco) e que ela abre pela busca.

**6 sabotagens, 5 pegas e uma que vaza com razão**, rodadas uma a uma: o
painel de antes inteiro (7 reprovações, o relato reproduzido); os nomes sem o
filtro (7); as conversas do banco sem o filtro (7: os dois caminhos acham a
vazia pelo nome, e cada um sozinho a devolve); o Vantoro sem o filtro (4: a
oferta some); e sem pedir as mensagens (7). **A que vaza:** a fixada
escondida pela regra. A fixada já vem na lista de sempre (as fixadas são lidas
à parte, e sempre), e a busca a acha ali. A guarda fica: ela não depende de
como a lista lê as fixadas.

## Copiar leva só o texto (08/10)

Relato do Rodrigo: *"quando eu copio uma mensagem do Zorvin e colo em um
documento do Word, a formatação fica com o fundo verde"*.

**O botão "Copiar" do menu da mensagem já copiava texto puro**
(`navigator.clipboard.writeText`). O defeito era o caminho de todo dia:
selecionar com o mouse e apertar Ctrl+C. **Medido na prova, antes do
conserto:** a área de transferência recebia `text/plain` E `text/html`, e o
HTML levava `background-color: rgb(217, 253, 211)` — o verde da bolha. O Word
cola o HTML.

**Hoje um ouvinte de `copy` no documento inteiro** põe só o `text/plain`,
tirado da própria seleção (`String(getSelection())`, que é o texto que o
navegador já mandava: com as quebras da mensagem e uma linha por bolha). **Na
tela inteira**, e não só nas bolhas: a ficha, o nome do alto, o número —
qualquer pedaço da tela levaria o fundo do mesmo jeito.

**Sem seleção, não mexe em nada**, e isso não é enfeite: o Chrome dispara o
`copy` mesmo sem nada selecionado, e sem essa guarda um Ctrl+C sem querer
APAGAVA o que a pessoa tinha copiado antes. A mesma guarda deixa a seleção só
de imagem como sempre foi. **A caixa de escrever continua igual**: no Chrome
a seleção dela aparece em `getSelection()`, e é o mesmo texto que o navegador
já copiava.

**O que se perde, de propósito:** o negrito e o itálico na colagem. Foi o
pedido — colar sem a formatação —, e o texto pega a de onde é colado.

Prova: `copiar-leva-so-o-texto`, 14 conferências, com **Ctrl+C de verdade** e
lendo a área de transferência do navegador (`clipboard-read`): um evento de
cópia fingido provaria o ouvinte, e não o que o Word recebe. **6 sabotagens e
6 pegas** (sem o ouvinte; sem o `preventDefault`, que faz o navegador ignorar
o que o ouvinte pôs; o texto sem a quebra entre as bolhas; só nas bolhas; o
HTML junto; e sem a guarda da seleção vazia).

### O nome copiado não virava nome de arquivo (13/10)

Relato do Rodrigo: *"quando eu copio o nome do contato no Zorvin e vou colar
esse nome como nome de um arquivo .pdf, dá um erro no Windows que não permite
eu salvar o nome do arquivo por conter 'caracteres especiais'"*.

**Medido na bancada, com Ctrl+C de verdade:**

| o gesto | ia para a área de transferência |
|---|---|
| três cliques no nome do alto da conversa | `"Deus\n\n"` |
| arrastar um pouco além do fim do nome | `"Deus\n\n"` |
| três cliques no nome da lista | `"Deus\n"` |
| varrer do fim do nome até o avatar | `"AE\nANDRE EUGENIO"` |
| dois cliques, ou arrastar certinho | `"Deus"` |

A seleção que encosta na borda de um bloco leva a quebra de linha dele. E
**quebra de linha é proibida em nome de arquivo no Windows**: é o tropeço
conhecido de copiar uma célula do Excel e colar como nome de arquivo. Nome de
uma palavra só se copia com dois cliques. Nome de cliente tem três ou quatro, e
aí vêm os três cliques.

**O conserto tira o que sobra no FIM** (quebras, espaços, tabulação) e deixa o
resto como a pessoa selecionou:

- **as quebras do meio ficam**: são as linhas de uma mensagem, e uma por bolha;
- **o começo fica**: nenhum gesto medido pôs quebra ali, e lá a tabulação pode
  ser dado. Arrastar sobre uma tabela cuja primeira célula está vazia copia
  `"\tb\tc"`, e tirar essa tabulação colaria a linha deslocada no Excel;
- **na caixa de escrever e nos campos, nada muda**: lá a seleção é letra por
  letra, e a quebra que a pessoa marcou é dela;
- **seleção só de espaço vai como está**: tirar o fim deixaria nada, e nada no
  lugar do que estava copiado é apagar sem querer (a régua de 08/10).

**E as iniciais do avatar deixaram de ser selecionáveis.** Elas eram texto:
varrer do fim do nome para a esquerda até o avatar copiava
`"AE\nANDRE EUGENIO"`. Agora sai só o nome. Arrastar *começando* em cima do
avatar não seleciona nada, porque a seleção nem começa ali. É melhor do que
copiar as iniciais.

**O que NÃO muda, e é decisão:** se o nome tiver de verdade um caractere que o
Windows recusa (`\ / : * ? " < > |`), ele continua lá. É parte do nome, e
tirá-lo mudaria também o que se cola no Vantoro, num e-mail ou numa planilha.

**A prova de 08/10 passou a vida inteira sem ver isto, por duas razões que são
uma só:**

- a cena do nome selecionava por código, letra por letra, e uma seleção assim
  nunca tem quebra no fim;
- ela comparava com `.trim()`, que apagava as pontas antes de comparar.

Hoje as cenas usam os gestos de verdade (três cliques, arrastar além do fim,
varrer até o avatar), e a comparação é exata.

Prova: `copiar-leva-so-o-texto`, agora 30 conferências, **9 sabotagens e
9 pegas**, todas limpas:

- o painel de antes inteiro (7 reprovações: é o relato reproduzido);
- sem tirar o fim;
- as iniciais selecionáveis de novo;
- tirando também o começo (a célula vazia some);
- mexendo na caixa de escrever;
- tirando as quebras do meio;
- tirando só uma quebra do fim;
- esvaziando a área de transferência quando a seleção é só espaço;
- decidindo "é campo" pelo foco, e não pela seleção.

**A última nasceu de uma sabotagem que pegou pela metade.** Na primeira
escrita, "é campo" era decidido pelo foco. Ao abrir a conversa, a caixa de
escrever fica com o cursor piscando. Por isso a sabotagem que tirava as
quebras do MEIO passava nas cenas das mensagens: com a caixa em foco, elas nem
chegavam ao conserto. Hoje conta como campo só quando há texto marcado DENTRO
dele, e uma cena põe o cursor na caixa com o nome selecionado na tela.
**Sabotagem pega por menos conferências do que devia é informação: o código
não é o que se pensa que é.**

**E o vigia `provas-que-reprovam` pegou essa mesma cena antes do empurrão:** ela
conferia dentro de um `if` que perguntava se a caixa de escrever existia, sem
antes conferir que ela existe. Sem a caixa, a cena passaria sem medir nada. Eu
tinha rodado o vigia na entrega anterior e não depois de escrever as cenas
desta. **Escreveu cena de prova, rode o vigia antes do commit**, e não só a
prova.

## O arquivo baixa com o nome que tem (16/10)

Relato do Rodrigo: *"eu envio um arquivo .pdf para o contato com o nome do
arquivo '0001.01 - Procuração' e ele faz uma assinatura e me devolve esse
arquivo assinado, só que quando eu vou baixar o arquivo ele não vem com o
mesmo nome, ele vem com letras e números aleatórios."*

**As "letras e números" são o endereço do depósito.** O arquivo que chega
mora em `recebidos/{messageid}.pdf`, e o navegador salva com o fim do
endereço. O cartão do documento era um link com `download`, e **o navegador
ignora esse atributo quando o arquivo é de outro domínio** — e o depósito é.
O clique abria o PDF numa aba, e o botão de baixar dali salvava como
`3EB0C4AB12CD….pdf`. O nome certo estava gravado (`midia_nome`) e escrito no
cartão; só não ia junto.

**E havia uma segunda metade, do lado de quem envia.** O depósito recusa
acento e espaço numa chave, então o painel higienizava o nome para o
endereço — e mandava o MESMO nome higienizado como `midia_nome`, que é o
`docName` que a ponte entrega ao WhatsApp. "0001.01 - Procuração.pdf"
chegava ao cliente como **"0001.01_-_Procura_o.pdf"**, e o arquivo assinado
voltava com esse nome. Hoje o higienizado fica só no endereço. (O
"Reenviar" já mandava o original — ele lê o nome da bolha provisória.)

| onde | antes | agora |
|---|---|---|
| clicar no cartão do documento | abria numa aba (o PDF) ou baixava com o endereço | **baixa com o nome**, e diz "Baixando…" |
| Ctrl+clique, "Salvar link como…" | o endereço | o depósito manda o nome (`?download=`) |
| ler sem baixar | era o clique | ⋮ da mensagem → **Abrir numa aba nova** |
| a imagem ampliada | `imagem-1760612345678.jpg` | o nome dela, ou "Imagem 14-10-2026 10h05.png" |
| Mídia → Documentos | a legenda, ou "Documento" | o nome, e baixa com ele |
| enviar e agendar | o nome higienizado, ao cliente | o original |
| encaminhar | sem nome (o WhatsApp usava o fim do endereço) | o nome |

**O clique agora BAIXA, e não abre — e é decisão.** É o que o WhatsApp Web
faz, e o cartão sempre se apresentou assim: a seta de baixar, o `download`
do link, o comentário da prévia ("a prévia mora dentro de um link que baixa
o arquivo"). Continuar abrindo deixaria o caminho errado a um clique: quem
baixasse pelo leitor de PDF da aba continuaria recebendo o nome do endereço.
Ler sem baixar continua a um clique, no menu da mensagem — e só em
documento. **No modo de seleção o clique é da seleção**: quem marca o que
apagar não quer um arquivo baixado a cada bolha.

**Mudou em 29/10, só para o PDF recebido:** o cartão ganhou em cima a foto
da primeira página, e **o clique na FOTO abre o PDF em tela cheia**, com o
"Baixar" ali dentro (com o nome, pelo mesmo `baixarDocumento`). **A linha do
nome continua baixando**, como está escrito acima. A foto fica fora do link,
para cada lugar ter um gesto só. Ver "A prévia do PDF, como a das imagens
(29/10)".

**O jeito é o de `baixarImagem`, que já existia**: buscar o arquivo e salvar
de um endereço local (`blob:`), onde o `download` vale
(`baixarComONome`). O `href` do cartão já é o endereço que o Storage serve
com o nome (`enderecoParaBaixar`, `?download=`): o Ctrl+clique e o "Salvar
link como…", que não passam pelo clique desta tela, também salvam certo.

### A conta do nome — `nomeParaBaixar`, em `src/arquivos.js`

- **o nome gravado, como veio**; só sai o que o Windows recusa
  (`\ / : * ? " < > |`, que vira `_`, como o próprio Chrome faria) e o
  espaço e o ponto das pontas;
- **sem extensão, ganha a do tipo**: o exemplo do relato, "0001.01 -
  Procuração", é um nome como o Windows o mostra, sem o ".pdf" — e salvo
  assim ninguém abre com dois cliques. O tipo vem da mensagem, depois do que
  o depósito serviu, depois do fim do endereço;
- **o nome da pessoa vence o tipo**: "dados.csv" chega do Windows como
  `application/vnd.ms-excel` e continua .csv. Só ganha extensão o nome que
  não termina numa conhecida: "0001.01" vira "0001.01.pdf", e a assinatura da
  ICP-Brasil (".pdf.p7s") fica como está;
- **sem nome** (mensagem antiga, foto do WhatsApp): "Documento 14-10-2026
  10h05.pdf", com a data da MENSAGEM. O carimbo de milissegundos que a
  imagem usava era outro "número aleatório";
- teto de 180, e o corte guarda a extensão.

**O depósito que não tem o arquivo é DITO**: a resposta que não é 200 sobe
com o número, e a faixa diz *"Não consegui baixar “…” — o depósito respondeu
404"*. Salvar o que veio daria um arquivo com o nome certo e a página de
erro dentro — o pior dos dois. Só quando a busca nem sai (a rede, ou um
endereço antigo que não deixa ler daqui) é que se abre uma aba, pelo
endereço que já pede o nome.

**A leitura do acervo pede `midia_nome`, e tem a segunda leitura sem ele**:
a coluna nasceu à mão, e a ponte a trata como opcional. Na leitura o
PostgREST diz `column mensagens.midia_nome does not exist`, **sem aspas** —
`colunaQueFalta` (feita para as gravações) não reconhece esse formato. A
pergunta é pelo código e pelo nome, como em `semAColunaDaAgenda`.

### Duas armadilhas da máquina de provas, e não do painel

**Num Linux com o idioma "POSIX" o Chrome joga fora o nome que não cabe em
ASCII e salva como "download".** Medido com `a.download = "Procuração.pdf"`,
no Chromium inteiro e no de prova; com `LANG=C.UTF-8` o nome sai inteiro.
No Windows do escritório o nome é Unicode, e isso não acontece. A prova abre
o navegador com o idioma UTF-8 — a primeira rodada reprovou o conserto
falando da máquina.

**E o download de uma aba aberta em segundo plano não chega ao Playwright**:
Ctrl+clique abre a aba, o depósito responde, e nenhum evento sai — medido,
nem no Chromium inteiro, onde a aba termina em `chrome-error://`. A cena do
endereço abre uma aba no endereço do link, que é o que o Ctrl+clique faz.

**O relato reproduzido, no painel de antes**, com o depósito de mentira:
no navegador de prova, que não tem leitor de PDF (como um Chrome posto em
"baixar PDFs"), o clique no cartão salvou **`3EB0C4AB12CD34EF56.pdf`**; no
Chromium inteiro, ele abriu o PDF numa aba, no endereço do depósito — e o
leitor salva dali com o fim do endereço, que é o que o Rodrigo via.

Prova: `o-arquivo-baixa-com-o-nome`, 95 conferências, com um **depósito de
mentira noutro endereço**, como o de verdade (`ctx.route`, que responde a
`?download=` como o Storage responde), e não `data:` — onde o atributo
`download` valeria e a prova mediria outra coisa. **28 sabotagens, 27 pegas
e uma que vaza com razão**, todas rodadas em cópias e lidas uma a uma — o
painel de antes inteiro reprova 42 conferências. As duas que vazaram na
primeira rodada ensinaram:

- **o acervo sem o clique daqui passava**, porque o link já pede o nome ao
  depósito: o navegador seguia o `href` numa aba, e o arquivo baixava certo.
  Só a aba dizia que o clique não era o daqui, e a conferência olhava só o
  `window.open`. Hoje ela olha as duas portas de uma aba nova, e confere o
  "Baixando…" do acervo;
- **soltar o endereço local na hora, e não um minuto depois, passa — com
  razão**: o Chromium guarda o arquivo no instante do clique. O minuto é
  para os navegadores que leem o endereço depois, e a prova não roda neles.
  É a régua de 25/09: sabotagem que o resto do sistema conserta sozinho não
  prova nada.

## A prévia do PDF, como a das imagens (29/10)

Pedido do Rodrigo: *"Para os arquivos em PDF recebidos, dá para ter uma pré
visualização igual as imagens? Se sim, faça."*

A imagem aparece na conversa como foto, e o clique a abre grande. O PDF
aparecia como um cartão com o nome — e só no Chrome com o leitor de PDF ligado
ganhava, por cima, uma faixa de 150px de um `<iframe>`. Agora:

| | |
|---|---|
| na bolha | a **primeira página como foto**, no tamanho da imagem da conversa (até 260 de largura e 320 de altura: uma A4 sai com 226×320), e a linha embaixo diz **"PDF · 3 páginas"** |
| o clique na foto | abre o **PDF inteiro em tela cheia** (`VisualizadorDePdf.jsx`), com "Baixar" (com o nome do cartão), "Abrir numa aba nova" e fechar |
| a linha do nome | continua **baixando**, com o nome (16/10) |
| fecha com | Esc, o X e o clique no escuro; o clique na página não fecha |

**A foto e a linha do nome são dois gestos, em dois lugares**: a foto abre, o
nome baixa. Um botão dentro do link não seria nem um nem outro — por isso a
foto mora fora do `<a>`, num `<div data-cartao-do-pdf>` que segura os dois. No
modo de seleção a foto não abre nada (o clique é da seleção), e a seta de
opções continua pintada por cima dela.

### Quem desenha é o pdf.js, e não o leitor do navegador

O `<iframe>` só desenhava quando duas coisas davam certo juntas: o depósito
dizer `application/pdf` **e** o navegador ter o leitor ligado. Faltando uma,
nada — e o iframe que nascesse no caso errado **baixava o arquivo sozinho**
(o relato de 29/09). O pdf.js lê os bytes e desenha numa tela própria: não
depende de nenhum dos dois, e não baixa nada para a pasta de ninguém. O PDF que
o WhatsApp manda sem tipo, que antes ficava sem prévia, agora tem a foto.

`arquivos.js` dizia que um leitor de PDF em JavaScript "pesa mais do que o
painel inteiro, e seria carregado por toda pessoa que abre a tela". A primeira
metade é verdade; a segunda não precisa ser:

- **a biblioteca só vem quando um PDF chega perto da tela** (`import()`), num
  arquivo à parte (`pdf-….js`, 542 KB), com o trabalhador noutro
  (`trabalhadorDoPdf-….js`, 1,3 MB). Quem nunca abre uma conversa com PDF não
  baixa nada disso;
- **a versão "legacy", e não a moderna** — MEDIDO: a moderna usa
  `Map.prototype.getOrInsertComputed`, que o Chromium das provas (141) não
  tem, e falhava em todo PDF. A "legacy" traz esses recursos junto; custa uns
  70 KB a mais, só para quem abre um PDF;
- **o trabalhador sai como `.js`** (`src/trabalhadorDoPdf.js`, importado com
  `?worker&url`). O do pacote é `.mjs`, e o navegador só aceita um trabalhador
  que o servidor entregue com o tipo de JavaScript — daqui não dá para ver o
  que o site responde para `.mjs`, e um trabalhador recusado deixaria toda
  prévia de fora, calada;
- **um trabalhador só para todos os PDFs**, e **no máximo duas fotos
  desenhadas ao mesmo tempo** (`MINIATURAS_JUNTAS`): uma conversa com vinte
  PDFs não abre vinte processos nem trava a rolagem.

O pacote é o `pdfjs-dist` 6.4.299, com a versão escrita sem `^`. Ele traz como
opcional o `@napi-rs/canvas` (36 MB), que só serve no Node: o `npm install`
da Render e da integração contínua o baixa, e o navegador nunca o usa.

### Os arquivos de apoio, servidos pelo próprio site

O pdf.js busca à parte, só quando o PDF pede, os **decodificadores de imagem
em WebAssembly** (JBIG2, o de muita digitalização em preto e branco; JPEG
2000), a versão deles em JavaScript para quando o WebAssembly falhar, o de
perfil de cor, e as **fontes padrão**. Faltando um, **a página digitalizada sai
em branco, sem erro nenhum na tela** — a falha que ninguém associa à causa.

O `vite.config.js` os põe em `dist/pdfjs/` no build e os serve do pacote no
servidor de desenvolvimento, no mesmo endereço (`/pdfjs/wasm/`,
`/pdfjs/standard_fonts/`). **Ficam de fora, e é decisão**: o `quickjs-eval`
(roda o JavaScript que vem dentro do PDF, e a prévia não roda), os `cmaps`
(fontes chinesas, japonesas e coreanas que não vêm no arquivo) e os perfis de
cor `iccs`.

### O que o depósito tem, medido em 29/10

Em `storage.objects`, só os tamanhos: **3.201 PDFs**, mediana de **111 KB**,
90% até **845 KB**, o maior com **38,2 MB**. **8 passam de 25 MB**, que é o
teto da foto (`TETO_DA_MINIATURA_BYTES`): para esses, o depósito é perguntado
só pelo tamanho (um HEAD), o arquivo nem é pedido, e fica o cartão de sempre.

**1.338 passam de 128 KB**, e para eles importa ler por pedaços. A foto pede
ao pdf.js só o que a primeira página precisa (`disableStream` e
`disableAutoFetch`): **num depósito que deixa ler por pedaços** (`Range`, com
o `Accept-Ranges` à vista do navegador), um PDF grande não vem inteiro — a
prova mede menos de um quarto de 2,2 MB. **Se o Supabase deixa, não deu para
conferir daqui** (o proxy desta sessão recusa `supabase.co`). Se não deixar, o
arquivo vem inteiro, como já vinha para o iframe no Chrome do escritório, e
fica guardado pelo navegador (o `immutable` de um ano da armadilha nº 6).

### O que não dá fica com o cartão de sempre

PDF quebrado, com senha, grande demais, ou que o depósito não tem: sem foto e
**sem o lugar dela** — nunca uma moldura vazia. Word, Excel e o resto não
ganham foto nenhuma. Enquanto a foto não chega, o PDF guarda o lugar de uma
página A4, e a conversa não pula 320px no meio da leitura.

**A biblioteca que não carregou** (a rede caiu naquele segundo; uma publicação
nova trocou o nome do arquivo com a página aberta) deixa o cartão de sempre,
que baixa. **O navegador guarda o `import` que falhou até a página ser
recarregada** — medido no Chromium: o segundo `import()` do mesmo arquivo
falha sem nem pedir de novo. Ali, só um F5 traz a foto de volta. **E sem o
pdf.js o Zorvin abre**: ele só vem pelo `import()`. Preso no arquivo principal,
o arquivo que a rede derrubasse derrubaria a tela inteira.

**O que não vai mudar fica guardado, e o tropeço não** (`naoMudaNaSegunda`).
A resposta "não dá" do PDF quebrado, do que tem senha, do grande demais e do
que o depósito não tem fica guardada enquanto a página estiver aberta:
perguntar de novo a cada conversa aberta seria ida ao depósito à toa. **O
tropeço não fica** — o depósito respondendo 5xx, a conexão que caiu no meio.
Guardado, ele deixaria o PDF sem foto até alguém apertar F5, e o painel passa
o dia aberto. A bolha que volta à tela tenta de novo. Achado relendo o código
antes da PR, e não por relato.

### A janela em tela cheia

- **as páginas são desenhadas quando chegam perto da vista, e apagadas quando
  se afastam**: uma A4 na largura da janela, numa tela de alta resolução, ocupa
  uns 18 MB; um contrato de cem páginas desenhado inteiro seriam quase 2 GB, e
  o navegador fecharia a aba. Perto da vista ficam três ou quatro;
- **o lugar de cada página já tem o tamanho certo** (pela proporção da
  primeira), e a barra de rolagem diz desde o começo o tamanho do documento;
- **o que não abre é dito, com o motivo** (senha; não é um PDF; o depósito
  respondeu 404) e com as duas saídas, Baixar e Abrir numa aba nova;
- **nada de links nem de campos clicáveis dentro do PDF**: a página é uma
  imagem desenhada. É um documento que chegou de fora, e um link dentro dele
  leva para onde quem o fez quis.

**A prévia ANTES DE MANDAR um anexo continua com o iframe**, e é decisão: lá o
arquivo é o da própria máquina, e rolar e ampliar no leitor do navegador é o
ponto.

### Um erro sem dono no console, e era meu

A prova reprovou "nenhum erro de JavaScript" na janela, com `InvalidPDFException`
e `ResponseException`. Li o pdf.js e achei um relançamento lá dentro
(`sink.ready.catch(... throw ...)`), e escrevi na prova que o erro era dele.
**Não era.** A janela que fecha antes de a biblioteca chegar — e o React de
desenvolvimento monta tudo duas vezes, que é o mesmo caso — deixava uma tarefa
abrindo o PDF para ninguém, e a falha dela não tinha quem a ouvisse. Soltando a
tarefa na hora, os dois erros sumiram, e a conferência voltou a valer para o
404 também. **Antes de pôr a culpa na biblioteca, confira se quem esqueceu a
promessa não fui eu.**

### A prova

`a-previa-do-pdf`, 105 conferências. Os PDFs são **montados na própria prova**
(catálogo, páginas, índice com as posições de verdade), e a página
digitalizada é 1 KB de JPEG 2000 embutido. Um **depósito de mentira noutro
endereço** serve tudo, como o de verdade, e um deles atende `Range`. Ela roda
no servidor de desenvolvimento — é lá que o React monta tudo duas vezes, e foi
assim que a tarefa esquecida apareceu — e **monta o build**, como a Render o
monta (sem a bancada), para conferir o que vai para o ar: os decodificadores em
`dist/pdfjs/`, iguais aos do pacote; o pdf.js e o trabalhador em arquivos à
parte; nada `.mjs`.

**Ela levava cinco minutos, e dois eram de uma pergunta só.** `getAttribute` e
`innerText` num elemento que não existe esperam 30 segundos antes de desistir,
e "não há foto" é a resposta certa de metade das cenas: a cena 5 esperava
quatro vezes, 120 segundos. Hoje os ajudantes contam antes de ler, e a prova
leva 90 segundos. Nas sabotagens que tiram a foto, cada pergunta teria
esperado os 30 segundos, e a prova estouraria o prazo sem dizer qual
conferência viu o defeito.

**E uma sabotagem pegou estourando.** O pdf.js importado direto reprovava a
cena 1 e, na cena 12, com a biblioteca fora do ar, o painel inteiro não abria
— e a espera da prova não era guardada. Era um defeito de verdade sem
conferência própria: hoje a cena 12 começa por *"sem a biblioteca, o painel
abre assim mesmo"*. O meu script de sabotagens também contava como pega limpa
a que reprovava uma conferência e depois estourava; hoje ele diz "PEGOU, MAS
ESTOUROU" e guarda a saída inteira de cada uma — é o avesso do engano de
28/09, quando ele dizia VAZOU para a que derrubava a prova.

As conferências das provas vizinhas foram **invertidas, e não apagadas**:

- `documentos`: "o PDF ganha prévia, desenhada pelo leitor do navegador" virou
  "o PDF ganha a primeira página como foto, com ou sem o leitor — e nenhum
  iframe"; e entraram três: o PDF sem tipo também ganha a foto, a foto fica
  fora do link que baixa, e sem leitor os dois PDFs ganham a foto assim mesmo;
- `a-auditoria-de-27-10`, cena 8b: a seta continua pintada por cima da prévia,
  que hoje é a foto.

**28 sabotagens e 28 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (70 reprovações — é o pedido reproduzido);
- **a biblioteca:** o pdf.js importado direto, sem esperar um PDF (e o painel
  não abre sem ele); a versão moderna (65 reprovações: nenhuma foto sai); sem
  os arquivos de apoio (a página digitalizada sai em branco); o build sem eles;
  o build levando o `quickjs`;
- **a foto:** sem o teto de 25 MB; sem perguntar o tamanho ao depósito; sem o
  `disableStream` (o arquivo vem inteiro, sem pedaços); sem o
  `disableAutoFetch`; sem a fila; a foto que baixa em vez de abrir; a que abre
  no modo de seleção; o lugar da página sem tamanho; a foto maior que a imagem
  da conversa; sem o número de páginas; a biblioteca que falha deixando o
  lugar vazio; o tropeço do depósito guardado; nada guardado, nem o que não
  muda;
- **a janela:** o Esc sem a janela na escada; o Esc sem o `return`; o clique
  na página fechando; as páginas longe da vista sem apagar; todas desenhadas
  ao abrir; a tarefa esquecida; o nome cru; o "Baixar" abrindo uma aba (o
  arquivo sai como `PDF2SEMTIPO.pdf`); a falha sem o motivo.

**A do `disableAutoFetch` pega por outro caminho.** A cena dos pedaços passa
sem ele — provavelmente porque ali a foto fica pronta, e a tarefa é solta,
antes de o pdf.js começar a buscar o resto. Quem pega é a cena da fila, com o
depósito lento: três downloads ficam no ar ao mesmo tempo, quando a fila deixa
dois.

## A prévia de cada tipo de arquivo (15/12)

Relato do Rodrigo: *"Arquivos em .png não está dando para ter a
pré-visualização, está pedindo para salvar direto. Preciso da
pré-visualização, igual acontece com .pdf. Aproveita e revisa se todos os
tipos de arquivo estão funcionando com a pré-visualização."*

A imagem mandada **como documento** pelo WhatsApp chegava como cartão, com uma
faixa de 150px cortada DENTRO do link que baixa: o clique salvava o arquivo, e
não havia como vê-la.

| o arquivo (como documento) | na bolha |
|---|---|
| imagem (.png, .jpg, .webp…) | a imagem do tamanho da da conversa (até 260×320), num botão **fora do link** (`data-previa-da-imagem`); o clique abre a **tela cheia** da foto, com zoom e a galeria da conversa, e o "Baixar" de lá leva o nome do arquivo. A linha do nome continua baixando |
| a imagem que não carrega | some, e fica o cartão de sempre |
| PDF | como antes: a primeira página, que abre em tela cheia |
| texto e CSV | como antes: o começo do texto, lido (nunca um iframe) |
| vídeo (.mp4, .webm, .mov, .3gp) e áudio (.mp3, .ogg, .opus, .wav, .m4a, .aac) | **o tocador** (`data-tocador-do-documento`), em cima da linha do nome (`tocadorDoArquivo`, em `src/arquivos.js`) |
| Word, Excel, PowerPoint, zip, .avi | só o cartão, por decisão: o navegador não desenha nem toca, e mandar a um conversor de fora levaria o documento do cliente para fora do escritório |

- **A imagem-documento entra na galeria da conversa** (`imagensDaConversa`),
  ao lado das fotos;
- **na seleção de mensagens, o clique não abre nada** (a régua do cartão);
- **Mídias → Documentos**: a imagem e o PDF ganham um botão "ver" à esquerda
  (`data-ver-do-acervo`), fora do link que baixa, que abre a tela cheia.

**Fica de fora, e é decisão:** a imagem quebrada aparece quebrada na galeria e
na miniatura das Mídias (a galeria só tem o endereço, e não sabe se carrega).

Prova: `a-previa-de-todo-tipo-de-arquivo`, 27 conferências.

## Conectar o WhatsApp sem sair do Zorvin — o QR Code (11/12)

Pedido do Rodrigo: *"Para a leitura do QRCode, da Uazapi, dá para colocar essa
opção dentro do Zorvin, para não precisarmos sair do Zorvin para fazer a
conexão."* Quem fala com a Uazapi é a ponte (`/linha/:id/conexao` e
`/linha/:id/conectar`, ver o CLAUDE.md dela): a chave de cada telefone não
chega ao painel.

| onde | o quê |
|---|---|
| Departamentos e acessos → **Conexão do WhatsApp** (`data-aba-conexao`, `ConexaoDoWhatsApp.jsx`) | cada telefone ativo com o estado (Conectado, Esperando a leitura, Desconectado, Pausado na Uazapi), perguntado à ponte três de cada vez, e o botão de conferir de novo |
| o que não está conectado | **Conectar** (`data-conectar-linha`): o QR Code (`data-qr-code-da-linha`) com o passo a passo do celular (Dispositivos conectados → Conectar dispositivo) |
| sem câmera | **Conectar com código** (`data-usar-codigo`): o telefone da linha já escrito, e o código de pareamento (`data-codigo-de-pareamento`) |
| a faixa vermelha da linha caída | **Reconectar** (`data-reconectar-a-linha`), **só para quem administra**, que abre a administração já nesta aba. Quem atende vê a frase como antes |

- **O QR vence**: a tela pergunta o estado de 4 em 4 segundos (é o que traz o
  "Conectado!", `data-linha-conectou`), pede um código novo de 40 em 40, e
  desiste em 3 minutos (`data-codigo-venceu`, com "Gerar outro"): um código
  esquecido na tela não pode pedir à Uazapi para sempre;
- **o QR que vem como texto** (o "2@…" do WhatsApp) vira imagem aqui, pelo
  pacote `qrcode` (1.5.4, sem `^`), buscado só quando precisa (`import()`);
- **o QR é pedido UMA vez ao abrir**: quem chama a tela de conectar é a lista, e
  cada resposta de estado das outras linhas a redesenha. Pelas dependências,
  cada uma pediria um QR novo e apagaria o "Conectado!" (a prova pegou, na
  primeira escrita); por isso `aoConectar` entra por um espelho, e o pedido do
  começo tem uma guarda contra o React de desenvolvimento, que monta duas vezes;
- **a falha da ponte é dita com a frase dela**, e não vira "desconectado";
- **o formato da Uazapi não foi conferido** (a documentação não abre desta
  sessão). Se ela responder sem QR nem código, a tela diz isso, e o conserto é
  na ponte.

Prova: `a-conexao-do-whatsapp`, 26 conferências (a lista e os estados, a falha
dita, conectar e o "Conectado!", um pedido só, o QR em texto, o código sem
câmera, e o "Reconectar" só para quem administra). As sabotagens do
`aoConectar` nas dependências e do botão para todo mundo são pegas.

## A foto de cada número: a do WhatsApp, ou a enviada (31/12)

Pedido do Rodrigo: *"A foto do contato, por padrão deve vir com a imagem de
perfil que já existe no WhatsApp, e nas configurações precisa ter a opção de
fazer upload de uma nova, para ser usada apenas no sistema."* É a foto dos
números NOSSOS (a barra lateral), nos três clientes e nos novos. As regras de
onde ela vem, e por que a enviada nunca é pisada, estão no CLAUDE.md da ponte
("A foto de cada número").

- **A barra lateral não mudou**: ela sempre mostrou `advogados.foto_url`, e quem
  a preenche agora é a ponte.
- **Departamentos e acessos → Conexão do WhatsApp → Foto** (`data-foto-da-linha`,
  `FotoDoNumero.jsx`). Mora ali porque é a única tela que lista todos os
  telefones, com e sem departamento, e a resposta da conexão já traz a foto
  (`foto: { foto_url, enviada, tem_do_whatsapp }`).
- **Escolher o arquivo não troca nada**: aparece o corte (quadrado, do meio, até
  512 pontos, em JPEG com fundo branco), e quem troca é o "Usar esta foto".
- **"Usar a do WhatsApp"** só aparece na enviada, e pergunta antes.
- Com a ponte de antes, sem `foto` na resposta, o botão não aparece.

Prova: `a-foto-de-cada-numero`.

## O status do WhatsApp (30/12)

Pedido do Rodrigo: *"ver os status dos contatos, e poder postar status também,
igual funciona no WhatsApp Web"*. As regras de quem vê e quem posta, e por que
nada disto passa pelo banco, estão no CLAUDE.md da ponte ("O status do
WhatsApp"). Aqui: `src/status.js` (os dados) e `src/Status.jsx` (a tela).

| onde | o quê |
|---|---|
| barra lateral (`data-abrir-status`) | o ícone, com um ponto verde quando há status que esta pessoa não viu. Só com a ponte dizendo que tem o recurso (`/status/estado`), e nunca para a fila restrita nem num telefone desativado |
| a foto na lista de conversas (`data-ver-status-de`) | o anel verde de quem tem status não visto. O clique abre o status; visto, a foto volta a ser parte da linha |
| a tela | o desenho do WhatsApp (01/01): Pesquisar, Adicionar status (ou Meu status) com a câmera e o lápis, Atualizações recentes e Atualizações vistas; o visor passa sozinho em 6 s, com pausa, setas e resposta |
| responder | é uma mensagem na conversa do contato, citando o status (`responder_id_uazapi`), e a conversa abre |
| postar (só quem a ponte disser `posso_postar`) | texto com cor e letra, foto ou vídeo até 10 MB, para todos ou para os escolhidos, sempre com confirmação |

- **Não há relógio perguntando sozinho** (fora a tela do status aberta, acima): um painel esquecido aberto manteria a
  ponte acordada, e as horas grátis dela são contadas. A lista é pedida ao
  trocar de telefone, ao abrir a tela e na volta à guia, no máximo uma vez a
  cada cinco minutos por telefone; o botão de atualizar pergunta na hora;
- **a foto e o vídeo vêm da Uazapi direto para o navegador**, e nunca do
  Supabase: a da linha que aparece na lista (a prévia) e a do status aberto;
- **a prévia é o último status do contato, dentro do anel** (`Previa`, pedido de
  01/01: *"está faltando a pré visualização"*). Três pedidos por vez, só das
  linhas à vista; do vídeo, só o começo. Enquanto não chega, e se não vier,
  aparece a foto ou a inicial do contato. O endereço é dividido com o visor;
- **o visto** (01/01: *"quando eu ver uma atualização de status no Zorvin,
  precisa marcar como vista no WhatsApp, e vice e versa"*): onde a ponte diz
  `visto_no_whatsapp`, ela é quem sabe, e vale para o número, para todos os que
  atendem por ele. O que APARECEU é contado a ela (`/visto`); a foto que não
  abriu e o que o WhatsApp não entregou, não. Com a tela aberta, a lista se
  relê a cada 20 segundos, por dez minutos desde o último gesto;
- **onde a ponte não diz**, o visto mora no navegador (`zorvin-status-vistos`),
  como antes, e noutro computador aparece como novo;
- **a foto postada é reduzida aqui** (até 1920 pontos, em JPG);
- **a dúvida da Uazapi não é repetida sozinha**: seria o status duas vezes;
- **as cores são aproximadas**: a documentação dá o nome, e não o tom.

Prova: `o-status-do-whatsapp`. Com `ZORVIN_RETRATOS=pasta`, guarda as fotos das
telas.

### A resposta a um status, na conversa (02/01)

Pedido do Rodrigo, com os prints do Zorvin e do WhatsApp: *"Quando alguém
responder um stories, precisa na conversa do Zorvin aparecer igual aparece no
WhatsApp."* `src/CitacaoDeStatus.jsx`: "Você • Status" (ou o nome do contato), o
sinal de status com a legenda ou a palavra "Status", e a miniatura à direita.

- Vale para a mensagem com `resposta_status`, que a ponte grava (script 104, "A
  resposta a um status" no CLAUDE.md dela). A citação comum segue como era;
- a miniatura é `resposta_miniatura`, gravada com a mensagem: continua depois
  das 24 horas. Só um JPG embutido é desenhado, nunca um endereço;
- **não é botão**: a citada não é uma mensagem da conversa;
- responder pelo Zorvin grava a mesma marca na fila. No banco sem o 104, a
  resposta vai e a citação diz "Status: …".

Prova: `a-resposta-a-um-status`.

## As ligações pelo Zorvin: a tela de teste (11/11)

Pedido do Rodrigo: fazer ligações pelo Zorvin, sem pegar o aparelho. Ele
recusou a API oficial do WhatsApp (*"Não quero usar a API Oficial"*), e o
caminho escolhido é o VoIP da **Nvoip**, com um número novo de DDD 11 (o fixo
continua como está, sem portabilidade). Depois: *"Pode fazer a tela de teste
das ligações"*, com o endereço que o João, da Nvoip, passou:
`wss://app.nvoip.com.br:7443`. O usuário SIP é o que termina em 001, e a
senha SIP fica no painel da Nvoip (Configurações > Usuários > editar o
usuário).

**Esta é a tela de TESTE, e não a da equipe.** Ela existe para conferir, com o
teste de 7 dias da Nvoip, três coisas antes de construir o resto: o Zorvin
conecta e se registra com o usuário SIP; a ligação sai e as duas pontas se
ouvem; e a ligação que chega no número toca aqui.

| | |
|---|---|
| onde | menu ⋮ do topo → **Ligações (teste)** (`data-abrir-ligacoes`), só para quem administra, numa guia própria (`?tela=ligacoes`, `Ligacoes.jsx`) |
| quem não administra | o item não aparece, e a guia aberta à mão diz que a tela é só para quem administra |
| a conta | o endereço WSS (já escrito), o usuário SIP, a senha SIP e o domínio (em branco, vale o do endereço). Conectar e Desconectar |
| ligar | o número com o DDD, a linha "Vai discar: …" com só os algarismos, Ligar (ou Enter). Durante a ligação: Desligar, Mudo e Teclado (para a URA de um banco) |
| a ligação que chega | um cartão com o número, Atender e Recusar, e um toque sintetizado (nenhum arquivo) |
| o registro | "O que aconteceu", com a hora de cada passo e o botão de copiar, para mandar a quem for investigar |

**Como funciona:** o navegador fala SIP com o servidor da Nvoip por uma
conexão WebSocket segura (WSS), e a voz vai por WebRTC, como numa chamada do
Meet. A biblioteca é o **JsSIP** (3.13.9, a versão escrita sem `^`), buscada só
quando alguém conecta (`import()`, um arquivo à parte de uns 250 KB): ela não
entra no arquivo principal do Zorvin. As contas sem tela moram em
`src/ligacoes.js`.

**A senha SIP é digitada na tela, e só mora na memória da guia.** Não vai ao
banco, nem ao navegador (`localStorage`, `sessionStorage`), nem à ponte, nem ao
registro de eventos; fechou ou recarregou a guia, ela some. O campo é de senha,
com o olho para conferir o que foi digitado. É a régua das senhas da ficha.

- **O endereço tem de ser `wss://`**: com `ws://` a senha iria aberta pela
  internet. Só a própria máquina (`127.0.0.1`, `localhost`) aceita `ws://`.
- **O usuário colado com o domínio** (`sip:123456001@outro.dominio`) usa
  aquele domínio, e não vira "usuario@dominio@dominio".
- **O número vai só com os algarismos.** O "+" e o "55" da frente NÃO são
  tirados: quem diz o formato que a Nvoip espera é o teste, e a tela mostra o
  que vai ser discado antes do clique.
- **A senha recusada (401/403) não é tentada de novo**: a Nvoip pode bloquear
  quem erra muitas vezes seguidas. A frase diz onde conferir a senha.
- **O endereço que não abre não fica em "Conectando…" para sempre.** Antes do
  primeiro registro, a queda da conexão é a resposta, e a tela manda conferir
  o endereço e a internet; depois dele, é um soluço, e a biblioteca tenta de
  novo sozinha.
- **Uma ligação por vez**: a segunda que chega no meio da primeira ouve
  "ocupado" (486). Recusar também responde 486.
- **O fim de cada ligação é dito**, com o código SIP quando houver (*"o número
  está ocupado (código SIP 486)"*), e o microfone negado tem a frase do que
  fazer (o cadeado ao lado do endereço).
- **A ligação e a conta conectada seguram a atualização sozinha do Zorvin**
  (`useMotivoParaEsperar`): recarregar derrubaria a ligação e apagaria a senha
  digitada. E fechar ou recarregar a guia no meio de uma ligação pergunta
  antes (`beforeunload`).
- **Sair da guia desliga tudo**: nada fica conectado à Nvoip sem uma tela que
  diga isso.
- **O STUN do Google** (`stun.l.google.com`) só diz ao navegador por qual
  endereço público ele sai; nenhuma voz passa por ele.

**O que fica de fora, e é decisão:**

- **a versão da equipe**: um usuário SIP só, guardado no Zorvin, usado por uma
  pessoa de cada vez, com o aviso de "linha em uso por fulano". Ela depende de
  o contrato da Nvoip permitir, e de decidir onde a senha mora (perguntado ao
  João);
- **ligar de dentro de uma conversa**, gravar a ligação e anotá-la na
  conversa;
- **o domínio SIP da Nvoip não foi conferido** (a documentação dela não abre
  desta sessão): o padrão é o servidor do endereço WSS, como costuma ser no
  FreeSWITCH, e o campo deixa trocar;
- **na prova, a ligação de verdade não é atendida**: atender exige um servidor
  de mídia, e a prova não tem um. A metade com a biblioteca de verdade vai até
  o "ocupado"; a ligação atendida, o mudo, o teclado e a que chega são provados
  com uma biblioteca de mentira;
- **o motivo que segura a atualização não tem conferência própria**: a prova
  confere a pergunta do `beforeunload`, que é a outra metade.

Prova: `as-ligacoes-de-teste`, 74 conferências em sete cenas. **A metade com
a biblioteca de verdade** usa o JsSIP contra um servidor SIP de mentira, que a
prova põe no lugar do endereço da Nvoip (`page.routeWebSocket`) e que responde
como um FreeSWITCH: desafia o REGISTER (401) e o INVITE (407) com digest MD5,
confere a resposta com a senha certa, e na ligação manda 100, 180 e 486. Ela
prova que a tela fala SIP de verdade: o domínio, o número só com os
algarismos, a senha que nunca vai escrita na rede, a senha errada, o endereço
que não abre e o usuário colado com o domínio. O navegador da prova tem um
microfone de mentira (`--use-fake-device-for-media-stream`). **A outra metade**
usa uma biblioteca de mentira (`__SIP_DE_MENTIRA`, só com a bancada ligada):
a ligação atendida, o relógio, o mudo, o teclado, a ligação que chega, a
segunda ligação, recusar, o microfone negado e o celular a 360.

**24 sabotagens e 24 pegas**, rodadas em cópias e lidas uma a uma (e a cópia
de controle passou inteira):

- o painel de antes inteiro (63 reprovações);
- **quem pode:** sem a guarda de quem administra; o item do menu para todo
  mundo;
- **a senha:** guardada no navegador; escrita no registro; sem conferir o
  `wss://`; a senha recusada sem fechar a conexão; os campos da conta sem
  travar;
- **conectar:** o endereço que não abre ficando em "Conectando…"; o usuário
  colado com o domínio sem separar; a frase da senha sem o código;
- **ligar:** o número sem tirar o que não é algarismo; sem o STUN; Ligar ligado
  sem a conta conectada; o fim sem o código SIP; o microfone negado sem a
  frase;
- **na ligação:** o relógio parado; o Mudo sem mudar o microfone; o teclado
  sem mandar as teclas; fechar a guia sem perguntar;
- **a ligação que chega:** a segunda sem ocupado; Recusar sem o 486; atender
  pedindo vídeo.

**A primeira rodada achou dois defeitos da PROVA, e foi refeita** depois do
conserto:

- **a senha recusada sem fechar a conexão passava.** O JsSIP não tenta de novo
  sozinho na hora, então as conferências de cima não viam diferença; mas a
  conexão ficava aberta, e o próximo Conectar criaria uma segunda conta ao lado
  da primeira. Entrou a conferência de que a conexão é fechada;
- **o painel de antes estourava a prova**, em vez de reprovar: `inputValue`,
  `isDisabled` e `press` num campo que não existe esperam 30 segundos e param a
  prova. Hoje as leituras e os gestos são guardados, e as chamadas à biblioteca
  de mentira também (`.catch`). Nessa segunda volta, a cópia de controle e a do
  painel de antes foram rodadas de novo sozinhas.

### Ligar de dentro da conversa (12/11)

Depois de a Nvoip liberar crédito de teste, a primeira ligação pela tela de
teste deu certo. Pedido do Rodrigo: *"monte um visual onde possamos ligar por
dentro da conversa"*, e *"o visual deve ser o mais parecido possível com o
WhatsApp Web"*.

| onde | o quê |
|---|---|
| o cabeçalho da conversa, no computador | um **telefone** sempre à vista (`data-ligar-na-conversa`): logo antes da lupa com a fila solta, e ao lado do ⋮ com ela recolhida |
| o ⋮ do celular | **Ligar (voz)** (`data-ligar-item`): o cabeçalho do celular não comporta mais um botão |
| a primeira ligação da guia | a janela **"Ligar para FULANO"** pede o usuário e a senha SIP (`data-ligacao-conta`), e liga sozinha quando a conta conecta |
| a ligação | a **janela da chamada do WhatsApp** (`data-ligacao`): escura nos dois temas, a foto de 96 pontos no meio, o nome, o número, "Chamando…", "Tocando…" e depois o relógio, e os botões redondos (teclado, mudo e o vermelho de desligar) |
| minimizada | uma **pílula verde** (`data-ligacao-pilula`) com o nome e o relógio, para abrir de novo ou desligar |
| a que chega | a janela com "Ligação de voz recebida", Recusar (486) e Atender |
| no celular | a janela ocupa a tela inteira, como a chamada do WhatsApp no celular |

- **A linha mora numa escrita só** (`src/useLinhaSip.js`): a conta, a ligação,
  o áudio e o registro saíram de `Ligacoes.jsx`, e a tela de teste e a da
  conversa usam a mesma. A prova `as-ligacoes-de-teste` passou sem mudar uma
  linha depois da separação.
- **Uma linha para a guia, e não por conversa** (`LigacaoNaConversa.jsx`,
  montado uma vez no Painel): a ligação continua enquanto a pessoa abre outras
  conversas. O telefone da conversa da ligação diz "Voltar à ligação"; o de
  outra conversa não disca, avisa que já há uma ligação e traz a janela de volta.
- **No alto, à direita, abaixo do cabeçalho**, a janela e a pílula: embaixo,
  elas cobririam o botão de enviar, e a pessoa escreve ao cliente com a
  ligação no ar.
- **O número sai com o 55 e com o nono dígito**
  (`numeroDoContatoParaLigar`, em `ligacoes.js`). O teste de 11/11 mostrou que a
  Nvoip quer o 55 (sem ele, 404). E o celular gravado na forma antiga (8
  dígitos) ganha o 9: no WhatsApp as duas formas são a mesma conta, mas na rede
  de telefone o número sem o 9 não existe mais. O fixo vai como está. Grupo não
  tem telefone.
- ~~**A senha SIP continua só na memória da guia.**~~ **Desde 03/12 a conta
  pode ficar guardada no Zorvin**, e o telefone conecta sozinho: ver "A conta
  da Nvoip guardada para a equipe (03/12)", logo abaixo. Sem conta guardada,
  vale o que segue. **A senha SIP continua só na memória da guia.** O usuário fica no navegador
  (`zorvin-sip-usuario`), porque não é segredo. **A conta conectada não segura
  a atualização sozinha do Zorvin** nesta guia (`seguraConectada: false`): a
  guia das conversas passaria o dia sem se atualizar. Só a ligação em andamento
  segura, e fechar a guia no meio dela pergunta antes. Depois de uma
  atualização, a senha é pedida de novo na ligação seguinte.
- **A ligação atendida que terminou sai da tela sozinha** em 5 segundos. A que
  não completou fica, com o motivo ("O número não está disponível (código SIP
  480)") e o **Ligar de novo**.
- ~~**Só para quem administra**, como a tela de teste.~~ **Para toda a equipe
  desde 12/11**, a pedido do Rodrigo: *"Liberar o telefone de ligar para toda
  a equipe"* (`podeLigar` = a guia das conversas). Cada pessoa digita o
  usuário e a senha SIP na primeira ligação da guia, como antes. **A tela de
  teste continua só de quem administra.** O que não muda, e foi dito a ele: a
  linha é um usuário SIP só, e duas pessoas ligando ao mesmo tempo pela mesma
  conta é o que a Nvoip ainda precisa responder (quantos usuários o contrato
  permite). O efeito na largura: para quem não administra, a fila do
  cabeçalho também passa a recolher ou virar ícone 56 pontos antes.
- **Sempre à vista no computador, também com a fila recolhida.** Na tela do
  escritório (1280, com a ficha) a fila vive recolhida no ⋮, e o telefone
  dentro dele sumiria da vista — no WhatsApp ele está sempre na barra.
- **O botão soma à conta de largura do cabeçalho** (`LARGURA_DO_TELEFONE`, 44:
  os 40 do botão, medidos, e 4 de folga, mais o vão de 12), como o "Já
  tratei", nas três formas da fila (escrita, em ícones e recolhida): sem isso,
  o nome do cliente cairia abaixo do piso de 230. **A folga foi medida:** com
  40, a 1440 com a ficha a conta dizia "cabe em ícone" e o nome ficava com 227
  (a prova `o-cabecalho-nao-corta-o-que-importa` pegou). **O efeito, para quem
  administra:** a fila recolhe ou vira ícone 56 pontos antes. Com a ficha
  aberta, a 1400 e a 1440 ela passa a recolher no ⋮ (era em ícones), e a 1600
  a ficar em ícones (era escrita). As provas que procuram um botão da barra
  nessas larguras passaram a rodar a 1600, com o motivo escrito
  (`a-auditoria-de-07-10`, `a-midia-de-um-cliente`, `as-outras-gravacoes-caladas`, `clicar-fora-nao-descarta-o-digitado`, `o-link-abre-a-conversa-em-qualquer-aba`, `o-relatorio-do-ja-tratei`, `a-contabilizacao-dos-atendimentos`, `aguardando-em-aberto-e-finalizados`, `o-ja-tratei` e `o-outros-do-ja-tratei`), e a do cabeçalho confere
  o degrau "em ícone" a 1600.

**Fica de fora, e é decisão:**

- **a ligação não fica registrada na conversa** (a bolha "Ligação de voz · 2
  min" do WhatsApp). Pede uma tabela nova na ponte, e fica para depois do teste;
- **a ligação que chega não diz o nome do cliente**, só o número: as ligações
  vão chegar pelo celular, como o Rodrigo decidiu;
- **o motivo que segura a atualização não tem conferência própria**, como na
  tela de teste: a prova confere o `beforeunload`.

Prova: `ligar-de-dentro-da-conversa`, 76 conferências em oito cenas, com a
biblioteca SIP de mentira (a mesma de `as-ligacoes-de-teste`): quem não
administra; o telefone da conversa e o do ⋮ do celular; a janela da conta e a
ligação que sai sozinha quando a conta conecta; a janela, a pílula e o lugar
delas (sem cobrir a caixa de escrever nem o cabeçalho); a troca de conversa no
meio da ligação; a segunda ligação, o fixo e "Ligar de novo"; a ligação que
chega; o celular a 360; e o nome do cliente de 1000 a 1520 pontos, com o
telefone sempre à vista.

**29 sabotagens, 28 pegas e uma que vaza com razão**, rodadas em cópias e
lidas uma a uma (e a cópia de controle passou inteira):

- o painel de antes inteiro (57 reprovações);
- **quem pode e o número:** sem a guarda de quem administra; o telefone no
  grupo; o número sem o 55; sem o nono dígito; o nono dígito no fixo;
- **a conta:** a senha guardada no navegador; sem guardar o usuário;
  conectada, sem ligar sozinha; ligando quando a conta falha;
- **a ligação:** minimizar desligando; a linha por conversa (some na troca);
  ligar para outro no meio; a janela e a pílula embaixo, sobre a caixa; a
  janela com o fundo do tema; a atendida sem sumir sozinha, e a que não
  completou sumindo; fechar a guia sem perguntar; o celular sem a tela
  inteira; Recusar sem o 486; o Mudo e o teclado só na tela; sem o "Voltar à
  ligação"; a ligação que chega sem Atender; sem o item no ⋮;
- **a largura:** o telefone fora da conta, e a largura curta (pegas pela
  `o-cabecalho-nao-corta-o-que-importa`, com o nome a 227 e a 202);
- **e a que vaza:** a segunda ligação abrindo a janela da conta. A conta já
  está conectada, e o efeito que liga quando a conta conecta disca na hora: a
  janela pisca por um desenho, e a régua de 25/09 vale. O caminho direto fica,
  para não piscar.

**A primeira rodada achou um defeito da prova:** quatro sabotagens a
derrubavam (a janela ou a pílula que não existia, a sessão SIP que não
nasceu), em vez de reprovar pelo nome. As medidas e as perguntas à biblioteca
de mentira passaram a ser guardadas (`sip`), e as quatro, rodadas de novo, são
pegas limpas.

### A conta da Nvoip guardada para a equipe (03/12)

Pedido do Rodrigo, logo depois de a primeira ligação de verdade dar certo:
*"Pode fazer para guardar a senha SIP no Zorvin"*. Até aqui cada pessoa
digitava o usuário e a senha SIP na primeira ligação de cada guia.

| onde | o quê |
|---|---|
| Ligações (teste), só quem administra | o cartão **Conta guardada para a equipe** (`data-linha-guardada`): **Guardar para a equipe** (`data-guardar-linha`) grava o endereço, o usuário, a senha e o domínio dos campos; **Apagar a conta guardada** (`data-apagar-linha`) pergunta e apaga. Os campos já nascem com a conta guardada |
| o telefone da conversa | com a conta guardada, **conecta sozinho** (a faixa diz "Conectando a linha da Nvoip…"), sem a janela da conta |
| a conta guardada que não conecta | abre a janela da conta, com o motivo da Nvoip e a frase `data-ligacao-guardada-falhou`, e o usuário guardado no campo: a pessoa digita a senha só para esta guia |
| sem conta guardada | a janela de sempre, que agora diz que quem administra pode guardar a conta em Ligações (teste) |

- **A tabela é do script 082 da ponte** (`zorvin_linha_de_ligacao`, uma linha
  só): lê quem entrou E está ativo; grava, troca e apaga só quem administra;
  quem não entrou não alcança. Quem mudou e quando são do gatilho.
- **A equipe lê a senha, e é decisão** (dita ao Rodrigo): quem fala SIP com a
  Nvoip é o navegador de quem liga, e ele precisa da senha. Era assim também
  quando cada um a digitava. Quem saiu do escritório não lê.
- **A senha guardada não vai para o navegador** (`localStorage`,
  `sessionStorage`): é lida do banco a cada abertura (`linhaGuardada.js`, uma
  vez por abertura; a falha não fica guardada).
- **Três desfechos da leitura**: sem o 082, tudo como antes e calado; sem
  linha, a janela de sempre; a leitura que falha, a janela de sempre, e o
  cartão da tela de teste diz a falha com o código.

**E a lição da primeira ligação de verdade (03/12):** o Zorvin dizia *"Não
consegui falar com o servidor da Nvoip (a conexão não abriu ou caiu)"*, e a
internet e o endereço estavam certos. O usuário SIP estava em **Alerta** no
painel da Nvoip, com *"Necessário configurar a bina"*: faltava escolher o
**Identificador de chamadas** em Usuários → editar o usuário. Escolhido, a
ligação saiu. Hoje a conexão que abre e a Nvoip encerra antes do registro tem
frase própria (`Connection Closed` em `fraseDaFalhaDoRegistro`, e o registro
diz "abriu e foi encerrada pela Nvoip"), mandando conferir a bina.

Prova: `a-linha-de-ligacao-guardada`, 38 conferências em sete cenas, com a
biblioteca SIP de mentira (a senha "errada" é recusada com 401). A janela da
ligação de antes (sem a conta guardada) reprova 10.

### As ligações ficam registradas (07/12)

Pedido do Rodrigo: *"Na NVoip tem relatório de ligação, mas por lá eu só tenho
um único usuário, e não tem o nome do cliente, só o número de telefone, então
não vai servir. Preciso controlar isso por dentro do Zorvin mesmo, para ter um
relatório por usuário e ter no histórico do cliente, igual o WhatsApp Web
tem."*

**Cada ligação que passa pelo Zorvin é gravada** em `zorvin_ligacoes` (script
087 da ponte): a conversa, a direção (feita ou recebida), o número, quando
começou, quando foi atendida e quando terminou. Quem ligou, a duração e o
desfecho são do gatilho do banco, e não da tela. Quem grava é a linha
(`src/useLinhaSip.js`, por `src/registroDeLigacoes.js`): a tela de teste e a
da conversa, as duas.

| onde | o quê |
|---|---|
| a conversa | uma pílula no meio, como a do WhatsApp (`data-ligacao-na-conversa`, `data-ligacao-direcao`): "Ligação de voz · 4 min" ou "Ligação não atendida", com quem ligou e a hora, na ordem do tempo entre as mensagens |
| Painel de números | a seção **Ligações** (`data-ligacoes-da-equipe`), depois da Jornada: ligações (feitas e recebidas, contra o período anterior do mesmo tamanho), atendidas, não atendidas, o tempo em ligação e a mediana; as colunas por dia, com o mouse e a tabela; e uma linha por pessoa |

- **A leitura vai junto das outras da conversa** (as notas, a fila, os
  marcos), e a ligação que acaba de terminar relê só ela (o evento
  `zorvin-ligacao-registrada`). Sem o 087, calada (`SEM_LIGACOES`); a falha
  vai para a faixa âmbar;
- **"não atendida" são três desfechos**: não atendeu, ocupado e recusada;
- **a conta do Painel é do banco** (`zorvin_relatorio_ligacoes`, com a barra
  de filtros de sempre). Quem não administra vê só as suas; quem administra
  clica numa pessoa e recorta a tela nela. Sem a função, quem administra lê
  que falta a atualização 087; quem atende não vê a seção. A falha vem com o
  código;
- **a seção vai ao papel**, e é a quinta do menu de imprimir.

**Fica de fora, e é decisão:** a ligação feita pelo celular, e não pelo
Zorvin, não é registrada (o Zorvin não a vê); e a gravação do áudio da
ligação.

Prova: `as-ligacoes-ficam-registradas`, 36 conferências em cinco cenas: as
pílulas na conversa (feita, não atendida, recebida perdida, na ordem do
tempo); a seção do Painel (os cartões contra a conta feita à mão, a coluna,
o mouse, a tabela, as pessoas e o clique que recorta); a função que falta e a
que falha; quem não administra; e o celular a 390. `o-painel-de-gestao` foi
INVERTIDA, e não apagada: as nove seções viraram dez, com as Ligações depois
da Jornada.

### O histórico mostra as ligações, e cada parte se recolhe (08/12)

Pedido do Rodrigo, com a foto da ficha: *"O histórico das ligações precisa
aparecer em "Histórico de atendimento", e aproveita para deixar minimizado
cada parte, com a possibilidade de maximinar igual funciona a tela da Ficha
no Vantoro."*

| a seção (`data-secao-historico`) | o número ao lado |
|---|---|
| Alterações (`alteracoes`, só quando há) | quantas |
| Já tratei (`ja-tratei`, com `data-historico-ja-tratei`) | quantos cliques; "…" lendo, "!" na falha |
| **Ligações** (`ligacoes`) | quantas; "+" no teto de 100, "!" na falha |
| Mensagens enviadas (`mensagens`: a primeira e a última) | "primeira e última", ou 0 |
| Por telefone (`telefones`) | quantos |

- **Todas nascem recolhidas**, com a setinha, o título e o número
  (`secaoDoHistorico`, o cabeçalho das seções da ficha). O botão "Mídia,
  links e documentos" continua no alto, como botão;
- **a seção aberta continua aberta** ao fechar e abrir o histórico, enquanto
  a página estiver aberta (`secoesDoHistoricoAbertas`, a régua das seções da
  ficha);
- **as ligações** são as do cliente em todos os telefones
  (`zorvin_ligacoes` por `contato_id`, script 087 da ponte), a mais recente
  primeiro, com o texto da pílula da conversa (`textoDaLigacao`), a data e o
  telefone; a que não completou em vermelho (`data-ligacao-no-historico`).
  A regra de acesso do 087 decide o que cada pessoa vê. **Sem a tabela, a
  seção não aparece; a leitura que falha é dita com o código**, e não vira
  "nenhuma ligação";
- **as provas que liam o histórico abrem as seções antes**
  (`abrirSecoesDoHistorico`, em `testes/navegador.mjs`), como a pessoa faria.
  A conferência de `o-historico-do-ja-tratei` que lia "Já tratei (3)" no
  título passou a ler o número ao lado.

Prova: `o-historico-mostra-as-ligacoes`, 43 conferências em seis cenas
(recolhidas, abrir e fechar, a ordem e o texto, lembrada ao reabrir, sem a
tabela e com a leitura falhando, sem ligação, o celular a 390). As
sabotagens das seções nascendo abertas e da ordem contrária são pegas.

### O cliente novo não tem as ligações (30/12)

Pedido do Rodrigo: *"para todos os novos clientes, não deve ter o botão de
ligação, pois não é uma função que vamos comercializar"*.

Com `VITE_LIGACOES=desligado` na montagem (`TEM_LIGACOES`, em
`src/temLigacoes.js`), somem o telefone da conversa e o "Ligar (voz)" do ⋮ do
celular, "Ligações (teste)" no menu (o endereço aberto à mão diz que este Zorvin
não tem a tela), a seção Ligações do Painel (e do menu de imprimir) e do
Histórico de atendimento, e a pílula na conversa. `SEM_LIGACOES` já nasce
verdadeiro, e o registro das ligações não é lido.

- **Sem a variável, tudo como antes**: o escritório e a UNG não mudam, e
  ninguém mexe neles.
- **Não é o `VITE_VANTORO`**, porque a UNG também o tem desligado e fica com o
  telefone. **Nem uma pergunta à ponte ou ao banco**: não há o que saber lá, e o
  botão piscaria na abertura.
- **As tabelas continuam no banco do cliente**, vazias: ligar de novo é tirar a
  variável e publicar o painel dele.

Prova: `sem-ligacoes-na-montagem` (servidor próprio, `SEM_LIGACOES` em
`rodar.mjs`). O outro lado está em `ligar-de-dentro-da-conversa` e na última cena
de `sem-vantoro-a-falha-nao-mostra-o-vantoro`.

## A mídia de um cliente, tipo no WhatsApp (06/11)

Pedido da equipe (Maria Nicolly), com a foto de uma conversa, repassado pelo
Rodrigo: *"Onde que eu vejo tds os docs q essa cliente mandou? de uma vez, tipo
no wpp"*. O acervo da barra lateral (o ícone de Mídias) juntava as fotos, os
documentos e os links de TODAS as conversas, e não havia como ver os de um
cliente só.

| onde | o quê |
|---|---|
| o Histórico de atendimento (o reloginho da conversa) | no alto, **Mídia, links e documentos** (`data-historico-midias`), com quantos arquivos o cliente tem |
| o ⋮ da conversa (celular, e computador com o cabeçalho recolhido) | o item **Mídia, links e documentos** (`data-menu-midias`) |
| dentro do acervo | **Todos · Do cliente · Da equipe** (`data-quem-mandou`), e **Só deste cliente: NOME** / **Ver de todas as conversas** |

- **O acervo do cliente junta as conversas dele em todos os telefones** que a
  pessoa vê (o mesmo cliente fala com o SAC e com a Subsídio Emenda, como na
  foto). Primeiro as conversas do contato, depois as mensagens delas
  (`.in("conversa_id")`). A regra de acesso de `conversas` decide quais
  telefones entram, e não uma segunda escrita dela aqui.
- **Cada item diz quem mandou e por qual telefone** ("Cliente · SAC",
  "Equipe · Subsidio Emenda"). No acervo de todos continua dizendo de qual
  conversa veio.
- **"Do cliente" e "Da equipe" vão ao banco** (`origem`), e não recortam só o
  que veio: o teto de 500 cortaria antes. O filtro e o cliente valem também
  quando se troca de aba (Mídias, Documentos, Links).
- **O ícone da barra lateral continua abrindo o acervo de todos**, como antes.
  Com uma conversa aberta, ele oferece "Só deste cliente".
- **A lista vazia diz o que foi pedido** ("Nenhum link que a equipe mandou nas
  conversas deste cliente."). A leitura que falha diz que falhou, com o código.
- **O número do Histórico** é uma contagem só (fotos, vídeos e documentos; os
  links não têm coluna própria). A contagem que falha não vira "nenhum": o
  botão fica com a frase de sempre.
- **No cabeçalho solto do computador não entrou um botão novo**, e é decisão:
  a fila tem a conta de largura de 29/09 (`FILA_ESCRITA`), e mais um ícone
  apertaria o nome do cliente em todas as larguras de notebook. O caminho ali é
  o reloginho do Histórico, que é a "informação do contato" do Zorvin.

**Fica de fora, e é decisão:** os anexos das notas internas (05/11) não entram,
pela mesma razão de não entrarem no acervo de todos: o acervo lê `mensagens`.

Prova: `a-midia-de-um-cliente`, 39 conferências em cinco cenas: o Histórico
e o número de arquivos; o acervo do cliente nas duas conversas (dois telefones),
os filtros, as abas e a volta ao de todos; o ícone da barra lateral; o ⋮ no
celular a 360 e a 390; e a falha. As vizinhas passaram sem mudança (as
auditorias, o arquivo que baixa com o nome, o teclado, a barra lateral, o
celular, a partida).

**20 sabotagens e 20 pegas**, todas limpas, rodadas em cópias e lidas uma a uma
(e a cópia de controle passou inteira): o painel de antes inteiro (32
reprovações); o acervo do cliente sem recortar pelas conversas dele; o recorte
só pela conversa aberta; quem mandou sem ir ao banco; a aba esquecendo o filtro,
e o cliente; o filtro esquecendo o cliente; a barra lateral abrindo o do
cliente; a etiqueta sem quem mandou, e com o telefone da conversa aberta; o
título sem o nome; sem o "Ver de todas as conversas"; o Histórico sem o botão;
a contagem com os links, e só da conversa aberta; o ⋮ abrindo o de todos; a
falha das conversas virando "nenhum"; a lista vazia sem dizer o filtro; os
filtros sem quebrar no celular; e o filtro sem dizer que está escolhido.

**A primeira escrita da prova reprovou o painel certo**: o acervo de um cliente
são duas idas à bancada (as conversas, depois as mensagens), e a prova
conferia antes de a segunda voltar. Hoje a tela diz quando terminou
(`data-midias-carregando`), e a prova espera por isso.

## Todas as conversas do cliente numa conversa só (01/12)

Pedido do Rodrigo: *"Dá para mostrar todo o histórico de todas as conversas
do cliente com vários números em uma única conversa?"*, e *"com o botão ligado
sempre"*.

| | |
|---|---|
| o que entra | as mensagens das outras conversas do mesmo contato (os outros telefones do escritório) e as dos outros números do cliente ligados à mesma ficha do Vantoro (`vantoro_cliente_id`), na ordem do tempo |
| cada uma | um selo (`data-selo-de-outra-conversa`) com o nome e o número do telefone do escritório ("Sucesso do Cliente (11) 99594-1666", pedido do Rodrigo no mesmo dia) e, quando é outro número do cliente, ele também ("… · cliente (71) 97777-2222") |
| só para ler | sem menu, sem reação e sem seleção (a bolha vai sem `id_uazapi`, e com o id `outra-…`): responder citando uma mensagem de outro chat, editar ou apagar sairiam pela linha errada |
| a faixa (`data-todas-do-cliente`) | no alto da conversa, só quando há outra conversa: diz em quais telefones e **por qual telefone a resposta sai** (`data-responde-pelo`), e tem o botão de ligar e desligar (`data-alternar-todas-do-cliente`) |
| o botão do alto (`data-alternar-todas-do-cliente-alto`, 01/12) | na linha das etiquetas do cabeçalho, sempre à vista: "Todas as conversas" (verde) ou "Só esta conversa", e liga e desliga o mesmo estado da faixa. Pedido do Rodrigo: numa conversa longa, subir até a faixa é trabalho |
| o padrão | **ligado**; desligado fica guardado no navegador (`zorvin-todas-do-cliente` = `nao`), como a ficha fixa |

- **Só as conversas que a pessoa abriria** (`aBuscaAlcanca`, a régua da busca),
  sem grupo. As contas sem tela moram em `src/conversasDoCliente.js`.
- **As 300 mais recentes das outras** (`TETO_DAS_OUTRAS`), e a faixa diz quando
  cortou. Com mensagens antigas DESTA conversa ainda por carregar, as das
  outras só entram a partir da mais antiga na tela: meses de outro telefone
  colados no alto se leriam como contínuos.
- **A ficha é lida da linha do contato** (`select *`), e não da lista: sem as
  colunas do cadastro, só o outro número fica de fora. E vale mesmo sem o
  Vantoro respondendo: o número gravado diz que é a mesma pessoa.
- **A mensagem nova de outra conversa do cliente entra pelo tempo real**, no
  tratador de INSERT de `mensagens`.
- **A leitura que falha vai para a faixa âmbar** ("as conversas deste cliente
  nos outros telefones"), e a conversa daqui continua como sempre.
- **A guia de uma tela não lê nada disto** (`TELA_DA_GUIA`).

**Fica de fora, e é decisão:** a fila e os protocolos das outras conversas
(são de cada conversa), a lupa da conversa (procura só nesta) e "Carregar
anteriores" das outras (vêm as 300 mais recentes de uma vez).

**As notas internas e as ligações das outras conversas entram (10/12).**
Pedido do Rodrigo: *"Não está constando nota e ligação realizada no Zorvin,
no histórico referente a outros telefones, sabe? Corrija isso."* Até aqui
elas estavam no "fica de fora" acima.

- **Lidas junto com as mensagens das outras** (`notas` e `zorvin_ligacoes`
  pelos ids das outras conversas, como quem pede), até 200 de cada
  (`TETO_DAS_OUTRAS_NOTAS`), e misturadas na ordem do tempo;
- **cada uma com o selo do telefone** (`seloDaOutra`, a mesma escrita do selo
  das mensagens): a nota, logo abaixo do nome e da hora; a ligação, logo
  acima da pílula;
- **só para ler**: a nota de outra conversa não oferece editar nem apagar;
- **a nota apagada não vem** (a lápide é da conversa dela);
- **a falha de uma das duas não esconde as mensagens**: vai para a faixa
  âmbar, com o que não veio; sem a tabela das ligações (087), calada.

**O selo leva até a outra conversa (09/12).** Pedido do Rodrigo: *"quero que
de alguma forma eu possa clicar e ir para o outro número, para facilitar quando
o usuário quiser responder pelo outro número"*. O selo virou um botão
(`data-abrir-outra-conversa`, com o id da conversa de lá) que abre aquela
conversa no telefone dela, pela porta do histórico (`verConversaDoHistorico`,
pelo espelho `abrirOutraConversa`: a lista é `React.memo`). O telefone que a
pessoa não alcança recebe o aviso de sempre ("Você não tem acesso a este
telefone"). A mensagem continua sem menu. A cena 4 da prova clica no selo e **Discreto (09/12, o segundo
pedido):** *"mais discreto, menor… um visual harmônico, algo premium"*. O selo
é uma pílula baixa (16 pontos), letra de 10,5, sem sublinhado, na cor do texto
da hora com um véu dela mesma por trás (`color-mix` com `currentColor`, que
vale nos dois temas e nas duas bolhas); a setinha de abrir fica clara e acende
ao passar o mouse. No celular, `data-compacto` o livra dos 40 pontos de dedo.
confere a conversa trocada.

Prova: `todas-as-conversas-do-cliente`, 43 conferências em cinco cenas (a cena 5, as notas e as ligações, desde 10/12): a
conversa com o cliente em outro telefone e com outro número da mesma ficha (a
ordem, os selos, sem menu, a faixa, o tempo real, desligar e guardar); a
escolha guardada; e o cliente sem outra conversa.

## O nome e as etiquetas inteiros no alto da conversa (01/12)

Pedido do Rodrigo, com a foto do alto da conversa ("FRANCISCA ELISANGELA TA…",
a etiqueta "Bli…"): as etiquetas sem cortar, todas, e o nome completo, com um
ícone de copiar.

- **A linha das etiquetas saiu do bloco do nome** e virou a linha de baixo do
  cabeçalho (`data-topo-conversa` com `flexWrap`, a linha com `flexBasis:
  100%`), recuada até onde começa o nome (52 pontos no computador, 95 no
  celular). Ela leva o botão "Todas as conversas / Só esta conversa", as
  etiquetas e o "também está nesta conversa"; **as etiquetas não encolhem**, e
  sem espaço a linha quebra;
- **o nome, no computador, quebra em até duas linhas** (`WebkitLineClamp: 2`),
  com o nome inteiro no `title`. No celular continua numa linha;
- **o ícone de copiar** (`data-copiar-nome-do-contato`, só no computador) põe
  o nome na área de transferência e diz "Nome copiado.".

Prova: `o-cabecalho-mostra-o-nome-e-as-etiquetas`, 34 conferências (1280, 1000
e o celular a 390).

## O tema natalino (01/12)

Pedido do Rodrigo: *"quero que crie um tema natalino, que seja ligado por
padrão para todos do escritório, com a possibilidade de quem quiser remover o
tema possa fazer isso em Configurações > Aparência"*, e *"o nosso Quazar e a
Vanda precisam entrar no espírito natalino também"*. As contas moram em
`src/natal.js`.

| onde | no Natal |
|---|---|
| o fundo da conversa | flocos, estrelas, pinheirinhos e presentes em traço fino (`data-papel-de-parede="natal"`), tão apagados quanto os pontinhos de sempre |
| a tela de "Selecione uma conversa" | o Quazar e a Vanda de gorro, "Boas festas! 🎄 O Quazar e a Vanda desejam um feliz Natal." (`data-boas-festas-frase`) e uma neve leve (`data-neve-de-natal`) |
| o rosto do Quazar, em todo lugar | de gorro de Papai Noel (`data-gorro-de-natal`): a moldura do desenho cresce (`viewBox` `-20 -36 280 280`) e o rosto encolhe dentro dela, e o tamanho na tela não muda |
| o rosto da Vanda, em todo lugar | `public/vanda-natal.svg`: o mesmo desenho, com o gorro por cima. **Mudou o `vanda.svg`, muda o de Natal junto** |
| Configurações > Aparência | a chave **Tema natalino** (`data-chave-tema-natal`) |

- **Ligado por padrão** (`!== "nao"`, a régua da tarja e da ficha fixa), e a
  escolha é **do navegador**, como o som do aviso;
- **só na época, de 01/12 a 25/12** (até 27/12 era até 06/01; ver "O tema de Ano-Novo (27/12)"): fora dela o tema some
  sozinho, e a chave some da tela. A escolha de quem desligou fica guardada
  para o ano seguinte;
- **um lugar só, com quem ouve** (`useTemaNatal`, `useSyncExternalStore`): a
  chave tira o gorro de todos os rostos na hora, e outra guia acompanha pelo
  evento `storage`;
- **a neve só na tela inicial**, e não na conversa aberta, onde passaria por
  cima do que se lê. Ela fica atrás do texto (`zIndex: -1` dentro de um
  `isolation`), não pega clique, e para quem pediu ao computador menos
  movimento fica parada;
- **nada mudou nas bolhas, nos botões nem nas cores do tema**: o Natal mora no
  fundo e nos dois rostos, e a tela continua a do WhatsApp Web.

### Os enfeites, e o verde na frente (01/12, o segundo pedido)

*"Pode enfeitar bem o Zorvin. Coloque alguns personagens, presentes, árvores
de Natal, etc. Mude os ícones, coisas assim, sem prejudicar as informações
para não atrapalhar os usuários. Prefira a cor verde ao invés do vermelho."*
Os desenhos moram em `src/EnfeitesDeNatal.jsx`, todos em SVG, sem arquivo para
baixar.

| onde | o enfeite |
|---|---|
| os gorros do Quazar e da Vanda | **verdes**, com o pompom e a faixa brancos |
| o alto da lista e o da conversa | luzinhas verdes, douradas e brancas, que piscam devagar (`data-luzinhas`, 12 pontos, sem pegar clique) |
| a tela inicial | a cena de Natal (`data-cena-de-natal`): a árvore com a estrela, os presentes, o boneco de neve de cachecol verde, a Vanda, e o **Quazar de corpo inteiro** (`src/QuazarDeCorpoInteiro.jsx`, pedido "deixa o Quazar inteiro, corpo inteiro"): **o desenho é o da apresentação dele** ("O Quazar precisa ser fiel a imagem que criamos em sua apresentação"), copiado caminho por caminho do slide de abertura: o corpo claro, o colete marrom com a camisa em V e os botões dourados, a gola, uma asa na cintura e a outra fazendo joia, as patas laranja, e o gorro verde por cima (`data-cabeca-do-quazar`, `data-colete-do-quazar`, `data-joia-do-quazar`). Mudou o desenho da apresentação, muda aqui junto. A frase de boas festas em verde |
| o sino das Tarefas, na barra | o sino de Natal, dourado, com laço verde (`data-sino-de-natal`): continua sino |
| a sua foto, no pé da barra | um gorrinho verde (`data-gorro-na-foto`) |
| o ícone escolhido da fileira (Novos, Em Atendimento…) | um risco embaixo listrado de verde, como uma bengala doce (`data-bengala-de-natal`; era a borda da aba escrita, até 02/12) |

**A régua dos enfeites:** não pegam clique, não cobrem botão nem texto e não
mudam o tamanho de nada; o ícone trocado diz a mesma coisa. O vermelho só
aparece pequeno (uma bola da árvore, o laço do sino). A prova confere, no meio
de cada botão do alto, que o que está pintado é o botão, e não as luzinhas.

**A bancada desliga o tema** (`__NATAL = "nunca"`, em `src/bancada.js`), e a
prova que quer o Natal pede `"sempre"`: sem isso, toda prova rodada em dezembro
mediria outra tela que a de janeiro.

**Junto, da verificação do layout:** os pontinhos (`·`) da linha do número, no
alto da conversa, ficavam no alto da linha, e não no meio (o selo ao lado é
mais alto que a letra, e o pontinho esticava junto). Hoje cada um tem
`alignSelf: "center"`.

Prova: `o-tema-natalino`, 46 conferências em seis cenas: dezembro sem escolha
guardada (o fundo, as boas festas, a neve atrás do texto, os dois gorros, o
rosto do botão com os mesmos 28 pontos, e a neve fora da conversa aberta); a
chave em Configurações > Aparência (desliga na hora, guarda, recarrega e
religa); fora da época (nada, nem a chave); a bancada sem a bandeira; o celular
a 390, com menos movimento; e os pontinhos no meio da linha.

**11 sabotagens e 11 pegas**, rodadas uma a uma: o padrão desligado; sem a
época; a Vanda sem o gorro; o gorro sem a moldura maior (cortado); a neve sem o
menos movimento; a neve por cima do texto; a chave sem avisar os rostos; a
bancada sem desligar; a chave fora da época; o fundo de sempre com a marca de
Natal; e os pontinhos no alto. **Duas vazaram na primeira rodada, e as duas
eram da prova**: ela lia a marca do fundo, e não o desenho; e media a caixa do
pontinho, que o flex estica, e não onde o caractere está desenhado (hoje, por
um `Range`).

## O tema de Ano-Novo (27/12)

Pedido do Rodrigo: *"O tema de Natal já pode ser descontinuado. No lugar,
quero um tema de "Feliz 2027", para celebrar o novo ano."*

- **O Natal termina em 25/12** (`epocaDeNatal`), e volta sozinho em 01/12 do
  ano seguinte. A escolha de quem o desligou continua guardada;
- **o Ano-Novo vai de 26/12 a 15/01** (`epocaDeAnoNovo`, em `src/natal.js`),
  ligado por padrão (`!== "nao"`), com a chave própria
  (`zorvin-tema-ano-novo`) em Configurações > Aparência
  (`data-chave-tema-ano-novo`), que só aparece na época dele;
- **nunca os dois juntos**: com o Natal ligado, o Ano-Novo não vale
  (`temaAnoNovoLigado` pergunta antes pelo Natal);
- **o ano é contado, e não escrito** (`anoQueChega`): em dezembro, o
  seguinte; em janeiro, o de agora. "Feliz 2027" agora, "Feliz 2028" no fim
  de 2027.

| onde | no Ano-Novo |
|---|---|
| o fundo da conversa | estrelas, taças e confetes em traço fino (`data-papel-de-parede="ano-novo"`) |
| a tela inicial | a cena (`data-cena-de-ano-novo`, `src/EnfeitesDeAnoNovo.jsx`): fogos, duas taças brindando, o relógio na meia-noite, confetes no chão, com o Quazar de corpo inteiro e a Vanda (só com Vantoro); "Feliz 2027! 🥂" em dourado (`data-feliz-ano-novo-frase`) e confetes caindo atrás do texto (`data-confete-de-ano-novo`, parados para quem pediu menos movimento) |
| o rosto do Quazar e da Vanda | de chapéu de festa dourado com listras verdes (`data-chapeu-de-ano-novo`, `public/vanda-ano-novo.svg`); a moldura cresce como a do gorro, e o tamanho na tela não muda |
| as luzinhas do alto | douradas, brancas e verdes (`CORES_DO_ANO_NOVO`), sem vermelho |
| a sua foto e o ícone escolhido | um chapeuzinho (`data-chapeu-na-foto`) e o risco dourado listrado (`data-faixa-de-ano-novo`) |

**A régua dos enfeites é a do Natal**: não pegam clique, não cobrem texto nem
mudam o tamanho de nada. **A bancada desliga** (`__ANO_NOVO = "nunca"`), e a
prova que quer o tema pede `"sempre"`.

Prova: `o-tema-de-ano-novo`, 56 conferências em oito cenas (as datas direto na
função; ligado por padrão; a chave; o Natal vencendo; fora da época; a bancada
sem a bandeira; o celular a 390; menos movimento). `o-tema-natalino` passou sem
mudança.

## O aviso automático do Vantoro tem o rosto dele (05/11)

Pedido do Rodrigo, com a foto de um aviso de audiência: *"Nos avisos de
audiência, o ícone tem que mostrar que foi uma mensagem automática enviada
pelo Vantoro."*

**O aviso aparecia com as iniciais de quem olhava a tela.** A ponte grava o
aviso sem autor e marcado como automático (`mensagens.automatica`, script 037
da ponte), e o rosto da bolha caía no nome de quem está com o Zorvin aberto
(`quem.nome || meuNome`). Na foto, "RS", como se o Rodrigo o tivesse mandado.
**Medido em 05/11, só contando:** 107 avisos, desde 13/08. E 92 mensagens de
julho, de antes de o Zorvin anotar quem escreve, tinham o mesmo defeito.

| a bolha | a linha do autor | o rosto |
|---|---|---|
| o aviso automático | "Aviso automático do Vantoro", com um robô (`data-autor-automatico`) | um robô (`data-avatar-automatico`) |
| a mensagem sem autor | nenhuma, como antes | um rosto sem traços (`data-avatar-sem-autor`), e nunca as iniciais de quem olha |
| a de gente | o nome, como antes | a foto ou as iniciais da pessoa, como antes |

- **Quem decide é `quemFalou`**: `automatica === true` é o aviso do Vantoro.
  Hoje é o único caso: a resposta fora do horário não mora em `mensagens`.
  Uma mensagem automática de outra origem, no futuro, pede outro rótulo ali;
- **o `title` diz o porquê**: *"Mensagem automática, enviada sozinha pelo
  Vantoro (aviso de audiência): ninguém da equipe a escreveu."*;
- **o aviso não entra em "quem participou da conversa"**: a pergunta do
  grupinho é com quem falar sobre o cliente, e ninguém da equipe o escreveu;
- **o círculo dos ícones passou a ter 28**, como os rostos de gente. A borda
  somava 2 (`box-sizing`), e o de "Pelo celular" já saía com 30. Foi a prova
  que achou.

**O que não mudou, e é decisão:**

- a faixa de quem responde citando o aviso continua dizendo "Respondendo a
  equipe";
- o histórico de atendimento (a primeira e a última mensagem enviadas a um
  cliente) diz "equipe" quando a mensagem é um aviso: a rota da ponte não
  manda a marca de automático.

Prova: `o-aviso-automatico-do-vantoro`, 36 conferências em cinco cenas: o
aviso (a linha do autor, o robô PINTADO e do tamanho dos outros rostos, o
desenho, o `title`, o `aria-label`, e nenhuma inicial nem foto de quem olha);
a mensagem sem autor; o contraste (a colega sem foto com as iniciais dela, e
eu com a minha foto); "quem participou"; e o celular. Na bancada, quem entra
é "Rodrigo Sousa", com foto, e a mensagem sem autor reproduzia o "RS".

**16 sabotagens e 16 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (19 reprovações — é o pedido reproduzido: "RS" no
  aviso e na mensagem sem autor);
- **quem escreveu:** `quemFalou` sem o aviso automático (11); a linha do autor
  sem o aviso (4); desenhada como a de uma pessoa (4); com o `title` do rótulo
  de importação; com o relógio do histórico no lugar do robô;
- **o rosto:** o aviso com as iniciais "AA" (9); a mensagem sem autor com as
  iniciais de quem olha, o desenho de antes (6); com um "?" no círculo (6); o
  robô com o desenho do rosto neutro; a sem autor com o desenho do robô; o
  robô com o `title` do nome; sem o `aria-label`; a sem autor sem o `title`;
  sem o `border-box` (o círculo de 30);
- **e "quem participou" contando o aviso** (3).

### E o aviso tem o rosto da Vanda (01/12)

Pedido do Rodrigo: *"Assim como fizemos com o Quazar, onde aparece a foto dele, para essas mensagens automáticas vindas do Vantoro, coloque a foto da Vanda."*

- **O robô saiu**: no rosto da bolha (24 pontos, no círculo de 28) e na linha do autor (14), entra a Vanda (`RostoDaVanda`, `data-rosto-da-vanda`), a vaga-lume que é a IA do Vantoro;
- **o desenho é o do próprio Vantoro** (`comercial/static/comercial/vanda.svg`), copiado para `public/vanda.svg`, e vai como imagem: os ids dos gradientes dela não esbarram nos de outro desenho da tela. Mudou lá, copia-se de novo;
- **o `title` e o `aria-label` dizem "Vanda"**; o texto da linha do autor continua "Aviso automático do Vantoro".

Prova: `o-aviso-automatico-do-vantoro`, **invertida** (a Vanda no lugar do robô, a imagem carregada e pintada, no computador e no celular).

## A citação leva até a mensagem citada

Pedido do Rodrigo em 16/09: *"ao clicar na mensagem que foi respondida, ir para
a mensagem"*. É o que o WhatsApp faz, e sem isso a citação é só uma prévia de
120 caracteres — bastante para lembrar do assunto, pouco para achar o que foi
dito antes dela.

**O elo já estava gravado.** `responder_id_uazapi` guarda o id da citada desde
que a ponte aprendeu o formato certo da Uazapi (15/09). O que faltava era o
clique. **Nenhum SQL.**

### Quatro casos, e três deles só existem com dado de propósito

| o caso | o que acontece |
|---|---|
| a citada está carregada | rola até ela e a **marca** |
| a citada não está carregada | vai ao banco buscar as anteriores, e só então rola |
| a resposta não tem elo (dado antigo) | **não finge ser botão** |
| o elo aponta para o nada (citada apagada) | **diz** que não achou |

O último separa "não fez nada" de "não deu para fazer": um clique mudo é
indistinguível de um clique quebrado, e quem atende vai clicar de novo.

**Duas formas, não uma com `disabled`:** `button` quando há elo (com cursor,
foco de teclado e `title`), `div` quando não há. O desenho é o mesmo. Um bloco
que parece botão e não faz nada é pior do que um que não parece.

**São três rodadas ao banco, e não "até achar":** cada uma é uma ida, e um id
que não existe mais varreria a conversa inteira à toa. 360 mensagens para trás
cobrem o que uma citação alcança na prática.

### Três defeitos que só apareceram medindo, e os três eram meus

**`useCallback([])` congelou `carregarAntigas`.** A função precisa ser estável
(ela desce para `ListaDeBolhas`, que é `React.memo` — função nova a cada desenho
faria o `memo` nunca bater, e a lista inteira seria redesenhada a cada tecla) e
ao mesmo tempo precisa ver o presente. Congelada, ela era a versão do primeiro
desenho, quando `mensagens` ainda era lista vazia, e desistia sem ir ao banco.
**O sintoma era o pior possível: o clique não fazia NADA — nem levava, nem
avisava.** Hoje tudo o que envelhece entra por espelho (`mensagensRef`,
`temMaisAntigasRef`, `carregarAntigasRef`).

**`await carregarAntigas()` não espera o React redesenhar.** O `setMensagens`
agenda; o espelho só é atualizado no efeito que roda depois do desenho.
Procurar ali era procurar na lista de ANTES de carregar — justamente a que não
tem a mensagem. Por isso `carregarAntigas` passou a **devolver o lote**, e quem
chamou procura no que chegou.

**Dois cliques em menos de quatro segundos se atropelavam.** O relógio que apaga
o destaque do primeiro disparava no meio do segundo, deixando a pessoa no meio
da conversa sem saber qual bolha é a citada — que é exatamente o que a marca
existe para evitar. Hoje o relógio é cancelado no clique seguinte. **Foi a prova
que pegou.**

Prova: `a-citacao-leva-a-mensagem`, 15 conferências, 5 sabotagens e 5 pegas. A
bancada ganhou as quatro respostas que citam — uma por caso.

## A tela não diz "salvei" sem ter salvo

Relato do escritório em 24/09, em três partes que pareciam três defeitos:
*"quando salvo o nome do cliente não fica salvo"*, *"não estão sendo salvos
novos contatos"*, *"aperto em fazer pré-cadastro e a ficha não aparece"*.

**É uma forma só, repetida em três lugares.**

### Um `UPDATE` barrado pela RLS não devolve erro

Ele não é recusado: é **filtrado**. A regra de acesso entra como um `where` a
mais, nenhuma linha casa, e o banco responde "pronto, atualizei zero linhas" —
com `error` nulo. Quem só olha o `error` conclui que deu certo.

Num `insert` é diferente: ali a RLS levanta erro (42501). Por isso o defeito
mora em quem **edita**, e não em quem cria — e por isso ele passa despercebido
em revisão de código, onde os dois se parecem.

| Onde | O que a tela fazia | O que havia no banco |
|---|---|---|
| Renomear o contato | pintava o nome novo | nada — sumia no F5 |
| Salvar contato | escrevia **"Contato salvo!"** | nada |
| Ligar o pré-cadastro | seguia e mandava as notas subirem | vínculo vazio |

A tela **afirmava o contrário** do que estava no banco. É a armadilha nº 2 do
avesso: ali ela desenhava ausência no lugar de falha; aqui, SUCESSO no lugar de
falha — que é pior, porque ausência faz alguém perguntar e sucesso faz todo
mundo ir embora tranquilo.

**O conserto é `naoGravouNada()`, em `gravar.js`**, e um `.select("id")` junto
da gravação: não é uma ida a mais à rede, é a mesma dizendo o que fez. **Sem
`.single()`**, de propósito — ele transforma "zero linhas" num erro (PGRST116)
e mistura "o banco recusou" com "a rede caiu", que pedem frases diferentes.

### O aviso que era apagado pelo aviso seguinte

`ligarContatoAoCadastro` avisava por conta própria, e quem a chama mostra a
frase dele logo depois ("Pré-cadastro criado no Vantoro."), **apagando a
primeira em menos de um segundo**. A pessoa via o sucesso e ia embora.

Hoje ela **devolve se ligou** e quem começou a ação compõe a frase final —
porque é quem começou que sabe qual é. E ela termina com `return true`: sem
ele devolveria `undefined`, e o caminho de sucesso mostraria a frase da falha.

### A prova precisou ver o FILME, e não a foto

A faixa de aviso mostra uma frase por vez. Lendo só o que estava na tela no
fim, a sabotagem que tirava o `return true` **passava** — a frase errada
aparecia e era coberta pela das notas um instante depois. A prova passou a
registrar toda mensagem que passou pela faixa (um relógio de 50ms; um
`MutationObserver` não serve, porque `addInitScript` roda antes de existir
documento).

**E ela tem contraste em toda cena:** com o banco deixando gravar, o nome fica
e nenhum aviso de falha aparece. Sem isso, um conserto que gritasse sempre
passaria igual.

**O filme tem um limite, descoberto em 29/09: um quadro que nunca foi
pintado.** A conferência do caminho normal exigia a frase *"Pré-cadastro
criado"* dentro do filme, e reprovou na integração contínua com o filme
inteiro valendo *"1 nota interna foi para o histórico do cliente."*. Não foi o
espião que perdeu o quadro — **um `MutationObserver` também não o veria**: lá
a subida das notas resolve rápido o bastante para o React juntar as duas
escritas no MESMO desenho, e a frase do meio não chega a existir no documento.

O comentário logo acima da conferência já dizia a regra certa — *"terminou
numa frase de sucesso, e não terminou NESTA frase"* — e o código exigia a
frase específica. **Onde o comentário e o código discordam, é o código que
está errado até prova em contrário.** Hoje ela aceita qualquer frase de
sucesso, e a das notas não é consolo: elas só sobem para um contato que ganhou
ficha. Quem guarda o defeito continua sendo a conferência vizinha, que reprova
se o filme falar em vínculo que faltou — a sabotagem do `return true` é pega
por ela.

### O que NÃO foi consertado, e é decisão

~~**A mesma forma existe em outros 18 lugares** — varridos e listados na PR. Os
três daqui são os que o escritório relatou; os outros vão numa rodada
própria.~~ **Feito** — ver "E os outros dezoito lugares", logo abaixo.

**E a causa no banco ainda não foi achada.** As permissões de `contatos` foram
conferidas em produção e estão certas (RLS ligada, políticas permissivas com
condição `true`, `authenticated` com INSERT/UPDATE/SELECT). Este conserto faz a
tela **parar de mentir**; ele não faz a gravação voltar a funcionar, e a próxima
sessão vai precisar do que a tela passar a dizer para achar o resto.

Prova: `a-tela-nao-diz-salvei-sem-salvar`, 26 conferências, 7 sabotagens e
7 pegas.

### E os outros dezoito lugares

A rodada acima consertou três telas porque foram as três que o escritório
relatou. A varredura do mesmo dia listou **outros dezoito** com a forma
idêntica, e nenhum deles tinha relato — porque nenhum deles avisa. Esta é a
rodada deles.

**O `DELETE` falha exatamente igual**, e metade da lista apaga. A regra de
acesso entra como um `where` a mais, zero linhas saem, `error` nulo. A
diferença é o que se vê: o que a pessoa mandou apagar **volta** na releitura
seguinte, sem uma palavra. A bancada só sabia recusar `update`; agora recusa os
dois, senão as cenas de apagar seriam verdes por não medirem nada.

| Onde | O que se perdia calado |
|---|---|
| Nota editada e nota apagada | **texto que alguém escreveu** — o pior da lista |
| Etiqueta (renomear e apagar) e a etiqueta tirada da conversa | configuração da equipe |
| Mensagem rápida (editar e apagar) | idem |
| As quatro marcas da conversa | o selo que a EQUIPE inteira vê |
| A conversa importada | nasce no fundo da lista; parece não ter importado |

**As quatro marcas viraram um caminho só** (`gravarMarcaDaConversa`). Eram
quatro cópias com o mesmo furo — e a primeira a divergir seria a que ninguém
provou. **O acerto visual continua vindo na frente**, que é o que faz o clique
parecer instantâneo; **o que passou a esperar é a FRASE**. Ela saía antes de
perguntar: a tela dizia "Conversa fixada" e o banco podia ter recusado calado.
A frase é a tela afirmando um fato do banco.

**"Marcar todas como lidas" é a única em que zero linhas tem DUAS causas**, e
está escrito lá. Nas outras o alvo é uma linha que a tela acabou de ler; nesta
o recorte vai ao banco (`advogado_id` + `nao_lidas > 0`), e entre a conferência
do selo e a gravação um colega pode ter marcado as mesmas conversas. Separar os
dois exigiria uma segunda ida ao banco, e escolher um no chute erra dos dois
lados — acusar o banco por causa de um colega faz alguém abrir chamado por
nada, e dizer "todas marcadas" numa recusa é a mentira que esta rodada tira. A
frase diz os dois e aponta o selo, que é onde está a resposta.

**A presença ganhou porta própria** (`desligarPorRecusa`). `desligarRecurso` só
desliga quando FALTA COLUNA, que é para o que nasceu; com a recusa calada o
pulso de 60 segundos bateria no banco para sempre, por atendente e por conversa
aberta, escrevendo nada. **E ela NÃO vale para a limpeza da saída**: lá a
gravação leva `.eq('atendendo_por', eu)`, e zero linhas é o caso legítimo de
outra pessoa já ter entrado na conversa.

**Um lugar fica sem perguntar, de propósito:** o `insert` do **histórico de
alterações**, que é extra por desenho e não pode derrubar a ação que o gerou.

~~O `fila_envio` do **reenviar** também ficava sem perguntar: o
`guardarDispensado` local resolvia o caso de quem clicou.~~ **Mudou em 28/10:**
desde 26/10 a ponte confirma pelo eco a mensagem que tinha dado tempo
esgotado, e o reenviar que não perguntava gravava "descartada" por cima de
"enviada" e mandava de novo — o cliente recebia duas vezes. Hoje ele só
aposenta o item que ainda está em erro (`.eq("status", "erro")`) e, com zero
linhas, relê o item e diz o que houve. Ver "A auditoria de 27/10 (28/10)".

**E as cinco cópias escritas à mão viraram `naoGravouNada`** — figurinha,
mensagem apagada, marca da mensagem, `Departamentos.jsx` e `PalavrasDaCasa.jsx`
já perguntavam certo, cada uma com a sua linha. Cinco escritas da mesma decisão
é a primeira divergir no primeiro conserto.

**A causa no banco continua em aberto.** Nada aqui faz gravação nenhuma voltar
a funcionar: faz a tela dizer o que o banco respondeu.

Prova: `as-outras-gravacoes-caladas`, 59 conferências, 7 sabotagens e 7 pegas.
Ela endereça as linhas de configuração por `data-etiqueta-da-config` e
`data-rapida-da-config`, e não pelo nome: atrás daquela janela está a lista de
conversas do escritório, e "Urgente" também é texto de conversa.

**E a cena da marca da conversa usa o botão do CABEÇALHO**, não o ⋮ da lista.
~~Medido, o clique no ⋮ da lista abre a conversa em vez do menu.~~ **Isto estava
errado** — o menu funciona; o que falhava era a minha prova. Ver "Uma correção
do que ficou escrito errado em 24/09", mais abaixo. O caminho gravado é o
mesmo, e por isso a cena continua como está.

### E a frase da falha leva o código junto

No dia seguinte, o escritório tentou renomear um cliente e a tela — já
consertada — disse:

> *"Não consegui salvar o nome. Tente de novo."*

Isso diz QUE falhou e não diz **nada** do porquê. O `error` do banco era jogado
fora, sem nem um `console.error`. **É a mesma forma das duas anteriores com
outra roupa:** ali a tela desenhava ausência no lugar de falha, depois sucesso
no lugar de falha; aqui ela desenha **falha sem causa** — e o efeito prático é
o mesmo, porque quem for consertar recomeça do zero.

**O que custou, medido em 24/09:** uma rodada inteira de scripts no Supabase
para descobrir o que o navegador sabia no primeiro segundo. E os scripts
inocentaram todo mundo — as políticas de `contatos` liberam UPDATE para
`authenticated` com condição `true`, não há gatilho na tabela, todas as colunas
(inclusive `nome_zorvin`) têm permissão de UPDATE, e o **mesmo UPDATE rodado no
papel de quem entra no painel PASSOU**. O erro vinha de antes do banco, e o
único lugar que o tinha visto foi o único que não o guardou.

**A régua já existia em um lugar só:** `dispensarFalha` mostrava a frase curta
**com o código** e mandava o erro inteiro para o console. `comOCodigo`, em
`gravar.js`, é essa régua virada função, aplicada a toda gravação. Despejar
`new row violates check constraint` na faixa não ajuda quem atende a decidir
nada — mas o CÓDIGO cabe, é o que se digita numa mensagem para quem conserta, e
é o que separa 42501 de 42703 de PGRST301.

**São TRÊS desfechos, e é isso que a prova guarda:**

| o que aconteceu | a tela diz | por quê |
|---|---|---|
| o banco recusou com erro | a frase **mais o código** | é a pista, e ela some se não for escrita |
| o banco aceitou e não mexeu | "o banco não deixou" | não houve erro: pôr um código aqui inventaria uma falha de banco que não existe |
| o pedido não chegou ao banco | "não consegui falar com o banco" | é conexão, não permissão — pedem providências opostas de quem lê |

Misturar os dois últimos manda a pessoa procurar defeito no sistema errado. Um
erro **sem `code` e sem `status`** não veio do banco: o pedido não saiu.

**A ficha do Vantoro precisou de um espelho.** `ligarContatoAoCadastro` devolve
só um sim/não de propósito (avisar por conta própria fazia a frase ser apagada
pela de quem chamou — ver acima). O erro fica em `erroDoVinculo`, um `useRef`, e
não em estado: ele é lido no mesmo passo em que é escrito, e estado só chega no
desenho seguinte — a frase sairia sem o código na primeira vez e com o código
**antigo** na segunda, que é pior do que não ter.

**Ainda em aberto:** o que faz a gravação falhar em produção. Este conserto não
conserta — ele faz a próxima ocorrência **se identificar sozinha**, na foto da
tela, em vez de custar outra rodada de scripts.

Prova: `a-tela-diz-o-codigo-do-banco`, 23 conferências, 6 sabotagens e 6 pegas.
A bancada ganhou `__ERRO_NA_GRAVACAO` — ela só sabia recusar em silêncio
(`__ESCRITA_SEM_EFEITO`), e uma prova com só essa metade aprovaria a tela que
não diz código nenhum.

### E o nome não salvava: o contato da lista vem sem o id (25/11)

Relato do Rodrigo, com foto do celular: *"Não consegui salvar o nome. (erro
22P02)"*, ao usar "Dar um nome a este contato". **O código fez o trabalho
dele**: lido nos registros do Supabase, o pedido era
`PATCH contatos?id=eq.undefined`, e o banco respondia *invalid input syntax for
type uuid: "undefined"*.

**A lista de conversas pede do contato só nome, número, foto e as colunas do
cadastro** (`colunasDoContato`), e **não o `id`**. `salvarNomeDoContato`
gravava por `conversa.contato.id`, que nunca existiu fora da bancada. O botão
do Histórico tinha o mesmo defeito, consertado antes, e por isso usa
`conversa.contato_id`. Hoje o nome também usa `conversa.contato_id`, e o
histórico de alterações também. Se nenhum dos dois vier, a tela diz isso, e
nada é mandado ao banco.

**A bancada escondia o defeito**: o contato vinha pré-colado na conversa, com
todas as colunas. Hoje ela devolve só as colunas pedidas em
`contato:contato_id (…)`, como o banco, e em cópias (a próxima consulta pode
pedir outras). **Ao ler um campo do contato da conversa, ele tem de estar em
`colunasDoContato`**; o id do contato é `conversa.contato_id`.

Prova: `a-tela-nao-diz-salvei-sem-salvar`, sem mudança: com a bancada honesta,
o código de antes reprova duas conferências (o nome não fica, e aparece o
aviso).

## Duas linhas com o mesmo nome — qual delas é qual?

Relato do escritório em 25/09, com foto: duas conversas idênticas na lista —
mesmo nome, mesma foto — e o pedido de *"juntar, porque é a mesma conversa"*.

**Medido no banco, e não eram duplicadas.** Eram **dois telefones da mesma
pessoa**:

| | uma | a outra |
|---|---|---|
| número | **(19) 98209-4819** | **(71) 8425-3304** |
| conta do WhatsApp (`@lid`) | `2735639489…` | `4011090094…` |
| mensagens | 19, desde 24/09 | 90, desde 18/08 |
| ficha no Vantoro | cliente **1233** | cliente **1233** |

DDD diferente, conta diferente, as duas ativas no mesmo dia. **No WhatsApp Web
do escritório elas também são duas conversas** — e é por isso que juntar seria
errado: a resposta sai por UM número, e metade do histórico passaria a viver
sob um telefone que não é o dele. Se o cliente escrevesse de novo pelo outro,
nasceria uma terceira. Juntar não resolveria nem este caso nem os próximos.

**O que estava errado era a tela.** `nomeDoContato` mostra o nome da FICHA
quando ela existe, e os dois contatos apontam para o mesmo cliente do Vantoro.
Os nomes do WhatsApp eram diferentes — "Cristiano" e "CristanoCristiano
Ribeiro" — e a ficha cobriu os dois. Restaram duas linhas com o texto idêntico
e nada dizendo por qual número cada uma fala, num sistema onde **responder pelo
número errado não tem desfazer**.

**A régua é o que se VÊ.** Não "o mesmo cadastro", nem "o mesmo nome no banco":
é o texto que está na linha, porque é dele que vem a confusão. Duas linhas que
escrevem a mesma coisa passam a escrever mais — o telefone, ao lado do nome.

**E só elas.** Com o número em toda linha, o sinal vira ruído e deixa de ser
lido justamente no dia em que importa. A prova tem uma conferência só para
isso, e a sabotagem que mostra sempre é pega por ela.

**A comparação ignora caixa e espaço de sobra.** "Maria Silva" e "MARIA SILVA"
o olho separa; quem lê correndo, não. Mostrar o número a mais custa onze
caracteres; escondê-lo quando fazia falta custa uma resposta no número errado.

**Quem é cortado é o NOME, não o número** (`flexShrink: 0`). O nome está
repetido nas duas linhas e por isso não informa nada ali; o número é a única
coisa que as separa. Deixar o navegador escolher daria "CRISTIANO RIBEIRO DE
JESU… (19) 9820…" — o mesmo defeito do "Ropelimi Zo", com outra roupa. O nome
inteiro continua no `title`.

**Grupo fica de fora:** o "número" dele é `grupo:<identificador>`, que não é
telefone de ninguém — escrevê-lo trocaria um nome repetido por um código que
não quer dizer nada. A sabotagem que tira esse corte pinta `grupo:aaa111` na
linha, e a prova a pega.

**NÃO se confere se os números são diferentes, e é decisão.** Seria a pergunta
mais exata, e é código morto: `contatos.numero` é único e a lista é de **um**
telefone do escritório por vez, então duas linhas são dois contatos, e dois
contatos são dois números. A conferência daria um caminho que nenhuma prova
consegue exercitar. **Durante a busca, desde 04/11, a lista mostra vários
telefones**, e o mesmo cliente pode aparecer duas vezes pelo mesmo número: o
selo do telefone entra na chave do que se vê — ver "A busca procura em todos
os telefones".

**O cabeçalho da conversa já dizia o número** — foi consertado numa rodada
anterior, e por isso esta mudança é só na lista. **Um limite conhecido, deixado
de propósito:** naquele cabeçalho o número divide a linha com "digitando…" e
com "Fulana também está nesta conversa", e some enquanto uma delas aparece.
Mostrar os dois juntos é uma mudança de leiaute com medição própria, e não
entrou aqui. ~~(… e com "Fulana também está nesta conversa")~~ **Feito em
07/10, a pedido do Rodrigo com foto:** o aviso desceu para a linha das
etiquetas (`data-linha-das-etiquetas`, `data-tambem-esta`), e não cede espaço
para elas — duas pessoas respondendo o mesmo cliente é o que ele existe para
evitar. Na linha do número ele escondia também os três selos (responsável,
etapa, lembrete). O "digitando…" continua ali: dura segundos. Prova:
`presenca`, que mede o que se VÊ — a linha do número visível, e o aviso
abaixo dela; com o código antigo, três conferências reprovam.

**O que NÃO foi feito, por decisão do Rodrigo:** as quatro conversas deste
cliente (os dois números, cada um com conversa no SAC e no SDC CCR) ficaram
como estão. Nada foi apagado nem movido.

Prova: `duas-linhas-com-o-mesmo-nome`, 19 conferências, 5 sabotagens e 5 pegas.

## A espera começa na primeira mensagem sem resposta

Pedido do Rodrigo em 25/09: *"as atendentes do SAC me dizem que a organização
não fica muito clara"*. Elas trabalham de baixo para cima numa lista ordenada
pela **última mensagem** — e é isso que erra. O exemplo dele, com hoje em 25/09:

| | escreveu em | última mensagem | **esperando desde** |
|---|---|---|---|
| Cliente A | 21/09 e 24/09 | 24/09 | **21/09 — 4 dias** |
| Cliente B | 21/09 | 21/09 | **21/09 — 4 dias** |
| Cliente C | 24/09 | 24/09 | **24/09 — 1 dia** |

Pela última mensagem, A e C são a mesma coisa. A equipe zera o dia achando que
atendeu todo mundo, e A continua lá — **parecendo tão novo quanto quem acabou
de chegar**.

**E "Mais antigas primeiro" não resolvia**, apesar de a própria tela prometer
que sim: a frase dela dizia *"quem está esperando há mais tempo aparece no
alto"*, e havia um comentário no código afirmando que as duas coisas eram a
mesma. **Não são** — é exatamente aí que a lista enganava a equipe. As duas
frases foram corrigidas nesta rodada.

### `conversas.esperando_desde`, mantida pelo banco

A **primeira** mensagem do cliente depois da nossa última resposta. Escrever de
novo não reinicia a conta de ninguém. SQL:
`sql/automaticos/004-a-espera-comeca-na-primeira.sql`, no repo da ponte.

**Dois casos conferidos no código antes de escrever o gatilho:**

- **nota interna não é resposta** — ela mora em `notas`, não em `mensagens`, e
  o gatilho nunca a vê. O cliente também não;
- **resposta que falhou não é resposta** — a ponte só grava em `mensagens`
  depois que o WhatsApp aceita. Bolha vermelha vive em `fila_envio`.

**Gatilho NOVO e separado**, e não uma mexida no que já mantém a prévia e a
ordem: aquele foi criado à mão no começo do projeto e não está nos arquivos de
SQL — mexer no que não se tem à mão, para ganhar uma coluna, arriscaria a lista
inteira. E o corpo dele vive dentro de um `exception when others`, como o do
script 001: gatilho que estoura derruba o INSERT da mensagem, e **perder a
mensagem do cliente é o pior desfecho deste sistema**.

**`zorvin_recontar_espera()`** é a conta feita do zero. Enche a coluna agora e
conserta depois de uma importação de histórico, onde a ordem de chegada das
mensagens não é a cronológica e o gatilho incremental não tem como acertar.

### No painel

Uma **ordem nova** no menu que já existia, o rótulo **`esperando há N dias`** na
linha (âmbar, vermelho a partir de três), e nada mais — nenhuma tela nova para
a equipe aprender, nenhuma pílula a mais numa fita que já está cheia.

**Dias corridos**, decidido pelo Rodrigo: o cliente não sabe se o escritório
abre no sábado. E **por dia de calendário**, não por 24 horas cheias: quem
escreveu ontem às 23h espera "1 dia". As duas contas divergem justamente na
mensagem da noite, que é a que mais aparece de manhã.

**O rótulo só a partir de um dia.** Numa lista de SAC quase toda conversa tem
mensagem de hoje, e "esperando há 0 dias" em todas as linhas é ruído que se
aprende a não ler — aí o "há 5 dias" passa batido junto.

**A ordem vai para o BANCO**, e a tela só emenda as duas consultas (as fixadas e
a página) com o mesmo critério. Ordenar a lista já carregada daria *"quem mais
espera entre as 200 que vieram"*, e o cliente esquecido — o motivo de tudo isto
— mora fora das 200.

**`temEspera` tem três estados**, como `temVantoro.js`: `null` esconde, e só
`true` oferece a ordem. Sem a coluna, a consulta não devolve "sem ordem" —
devolve **lista de conversas nenhuma**. A resposta sai das linhas que já vieram
(a lista pede `*`, e o PostgREST escreve a chave mesmo com valor nulo), sem uma
consulta própria a cada abertura.

### Quatro coisas que só apareceram medindo, e as quatro eram minhas

**A abertura do painel ficou DUAS VEZES mais lenta, para todo mundo.** Pus
`temEspera` cru nas dependências de `carregarConversas` e escrevi no comentário
que custaria *"uma ida a mais, só para quem escolheu essa ordem"*. Não era: ele
sai de `null` para `true`/`false` em **toda** partida, e isso muda a identidade
da função — então a lista era recarregada **sempre**, inclusive para quem nunca
vai usar a fila. Medido pela prova `partida`: **11 consultas em duas rodadas e
1.461 ms** de espera, com a ida mais lenta em 745. Depois do conserto: **6
consultas, uma rodada, 735 ms**.

O que entra nas dependências é o booleano **`ordenarPelaEspera`**
(`ordem === "esperando" && temEspera === true`). No caminho comum ele vale
`false` antes e depois da resposta — nada muda, e não há segunda ida. A regra
que fica: **o que vai na lista de dependências é a PERGUNTA que a função faz, e
não o estado de onde ela sai.** Um estado com três valores atravessa dois deles
em toda abertura; a pergunta feita sobre ele, não.

**A prova não media a ordem do banco.** Ela rodava num telefone pequeno, onde
tudo cabe na primeira página — e ali a emenda que a tela faz já deixa a lista
certa. Trocar a ordem do banco pela de sempre **passava**. Hoje há uma cena no
telefone de 1.200 conversas, com um cliente cuja última mensagem é de 120 dias
atrás e que espera há 500: ele só chega à tela se quem ordenou foi o banco.

**`nullsFirst: false` é explícito, e o comentário dizia o contrário.** Subindo,
o Postgres já manda o nulo para o fim sozinho — escrevi que ele os punha na
frente, e foi a sabotagem que me corrigiu: ela tirava a opção e a prova
passava, porque não havia o que mudar. Fica escrito porque a regra se lembra
errado com facilidade (descendo é ao contrário) e porque `true` ali enche a
primeira página com quem não está esperando nada.

**A bancada monta conversa em nove lugares**, e o painel decide se a coluna
existe olhando UMA linha — no banco de verdade as linhas são todas iguais,
então uma basta. Bastava a primeira do telefone não ter a chave para o recurso
parecer não existir. Hoje há uma passada que normaliza todas; a prova pegou o
sintoma: o rótulo aparecia nas linhas e a ordem nova não era oferecida, duas
respostas contrárias sobre a mesma coluna na mesma tela.

### E a espera não começa no rabicho da conversa já atendida (28/09)

Relato do Rodrigo, com foto: a conversa da ANDREIA dizia **"esperando há 6
dias"**. Respondemos 22/09 **13:36**; ela escreveu "Tomara a Deus" às **13:37**
e só voltou a escrever hoje. Pela regra acima, a espera começa naquele 13:37 —
**um minuto** depois de a atendente ter respondido.

Isso é o **rabicho** de uma conversa atendida, e não uma espera.

**A regra nova:** a espera começa na primeira mensagem que chega **mais de 30
minutos** depois da nossa última ação, com um **encosto** — se nenhuma chegar
depois disso, vale a regra de antes, para que ninguém saia da fila em
silêncio. A conta inteira é do BANCO
(`sql/automaticos/006-a-espera-nao-comeca-no-rabicho.sql`, no repo da ponte);
**a tela não faz conta nenhuma disto**, pela mesma razão de sempre: duas
contas divergiriam, e divergir aqui é a lista dizer um número e o banco outro
sobre a mesma conversa.

**Os 30 minutos foram medidos**, e contra as 48 horas que o próprio Rodrigo
sugeriu: sobre as 832 conversas da fila, a janela de 48 h apagava **9,8 dias**
de espera em média contra 4,6 da de 30 min, e pulava pedidos de verdade
("Porfavor avisa ao financeiro que minha c…"). Quantas conversas mudam quase
não depende da janela; quanto tempo é apagado, sim.

**Aqui só mudaram duas frases**, e as duas porque passariam a mentir: o
comentário de `diasEsperando` e a explicação da ordem no menu, que dizia
"conta desde a primeira mensagem sem resposta" sem a metade nova.

### E a fila se embaralhava a cada conversa aberta (30/09)

Relato do Rodrigo, com duas fotos: *"com o filtro 'Esperando' ativado, após
eu clicar em qualquer conversa, a lista de conversas fica se atualizando e
mudando sozinha"*. Na primeira foto a fila abria em "esperando há 48 dias";
um clique depois, no alto estava "esperando há 7 dias".

**A ordem estava escrita em QUATRO lugares, e só um sabia da espera.** O
banco e `carregarConversas` ordenavam pela espera; o **tempo real**, a
conversa emendada pela busca e a emenda das conversas de fora das páginas
reordenavam por conta própria pela última mensagem. Abrir a conversa zera as
não lidas, o Supabase avisa a mudança, e o tempo real virava a lista para
"Recentes". A releitura seguinte (a pesca de 20s, a volta do canal, trocar de
filtro) a desvirava — daí o "fica mudando sozinha". Quando a ordem nova
entrou, em 25/09, só a primeira das quatro cópias foi ensinada.

Hoje é **uma régua só**, `compararConversas(ordem, pelaEspera)`, usada nos
quatro lugares; o tempo real a lê por espelho (`ordenarPelaEsperaRef`),
porque o tratador é registrado uma vez.

**E o tempo real passou a trazer a espera**, pela presença da chave e não
por `??`: quando a equipe responde, o banco grava `esperando_desde` NULO, e a
conversa tem de sair da fila na hora. Sem isso a linha continuava dizendo
"esperando há 48 dias" até a próxima releitura.

**O desempate é o do banco**: quem não espera vai para o fim, e entre esses a
mais recente primeiro. Antes era `Infinity - Infinity`, que dá `NaN` — o
navegador decidia a ordem de quem não espera, e ela podia mudar a cada
reordenação.

Prova: `a-fila-nao-se-embaralha`, 15 conferências. Com o painel de antes ela
reproduz o relato (a fila `48,30,20,7` vira `30,7,20,48` depois do clique).
**5 sabotagens e 5 pegas** — e uma vazou primeiro: a de "Antigas" esquecer o
sentido passava, porque a prova só conferia que a lista não MEXIA, e uma
lista na ordem errada também fica parada. Entrou a conferência da ordem em
si. **"Não mudou" não é "está certo".**

### Uma correção do que ficou escrito errado em 24/09

A entrada "E os outros dezoito lugares" dizia: *"medido, o clique no ⋮ da lista
abre a conversa em vez do menu"*. **Está errado, e a frase foi tirada.** O menu
funciona. O que havia era um erro na minha prova: `getByRole("button", { name:
"Opções da conversa" })` casa com **dois** elementos — o ⋮ e a própria linha da
conversa, que também é um botão e cujo nome acessível engole o texto de tudo o
que está dentro dela. Medido: 19 botões pelo `aria-label`, **38** pela busca por
papel. O `.first()` pegava a linha.

**A lição que fica para as próximas provas:** dentro da lista de conversas,
endereçar por `aria-label` ou por um `data-`, e não por papel mais nome.

**Ainda em aberto, e já decidido com o Rodrigo:** o botão **"Já tratei"**, que
tira uma conversa da fila sem mandar mensagem, com uma checklist obrigatória do
que foi tratado (BLINDAGEM, ACORDOS, VENDA LN…) e a lista de assuntos editável
na tela de administração. Vai numa PR própria. Sem ele, a fila acumula os
"obrigada!" — conversa que termina em agradecimento não recebe resposta e não
sai da espera sozinha.

Prova: `a-espera-comeca-na-primeira`, 27 conferências, 6 sabotagens e 6 pegas.

## "Já tratei" — a fila precisa de uma saída que não seja mandar mensagem

A fila do script 004 nasceu com **813 conversas**, e perguntar ao banco o que
elas são **desmentiu a minha suposição**:

| | quantas |
|---|---|
| nós respondemos e o cliente escreveu de volta | **601** |
| nunca respondemos nada | 214 |

E o que o cliente escreveu por último, nas 601: **`[anexo]` em 99** — o maior
grupo —, "ok" em 42, "boa tarde" em 22, "bom dia" em 12, "obrigada" em 9.

Eu imaginei a fila entupida de agradecimentos. Não está: o maior grupo é
**documento de cliente sem confirmação de recebimento**, e "bom dia" é conversa
que começou e ninguém atendeu. Somando as vinte mais frequentes, ~140 são
espera de verdade contra ~94 despedidas. **A fila estava certa** — e por isso o
vermelho dos três dias NÃO foi suavizado. O que faltava era uma saída para as
94.

### O que a tela ganha

Um botão na conversa aberta, que abre uma **checklist obrigatória** do que foi
tratado, tira a conversa da fila e deixa registro. Nada de novo na lista.

**A marcação é obrigatória e o botão nasce desligado.** Sem isso, "Já tratei"
vira um botão de "sumir com esta conversa" — e some junto a resposta para *"o
que a equipe fez em setembro"*, que é o motivo de existir um registro em vez de
só apagar a espera. O atrito também é proposital: duas decisões (abrir e
marcar) erram junto muito menos do que uma.

**Desfazer devolve a espera ORIGINAL**, e essa é a conferência mais importante
da prova. Escrever `esperando_desde = agora` no painel devolveria a conversa à
fila com **zero dia** — ela desceria para o fim com cara de cliente novo,
depois de ter esperado uma semana, e quem olha a lista não veria nada de
errado. Quem sabe a data certa é o banco (`zorvin_recontar_espera`), porque é
ele que tem as mensagens.

**A ordem das duas gravações é a decisão.** Primeiro o registro, depois a saída
da fila. Ao contrário, um registro que falhasse depois da saída deixaria a
conversa sumida **sem ninguém saber por quê**; nesta ordem, a falha é uma
conversa que continua na fila com um registro a mais — chata, e visível. Entre
um erro que se vê e um que não, escolhe-se o que se vê. Não há transação: o
PostgREST não oferece uma, e meia transação com desfazer-na-mão daria um
terceiro caminho de falha.

**Dois estados do banco, e são perguntas separadas:** `temTratada` (a coluna
existe?) e `temAssuntos` (a tabela respondeu?). O script 005 cria a tabela fora
do bloco guardado e a coluna dentro dele, então "meio aplicado" é um estado
real. `temAssuntos` segue a régua de `temVantoro.js`: `true` quer dizer "tem,
**ou não consegui saber**" — esconder por falha de rede tiraria a saída da fila
no dia em que a rede tossisse.

**O controle tem dois endereços, uma definição só** (`acaoJaTratei`): escrito
no cabeçalho no computador, item do menu ⋮ no celular — abaixo de 768px o
cabeçalho não comporta mais um botão, e os 40px de alvo de dedo não deixam
encolher os que já estão lá. Duas cópias divergiriam no primeiro conserto, e
divergir aqui é tirar da fila num aparelho e não no outro.

### Duas mentiras da bancada que a prova pegou

Nenhuma das duas era defeito do painel, e as duas teriam me feito consertar o
lugar errado:

- **`is(coluna, null)` não achava nada.** No Postgres a coluna existe em toda
  linha e quem grava sem mencioná-la deixa `null` ali; na bancada a chave
  simplesmente não existia, e `undefined === null` é falso. O "desfazer"
  carimbava zero registros.
- **A tabela que o script ainda não criou respondia LISTA VAZIA**, e não "não
  existe". São coisas diferentes, e sem a distinção o painel esconderia o botão
  pelo motivo errado — sumindo com a saída da fila no dia em que alguém
  apagasse o último assunto.

### Os assuntos

`AssuntosDoJaTratei.jsx`, na aba Estrutura da administração. **Não se apaga
assunto, desativa-se**: os registros guardam o `id`, e apagar deixaria o
relatório de setembro com linhas sem nome. Por isso o banco também não oferece
DELETE ali.

**Renomear conserta o passado inteiro** — bom para erro de digitação, ruim para
trocar de assunto, porque setembro passaria a dizer outra coisa. A dica na tela
diz isso, e é a diferença entre usar o lápis e usar "Parar de usar" + novo.

### E uma sabotagem minha que era um no-op

A primeira versão da sabotagem do desfazer escrevia `esperando_desde = agora`
no painel — e **a prova passou**. Ela estava certa: a recontagem roda logo
depois e sobrescreve com o valor correto, então aquela linha não decide nada.
Eu tinha sabotado um caminho que não existe.

O defeito de verdade é **não chamar a recontagem**, e ele tem duas faces, as
duas provadas agora: sem ela a conversa **não volta** (`esperando_desde` fica
nulo e o cliente some da fila para sempre), e com "agora" no lugar dela ela
volta com **zero dia**, descendo para o fim da lista com cara de cliente novo.

Fica a régua: **sabotagem que o resto do sistema conserta sozinho não prova
nada.** É a segunda vez nesta série — a outra foi o `nullsFirst: false`, que
o Postgres já faz sozinho.

Prova: `o-ja-tratei`, 44 conferências, 8 sabotagens e 8 pegas. A conversa da
despedida é **plantada pela prova** (cliente escreve → respondemos → ele
agradece) e não emprestada da bancada: a recontagem calcula a espera a partir
das mensagens, e sem essa forma a cena do desfazer não teria o que medir.

### O "OUTROS", e por que ele pede o que foi tratado (30/09)

Pedido do Rodrigo: *"preciso que seja incluída a opção OUTROS"*. Os oito
assuntos cobrem o dia a dia; o que sobrava não tinha onde ir, e a equipe
marcava o mais parecido — o relatório mentindo em silêncio.

**"OUTROS" sozinho não diz nada.** Um relatório com "OUTROS: 40" é a mesma
pergunta de antes com um número em cima. Então ele vem com um campo de texto
**obrigatório**: marcado, a janela pergunta *"O que foi tratado em OUTROS?"* e
o botão só liga com texto (espaço em branco não conta).

**Quem pede o texto é a MARCA do banco** (`zorvin_assuntos.pede_descricao`,
script 009 da ponte), e não o nome "OUTROS" escrito aqui. Quem compra o
programa pode chamar de "Diversos", ou querer descrição em "RECLAMAÇÃO"; a
chave *Pedir descrição* fica na administração, ao lado de *Parar de usar*.

**O texto vai só na linha do assunto que o pede** (`observacao`). Marcando
ACORDOS e OUTROS, a linha de ACORDOS fica sem texto — repetir ali faria o
relatório dizer a mesma coisa sobre dois assuntos. **E a chave nem vai quando
não há texto**: num banco sem a coluna, mandá-la derrubaria o registro inteiro.

**O campo só aparece com o assunto marcado.** Sempre à vista, ele viraria
"opcional" na cabeça de quem usa, e o obrigatório do OUTROS passaria a ser
ignorado junto. **Teto de 500**, o mesmo do banco, com contador.

**A leitura dos assuntos passou a pedir `*`.** Pedir `pede_descricao` por nome
num banco sem o script daria 42703 e derrubaria a lista — e com ela o botão
"Já tratei".

**E a bancada mentia a favor do defeito.** Ela devolvia a linha inteira
qualquer que fosse a coluna pedida — um painel que pedisse `id, nome, ordem,
ativo` receberia `pede_descricao` aqui e nunca no banco de verdade, e a prova
passaria com o OUTROS mudo em produção. Hoje `zorvin_assuntos` está em
`COM_PROJECAO`: a bancada devolve só o que foi pedido, e coluna que não existe
é 42703, como no Postgres. **A sabotagem que volta à lista de colunas é pega
por dez conferências.**

Prova: `o-outros-do-ja-tratei`, 40 conferências, **8 sabotagens e 8 pegas**.
Os cliques e `fill` dela são guardados — a primeira sabotagem "pegou"
estourando, e prova que estoura não diz QUAL conferência viu o defeito.

~~**Ainda em aberto:** onde LER isso.~~ **O relatório foi feito** — ver logo
abaixo. ~~**Continua em aberto:** o histórico de cada contato.~~ **Feito** —
ver "O "Já tratei" no histórico de cada cliente", mais abaixo.

### O relatório do "Já tratei" (30/09)

Pedido do Rodrigo: *"preciso de algum lugar para metrificar essas
informações, do que foi tratado, por quem"*. O "Já tratei" gravava desde 25/09
e não havia onde ler.

**Não é uma tela nova: é uma seção do Painel de números**, embaixo da MESMA
barra de filtros (período, atendente, telefone, departamento) — a régua
daquela tela é *"uma barra só, acima de tudo o que ela recorta"*, e um
segundo painel com filtros próprios faria dois números vizinhos falarem de
períodos diferentes sem avisar. Fica **fora** do bloco do Painel de sempre:
cada um tem a sua função no banco, e a falta de uma não esconde a outra.

**A conta é do banco** (`zorvin_relatorio_tratados`, script 010 da ponte),
pela régua da tela inteira: a API corta em 1000 linhas sem avisar, e um mês de
"Já tratei" passa disso.

**Um "Já tratei" é um CLIQUE, e não uma linha.** Marcar ACORDOS e OUTROS grava
duas linhas com a mesma conversa, a mesma pessoa e o mesmo instante; contar
linhas diria que a equipe tratou o dobro. O banco agrupa, e são três números
diferentes: *conversas tratadas* (clientes únicos), *vezes "Já tratei"*
(cliques) e o *por assunto* (linhas) — e a tela explica quando o último soma
mais que o do meio. **O desfeito não soma**, e aparece à parte e marcado na
lista: muitos desfeitos são, eles mesmos, a notícia.

**Quem não administra vê o próprio**, com o recorte feito NO BANCO
(`auth.uid()`); o "por pessoa" mostra todo mundo, como o "por atendente" do
Painel. E a função é `security invoker`: só enxerga as conversas que quem
chama já enxerga — um relatório não pode ser a porta dos fundos para os
clientes de um telefone que a pessoa não atende.

**Sem a função:** quem administra lê qual script falta; quem atende não vê
nada (um aviso sobre SQL não pede nada de quem atende). **Com a função
falhando**, a frase aparece com o código — falha não é ausência.

**Os dias sem nada entram como zero no gráfico**, completados na tela: o banco
devolve só os dias com "Já tratei", e sem completar um mês com um dia só vira
uma barra solta. Completar não é contar — o número de cada dia vem do banco.

**A planilha** leva os registros que vieram (até 1000, os mais recentes), com
`;` e BOM, que é o que o Excel em português abre direto e com acento.

**`nomeDoContato` foi para `contato.js`.** O relatório escreve nome de cliente,
e uma segunda regra de nome divergiria da primeira no primeiro conserto.

**E a bancada ganhou o `default now()` de `zorvin_tratamentos.quando`**, com o
MESMO instante para as linhas de um `insert` — que é o que o Postgres faz, e é
por esse instante que o relatório junta um clique. Sem isso a cena do caminho
inteiro (marcar na conversa e ver no relatório) não tinha o que medir.

**A prova `painel` reprovou, e ela estava meio certa.** A cena "banco sem a
função" exige *nenhum cartão de número* — e o relatório, que mora na mesma
tela, mostrava os dele. Esconder o relatório por causa de uma função que não é
a dele seria ausência no lugar de dado: os números vêm do script 010 e
continuam certos. A conferência passou a contar só os cartões **fora** do
relatório; a régua dela — *errado com cara de certo é pior do que vazio* —
continua valendo para os números que dependem daquela função.

Prova: `o-relatorio-do-ja-tratei`, 39 conferências, **8 sabotagens e 8 pegas**
(linhas contadas no lugar de cliques; os dias sem nada sumindo; a falha virando
ausência; o administrador sem o aviso do script; o filtro de telefone que não
recorta; o texto do OUTROS escondido; a planilha sem BOM; o desfeito sem
marca). A do caminho inteiro é a que importa: sem ela, a prova passaria com a
bancada inventando números que a tela nunca gravou.

### O "Já tratei" no histórico de cada cliente (01/10)

A outra metade do pedido de 30/09: *"e ter em cada contato também, talvez no
histórico"*. O relatório responde **o que a equipe fez**; esta seção responde
**o que já fizemos por esta pessoa** — a pergunta de quem abre a conversa de
um cliente que voltou.

**Mora no painel "Histórico de atendimento"**, que já existia e já era por
CONTATO: uma seção *Já tratei (N)* entre as alterações e a lista de
telefones. Cada registro diz quem marcou, os assuntos (na ordem da
administração), o texto do OUTROS, quando e por qual telefone.

**Por contato, e não por conversa.** O "Já tratei" do SAC sobre este cliente é
justamente o que o SDC precisa saber antes de responder — e é o que se perde
olhando só a conversa aberta.

**Direto do banco, sem a ponte e sem SQL.** A regra de leitura de
`zorvin_tratamentos` é aberta a quem entrou (script 005), então nada fica
recortado pelos telefones da pessoa. As conversas vêm da lista que o histórico
JÁ leu pela ponte — o escritório inteiro. Sem a ponte, ele lê o recorte que
alcança e **diz** que é parcial, como a lista de telefones já dizia.

**Um clique é um registro**, pela régua do relatório: as duas telas têm de
dizer o mesmo número.

**Três estados, e cada um diz o seu:**

| o banco | a seção |
|---|---|
| sem a tabela (005 não rodou) | não aparece — o recurso não existe |
| leitura falhou | a frase **com o código**, e nunca "ninguém marcou" |
| nenhum registro | "Ninguém marcou “Já tratei” com este cliente ainda" |

O segundo é a armadilha nº 2: "ninguém marcou" no lugar de "não consegui ler"
faria a pessoa responder o cliente como se fosse a primeira vez.

**O desfeito fica, marcado e com quem desfez.** "Marcaram e desfizeram" é
outra resposta que "ninguém marcou".

**E a seção acompanha o clique:** marcar ou desfazer com o histórico aberto
ao lado relê a seção. Sem isso ela continuaria dizendo o que era verdade antes
do clique, e quem acabou de marcar concluiria que não gravou.

**Um defeito da prova do relatório, achado por esta:** a semente chamava
`diasAtras(1)` duas vezes para "o mesmo instante" de um clique, e duas
chamadas podem cair em milissegundos diferentes — viram dois cliques. Ela
passava por sorte; a irmã desta rodada pegou na sabotagem, contando quatro
registros onde havia três. Hoje as duas provas têm UM `AGORA` para a semente
inteira.

Prova: `o-historico-do-ja-tratei`, 34 conferências, **8 sabotagens e 8 pegas**
(linhas no lugar de cliques; a falha virando ausência; o desfeito sumindo; o
texto do OUTROS escondido; só um telefone; a seção que não relê depois de
marcar; o aviso de parcial tirado; a tabela que falta virando "ninguém
marcou").

### O "Já tratei" em toda conversa (02/10)

Relato do Rodrigo, com foto: a conversa da BEATRIZ aberta e **nenhum "Já
tratei" no cabeçalho** — *"veja se não está acontecendo em outros contatos
também"*. Estava: em **toda conversa em que a equipe respondeu por último**.

**Não era defeito de leiaute, era desenho meu.** O botão nasceu para aparecer
só "quando há o que fazer" — conversa esperando (tratar) ou já tratada
(desfazer) —, e o comentário dizia que nas outras ele seria ruído. A suposição
errada era que o "Já tratei" serve só para tirar da fila. Ele é também **o
registro do que foi feito**, e é dele que saem o relatório e o histórico do
cliente: o que se tratou numa conversa respondida conta igual.

**Hoje ele aparece em toda conversa**, e são três casos:

| a conversa | o botão | marcar faz |
|---|---|---|
| esperando | "Já tratei" | registra e **tira da fila** (como antes) |
| respondida | "Já tratei" | **só registra** — a janela diz isso, e não promete fila |
| tirada da fila pelo "Já tratei" | "Voltar para a fila" | desfaz (como antes) |

**Na respondida, `tratada_em` NÃO é gravado.** Gravado, o botão viraria
"Voltar para a fila" numa conversa que nunca esteve nela. O que não tem nesse
caso é o desfazer: um registro errado ali só pesa no relatório e no histórico,
onde aparece com quem marcou.

**E a largura do cabeçalho tinha um furo que eu afirmei não existir.**
Escrevi aqui que `FILA_ESCRITA` e `FILA_EM_ICONES` já somavam o botão; a prova
`o-cabecalho-nao-corta-o-que-importa` reprovou (o nome com **205px** a 1366,
abaixo do piso de 230) e a medição mostrou que **não somavam**: 383 e 256 são
os seis botões SEM ele. O furo já existia em toda conversa da fila, calado,
porque a prova abre a primeira conversa da bancada e ela não esperava.

Hoje o botão soma à parte, medido na régua do navegador: escrito, "Já tratei"
custa 90 e "Voltar para a fila" 139; em ícone, 35 — mais o vão de 12. Com
isso, a 1366 com a ficha aberta a fila **recolhe no ⋮** (antes ficava em
ícones e espremia o nome), e a 1600 fica em ícones. **Medir de novo depois de
mudar o que a fila mostra** — é a lição do "Ropelimi Zo" outra vez.

**E a integração contínua pegou uma prova que supunha a largura antiga.**
`esconder-o-vantoro` abria a 1360 com a ficha aberta e procurava o botão da
ficha NA BARRA — que, com a conta certa, recolhe no ⋮ ali. O botão saía da
barra por falta de espaço, e não por falta de Vantoro: a conferência passou a
medir outra coisa. Ela roda a 1600 agora, com o motivo escrito no ajudante.
**E na rodada seguinte foi a `identidade`**, pelo mesmo motivo: a 1360 o
grupinho de "quem participou" tinha ido para o ⋮, e o clique nele estourou a
prova inteira depois de 30 segundos. Também roda a 1600. Rodei aqui as provas
do cabeçalho e do "Já tratei", e não estas duas — **ao mexer na conta de
largura, rode toda prova que procura um botão da barra**, e não só as que têm
"cabeçalho" no nome.

Prova: `o-ja-tratei-em-toda-conversa`, 25 conferências, com a conversa da foto
plantada (o cliente pergunta, nós respondemos por último) e o contraste da que
espera. **5 sabotagens e 5 pegas** (o botão só na que espera; a respondida
ganhando `tratada_em`; a janela prometendo a fila; o aviso dizendo que tirou da
fila; a largura sem a parcela do "Já tratei", pega por
`o-cabecalho-nao-corta-o-que-importa`).

### O "Já tratei" do Quazar (25/11)

Pedido do Rodrigo, para zerar o SAC: o Quazar finaliza o que acabou, *"com o
registro dizendo que foi ele"*. Quem finaliza é a **ponte**, com a faxina da
fila (script 064; ver "A faxina do Quazar (script 064, 25/11)" no CLAUDE.md
dela): ela grava o "Já tratei" **sem pessoa** (`quem` nulo), e o gatilho do 028
fecha o atendimento sem `finalizado_por`. **Medido no banco em 25/11: nenhum
"Já tratei" sem pessoa até ali** (o painel sempre grava quem clicou). Daqui
para a frente, sem pessoa é o Quazar.

| onde | antes | agora |
|---|---|---|
| o histórico do cliente | "alguém da equipe marcou “Já tratei”", com as iniciais "AE" | **"O Quazar finalizou"**, com o rosto dele (`data-registro-do-quazar`), e o porquê que a faxina escreve ("Finalizada pelo Quazar: o cliente só agradeceu.") |
| o relatório do "Já tratei", por pessoa | "(sem nome)" | **"Quazar"**, com o rosto (`data-quazar-no-relatorio`); a linha não é clicável: não há pessoa para recortar a tela |
| a planilha do "Já tratei" | o "Quem" vazio | "Quazar" |
| os protocolos, por pessoa | uma linha sem nome | **"Quazar e sem registro"**, com o porquê no `title`: entram ali também os 11 arquivados que o 057 fechou sem ninguém em 06/11 |
| a tabela da equipe | — | **o Quazar não entra**: ela compara pessoas, e o que ele fez não pode puxar a mediana de ninguém |

- **A bancada imita o banco**: no "por pessoa" do relatório, o clique sem
  pessoa vem com `id` nulo e "(sem nome)", como a função do banco devolve. Ela
  dizia `id: "null"` (o texto), e o painel não o reconheceria;
- **o registro de gente não muda**: "Rodrigo Sousa marcou “Já tratei”", com a
  foto ou as iniciais.

Prova: `o-ja-tratei-do-quazar`, 31 conferências em duas cenas: o histórico da
cliente (o registro do Quazar e o de gente, lado a lado), e o Painel de números
(o relatório, a planilha, os protocolos e a tabela da equipe).

**10 sabotagens e 10 pegas**, rodadas uma a uma (e a cópia de controle passou
inteira): o painel de antes inteiro (18 reprovações); o histórico sem o Quazar
(6); o relatório com o nome do banco; sem o rosto; clicável; a planilha sem
"Quazar"; os protocolos sem o nome; os protocolos sem o `title`; a tabela da
equipe com o Quazar (pega pelo "(sem nome)"); e a bancada com `id: "null"` (7).

## O aviso do nono dígito não previa nada — e mandou mexer na ficha de um cliente

Relato do Rodrigo em 28/09 (com o número trocado por um de exemplo em 28/10):
ele acrescentou `(71) 99001-2345` na ficha de um
cliente que já tinha `(71) 9001-2345`, o número novo apareceu na lista com o
selo "WhatsApp", **e não havia como conversar por ele**. Pediu para eu procurar
o defeito.

**Não havia defeito nenhum no botão.** `chaveDoNumero` junta as duas formas de
propósito — é o que impede o mesmo cliente de virar duas conversas —, então o
painel concluiu, corretamente, *"isto é a conversa em que você já está"*.

### O que caiu foi a PREMISSA do aviso, e a medição a derrubou

Eu cheguei a dizer que a conversa vazia era prova de que as duas formas não são
intercambiáveis. **Era palpite, e o banco desmentiu** — nas 1.802 conversas do
escritório:

| forma | conversas | respondemos | vazias |
|---|---|---|---|
| antiga (8 dígitos) | 805 | **73,8%** | 12,0% |
| com o nono dígito | 997 | **72,7%** | 16,6% |

A forma antiga recebe resposta nossa um pouco **mais** do que a nova, e fica
vazia um pouco **menos**. A Uazapi resolve sozinha. O aviso mandava desconfiar
de uma coisa que, nos números do próprio escritório, não é um problema.

**E ele aparecia em 805 conversas — 44% da lista inteira.** É a armadilha do
alarme que não pede ação no pior tamanho possível: quase metade das conversas
com uma tarja âmbar que se aprende a não ler, e aí a do **DDD inválido** — que
prevê de verdade — passa batida junto.

**O dano não é hipotético:** foi essa tarja que mandou o Rodrigo conferir a
ficha, e é por isso que hoje há um número duplicado no cadastro de um cliente.

**Os outros avisos ficam.** "DDD que não existe" e "isto é um fixo" dizem
coisas verificáveis sobre o número em si. Este dizia uma coisa verificável
("está na forma antiga") e a emendava com uma **insinuação sobre entrega** — e
foi a insinuação que foi medida e caiu.

**O aviso já tinha sido corrigido uma vez**, de "o WhatsApp só conhece X"
(forte e falsa) para a redação cautelosa. Não bastou: o texto estava honesto e
a premissa continuava errada. **Frase cuidadosa sobre um fato que não existe
continua sendo ruído.**

### E a quarta roupa da mesma forma

A tela **não disse nada**. O número entrou na lista e o botão não apareceu, sem
uma palavra. É a forma que este projeto já encontrou três vezes: ausência no
lugar de falha (04/09), sucesso no lugar de falha (24/09), falha sem causa
(25/09) — e agora **silêncio no lugar de uma explicação**. O efeito é sempre o
mesmo: alguém procura defeito onde não há.

Hoje a ficha recusa **antes de gravar** e diz por quê: *"é a MESMA linha de
(71) 9001-2345 — no WhatsApp o nono dígito não muda a conta"*. Acrescentar uma
segunda escrita do mesmo número não conserta nada e deixa a lista com duas
linhas que parecem dois telefones.

**As conferências das provas foram INVERTIDAS, e não apagadas** — escritas ao
contrário, elas são o que impede o aviso de voltar por engano numa limpeza
futura. Um `null` sem prova nenhuma seria só a ausência de teste. A sabotagem
que devolve o aviso é pega por quatro delas.

**E a cena do celular trocou de conversa**, não de medida: ela mede o TAMANHO
da tarja num aparelho de 360px, e para isso precisa de uma conversa que ainda
tenha uma — agora é a do telefone fixo. Trocar a medida por "não há tarja"
perderia a única conferência que existe sobre a tarja não comer um quinto da
tela.

Provas: `numeros` (65), `numero-que-nao-recebe` (15), `ficha` (14).

## O cliente que voltou por um número novo — achado pelo CPF (29/09)

Relato do Rodrigo, com duas fotos: o CRISTIANO RIBEIRO DE JESUS tem cadastro
no Vantoro com `(71) 8425-3304`, formatou o celular e voltou a escrever por
`(19) 98209-4819`. A ficha procura pelo **número da conversa**, disse —
corretamente — que *"este número ainda não tem cadastro"*, e ofereceu criar
um. **Criar seria o duplicado:** o histórico do cliente partido em dois, e a
ordem de serviço dele numa ficha que não é a dele.

**O CPF é o que não muda quando o telefone muda.** Sem cadastro pelo número, a
ficha procura pelo CPF — a mesma pergunta que já existia para avisar do CPF
repetido (`/vantoro/cpf-existe`) — e, achando, **pergunta** se o número novo
entra no cadastro achado. Nenhuma rota nova na ponte: o número entra pela
mesma rota do "+ Acrescentar" da ficha aberta.

**O CPF passou a vir PRIMEIRO**, antes do nome. Com ele embaixo, o gesto
natural era preencher de cima para baixo e apertar Criar. E é o **mesmo**
campo que o pré-cadastro usa — dois campos de CPF na mesma tela fariam a
pessoa perguntar em qual digitar.

**Quatro respostas, e cada uma diz o que fazer:**

| a procura | a ficha diz | e oferece |
|---|---|---|
| procurando | "Procurando este CPF no Vantoro…" | — |
| achou | de quem é, o telefone de antes, as ações | **acrescentar este número** · só abrir |
| não achou | "Nenhum cadastro com este CPF" | o pré-cadastro |
| **falhou** | "isto **não** quer dizer que a pessoa não seja cliente" | tentar de novo |

**A última é a que evita o duplicado no dia em que a ponte tossir.** Na ficha
aberta, a falha da mesma pergunta continua calada (lá o silêncio quer dizer
"o CPF é livre", e o Vantoro recusa o duplicado de qualquer jeito); aqui ela
é dita, porque o CPF foi digitado para PROCURAR alguém.

**Achou, o pré-cadastro sai de cena.** Criar ali seria o duplicado, e o
Vantoro recusaria o CPF depois de a pessoa escolher o papel. Trocando o CPF,
ele volta.

**A ordem dos passos é a decisão:** a ficha **inteira** primeiro, o número
depois, o vínculo da conversa por último. Se a ficha não vier, **nada muda** —
e a frase diz isso com todas as letras, porque "o Vantoro não respondeu"
sozinho deixa a dúvida que faz clicar de novo. Ao contrário, uma conversa
ligada a um cadastro que não tem o número dela voltaria a dizer "não tem
cadastro" na abertura seguinte: a ficha procura pelo número, e o vínculo
sozinho não basta para ela achar.

**O número entra como mais um, e não como o WhatsApp principal.** Trocar o
principal já tem botão próprio ("usar este como WhatsApp"); fazê-lo calado
aqui mudaria por onde saem os avisos de audiência do cliente sem ninguém ter
escolhido isso.

**O número que já está lá com outra escrita não é mandado de novo** — com e
sem o nono dígito são a mesma conta no WhatsApp (ver "O aviso do nono
dígito", acima). A conversa é ligada assim mesmo, e a frase diz que ele já
estava.

**O "não é ele" também tem saída**, e ela não é criar outro cadastro: pode ser
a mãe falando pelo celular do filho com o CPF dele na mão. *"Só abrir o
cadastro, sem acrescentar este número"* é o caminho que já existia na ficha
aberta.

**Sobra consertada junto:** `escolher` não trazia a lista de telefones do
cadastro escolhido — só `buscar` a preenchia. Escolher pela lista de
candidatos ou pelo CPF de outro desenhava a ficha nova com os telefones da
anterior, ou nenhum.

**E um tropeço meu de processo, que fica escrito:** esta rodada foi feita
numa segunda cópia da pasta (`git worktree`), com `node_modules` ligado por
atalho à cópia principal. O `.gitignore` diz `node_modules/`, com a barra —
e a barra só casa com **pasta**. O atalho é um arquivo, passou, e entrou no
primeiro commit. Tirado antes da PR; ao repetir o truque, confira o
`git status` antes do `git add -A`.

Prova: `o-numero-novo-acha-o-cadastro-pelo-cpf`, 32 conferências, **6
sabotagens e 6 pegas** (o Criar que continua; a falha que vira "não achou";
o número mandado sem conferir o nono dígito; o número antigo no lugar do
desta conversa; a conversa que não é ligada; o número mandado antes da ficha
inteira).

## A ficha abre pelo vínculo, quando o telefone não está nela (22/12)

Relato do Rodrigo, com a foto: a conversa estava ligada à ficha do Vantoro
(`contatos.vantoro_cliente_id`; as etiquetas e a faixa das tarefas da OS
vinham dela), e a coluna dizia "Este número ainda não tem cadastro". A coluna
procura pelo telefone (`/vantoro/cliente?telefone=`), e o telefone da
conversa não estava na ficha.

- **Com o vínculo e sem o cadastro dele na busca pelo telefone**, a ficha lê
  o cadastro pelo id (`/vantoro/cliente/:id`, por `lerFichaInteira`, a mesma
  pergunta da faixa do repasse) e o abre;
- **falhando, vale o de antes** ("não tem cadastro", com a procura);
- **sem vínculo, nada muda.**

A bancada aprendeu `__AJUSTAR_CONTATOS` (muda um contato que ela já tem: a
semente só acrescenta). Prova: `a-ficha-pelo-vinculo`, 9 conferências; o
painel de antes reprova 2.

## O número da conversa fora do cadastro (23/12)

Pergunta do Rodrigo: *"Se não tiver o telefone salvo no cadastro, é bom de
alguma forma o usuário ser avisado, ou o próprio Quazar … já atualizar no
cadastro automaticamente."* E: *"Pode fazer as duas partes"*.

- **A ficha avisa** (`data-numero-fora-do-cadastro`), logo abaixo de "WhatsApp
  desta conversa": *"Este número não está no cadastro de NOME."*, quando a
  conversa abriu o cadastro (pelo telefone ou pelo vínculo) e o número dela não
  está na lista de telefones (a comparação por `chaveDoNumero`: com e sem o nono
  dígito são o mesmo). Grupo nunca;
- **"Acrescentar este número"** (`data-acrescentar-numero-da-conversa`) manda o
  número pela mesma rota do "+ Acrescentar" (`mexerNosTelefones`), como mais um
  telefone: o WhatsApp principal não muda. A lista volta da ponte, e o aviso
  some;
- **não acrescenta sozinho**: quem escreve pode ser um parente. Quem acrescenta
  sozinho é o Quazar, e só quando o cliente diz que é o número novo dele (ver
  "O cliente que diz "este é o meu número novo" (23/12)" no CLAUDE.md da ponte).

Prova: `a-ficha-pelo-vinculo`, as duas cenas novas (o aviso, o botão que
acrescenta e o aviso que some; e o número já na ficha, sem aviso).

## A ficha procura o cliente como o Vantoro procura (24/11)

Pedido do Rodrigo, com a foto do campo de CPF da ficha sem cadastro:
*"Preciso que na Ficha do Vantoro, tenha a opção de pesquisa igual do Vantoro,
onde podemos localizar o cliente pelo nome, CPF, e-mail, etc."* O campo só
achava pelo CPF, e quem atende nem sempre tem o CPF à mão.

| na ficha sem cadastro | o quê |
|---|---|
| no alto | **"Já é cliente? Procure no Vantoro"** (`data-busca-sem-cadastro`): nome, CPF, e-mail, telefone ou processo |
| cada achado (`data-achado-na-busca`) | o nome, o CPF, os telefones e o e-mail, com **Acrescentar (número desta conversa)** e **Só abrir** |
| embaixo | o pré-cadastro, como antes, agora com o **CPF depois do nome** (`data-cpf-sem-cadastro`) |

- **É a busca do próprio Vantoro** (`/vantoro/buscar`, a mesma da "Nova
  conversa"): os números comparados só pelos dígitos, até 20 cadastros, e os
  processos sem cliente ditos à parte. Nenhuma rota nova na ponte, nenhuma
  mudança no Vantoro;
- **a pergunta só sai quando a pessoa para de digitar** (400ms), com 3 letras
  ou números no mínimo, e **a resposta de um termo antigo é abandonada**:
  "joão" chegando depois de "joão pedro" não vira a lista do termo novo. Entre
  a tecla e a resposta, a ficha diz "Procurando no Vantoro…", e não mostra a
  lista de antes;
- **Acrescentar** é o caminho do CPF de 29/09 (`acrescentarEsteNumeroAoCadastro`):
  a ficha inteira primeiro, o número depois (como mais um telefone, e não o
  WhatsApp principal), o vínculo da conversa por último. **Só abrir** abre para
  ver, sem acrescentar nem ligar (`abrirCadastroDeOutro`);
- **"não consegui procurar" não tem a cara de "não achei"** (`data-busca-no-vantoro="falhou"`):
  a frase diz que isso não quer dizer que a pessoa não seja cliente, e oferece
  "Tentar de novo";
- **o CPF que ninguém tem vai para o pré-cadastro**, só se o CPF de lá estiver
  vazio, e a frase diz isso. Um nome procurado não vai para lugar nenhum
  (`ehCpfOuCnpj`);
- **o CPF do pré-cadastro continua conferido** enquanto se digita
  (`cpf-existe`): achando, o "Criar" sai de cena, como desde 29/09. É a segunda
  guarda contra o duplicado.

**A procura vem antes do pré-cadastro, e é a régua de 29/09** (a primeira
pergunta é "ele já é cliente?"). A conferência de `o-numero-novo-acha-o-cadastro-pelo-cpf`
que pedia o CPF como primeiro campo foi **INVERTIDA, e não apagada**: hoje
pede a procura primeiro e o CPF depois dela e do nome.

**Fica de fora, e é decisão:** a procura na ficha que já tem cadastro (o
"Trocar" volta à lista de candidatos ou a esta tela, que já tem a procura); e
a procura limpa depois de acrescentar ou abrir não tem cena (a procura some
com a ficha aberta).

Prova: `a-ficha-procura-o-cliente`, 82 conferências em 16 cenas, com a ponte
de mentira respondendo a busca e a ficha: a procura primeiro, e o que ela diz;
menos de 3 letras; o nome sem perguntar a cada tecla; o e-mail com o "+"
inteiro no endereço; a resposta de um termo antigo; a lista de antes ao mudar o
termo; o acrescentar no segundo achado (a ficha, o número, o vínculo, nessa
ordem); o "Só abrir"; o "não achou" com o CPF indo para o pré-cadastro (e o que
já estava lá ficando); o processo sem cliente; a falha com o "Tentar de novo";
os 20 primeiros; o CPF do pré-cadastro conferido; e a gaveta a 1100 e o celular
a 390 e a 360.

**22 sabotagens, 20 pegas e duas que vazam com razão**, rodadas em cópias e
lidas uma a uma (e a cópia de controle passou inteira):

- a ficha de antes inteira (52 reprovações — é o pedido reproduzido);
- **a pergunta:** sem esperar parar de digitar; sem abandonar a resposta
  antiga; sem o "procurando" na tecla; o termo sem codificar no endereço; sem o
  mínimo de 3;
- **a falha:** virando "nenhum cadastro"; sem dizer que não quer dizer nada; o
  "Tentar de novo" que não pergunta;
- **o CPF:** sem ir para o pré-cadastro; por cima do que já estava lá; qualquer
  termo indo para o CPF; o CPF do pré-cadastro sem a conferência;
- **os achados:** o "Só abrir" acrescentando; o acrescentar no primeiro achado;
  sem os processos sem cliente; o cartão sem o segundo telefone, e sem o
  e-mail; sem dizer que mostrou só os 20 primeiros;
- **e as que vazam:**
  - **sem a guarda do termo antigo na tela.** O efeito põe "procurando" a cada
    tecla, e a guarda só cobre o desenho entre a tecla e o efeito, que a prova
    não vê. Ela fica: não depende de como o efeito é escrito;
  - **os botões do cartão sem quebrar a linha.** Até no celular de 360 (a régua
    da casa) "Acrescentar" com o número e "Só abrir" cabem numa linha, e a prova
    confere que cada botão termina dentro do próprio cartão. A quebra é para um
    número mais longo ou um cartão mais estreito, e fica.

**A primeira rodada mostrou a segunda vazando, e a prova ganhou duas coisas** (a
cena a 360 e a conferência do botão dentro do cartão) antes de a sabotagem ser
rodada de novo. Ela continuou vazando, com razão.

**E a integração contínua pegou um `if` calado**: a conferência dos 40 pontos
de dedo só rodava no celular (`if (larg < 768) ok(...)`), e o vigia
`provas-que-reprovam` reprovou. Eu tinha rodado `olho-nas-provas.mjs`, que só
guarda a conta do vigia e não confere nada sozinho. **O vigia é a prova
`provas-que-reprovam`**: é ela que se roda antes do commit.

## O pré-cadastro não promete mais a ordem — a tarefa é pedida (02/10)

**A caixa saiu em 24/11** — ver "A caixa da tarefa saiu (24/11)", no fim
desta seção. O que vem logo abaixo é a história.

Pedido do Rodrigo: no pré-cadastro, uma caixa **"Criar a tarefa “Cadastro de
ações do cliente”"**, desmarcada, e os textos parando de prometer que o
pré-cadastro abre a ordem de serviço. Desmarcada, nasce só o cadastro, e a
ordem abre quando a venda for lançada.

**O pedido sempre leva `criar_tarefa_cadastro`, true ou false**, junto com
`papel` — a ponte repassa o corpo como vem e não mudou. **Para a parte
contrária vai `false` mesmo que a caixa tenha ficado marcada** antes de trocar
o papel: ali ela nem aparece, e o que não se vê não pode ser pedido.

**A caixa volta desmarcada a cada troca de conversa**, no mesmo efeito que
volta o papel para "cliente". Com a ficha fixa ela não é remontada, e uma
marca esquecida abriria tarefa no pool para o lead seguinte.

**O aviso sai da RESPOSTA (`tarefa_cadastro`), e não da caixa**: é o Vantoro
quem sabe se a tarefa nasceu. Três casos:

| a resposta | o aviso |
|---|---|
| `criado` e `tarefa_cadastro: true` | "…criado no Vantoro, com a tarefa…" |
| `criado` e `tarefa_cadastro: false` | "…criado no Vantoro, sem tarefa." |
| `criado: false` (já existia) | "Já existia no Vantoro." e, **se a tarefa foi pedida**, que ela não é criada por ali — abrir pela ficha no Vantoro |

Sem `tarefa_cadastro` na resposta (um Vantoro de antes desta mudança), a
frase não afirma nada sobre a tarefa e, se ela foi pedida, manda conferir.

Prova: `o-pre-cadastro-e-a-tarefa`. Ela lê o aviso pelo **filme**, começando
na frase que já está na tela — a faixa dura quatro segundos, e o aviso do
pré-cadastro anterior entraria no filme do seguinte como se fosse dele (foi a
primeira reprovação da prova, e era dela, não do painel). A conferência de
`cliente-ou-reu` que pedia "ordem de serviço" na frase de Cliente passou a
pedir "ordem": a frase desmarcada fala da ordem que abre com a venda.

**8 sabotagens e 8 pegas** (a chave fora do corpo; o réu levando a caixa; a
caixa que não desmarca na troca; o aviso lido da caixa e não da resposta; o
"já existia" calado; a caixa para o réu; a promessa antiga de volta; a caixa
nascendo e voltando marcada). **E uma vazou, com razão:** trocar só o
`useState(false)` por `true` não muda nada, porque o efeito da conversa
desmarca a caixa assim que a ficha monta — é a régua de 25/09, *sabotagem que
o resto do sistema conserta sozinho não prova nada*. O defeito de verdade é o
efeito voltando para marcada, e esse a prova pega por 17 conferências.

### A caixa da tarefa saiu (24/11)

Pedido do Rodrigo, com a foto da caixa: *"quero que você remova essa opção de
criar a tarefa, pois essa tarefa só deve ser criada automaticamente após o
lançamento de uma nova venda"*.

- **A caixa "Criar a tarefa “Cadastro de ações do cliente”" saiu** do
  pré-cadastro, e com ela o estado que a guardava;
- **o pedido leva sempre `criar_tarefa_cadastro: false`, escrito**, para o
  cliente e para a parte contrária. Escrito, e não omitido: sem a chave, o
  Vantoro decidiria sozinho, e daqui não dá para ler o padrão dele;
- **a frase de baixo** diz, com Cliente: *"Nasce só o cadastro — a ordem e a
  tarefa “Cadastro de ações do cliente” nascem quando a venda for lançada."*.
  A da parte contrária não mudou;
- **o aviso não fala de tarefa** ("Pré-cadastro criado no Vantoro." e "Já
  existia no Vantoro."), **a não ser que o Vantoro diga que a criou mesmo
  assim** (`tarefa_cadastro: true`): aí ele diz, e manda conferir na ficha de
  lá, porque a tarefa está na fila sem venda nenhuma;
- **a ponte não mudou**: ela repassa o corpo como vem.

A tabela de 02/10, logo acima, é a história: as frases "com a tarefa", "sem
tarefa" e "abra pela ficha no Vantoro" saíram.

Prova: `o-pre-cadastro-e-a-tarefa`, **INVERTIDA, e não apagada**: 24
conferências em seis cenas (sem a caixa, com Cliente e com a parte contrária;
o `false` escrito no corpo; o aviso sem tarefa, no criado, no já existia e no
Vantoro que não responde `tarefa_cadastro`; e o aviso quando o Vantoro cria a
tarefa mesmo assim).

**7 sabotagens e 7 pegas**, rodadas em cópias e lidas uma a uma (e a cópia de
controle passou inteira): a caixa de volta (o painel de antes inteiro); a
chave omitida do corpo; a chave `true`; o aviso calado quando o Vantoro cria a
tarefa; o "sem tarefa" de volta no aviso; a frase de antes para o cliente; e o
"já existia" mandando abrir a tarefa.

## O responsável pela conversa — o primeiro passo para CRM (30/09)

Pedido do Rodrigo, depois de perguntar o que falta para o Zorvin virar CRM:
*"pode começar pelo responsável pela conversa"*. Até aqui o banco sabia quem
ESCREVEU em cada conversa (`mensagens.enviado_por_id`) e quem está com ela
aberta agora (`atendendo_por`), mas não quem **responde** por aquele cliente.
Sem isso não há "as minhas conversas", não há passar um cliente adiante, e
não há como cobrar a fila de ninguém.

**Três colunas em `conversas`, e nenhuma tabela nova** —
`responsavel_id`, `responsavel_em`, `responsavel_por` (script
`sql/automaticos/008-o-responsavel-pela-conversa.sql`, no repo da ponte). A
tela precisa da resposta em toda linha da lista, e uma tabela à parte seria
uma segunda consulta por página. `responsavel_por` existe porque *"quem me
passou isto?"* é a primeira pergunta de quem recebe um cliente no meio.

**`temResponsavel` tem três estados**, pela régua de `temTratada`: sem o
script, NADA aparece — nem o controle, nem o filtro, nem o rosto na linha.
"Minhas conversas" sem a coluna seria uma lista sempre vazia dizendo "nenhuma
conversa sua", que é mentira.

### Quem responde primeiro, assume — e só se não houver dono

Sem isto as 1.800 conversas nasceriam "sem responsável" e o recurso ficaria
vazio até alguém clicar em cada uma. **E não toma de ninguém:** responder
numa conversa que já tem dono não muda o dono. "Assume sempre quem responde"
faria a conversa trocar de mãos a cada ajuda de colega, e o responsável
deixaria de querer dizer qualquer coisa.

**A condição vai NA gravação** (`.is("responsavel_id", null)`), e não numa
conferência antes. Conferir a lista local não basta, porque a lista local é
justamente o que está atrasado quando duas pessoas respondem juntas. Zero
linhas ali é o desfecho LEGÍTIMO (a colega chegou antes), e por isso essa é
uma gravação que não diz nada na tela. **Foi a sabotagem que me mostrou que
a prova não tinha essa cena**: tirando a condição, ela passava, porque a
conferência local cobria todos os casos em que a tela já sabia do dono.

### Onde ele mora na tela

| | computador | celular |
|---|---|---|
| a conversa aberta | na linha do número, um botão com o rosto e o nome | a mesma linha, só texto ("com você") |
| o gesto | clicar ali | pelo ⋮ |
| a lista | rosto de 18px no canto da linha; **o meu tem anel verde** | igual |
| o filtro | ~~"Minhas conversas" no menu da seta~~ o seletor de responsáveis, no alto da lista, com "Você" (06/11) | igual |

**Na linha do número, e não um botão a mais na fila da direita:** aquela
fila tem a conta de largura de 29/09, e um botão novo empurraria o nome do
cliente de volta para o "ELANE GO…". **O número não encolhe** (`flexShrink:
0`): quem cede espaço é o nome do responsável.

**O menu é uma definição com dois endereços** (`listaDeResponsaveis`,
`menuResponsavel` = `"linha"` ou `"menu"`), pela régua de sempre: duas
escritas divergiriam, e divergir aqui é poder passar a conversa num tamanho
de tela e não no outro. **"Assumir" vem primeiro e separado** — é o gesto de
todo dia; passar adiante é o de exceção.

**A frase espera o banco** (`gravarMarcaDaConversa`, o caminho das quatro
marcas). **E a frase do menu não pode herdar `nowrap`**: a linha de onde ele
pende é a do número, e "Quem responder primeiro assume" saía cortada em
"assu" — foi a primeira coisa que a foto da bancada mostrou.

**O tempo real traz o dono pela PRESENÇA da chave**, não por `??`: tirar o
responsável grava nulo de propósito, e `??` deixaria a tela dos colegas
dizendo "com a Jenifer" para uma conversa que ela devolveu.

~~**"Minhas conversas" vai ao banco** (`extrasMinhas`), pela mesma razão do
filtro de grupos: a minha conversa de dois meses atrás está fora das 200 da
primeira página, e filtrar só o que está carregado seria "as minhas entre as
recentes" com cara de "as minhas".~~ **Saiu em 06/11**: ver "O "Minhas
conversas" saiu da gaveta (06/11)", na seção do seletor de responsáveis. O
seletor, com "Você", vai ao banco do mesmo jeito.

### O Vantoro fica para o escritório; quem compra ganha o Zorvin sozinho

A pergunta do Rodrigo veio junto: *"se para o escritório for melhor usar o
Vantoro, mantenha; para vender, veja se dá para liberar as telas do Vantoro
ou de outra forma"*. **O responsável não depende do Vantoro em nada** — é
pessoa do Zorvin (`usuarios.id`), nos dois mundos. O caminho para vender
continua sendo o de 14/09 (`VITE_VANTORO=desligado`), e o que falta nele é a
ficha própria do Zorvin; "liberar as telas do Vantoro" amarraria cada
comprador a um segundo sistema para instalar e manter.

### E um erro meu de processo, que repete o de 29/09 com outra roupa

Uma rodada de sabotagens foi **interrompida no meio** (o Rodrigo chegou com
o relato da fila). A interrupção matou o script entre escrever a sabotagem nº
2 e restaurar o arquivo — e eu, sem conferir, guardei aquilo num commit de
rascunho. A cópia "conferida" da rodada seguinte foi tirada DESSE commit, e a
primeira sabotagem pareceu pegar por um motivo que não era o dela. **Hoje o
script restaura num `finally`, e a cópia de referência sai de um commit cuja
prova acabou de passar inteira.**

Prova: `o-responsavel-pela-conversa`, 62 conferências, **8 sabotagens e 8
pegas**. Ela mede o menu **pintado** (`elementFromPoint`), porque o menu de
etiquetas já foi recortado por um ancestral sem o retângulo saber.

**Ainda em aberto:** o histórico de quem passou para quem (hoje só o último
passe fica). ~~E o relatório por responsável.~~ **Feito** — ver logo abaixo.

### O relatório por responsável (01/10)

Pedido do Rodrigo: *"pode seguir com o relatório por responsável"*. O
responsável nasceu para dar para **cobrar a fila de alguém**, e faltava onde
LER a fila de cada um.

**Uma seção do Painel de números**, entre o Painel de sempre e o "Já tratei",
com uma linha por pessoa e **uma linha para "sem responsável"** — a fila de
onde qualquer um pode puxar trabalho. Por linha: conversas, quantas esperam,
quantas **há 3 dias ou mais** (o vermelho da lista, com a mesma cor), a espera
mais antiga e as não lidas. **Quem tem mais atrasada vem primeiro**, que é a
pergunta da tela.

**É uma FOTO DE AGORA, e a seção diz isso.** O banco guarda só o dono de hoje
(o histórico de passes não existe), então o período da barra NÃO vale aqui —
quem escolhe "setembro" leria a carteira de hoje achando que é a de setembro.
Telefone e departamento valem.

**A conta é do banco** (`zorvin_relatorio_responsaveis`, script 011 da ponte):
a API corta em 1000 linhas e o escritório tem ~1.800 conversas. **Arquivadas e
telefones desativados ficam fora** — não são trabalho de ninguém agora.

**Quem não administra vê a própria carteira e a fila sem dono**; as dos
colegas são para quem administra cobrar. O recorte é feito no banco.

**A conta dos dias mora em `espera.js` (`diasDesde`)**, e `diasEsperando` da
lista passou a chamá-la: o relatório e o rótulo "esperando há N dias" diriam
dois números sobre o mesmo cliente se cada um fizesse a sua.

**Três estados que dizem o seu:** sem a função, quem administra lê "rode o
011"; **sem a coluna do responsável, "rode o 008"** — a função responde
`{falta: "008"}` em vez de uma lista vazia, que se leria como "ninguém tem
conversa"; com a função falhando, a frase com o código. Quem atende não vê
aviso de script.

Prova: `o-relatorio-por-responsavel`, 33 conferências, **7 sabotagens e 7
pegas** (a linha sem dono escondida; a falha virando ausência; o 008 que falta
virando tabela vazia; o filtro de telefone ignorado; a seção sem dizer que é
agora; a atrasada sem vermelho; a minha linha sem o "você"). E três no SQL,
num Postgres de verdade (a arquivada contando, o recorte de quem não
administra tirado, a régua dos três dias trocada), as três pegas.

## O seletor de responsáveis, no lugar do "ATENDENDO COMO" (04/11)

Pedido do Rodrigo, com a foto do alto da lista: *"Excluir a mensagem
"ATENDENDO COMO" e ao lado no número de telefone colocar uma opção de
selecionar o responsável pela conversa. Ao selecionar o responsável, aparecer
apenas as conversas do responsável, mostrando em "Novos", "Em atendimento",
"Finalizados" e "Não lidas" apenas as conversas correspondentes ao responsável
selecionado. Precisa ter a possibilidade de selecionar mais de um
responsável."*

**O rótulo saiu, e o seletor tomou o lugar dele**, na linha do telefone, à
direita do número (`data-seletor-de-responsaveis`). O nome e o número dizem
sozinhos qual telefone está aberto. Sem escolha ele diz "Responsável"; com uma
pessoa, o primeiro nome dela ("Você", se for quem está na tela); com várias,
"Jenifer +2". O `title` diz por extenso.

| | |
|---|---|
| o menu | "MOSTRAR AS CONVERSAS DE": Todos os responsáveis, Sem responsável, você, e a equipe pelo nome |
| marcar | não fecha o menu: escolher várias é o pedido. "Todos os responsáveis" desfaz a escolha e fecha |
| o que recorta | a lista, o número de cada aba e o da pílula "Não lidas" |
| a pesquisa | a partir de 7 itens, como nos outros menus de pessoas (23/10) |

**A equipe inteira, e não só quem tem conversa no telefone.** Perguntar quem é
responsável por alguma conversa dali seria uma ida ao banco a cada telefone
aberto, e a pessoa sem nenhuma responde "nenhuma" na própria lista. **"Sem
responsável" vem primeiro**: é a fila de onde todo mundo puxa trabalho.

**As contas moram em `src/responsaveisDaLista.js`**: a escolha como chave, o
recorte da tela, o do banco, os argumentos da conta das abas, o rótulo e a
frase. Escrita em cada lugar, a regra divergiria, e divergir aqui é a aba
dizer um número e a lista mostrar outra coisa.

~~**"Minhas conversas", na gaveta da fita, continua.**~~ **Saiu em 06/11** —
ver logo abaixo. Escolher "Você" no seletor mostra as mesmas conversas, e
recorta também os números das abas.

### Quem recorta é o banco

- **a lista vai ao banco recortada** (`recortarPelosResponsaveis`): a página,
  as fixadas e as releituras. Recortar só o que está carregado seria "as da
  Jenifer entre as 200 mais recentes" com cara de "as da Jenifer" — a
  armadilha do filtro de grupos. As sem responsável vão por `is.null`, e não
  por um `in` com o nulo dentro: no Postgres o nulo não casa com `in`;
- **o número de cada aba e o das não lidas** vêm de `zorvin_contar_situacoes`
  com os responsáveis (script 046 da ponte). Sem escolha, a chamada é a de
  antes, só com o telefone. A resposta leva a escolha que a pediu, e a de
  outra escolha, chegando atrasada, não escreve número nas abas desta;
- **os filtros que perguntam ao banco** (Não lidas, Arquivadas; e Favoritas, até sair em 24/11)
  recortam lá também; os outros (etiqueta, grupos, minhas, tarefas, quem
  participou) passam pelo recorte da tela.

**O que entra nas dependências de `carregarConversas` é a chave**
(`responsaveisDaLista`, um texto), e não a lista, que seria um objeto novo a
cada desenho — a lição de 25/09. Ela começa vazia, e a abertura do painel não
ganha releitura nenhuma (a prova `partida` mede).

**Trocar a escolha diz "Carregando as conversas…"**
(`trocando-de-responsavel`), e não a lista de antes recortada pela tela, que
se leria como a resposta.

### O que a escolha faz com o resto

- **vale até a página recarregar**, e não é guardada: quem deixou "Jenifer"
  ontem abriria hoje uma lista curta sem lembrar por quê. **Trocando de
  telefone, ela fica**: é a pergunta de quem cobra a fila de uma pessoa em
  todos os telefones;
- **a busca atravessa a escolha**, como atravessa a aba. Procurar um cliente e
  não achá-lo porque ele é de outra pessoa seria o "nada encontrado" que faz
  concluir que ele não está no Zorvin;
- **abrir de fora** (o histórico, a "Nova conversa", o funil, a tarefa, o
  link) uma conversa que a escolha esconderia **tira a escolha**
  (`abrirNaAbaDela`), pela régua do filtro da fita. A que a escolha mostra
  fica;
- **a lista vazia diz o que está escolhido**: *"Nenhum cliente novo. … Mostrando
  só as conversas em que o responsável é Jenifer."* Sem a segunda frase, ela se
  leria como "o telefone não tem nada";
- **o tempo real**: a conversa passada a quem está escolhido ENTRA (relendo a
  página, porque ela não estava na lista), a que saiu da escolha some, e o
  número da aba é pedido de novo. Sem escolha, trocar o dono não pede conta
  nenhuma.

**O último dono de cada conversa é anotado em todo aviso**
(`responsaveisVistosRef`), e não só com uma escolha feita. Achado relendo o
código antes da prova: a conversa que avisou antes de alguém escolher a
Jenifer já não conta como nova para esta tela (a régua da situação, de 19/10),
e, passada à Jenifer depois, não teria "antes" em lugar nenhum. Ela só
apareceria na lista da Jenifer na releitura seguinte.

### No celular

O botão ganha os 40 pontos de alvo de dedo pela regra geral, e uma margem
negativa devolve a altura à linha: sem ela, o alto da lista cresceria 20
pontos por causa de um botão de uma palavra. Quem encolhe é o nome do
telefone; o número fica inteiro.

### O que fica de fora, e é decisão

- **o número da linha "Arquivadas"** conta o telefone inteiro. Ele vem da
  mesma função do banco que os selos da barra lateral
  (`nao_lidas_por_telefone`), e recortá-lo pediria outra atualização no
  banco. Ele é a PORTA da pasta: lá dentro a lista é recortada, e a lista
  vazia diz o que está escolhido;
- **o selo de cada telefone na barra lateral** também conta o telefone
  inteiro: lá a pergunta é outra (a régua de 19/10).

### O banco sem o 046, e sem o 008

- **sem o 046** (a ponte que ainda não subiu): a lista recorta assim mesmo, e
  **as abas ficam sem número**. O PostgREST não acha a função com os
  argumentos novos (PGRST202). Sem número, e não com o do telefone inteiro,
  que seria um número que se sabe maior. **E a faixa âmbar não acende**: não é
  falha, é o banco de antes;
- **sem o 008**, nada aparece.

### A bancada

O `or()` aprendeu `in.(…)` e `is.null` (as sem responsável junto com pessoas),
a conta das abas aprendeu os responsáveis, as chamadas dela ficam guardadas
(`__CONTAGENS_PEDIDAS`), `__ATRASO_DA_CONTAGEM` faz a conta demorar, e
`__SEM_CONTAGEM_POR_RESPONSAVEL` é o banco sem o 046.

**`o-topo-mais-baixo` foi INVERTIDA, e não apagada**: *"e ela ainda diz
ATENDENDO COMO"* virou *"e ela não diz mais"*, e o nome do telefone passou a
ser conferido sem o que o seletor escreve.

Prova: `o-seletor-de-responsaveis`, 141 conferências: o alto da lista; uma
pessoa (a lista, cada aba e "Não lidas"); a conta que demora (a aba não fica
com o número de todos enquanto a da Jenifer não chega, com
`__ATRASO_DA_CONTAGEM`); várias e as sem responsável; só você; o telefone de
1200 conversas; a carteira de 301 conversas com "Não lidas"; a busca; o
tempo real; abrir de fora; a lista vazia e o "Carregando" da troca; a
pesquisa, o Esc e o teclado; o F5; o celular a 360 e a 390; o banco sem o
046 e o banco sem o 008.

**32 sabotagens e 32 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (75 reprovações — é o pedido reproduzido), e o
  "ATENDENDO COMO" de volta ao lado do seletor (9);
- **o recorte:** a lista sem o recorte do banco (só a tela recortando); sem
  o recorte da tela; "Não lidas" sem o recorte do banco (o teto de 200 corta
  o telefone inteiro); as sem responsável por `in`, e não por `is.null`;
- **a conta das abas:** sem os responsáveis (15); as abas mostrando a conta
  de outra escolha; sem o 046, as abas com o número do telefone inteiro; sem
  o 046, a faixa âmbar acendendo;
- **o tempo real:** o dono anotado só com uma escolha feita; sem reler a
  página quando a conversa entra na escolha; sem recontar quando o dono muda;
  recontando sem escolha;
- **o menu e o rótulo:** marcar fechando o menu; "Todos os responsáveis" sem
  fechar; você sem vir primeiro; o rótulo com o seu nome, e não "Você"; o
  rótulo sem o "+N"; o menu sem a pesquisa; o Esc sem o degrau do menu; sem
  o clique fora;
- **a escolha:** guardada no navegador; limpa ao trocar de telefone (7); a
  busca sem atravessar a escolha; abrir de fora sem tirar a escolha, e
  tirando sempre; a lista vazia sem dizer o que está escolhido; sem o
  "Carregando" ao trocar;
- **o celular e o teclado:** sem a margem negativa (a linha do telefone
  cresce para 40); o seletor sem ser botão;
- **sem o 008:** o seletor aparecendo.

**A primeira rodada teve duas que vazaram, e as duas eram da prova.** A
rodada foi parada, a prova consertada, e a rodada refeita inteira:

- **"Não lidas" sem o recorte do banco passava**, porque a cena rolava a
  lista até o fim, e rolar pede a página seguinte — recortada pelo banco.
  Hoje ela confere o total do rodapé SEM rolar: com o defeito, ele diz 200;
- **sem recontar quando o dono muda passava**, porque a conta pedida pela
  troca anterior (a da Ivone, 2,5 s antes) levava a da Joana de carona. Hoje
  a cena espera essa conta passar e exige uma conta NOVA, pedida pela troca
  da Joana.

**E a segunda rodada teve uma que vazou, e ensinou o teclado.** A sabotagem
trocava o botão por um `span role="button"`, e o rótulo dela dizia que ele
perderia o alvo de dedo. Não perde: a regra do celular vale para
`[role="button"]` também, e ele ganha os 40 pontos assim mesmo. O que um
`span` perde é o TECLADO — não recebe o foco, e o Enter não o abre. A prova
ganhou essa conferência, e a mesma sabotagem, rodada de novo, é pega.

### O "Minhas conversas" saiu da gaveta (06/11)

Pedido do Rodrigo, com a foto do menu da seta: *"“Minhas conversas” não
precisa mais existir, pois agora fazemos esse filtro com a opção
“Responsável”."*

**Saiu inteiro, e não só o item do menu**: a opção (`data-minhas-opcao`), o
filtro `"minhas"` da lista, a leitura das minhas de fora das páginas
(`extrasMinhas`), a frase da lista vazia (`sem-minhas`), a falha da faixa
(`filtro-minhas`) e a palavra "Minhas" na pílula da fita. Escolher "Você" no
seletor de responsáveis mostra as mesmas conversas, vai ao banco do mesmo
jeito e ainda recorta o número das abas.

**A aba que se atualiza sozinha com o filtro ligado volta em "Tudo"**: a foto
da tela (`fotoDaVolta`) podia levar `filtro: "minhas"`, e a página nova não
sabe mais desenhá-lo. Fica de fora da prova, e é decisão: vale só para as
abas abertas com o filtro ligado no instante da atualização, uma vez.

**As provas foram INVERTIDAS, e não apagadas**: a cena 5 de
`o-responsavel-pela-conversa` confere que a gaveta não oferece mais o filtro
e que o seletor, com "Você", traz só as minhas, inclusive a do fundo do
telefone de 1200 conversas; a 13b de `a-auditoria-de-27-10` e as cenas 1 e 2
de `os-filtros-nao-afirmam-ausencia` conferem que a opção não volta (o
procurando, a falha e o teto do seletor estão em `o-seletor-de-responsaveis`).

**2 sabotagens e 2 pegas**, rodadas em cópias e lidas uma a uma (e a cópia
sem sabotagem passou inteira): o painel de antes inteiro (4 reprovações) e a
opção de volta sem a marca `data-minhas-opcao` (pega pela conferência que
procura o nome no menu).

### As "Favoritas" saíram da lista (24/11)

Pedido do Rodrigo, com a foto da fita de filtros: *"E a opção 'Favoritas'
pode remover, não usamos essa função."*

**Medido no banco em 24/11, só contando:** uma conversa favorita em 2.565.

**A marca de favorita da conversa tinha três usos, e os três eram desta
função**: a pílula da fita, o "Adicionar aos favoritos" do menu ⌄ da linha e a
estrela amarela ao lado do nome. Saíram os três, e o filtro inteiro junto: o
`"favoritas"` da lista, a leitura das favoritas de fora das páginas (que
morava em `extrasMarcadas`, com as não lidas e as arquivadas), a frase da
lista vazia (`sem-favoritas`) e a falha da faixa. **A coluna `favorita`
continua no banco**, sem uso: nada a apaga, e a ponte não a toca.

- **A fita ficou com "Tudo" e "Não lidas"**, mais a seta das etiquetas e dos
  grupos (e, no celular, a pílula da ordem);
- **a aba que se atualiza sozinha com o filtro ligado volta em "Tudo"**: os
  filtros que saíram moram numa lista só (`FILTROS_QUE_SAIRAM`, com o
  "minhas" de 06/11), e a foto da tela (`fotoDaVolta`) que traz um deles é
  desenhada sem ele;
- **o "Favoritar" de uma MENSAGEM fica**: é outra marca (`mensagens.favorita`,
  no menu da bolha), e o pedido foi sobre a fita.

**As provas foram INVERTIDAS, e não apagadas:**

- as cenas 7 e 8 de `os-filtros-nao-afirmam-ausencia`: a 7 confere que a fita
  não oferece mais "Favoritas" e que a favorita da posição 450 não é trazida
  por filtro nenhum (o rodapé sem o "+" passou a ser conferido na pasta de
  arquivadas); a 8 passou a régua (procurando, a frase do filtro e a falha que
  não vira "nenhuma") para "Não lidas", num telefone sem nenhuma;
- a cena 13 de `a-auditoria-de-27-10`: a pílula não volta, e a lista vazia de
  um filtro fala do filtro, agora com "Não lidas";
- `o-teclado-alcanca-a-lista`: o menu não oferece mais "favoritos", e o gesto
  pelo teclado passou para "Fixar no topo".

Prova: `as-favoritas-sairam`, 29 conferências: a fita no computador e no
celular; a conversa favorita (plantada) sem estrela e com o menu sem
"favoritos"; a foto com "favoritas" voltando em "Tudo", e o contraste da foto
com "Não lidas" voltando em "Não lidas"; e o "Favoritar" da mensagem de pé.

**7 sabotagens e 7 pegas**, rodadas em cópias e lidas uma a uma: o painel de
antes inteiro (7 reprovações); a pílula de volta (4); o item do menu de volta;
a estrela de volta; a foto com "favoritas" aceita; a foto ignorada sempre
(pega pelo contraste); e o "Favoritar" da mensagem tirado junto.

**A primeira rodada achou um defeito da prova:** a primeira abertura de um
servidor recém-subido passou dos 8 s da espera padrão, e a cópia estourou no
`goto` sem dizer nada. A espera da página passou a ser de 60 s
(`setDefaultNavigationTimeout`), e a sabotagem, rodada de novo, é pega.

**E a integração contínua achou uma prova vizinha que dependia da pílula.**
A cena 4 de `o-cabecalho-nao-corta-o-que-importa` (o menu de filtros que
abria fora da tela, 29/09) precisa da fita QUEBRADA, com a seta sozinha na
segunda linha, colada na borda. Ela forçava a quebra alargando a "Não lidas"
para 200 pontos, e isso só bastava com a "Favoritas" ao lado: sem ela, a fita
ficou numa linha só, e a cena reprovou dizendo que media o caso fácil.
Alargar para um número maior (280) não servia: aí era a "Não lidas" que
descia, levando a seta para o lado dela, e o menu ancorado à direita da seta
cabia. **Medido: o defeito antigo recriado passava.** Hoje a largura sai da
conta (a "Não lidas" ocupa o que sobra na primeira linha ao lado do "Tudo"), e
uma conferência nova exige a seta colada na borda. Com o defeito antigo, o
menu começa em −148 e a cena reprova. A parte 2 da integração contínua tinha
reprovado também na `digitar`, que mede tempo, na primeira rodada (1,47×);
aqui, no mesmo commit, ela deu 0,88×, e passou na segunda rodada lá.
**Ler só o fim do registro de uma parte que reprovou não basta**: a
`digitar` estava no fim e a falha de verdade, mais acima.

## Quem saiu não aparece para escolher (04/11)

Relato do Rodrigo, com a foto do menu "Passar para": *"A Gabriely Mota está
desativada, ela já foi desligada da empresa e não deve mais aparecer no
Zorvin. Ela já não está mais ativa no Vantoro, precisa ter essa comunicação
entre ambos sistemas."*

**A comunicação já existia, e funcionou.** A ponte desliga no Zorvin quem sai
do Vantoro (`desligarQuemSaiuDoVantoro`, auditoria de 27/10). Medido no banco
em 04/11: ela estava com `usuarios.ativo = false`, sem nenhuma permissão e com
a entrada bloqueada no Auth. Era a única desativada, sem nenhuma conversa nem
tarefa no nome dela. **O que faltava era a TELA saber:** as listas de escolher
pessoa saem da vista `equipe`, que tinha só id, nome e foto, e `usuarios` é
fechada para quem atende. O script 047 da ponte pôs `ativo` na vista.

| onde | quem saiu |
|---|---|
| "Passar para", no menu do responsável | não é oferecido |
| o "para quem" da tarefa nova (a mesma lista) | não é oferecido |
| o seletor de responsáveis, no alto da lista | não é oferecido, **a menos que já esteja escolhido** |
| a mensagem que a pessoa escreveu, o "quem participou" | o nome continua: é história |
| a conversa que ainda está com ela | o menu diz "Fulana desde …", com "Assumir" e "Passar para" |
| a tarefa dela, aberta para editar | "Pessoa que não está mais na equipe" (a frase já existia em `NovaTarefa.jsx`) |
| o filtro de atendente do Painel de números | continua: é dos números de quem atendeu no período |
| o filtro "Quem participou da conversa" | continua, **no fim da lista e marcado "saiu"** (ver "E no filtro "Quem participou"…", mais abaixo) |

**ESCOLHER é dar trabalho a alguém**, e quem saiu não recebe trabalho. O
nome continua onde é história, porque apagá-lo não muda o passado, só o deixa
sem dono. As contas moram em `src/quemSaiu.js`.

**No seletor, quem está escolhido continua à vista.** Escondida e marcada, a
pessoa recortaria a lista sem nada na tela dizendo por quê, e não haveria onde
desmarcá-la. Acontece com quem sai no meio do dia: a equipe é relida quando a
sessão se renova (o efeito depende de `sessao`), e a escolha vale até a página
recarregar.

**Só o `false` escrito diz que saiu.** Num banco sem o 047, a leitura que pede
`ativo` pelo nome é recusada (42703), e a lista é lida de novo sem ele: todo
mundo pode ser escolhido, como sempre pôde. `TEM_ATIVO_NA_EQUIPE` guarda isso
no módulo, e a falta da coluna não acende a faixa âmbar.

**A leitura de novo decide pelo que ELA pediu, e não pela bandeira.** A
primeira escrita perguntava a bandeira do módulo, e a prova pegou: no
desenvolvimento o React monta tudo duas vezes, as duas leituras saem pedindo
`ativo`, e a primeira que volta baixa a bandeira. A segunda, vendo a bandeira
já baixa, achava que tinha lido sem a coluna e desistia — e a lista da equipe
não chegava: "Passar para" ficava vazio. A mesma corrida acontece em produção
quando a sessão se renova com uma leitura no ar.

**A bancada passou a projetar a `equipe`** (`COM_PROJECAO`). Sem isso, o banco
sem o 047 recusaria a primeira leitura e a segunda, sem a coluna, receberia o
`ativo` assim mesmo: a tela esconderia quem saiu num banco que nem sabe quem
saiu, e a prova aprovaria.

**O que ficou perguntado ao Rodrigo, e as respostas:**

- ~~as conversas e as tarefas abertas de quem sai voltarem sozinhas para "Sem
  responsável"~~ **Feito, a pedido dele** — ver "E quem sai devolve as
  conversas, e o aviso a esquece (04/11)", logo abaixo;
- tirar quem saiu também do filtro "Quem participou da conversa". Ele pediu a
  recomendação — **manter**, com o nome marcado como "saiu" e no fim da lista
  — e respondeu *"Pode fazer como você recomendou no filtro"*. **Feito** — ver
  "E no filtro "Quem participou", quem saiu fica no fim, marcado (04/11)",
  mais abaixo.

Prova: `quem-saiu-nao-aparece-para-escolher`, 38 conferências em três cenas:
o banco com o 047 (as três listas, e o nome onde é história), o banco sem ele
(todo mundo continua podendo ser escolhido), e quem sai no meio do dia (a
renovação da sessão relê a equipe, com `__ENTRADA_DA_BIBLIOTECA`, que troca o
objeto da sessão como a renovação de hora em hora da biblioteca).

**12 sabotagens e 12 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro, com a bancada nova (7 reprovações — é o pedido
  reproduzido);
- **as listas:** "Passar para" sem tirar quem saiu (5: a tarefa usa a mesma
  lista); o seletor sem tirar quem saiu; o seletor sem o encosto de quem está
  escolhido; a tarefa com uma lista própria, sem tirar quem saiu;
- **a leitura:** sem pedir `ativo` (7); sem ler de novo quando falta a coluna;
  ler de novo pela bandeira do módulo (a corrida da primeira escrita); `ativo`
  só verdadeiro quando o banco diz (sem a coluna, todo mundo some); a falta
  da coluna nunca reconhecida; a equipe lida só uma vez por abertura (a
  renovação da sessão não relê);
- **e a bancada** sem projetar a `equipe` (a tela esconde quem saiu num banco
  sem o 047).

**Duas foram rodadas de novo**, a 1 (o controle) e a 2: elas começaram antes
de um ajuste de forma numa conferência da prova (um `.every` sobre uma lista
escrita ali, que o vigia `provas-que-reprovam` apontou, virou a conta escrita
por extenso). O ajuste não mudava o que a conferência mede, e as duas deram o
mesmo de novo — mas a régua de 13/10 vale também para a prova: *rodada de
sabotagens não convive com edição*.

### E quem sai devolve as conversas, e o aviso a esquece (04/11)

Resposta do Rodrigo: *"Quando alguém sai, as conversas e tarefas abertas devem
voltar para 'Sem responsável'."* **Quem devolve é o banco** (script 048 da
ponte): no instante em que a pessoa é desligada, toda conversa em que ela é a
responsável — as finalizadas e as arquivadas também, porque o cliente que
escreve as traz de volta — fica sem responsável, e toda tarefa aberta dela
fica sem dono. Religada, ela recebe de volta o que ninguém pegou. A tela não
grava nada disso: o tempo real traz a conversa sem dono para a lista de todo
mundo, pelo caminho de sempre.

**Devolver não bastava, por causa do aviso de mensagem nova.** As perguntas
dele, em ordem, são: participei? → tem responsável? → **outra pessoa
participou?** → ninguém e sem dono. A conversa em que só a pessoa que saiu
tinha respondido caía na terceira — "de outra pessoa" — e não avisava
ninguém: sem dono, sem aviso, o cliente dela escrevendo para o vazio. Então,
no painel:

| | antes | agora |
|---|---|---|
| a conversa em que só quem saiu respondeu | "de outra pessoa": não avisa ninguém | **avisa todo mundo**, como a de um cliente novo |
| a conversa em que uma colega ativa também respondeu | de outra pessoa | igual: avisa só quem participou |
| o dono que saiu (num banco sem o 048) | avisa só ele, que não entra mais | **vale como sem dono** — a segunda guarda |

- **"Outra pessoa participou?" pergunta ao banco sem quem saiu**
  (`lerParticipacao`, com `not.in` sobre os ids de `quemSaiuRef`): uma ida só,
  como antes. Sem ninguém desligado, a pergunta é a mesma de sempre.
- **A equipe é relida de dez em dez minutos** (`RELER_A_EQUIPE_MS`), além de a
  cada renovação da sessão, que é de hora em hora. Sem isso, quem sai no meio
  do dia continuaria contando como "da equipe" por até uma hora, e o cliente
  que só ela atendia ficaria sem aviso nesse tempo. São umas vinte linhas por
  guia, de dez em dez minutos.
- **Mudando quem saiu, o guardado da participação é refeito**
  (`deQuemEhAConversa`): ele dizia "outra pessoa participou" contando quem
  agora saiu. **O que é meu fica**: uma resposta minha ainda na fila de envio
  não estaria no banco para ser lida de novo.
- **Num banco sem o 047** o painel não sabe quem saiu, e tudo continua como
  antes.

**O que fica de fora, e é decisão:** a distribuição (023) não pega de volta
as conversas de quem saiu. Elas ficam em "Sem responsável", que foi o pedido,
e quem responder primeiro assume, como sempre.

Prova: `o-aviso-esquece-quem-saiu`, com o aviso espionado, em quatro cenas: a
conversa em que só quem saiu respondeu (e o contraste da colega ativa); o
dono que saiu; quem sai no meio do dia, com a releitura encurtada
(`__RELER_A_EQUIPE_MS`) e sem recarregar a página nem renovar a sessão; e o
banco sem o 047. A bancada aprendeu o `not.in` (só sabia `is`): sem ele, a
pergunta de quem participou passaria inteira, e a prova mediria a bancada.
17 conferências, **9 sabotagens e 9 pegas**, todas limpas, rodadas em cópias
e lidas uma a uma:

- o painel de antes inteiro (3 reprovações — é o pedido reproduzido);
- **a participação:** contando quem saiu; sem a pergunta de quem participou
  (sem dono, avisa sempre); todo mundo contando como quem saiu (o contraste
  da colega ativa pega);
- **o dono:** o dono que saiu ainda valendo; o dono que saiu avisando todo
  mundo, sem olhar a participação (a conversa que a Jenifer também atendeu
  pega);
- **quem sai no meio do dia:** sem refazer o guardado da participação; sem a
  releitura de dez em dez minutos;
- **e a bancada** sem o `not.in`.

### E no filtro "Quem participou", quem saiu fica no fim, marcado (04/11)

A segunda pergunta: tirar quem saiu também do filtro "Quem participou da
conversa", no alto da lista? A recomendação foi **manter**, e o Rodrigo
respondeu: *"Pode fazer como você recomendou no filtro"*. O filtro é o jeito
de achar os clientes que a pessoa atendia. E ele é história, e não escolha:
marcar alguém ali não dá trabalho a ninguém.

**Medido no banco em 04/11, só contando:** uma pessoa saiu, e ela escreveu em
32 conversas. É ela que aparece hoje no fim da lista, marcada.

| | antes | agora |
|---|---|---|
| a ordem | a do banco: quem participou de mais conversas primeiro — com muitas conversas, quem saiu ficava no alto | as pessoas de hoje na ordem do banco, e **depois** quem saiu, na mesma ordem entre elas |
| a marca | nenhuma | **"saiu"**, escrito, entre o nome e a contagem |
| a contagem | ao lado | continua ao lado: é o "quanto vou ver se marcar?" |
| marcar quem saiu | filtrava as conversas dela | igual |

- **Quem decide quem saiu é a equipe de agora** (`equipe.porId`, que o 047
  trouxe), e não a lista do banco: `atendentes_do_telefone` não sabe quem
  saiu. Quem sai no meio do dia vai para o fim quando a equipe é relida (a
  renovação da sessão, ou os dez minutos de `RELER_A_EQUIPE_MS`), sem outra
  ida ao banco.
- **Só o `false` escrito diz que saiu** (`saiuDoEscritorio`, em `quemSaiu.js`,
  o contrário de `podeSerEscolhida`). Num banco sem o 047 ninguém é marcado, e
  a ordem é a de sempre.
- **A conta que a equipe não conhece não ganha a marca.** É o id gravado nas
  mensagens que não acha ninguém em `usuarios` — na bancada, "Rodrigo ADMIN",
  a conta apagada. Ela pode ser a de quem juntou duas contas e continua no
  escritório (o de-para). Medido em 04/11: no banco do escritório não há
  nenhuma.
- **A marca fica FORA do nome**, que encolhe com reticências: o nome comprido
  perde letras, e a marca não.
- **A pesquisa do menu corre sobre a lista já com quem saiu no fim**, e o
  achado guarda a mesma ordem.
- **O rastro na fita não muda**: com quem saiu marcado, ele diz o nome dela,
  como diria de qualquer pessoa.

Prova: `quem-saiu-fica-no-fim-do-filtro`, 38 conferências em três cenas: o
banco com o 047 (com quem saiu tendo participado de mais conversas do que
todo mundo; a ordem; a marca PINTADA no nome comprido; a pesquisa; e o filtro
por ela), o banco sem o 047 (o contraste: a mesma lista, com quem saiu no
alto) e quem sai no meio do dia, numa lista curta, sem o campo de pesquisa.

**13 sabotagens e 13 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (10 reprovações — é o pedido reproduzido);
- **a ordem:** quem saiu sem ir para o fim; em ordem invertida; as pessoas de
  hoje em ordem alfabética; a ordem guardada sem olhar a equipe (quem sai no
  meio do dia não desce);
- **a marca:** sem ela; sem a palavra; dentro do nome, que encolhe com
  reticências (pega pelo que está pintado);
- **a pesquisa e o menu curto:** a pesquisa sobre a lista do banco; o menu sem
  pesquisa sobre a lista do banco;
- **quem conta como quem saiu:** a conta que a equipe não conhece; e, sem o
  047, todo mundo;
- **e o que o Rodrigo não escolheu:** quem saiu sumindo do filtro.

**A rodada foi feita três vezes, e as duas primeiras ensinaram:**

- **a sabotagem que tira quem saiu do filtro foi pega estourando.** A prova
  lia a contagem de um item que a sabotagem tinha tirado, e parou ali sem
  dizer as outras conferências. Hoje a leitura é guardada;
- **a das pessoas de hoje em ordem alfabética passou pela cena 1.** A ordem
  "certa" com que a prova comparava vinha do menu da descoberta — do mesmo
  painel que estava sendo provado. Hoje ela é calculada na prova, pela regra
  do banco (quem participou de mais conversas primeiro, e o nome desempata).
  **A referência de uma conferência não pode sair do código que ela confere.**

## A mensagem agendada (02/10)

Pedido do Rodrigo: *"ter a opção de agendar mensagens"*. Decidido com ele:
**texto e anexo**; a mensagem **sai na hora marcada mesmo que o cliente
escreva antes**; **qualquer pessoa da equipe cancela** enquanto ela não saiu.

**Não é uma tabela nova: é um item da `fila_envio` com hora marcada**
(`agendada_para`, script 013 da ponte). A fila já sabe mandar texto, imagem,
áudio, documento e figurinha, já insiste quando a Uazapi tosse e já avisa
quando para — uma segunda fila divergiria no primeiro conserto.

**A hora vai em DOIS lugares, `agendada_para` e `tentar_em`.** A leitura da
ponte já pula quem tem `tentar_em` no futuro, e o `fila_parada` do
`zorvin_saude()` também — então nem a ponte nem o aviso vermelho precisavam
mudar para a agendada esperar. A ponte ganhou assim mesmo uma guarda própria
pela `agendada_para` (ver o CLAUDE.md dela): mensagem que sai antes da hora
não tem desfazer.

**Agendar NÃO passa por `inserirNaFila`.** Lá, responder marca a conversa como
minha e assume o dono. Agendar não é responder: o cliente não recebeu nada, e
a conversa não pode sair da fila de quem espera nem trocar de mãos por uma
mensagem que talvez seja cancelada. Pela mesma razão **não há bolha
provisória** — uma bolha com relóginho diria que algo foi ao cliente.

**Onde aparece:** o relógio fica ao lado do Enviar, **só com texto na caixa**
(agendar é agendar ESTE texto), e na prévia dos anexos. A janela da hora é uma
só (`EscolherHora.jsx`), com três atalhos ("Daqui a 1 hora", "Amanhã às 9h",
"Amanhã às 14h") e o campo de dia e hora. **O botão de confirmar escreve a
hora** ("Agendar para amanhã às 09:00"): é a última chance de conferir. Hora
que já passou é **dita** e o botão fica desligado — aceita calada, a mensagem
sairia agora. As contas de hora moram em `agenda.js`.

**As agendadas ficam numa faixa logo acima da caixa de escrever**, e não no
meio das bolhas: nada daquilo chegou ao cliente. Cada linha diz a hora, quem
agendou e tem **Cancelar**; a que já está na hora diz "Saindo agora…" e não
oferece cancelar. A lista se relê sozinha dez segundos depois da próxima
hora, e pelo tempo real quando um colega agenda ou cancela.

**Cancelar é virar o item para `cancelada`**, com `.eq("status","pendente")`
na gravação: se a ponte pegou o item no mesmo segundo, quem chegou primeiro
fica, e zero linhas vira a frase *"ela já saiu, ou o banco não deixou"* — e
nunca "cancelado". A política do 013 deixa fazer só essa passagem.

**`temAgenda` tem três estados**, como `temTratada`: sem a coluna o relógio não
aparece. A leitura das agendadas pede as colunas **pelo nome**, e é a coluna
que falta que responde se o 013 rodou. **Falha de leitura vai para a faixa
âmbar**, e não vira "nada agendado": aquilo faria alguém agendar de novo, e o
cliente receberia duas.

**O botão "Ir para o fim" pousava em cima do Cancelar.** Ele era
`bottom: 84` contado do fundo da coluna, supondo só a barra de escrever
embaixo; com qualquer faixa acima dela (as agendadas, a citação, a edição) ele
caía em cima. Hoje ele pende de uma âncora de altura zero entre as bolhas e o
que vier embaixo. **Foi a prova que achou**, por um clique que não passava.

**A bancada aprendeu duas coisas:** recusar a LEITURA que pede pelo nome uma
coluna de `__SEM_COLUNAS` (só recusava gravação), e `__DEPOSITO_COM_ENDERECO`,
um endereço de depósito de verdade para o anexo chegar à fila (o padrão
continua vazio, que é sobre o que as provas dos anexos foram escritas).

Prova: `a-mensagem-agendada`. **E uma armadilha dela:** a bancada já tem um
`procuracao.pdf` na conversa, e a conferência "nenhuma bolha do anexo"
reprovou por causa DELE. Arquivo de prova leva nome que ninguém mais usa.

### Editar a agendada, e a janela redesenhada (05/10)

Pedido do Rodrigo, com a foto da primeira janela: *"quero que tenha a opção de
editar a mensagem. E melhore o visual da tela de agendamento"*.

**Editar** — botão ao lado do Cancelar, na faixa. Abre a MESMA janela
(`EscolherHora`, modo `editar`), no meio da tela, com o texto (ou a legenda do
anexo) numa caixa e a hora de agora já escolhida. Salvar grava texto e hora —
a hora nos dois lugares, como ao agendar — com `.eq("status","pendente")`.
**Texto de mensagem não pode ficar vazio** (para não mandar, é o Cancelar);
legenda de anexo pode.

**O botão some no último minuto antes da hora** (`aindaDaParaEditar`), e o
banco recusa a partir da hora (script 016 da ponte): é o que fecha a corrida
com a ponte, que só lê a agendada depois da hora. **A recusa vem como erro
(42501), e não como zero linhas** — a regra do cancelar alcança a mesma linha
—, e a frase diz as duas causas com o código.

**O redesenho:** atalhos em CARTÕES com a hora escrita embaixo ("amanhã,
09:00"), com nomes curtos para não quebrar a linha ("Amanhã cedo", "Na
segunda" — a próxima segunda depois de amanhã); **dia e hora em dois campos**,
com rótulo e `colorScheme` do tema (o campo único aparecia como
"dd/mm/aaaa --:--" e, no escuro, sem o ícone do calendário); um **resumo
verde** por extenso ("Sai segunda-feira, 13/10, às 09:00") entre a escolha e o
botão; e a prévia da mensagem embaixo do título. **O botão continua escrevendo
a hora**, e a hora que não serve continua sendo dita.

Prova: `a-mensagem-agendada`, agora **73 conferências**, com as cenas da
edição (o texto e a hora mudando nos dois lugares; o vazio recusado; o botão
sumido no último minuto; a recusa do banco dita com o código).

## O departamento mora no alto da barra lateral (02/12)

Pedido do Rodrigo, com a foto do alto da lista: a linha "Sucesso do Cliente ·
4 deptos." sai, para ganhar espaço, e a troca de departamento vira um ícone
acima dos telefones, na barra lateral.

- **Um prédio** (`data-trocar-departamento`), com a bolinha da cor do
  departamento no canto; o nome vai no `title` e no `aria-label` ("Trocar de
  departamento. Agora: …"). 36 pontos no computador, 40 no celular;
- **a lista é a de sempre** (a busca a partir de 7, a cor, quantos números e
  as não lidas de cada um), aberta ao lado da barra, com o clique fora e o Esc
  fechando;
- **só aparece com dois departamentos ou mais**, como antes;
- **a lista dos telefones encolhe sozinha**: ela é a caixa que se mede
  (`100cqh`), e o ícone em cima tira dela a altura dele.

Prova: `o-departamento-na-barra-lateral`, 23 conferências. A conferência de
`o-topo-mais-baixo` que pedia o departamento escrito no topo foi INVERTIDA.

## A fileira de ícones e o painel de filtros (02/12)

Pedido do Rodrigo, com a foto de outro programa: as abas viram ícones, com o
nome ao passar o mouse, e *"dessa forma, vamos eliminar mais duas linhas,
ganhando mais espaço"*. E *"aonde temos o 'Responsável' quero que altere para
'Filtros'"*, com Departamentos, Responsável, Tags e Ordem.

| | antes | agora |
|---|---|---|
| as abas Novos · Em Atendimento · Finalizados | uma fileira de abas escritas | ícones da fileira (`data-icones-da-lista`) |
| a fita "Tudo · Não lidas · ⌄" | uma linha | saiu: "Não lidas" virou ícone, e a seta (tags, grupos, tarefas) foi para o painel |
| a linha "Arquivadas" | uma linha no alto da lista, e o cabeçalho de voltar | ícone da fileira |
| a ordem (Recentes/Antigas/Esperando) | pílula na linha da marca (computador) ou na fita (celular) | seção Ordem do painel |
| "Responsável" | botão na linha do telefone | **Filtros** (`data-filtros-botao`), com quantos filtros estão ligados |

**Os seis ícones, nesta ordem** (`data-icone-da-lista`): Novos (caixa de
entrada), Não lidas (relógio), Em Atendimento (pasta), Finalizados (tique),
**Falha** (triângulo) e Arquivadas (caixa). O robô da foto não entrou, a pedido
dele. Sem o 028 (sem abas), os três das abas viram um "Todas".

- **Cada ícone é um lugar**, como a aba: a conversa da lista está em um deles.
  As três abas são as de sempre, recortadas pelo banco; **"Falha" vale para as
  três abas** (`filtroDeTodasAsAbas`: `abaDaLista` fica nula); **"Não lidas" é
  só de Em Atendimento** desde 09/12 (ver logo abaixo); e "Arquivadas" é a
  pasta de antes (`verArquivadas`).
- **"Não lidas" é só de Em Atendimento (09/12)**, pedido do Rodrigo, para
  todas as empresas: *"As mensagens que estão em "Novas" não devem aparecer em
  "Não lidas", porque as "Não lidas" devem ser apenas referente a conversas já
  em atendimento."* A lista vai ao banco com `situacao = aberto`
  (`ABA_DAS_NAO_LIDAS`, uma constante só: a lista, as de fora das páginas, o
  recorte da tela e o número), e o número é o `nao_lidas.aberto` de
  `contarAbas`. As de Novas e as finalizadas ficam de fora. **O selo de cada
  telefone na barra lateral continua contando todas**: lá a pergunta é outra.
- **O número fica embaixo do ícone**: ao lado, seis ícones com três dígitos
  não cabem nos 336 pontos da coluna, nem nos 296 de um celular de 320. Acima
  de mil ele encurta ("1,2k"), e o inteiro está no `title`. O número é do
  banco, e não aparece enquanto a conta não veio: as abas e as não lidas de
  `contarAbas` (as não lidas são as de Em Atendimento), as arquivadas de
  `arquivadasNoBanco`, a falha de `falhasNoBanco`.
- **As cores são por tema**, mais escuras no claro, para o desenho passar de
  3:1; o número usa a letra do tema (âmbar nos Novos e vermelho na Falha, com
  alguma conversa).
- **Os data-* de antes ficaram nos ícones** (`data-aba-da-situacao`,
  `data-numero-da-aba`, `data-aba="naolidas"`), para quem procura a aba achar o
  ícone.

### Falha: a última mensagem que enviamos não saiu

O envio que falhou mora na fila (`fila_envio`, `status = 'erro'`), e não na
linha da conversa. O ícone conta as conversas deste telefone com um erro nos
últimos 30 dias **e nenhum envio que saiu depois dele** (`enviada` com
`criado_em` maior): quem reenviou com sucesso, ou dispensou o aviso, sai.

- **A conta sai quatro segundos depois de escolher o telefone** (e na hora,
  com o ícone escolhido), e se relê de minuto em minuto e quando a fila muda
  pelo tempo real (um erro ou um aviso dispensado, 2,5 s depois): a abertura do
  painel não ganha idas à rede (a prova `partida` mede).
- **Fica de fora a arquivada** (ela mora no ícone dela) e, com responsáveis
  escolhidos, quem não é deles.
- **A leitura que falha é dita** na faixa âmbar, com o ícone escolhido, e a
  lista diz que não conseguiu, pela régua de `perguntasDoFiltro`.
- **A guia de uma tela não pergunta** (`TELA_DA_GUIA`).

### O painel de filtros

Um painel (`data-painel-de-filtros`) com uma sanfona por seção
(`data-filtro-secao`), fechadas ao abrir, com o que está escolhido escrito
embaixo do nome: Departamentos (só com dois ou mais; troca o departamento,
como o ícone da barra lateral), Responsável (o seletor de 04/11, com a mesma
lista e pesquisa), Tags ("Todas as conversas", "Com tarefa para hoje",
"Grupos" e as etiquetas, uma de cada vez) e Ordem. **"Limpar filtros"** volta
responsável, tags e ordem ao padrão; **"Pronto"** fecha.

- **Escolher fecha o painel**, menos marcar um responsável (escolher vários é
  o comum), como nos menus de antes. Os data-* de dentro são os dos menus de
  antes (`data-menu-responsaveis`, `data-menu-mais-filtros`,
  `data-etiqueta-da-seta`, `data-ordem-opcao`…).
- **Cada seção tem o seu campo de pesquisa, sempre** (pedido do Rodrigo, no
  mesmo dia: *"Cada filtro tem que ter a possibilidade de pesquisar digitando
  também"*): Departamentos, Responsável, Tags e Ordem, pela conta dos menus
  (`casaComAPesquisa`, sem acento). Aqui não vale o "a partir de 7 itens"
  (`PESQUISA_A_PARTIR_DE`) dos outros menus. Fechar a seção ou o painel
  apaga o que foi escrito (`ComPesquisa`), e nada achado repete o que foi
  escrito.
- **O botão diz quantos filtros estão ligados**, e o `title` diz quais: com a
  fita fora, é ele que responde "por que a lista está curta?".
- **O painel usa o estado do menu de responsáveis** (`menuResponsaveis`): a
  escada do Esc e o clique fora já o conheciam.
- **A tag e "Não lidas"/"Falha" moram no mesmo `filtro`**, e é decisão:
  escolher uma tag com "Não lidas" aberto volta para a aba; escolher "Não
  lidas" tira a tag. Antes também era um ou outro (a pílula e a seta).
- **O rastro de quem participou** ganhou uma linha própria nos dois leiautes
  (`data-rastro-no-celular`), porque a fita onde ele morava saiu.
- **As provas abrem o painel por `abrirFiltros(page, secao)`**, em
  `testes/navegador.mjs`.

Prova: `a-fileira-de-icones-e-os-filtros`.

### O filtro só vale no "Pronto", e as tags com várias escolhas (02/12, a segunda rodada)

Pedido do Rodrigo, com duas fotos: *"No 'Filtro' pode remover
'Departamentos'. Em 'Tags' pode remover essas opções [Todas as conversas, Com
tarefa para hoje, Grupos], deixando apenas tags e com a possibilidade de
escolher mais de uma tag, e inclua a opção 'Limpar selecionadas'. E tudo que
eu selecionar no filtro, não é para já filtrar, o filtro deve valer apenas
após o usuário clicar no botão 'Pronto'."* E, no mesmo dia: *"'Novos' e
'Finalizados' mude os nomes para 'Novas' e 'Finalizadas'."*

| | agora |
|---|---|
| Departamentos | saiu do painel; trocar de departamento continua no prédio da barra lateral |
| Tags | só as etiquetas, cada uma com uma caixa de marcar (`data-etiqueta-da-seta`); várias podem ser marcadas, e vale a conversa com QUALQUER uma delas, em todos os telefones; **Limpar selecionadas** (`data-limpar-tags`) desmarca todas |
| "Com tarefa para hoje" e "Grupos" | saíram; a foto da tela que voltar com eles volta em "Tudo" (`FILTROS_QUE_SAIRAM`) |
| escolher | muda só o **rascunho** (`rascunhoDosFiltros`): nada filtra e nada fecha |
| **Pronto** (`data-aplicar-filtros`) | aplica o rascunho e fecha |
| o X, o Esc, o clique fora | descartam o rascunho |
| Limpar filtros | limpa o rascunho, e vale no Pronto |
| o resumo de cada seção | diz o rascunho; o botão Filtros e o número dele, o que está valendo |

- **O filtro das etiquetas guarda "tag:<id>,<id>"** (`idsDasTagsDoFiltro`): a
  leitura no banco pede `.in("tag_id", …)` e tira as conversas repetidas.
- **Os ícones da fileira ficaram menores** (pedido do Rodrigo, com a foto:
  *"Deixa os ícones um pouco menores, faça de uma forma que fique um visual
  premium"*): a pastilha de 30×24 virou um círculo de 24, o desenho tem 13
  pontos e traço mais fino, o número 10,5; o escolhido troca a borda grossa
  por um contorno de 1 ponto e uma sombra suave na cor dele.
- **As abas se chamam Novas, Em Atendimento e Finalizadas**
  (`ABAS_DA_SITUACAO`); os valores do banco não mudaram. Os "Finalizados" do
  Painel de números continuam: lá são protocolos.
- **As provas abrem e aplicam pelo `escolherNoFiltro` e pelo `aplicarFiltros`**
  (`testes/navegador.mjs`). As que escolhiam e esperavam a lista mudar na hora
  passaram a apertar "Pronto"; as cenas dos filtros de grupos e de tarefas e
  da seção de departamentos foram INVERTIDAS (a opção não volta).

### A gaveta à direita, e "Limpar selecionados" em todo filtro (02/12, a terceira rodada)

Pedido do Rodrigo, com as fotos de outro programa: *"Melhore o filtro, faça
ele aparecer na direita, igual esse exemplo. E em todos os tipos de filtro
precisa ter o 'Limpar selecionados', e veja o exemplo do filtro 'Tag' que
sobrepõe o menu de filtros, fica as opções a frente."*

| | agora |
|---|---|
| onde abre, no computador | uma **gaveta** (`data-gaveta-dos-filtros="direita"`) encostada na borda direita da coluna da lista, da altura dela, por cima da conversa, com 280 a 380 pontos de largura, sombra e uma entrada deslizando |
| no celular | a tela inteira (`data-gaveta-dos-filtros="tela"`) |
| a seção aberta | as opções num **cartão por cima** das seções de baixo (`data-opcoes-do-filtro`), com sombra, até 440 pontos de altura, rolando por dentro; o cabeçalho da seção ganha a borda verde |
| o pé de cada cartão | **Limpar selecionados** em todas as seções (`data-responsaveis-todos`, `data-limpar-tags`, `data-limpar-ordem`, que volta a "Recentes") e **Selecionar todos** onde se escolhe vários (`data-selecionar-todos-responsaveis`, `data-selecionar-todas-tags`): marca só o que a pesquisa achou |
| fechar o cartão | o clique fora dele (dentro da gaveta), o Esc (o primeiro fecha o cartão, o segundo a gaveta) ou outra seção |

- **A linha "Todos os responsáveis" saiu**: é o "Limpar selecionados" do pé.
- **O rascunho e o "Pronto" não mudaram**: escolher muda o rascunho, e só o
  "Pronto" aplica.
- **A posição sai da coluna medida** (`colunaDaListaRef`), refeita quando a
  janela muda de tamanho.
- **As provas que pediam o painel dentro da coluna foram INVERTIDAS**
  (`a-revisao-responsiva-de-24-11`, `o-cabecalho-nao-corta-o-que-importa`), e
  `abrirFiltros` (em `testes/navegador.mjs`) fecha o cartão aberto antes de
  abrir outra seção, como a pessoa faria.

Prova: `a-gaveta-dos-filtros`, 51 conferências: a gaveta encostada na coluna e
da altura dela, os cartões pintados por cima da seção de baixo, os dois botões
do pé nas três seções (o "Selecionar todos" limitado à pesquisa), o clique
fora, o Esc em dois degraus, o "Pronto", e o celular a 390 e 360 (a tela
inteira, o cartão dentro dela, sem rolar de lado, alvos de 40).

### Os três filtros viraram três ícones (04/12)

Pedido do Rodrigo, com a foto da gaveta: *"Os usuários não gostaram,
preferem como estava antes, então, como só temos 3 tipos de filtros, tente
colocar eles separados, talvez como ícones, algo assim. Os usuários
reclamaram de "muitos cliques", então precisam ser menos cliques."*

| | a gaveta (02/12) | agora |
|---|---|---|
| onde | o botão "Filtros", que abria a gaveta à direita | **três ícones** na linha do telefone (`data-filtro-icone`): Responsável (pessoas), Tags (etiqueta) e Ordem (setas) |
| abrir uma lista | o botão, e depois a seção | **um clique** no ícone: a lista dele abre logo embaixo (`data-painel-de-filtros` com `data-filtro-secao`) |
| escolher | mexia no rascunho, e valia só no "Pronto" | **vale na hora**. Pessoa e etiqueta não fecham a lista (escolher várias é o comum); a ordem fecha |
| a ordem | 4 cliques (botão, seção, opção, Pronto) | **2 cliques** (o ícone e a opção) |
| fechar | o X, o "Pronto", o Esc em dois degraus | o mesmo ícone, outro ícone (troca a lista), o clique fora ou **um** Esc (o primeiro Esc ainda apaga o que foi escrito na pesquisa) |

- **O ícone ligado fica verde** e diz quantos estão escolhidos (`data-quantos-no-filtro`);
  o da ordem escreve "Antigas" ou "Esperando". O `aria-label` e o `title`
  dizem **sempre** o que vale, também sem filtro ("Ordem: Mais recentes
  primeiro"): é o contrato de 15/09 da ordem, de escrever em que estado está;
- **o conjunto** (`data-filtros-da-lista`, com `data-filtros-botao` e o
  `title` "Filtros ligados — …") continua dizendo os filtros ligados, que é
  de onde as provas leem;
- **dentro de cada lista, nada mudou**: a pesquisa, "Selecionar todos" e
  "Limpar selecionados", e os `data-` de antes;
- **saíram**: a gaveta, o rascunho (`rascunhoDosFiltros`), o "Pronto", o
  "Limpar filtros" e o X. As seções acima, de 02/12, são a história;
- **no celular**, cada ícone tem os 40 pontos de alvo de dedo, com margem
  negativa: a linha do telefone não cresce.

**As provas abrem e fecham pelos mesmos ajudantes** (`abrirFiltros`,
`escolherNoFiltro`, `aplicarFiltros`, em `testes/navegador.mjs`): abrir
clica no ícone; "aplicar" só fecha a lista. Foram INVERTIDAS, e não
apagadas, as cenas 2 e 2b de `a-fileira-de-icones-e-os-filtros` (a gaveta,
o "Pronto" e o X não voltam; a ordem em dois cliques; as tags valem na
hora), as do rascunho em `o-seletor-de-responsaveis` e em `ordem`. A
`a-gaveta-dos-filtros` saiu, com o que ela guardava conferido ao contrário
na cena 2 da `a-fileira`.

### "Quem participou da conversa" mora no ⋮ (05/12)

Pedido do Rodrigo, com a foto do alto da lista (o ícone de pessoas riscado e o
⋮ circulado): *"O filtro 'Quem participou da conversa' quero que remova o
ícone e inclua essa opção de filtro dentro do menu (três pontos)"*.

- **O ícone saiu da linha da marca.** Ficam a marca, "Nova conversa" e o ⋮;
- **no ⋮ entrou o item "Quem participou da conversa"** (`data-grupo="quem"`,
  antes de Configurações), com o desenho de pessoas e, com o filtro ligado, em
  verde e com quantas pessoas estão marcadas (`data-quantos-quem`). O `title`
  e o `aria-label` são os do ícone de antes;
- **o clique fecha o ⋮ e abre a mesma lista de sempre** (`data-menu-quem`),
  pendurada no canto do ⋮. Dentro dela nada mudou (Qualquer um / Todos juntos,
  a pesquisa, o Quazar, a Vanda, os números);
- **com o filtro ligado, o rastro na lista continua dizendo isso**
  (`rastroDeQuem`), que é o que mostra o filtro sem abrir o menu;
- **sem a função no banco, o item não aparece**, como o ícone não aparecia.

As provas abrem o filtro por `abrirQuem(page)`, e perguntam por ele com
`temOQuem` e `tituloDoQuem` (`testes/navegador.mjs`). A conferência de
`atendentes` que pedia o ícone entre "Nova conversa" e o ⋮ foi INVERTIDA.

## O funil é o quadro das três abas (02/12)

Pedido do Rodrigo, com a foto das abas: *"Hoje temos 'Novos', 'Em
Atendimento' e 'Finalizados'. Quero que isso seja o funil também, que um
esteja vinculado ao outro para podermos ter um outro tipo de visualização, que
é o funil estilo Kanban."* E três respostas dele: o funil de etapas antigo
**sai**; o quadro é **só para ver**; e ele mora **na tela das conversas**.

**Medido no banco em 02/12, só contando:** dos 1.877 cartões do funil de
etapas, 1.865 estavam em "Novo contato", 9 em "Em atendimento" e 3 em
"Proposta/acordo enviado". Nenhum funil com o Quazar ligado, nenhum funil de
telefone, nenhuma regra de acompanhamento. O funil de etapas estava parado.

| | |
|---|---|
| abrir | menu ⋮ do alto da lista → **Funil (quadro)** (`data-abrir-funil`, um botão nesta guia). Com uma conversa aberta, o mesmo item diz **Voltar ao funil (quadro)**; no quadro, **Ver as conversas em lista** |
| onde fica | no lugar do "Selecione uma conversa" (`quadroAVista`), enquanto nenhuma conversa está aberta. No celular, no lugar da lista e da barra |
| as colunas | **Novos**, **Em Atendimento** e **Finalizados** (`data-coluna-do-quadro`), os nomes e a ordem das abas (`ABAS_DA_SITUACAO`), com o número da aba (a conta do banco) |
| cada cartão | a foto, o nome, a hora, a prévia, "esperando há N dias" (`corDaEspera`), o responsável e as não lidas (`data-cartao-do-quadro`) |
| o clique | abre a conversa pela porta do histórico (`verConversaDoHistorico`), que leva a lista à aba dela. O Esc fecha a conversa, e o quadro volta |
| **Lista** | volta à lista (`data-voltar-a-lista`) |
| a escolha | guardada no navegador (`zorvin-vista-das-conversas` = `quadro` ou `lista`), como a ficha fixa |

- **As colunas são as abas, por construção**: cada uma pergunta ao banco pela
  `situacao` dela, do telefone aberto e dos responsáveis escolhidos no alto da
  lista, sem a arquivada e sem a conversa que nunca teve mensagem (a régua da
  lista). Uma conversa muda de coluna quando muda de aba, e só assim: quem
  decide a aba é o banco (script 028 da ponte);
- **Novos vem por quem espera há mais tempo**; as outras, a mais recente
  primeiro, como a lista. 40 cartões por coluna, com **Carregar mais**;
- **o quadro se relê quando a conta das abas muda** (ela é pedida de novo
  sempre que uma conversa muda de aba, pelo tempo real), sem apagar o que está
  na tela, e de minuto em minuto com a aba à vista. Sem um segundo canal;
- **só para ver**, e é decisão: mudar de coluna é responder, Finalizar ou
  Reabrir, na própria conversa. Um arrastar que pedisse a mudança seria uma
  segunda escrita da regra do banco;
- **o botão não entrou na fileira das abas nem na linha da marca**: as duas
  têm conta de largura fechada (330 de 336 pontos nas abas, com os números do
  escritório; o piso de 350 da linha da marca). O ⋮ da lista é onde estava o
  Funil antigo;
- **só com o 028** (`temSituacao`): sem as abas no banco, não há colunas.

### O funil de etapas saiu

- **Da tela, e não do banco**: o item do ⋮ que abria a guia do funil, a guia
  (`?tela=funil` passou a abrir as conversas), o selo da etapa na conversa e o
  menu dele, as Etapas do funil (com o Quazar do funil e os lembretes de
  acompanhamento) em Departamentos e acessos, o caminho no funil do histórico
  e o relatório do funil no Painel de números. Saíram `Funil.jsx`,
  `EtapasDoFunil.jsx`, `IaDoFunil.jsx` e `AcompanhamentoDaEtapa.jsx`; no
  `Painel.jsx`, `temFunil` virou a constante `false`, e o que perguntava pelas
  tabelas ficou desligado por ela;
- **as tabelas ficam no banco, sem uso** (`zorvin_etapas`, `zorvin_cartoes`,
  `zorvin_movimentos`, `zorvin_funis`, `zorvin_acompanhamentos`): nada foi
  apagado. O gatilho do 017 continua pondo o cliente novo num cartão, e as
  rodadas da ponte (o Quazar do funil e o acompanhamento) continuam
  perguntando ao banco e não acham nada a fazer. Desligá-las é uma PR da ponte,
  e apagar as tabelas é decisão do Rodrigo;
- **as sete provas do funil de etapas saíram** (`o-funil-de-etapas`,
  `o-funil-de-cada-telefone`, `a-ia-move-o-funil`, `o-relatorio-do-funil`,
  `o-caminho-no-funil`, `o-acompanhamento-por-etapa` e
  `o-funil-nao-se-desmancha-sozinho`), e a prova nova confere que o funil de
  etapas não volta. As vizinhas que passavam pelo funil foram **invertidas**:
  a etapa que não aparece (`a-auditoria-de-27-10`), o Painel com oito seções
  (`o-painel-de-gestao`), o F5 conferido na guia do Painel
  (`as-telas-abrem-numa-guia-nova`), e o quadro no lugar da tela do Funil
  (`a-revisao-do-leiaute`, `a-varredura-do-celular`, `a-pesquisa-nos-menus`).

As seções abaixo, do funil de etapas, são a história.

### O quadro é uma tela própria (10/12)

Pedido do Rodrigo: *"O funil (quadro) não dá para ser uma tela própria igual
temos a tela do painel? Com um botão para voltar para a visão de lista."*

- **O quadro ocupa a tela inteira**, no lugar da lista e da conversa
  (`data-coluna-da-lista` some também no computador). **Só a barra dos
  telefones fica ao lado**, para trocar de telefone;
- **"Ver em lista"** (`data-voltar-a-lista`, "Lista" no celular) volta, e a
  escolha continua guardada no navegador;
- **o cartão abre a conversa na visão de lista**, e fechar a conversa (Esc)
  volta ao quadro, como antes;
- **o filtro de responsáveis da lista continua valendo**, e o alto do quadro
  diz qual é (`data-subtitulo-do-funil`: "· só as conversas em que o
  responsável é você"). Para mudá-lo, "Ver em lista".
- **Nesta guia, e não numa guia nova**, e é decisão: o quadro depende do
  telefone e dos responsáveis escolhidos aqui, e o clique no cartão abre a
  conversa nesta mesma guia.

Prova: `o-funil-e-o-quadro-das-abas`, cenas 1 a 3.

### Uma conversa, uma coluna (10/12)

Pedido do Rodrigo, logo depois das seis colunas: *"Será que fica melhor se
separarmos para ter uma conversa apenas em uma das etapas?"* E, pedida a
recomendação: *"Pode fazer a mudança sim."*

| | agora |
|---|---|
| as colunas | **Novas, Em Atendimento, Finalizadas e Arquivadas** (os lugares): cada conversa em uma só |
| Falha | a marca "mensagem não saiu" no cartão (`data-falha-no-cartao`), com um filete vermelho, e o cartão sobe para o alto da coluna dele |
| Não lidas | o número verde no cartão, e em Em Atendimento as com mensagem por ler sobem logo depois das com falha (lidas à parte, então sobem mesmo fora da primeira página) |
| a faixa do alto | continua com as seis etapas. Clicar num lugar leva à coluna; clicar em **Não lidas** ou **Falha** (`data-aviso-da-faixa`, `aria-pressed`) **destaca** essas conversas (`data-destacado="sim"`) e esmaece as outras, sem tirar ninguém do lugar, com a frase `data-destaque-ativo` e "Ver todas" (`data-limpar-destaque`). O segundo clique desfaz |
| a lista | **não muda, e é decisão**: lá os seis ícones continuam filtros (uma conversa não lida aparece em Não lidas e em Em Atendimento, como no WhatsApp Web). Separar na lista esconderia as mais urgentes de Em Atendimento, e a conversa sumiria de Não lidas ao ser aberta |

- **"Não lidas" é a régua do ícone**: só Em Atendimento. A nova com mensagem
  por ler fica esmaecida no destaque.

Prova: `o-funil-e-o-quadro-das-abas`, cena 1 (as quatro colunas, cada
conversa numa só, a ordem no alto, as marcas, os números da faixa iguais aos
dos ícones, e o destaque de Falha e de Não lidas, desfeito pelo segundo clique
e pelo "Ver todas"). A sabotagem sem a falha no alto é pega.

### As seis etapas, numa tela premium (09/12)

Pedido do Rodrigo, com a foto dos seis ícones da lista: *"O funil (quadro
Kanban) precisa ter essas 6 etapas. Crie uma tela premium para o Kanban."*

| coluna (`data-coluna-do-quadro`) | o que entra |
|---|---|
| Novas, Em Atendimento, Finalizadas | as abas, pela `situacao`, como antes |
| **Não lidas** | as de Em Atendimento com mensagem por ler (a régua do ícone, 09/12) |
| **Falha** | as conversas cuja última mensagem nossa não saiu (`conversasComFalha`, a conta do ícone, recortada pelos responsáveis) |
| **Arquivadas** | a pasta de arquivadas, só onde ela existe (`comArquivada`) |

- **A ordem, os nomes e as cores são os dos ícones** (`ETAPAS_DO_QUADRO` e
  `CORES_DAS_ETAPAS`, em `abasDaSituacao.js`): o ícone da lista e a coluna
  não podem divergir. O número de cada coluna é o do ícone dela;
- **no alto, a faixa das etapas** (`data-faixa-das-etapas`): um cartão por
  etapa com o ícone e o número, e o clique leva até a coluna; embaixo, a
  barra (`data-barra-das-etapas`) com as quatro que são lugares (Novas, Em
  Atendimento, Finalizadas e Arquivadas), na proporção de cada uma;
- **as colunas** têm 288 pontos (86% da tela no celular), a faixa de cor da
  etapa, o ícone, a explicação e o número; carregando, três cartões
  esqueleto; vazia, o ícone e a frase; o cartão da Falha diz "mensagem não
  saiu" (`data-falha-no-cartao`);
- **o cartão sobe um pouco sob o mouse**, e não sobe com o menos movimento;
- **uma conversa pode estar em duas colunas** (Em Atendimento e Não lidas;
  uma das três abas e Falha): as duas últimas são filtros, como os ícones;
- **a seção é `position: relative`**: o "Carregando…" escondido, com
  `position: absolute`, escapava do quadro que rola e alargava a página do
  celular (medido: 1331 pontos numa tela de 390).

Prova: `o-funil-e-o-quadro-das-abas`, 55 conferências em seis cenas: as
colunas e os cartões (a arquivada e a conversa vazia de fora, o número da
aba); o clique, o Esc, a Lista e a escolha guardada; os responsáveis; a
conversa que muda de aba pelo tempo real; o celular a 390 e 360; e o funil de
etapas que não volta. As sabotagens tirando o recorte dos responsáveis, o
filtro da arquivada e a releitura pela conta são pegas.

## O funil de etapas (06/10)

Pedido do Rodrigo como segundo passo para CRM: *"pode começar pelo funil de
etapas"*. Decidido com ele: **um funil por departamento**, as etapas
sugeridas (Novo contato → Em atendimento → Aguardando cliente →
Proposta/acordo enviado → Acordo fechado → Em execução → Encerrado),
editáveis na administração, e **o cartão é o cliente**. Enquanto o Zorvin não
tem ficha própria, "cliente" é o **contato** (um número de WhatsApp): a mesma
pessoa por dois números são dois cartões — dito a ele antes de começar.

SQL: `sql/automaticos/017-o-funil-de-etapas.sql`, no repo da ponte, onde
estão as regras do banco (etapa não se apaga, o histórico é do gatilho, o
cliente novo entra sozinho na primeira etapa, quem vê o cartão é quem vê as
conversas dele).

### Onde ele mora na tela

| | |
|---|---|
| **a tela de colunas** | menu ⋮ do topo → **Funil** (`Funil.jsx`, `data-tela="funil"`), numa guia nova desde 02/11 (ver "As telas abrem numa guia nova") |
| **a etapa da conversa aberta** | na linha do número, ao lado do responsável — clicar troca a etapa, ou **"Pôr no funil"** |
| no celular | a linha só diz a etapa — escrita onde cabe, e a bolinha da cor dela quando não cabe (27/10) —; trocar é pelo ⋮ ("Etapa no funil") |
| **as etapas** | administração → aba Estrutura → *Etapas do funil* (`EtapasDoFunil.jsx`) |

**Mover tem dois caminhos, arrastar e a lista "Mover para…" do cartão.** A
lista não é enfeite: arrastar não funciona no celular nem por teclado, e um
funil que só se move com mouse deixa metade da equipe sem mexer nele.

**O cartão mostra o que decide o próximo passo**: nome, número, não lidas,
*"nesta etapa há N dias"* e o *"esperando há N dias"* da lista, com a mesma
cor. Clicar abre a conversa — no telefone dela, mesmo que não seja o aberto
(`verConversaDoHistorico`). **Desde 02/11 ela abre noutra guia**, e o funil
fica onde estava.

**O cartão numa etapa DESATIVADA não some**: vai para a coluna *"Em etapas
desativadas"*, no fim, até alguém movê-lo. Escondê-lo seria o cliente sumindo
do funil por uma decisão de configuração, sem ninguém ter mexido nele.

**Mover é otimista e VOLTA na recusa**, e a frase diz por quê — com o código
quando houve erro, e *"o banco não deixou"* quando foi recusa calada
(`naoGravouNada`). Nunca *"foi para…"* sem ter ido.

**"Trazer conversas"** (só quem administra) põe na primeira etapa quem
conversou nos últimos N dias e ainda não está no funil, e **diz quantos** —
o número sai do banco, e não da tela.

**`temFunil` tem três estados**, como `temTratada`: sem o 017 nada aparece —
nem o item do menu, nem a etapa na conversa, nem a seção da administração. A
leitura que FALHA diz que falhou, com o código, e não vira *"o funil está
vazio"* (armadilha nº 2).

**Os cartões vêm em páginas de 1000**, até cinco, e passando disso a tela
DIZ que cortou: o PostgREST corta calado, e um funil cortado se leria como
completo.

**Cartão e coluna são FUNÇÕES que desenham, e não componentes declarados
dentro de `Funil`.** Componente declarado ali dentro é um tipo novo a cada
desenho; o React trocaria o elemento inteiro, e a releitura de 30 segundos
no meio de um arraste mataria o arraste. O id arrastado também mora num
espelho (`arrastandoRef`), além do `dataTransfer`.

### Duas armadilhas da prova

**`dragTo` para uma coluna fora da tela não dispara NADA** — medido, zero
eventos, nem o `dragstart`. A prova reprovava o arraste, e o arraste
funcionava: com o mouse passo a passo (`mouse.down` / `move` com `steps` /
`up`) e uma coluna à vista, passa. Quem arrasta de verdade arrasta para o que
está vendo.

**Quem não administra precisa de permissão na semente.** Sem nenhuma linha
em `permissoes` a bancada não deixa ver telefone nenhum, e a prova esperava
para sempre por uma lista de conversas que não ia aparecer.

Prova: `o-funil-de-etapas`, 58 conferências, **8 sabotagens e 8 pegas**
(o cartão que não volta na recusa; a coluna das desativadas sumindo; o menu
sem o script; o "trazer" sem dizer quantos; a falha de leitura virando funil
vazio; a conversa oferecendo etapa desativada; "parar de usar" apagando; a
recusa calada dizendo "foi para…").

~~**Ainda em aberto:** o histórico de movimentos do cliente na tela.~~
**Feito** — ver "O caminho do cliente no funil", mais abaixo. ~~E o
relatório do funil.~~ **Feito** — ver logo abaixo.

### O relatório do funil (07/10)

Pedido do Rodrigo logo depois do funil: *"quantos em cada etapa, quanto tempo
em cada uma"*. **Uma seção do Painel de números**, entre o relatório por
responsável e o "Já tratei", embaixo da mesma barra de filtros. A conta é do
banco (`zorvin_relatorio_funil`, script 019 da ponte).

**Duas perguntas na mesma tabela, e a seção diz qual é qual:**

| coluna | pergunta | usa o período? |
|---|---|---|
| Agora · Há quanto tempo · Mais parado | o que ESTÁ em cada etapa hoje | não |
| Entraram · Saíram · Tempo na etapa | o que ACONTECEU no período | sim |

**O tempo na etapa é o de quem SAIU**, e sai dos movimentos: da última
chegada à etapa até a saída, do mesmo cliente no mesmo funil. Quem ainda
está lá não terminou de passar por ela — somar o "até agora" dele puxaria o
número para baixo justamente nas etapas em que os cartões empacam; esse
tempo aparece à parte, em "há quanto tempo". **Mediana na tela, média no
`title`**: um cliente esquecido um mês puxa a média e não a mediana.

**Só aparecem os departamentos em que a pessoa vê alguma conversa** — o
funil de um departamento que ela não atende viria zerado, e zerado se lê
como "ninguém". E **o departamento sem cartão nem movimento vira uma linha
só**, e não sete linhas de zero: a primeira foto da bancada mostrava quatro
tabelas zeradas antes da que importava.

**O filtro de telefone** vira "os clientes que conversam por este telefone",
no funil do departamento dele. **Etapa desativada** só aparece se ainda tem
cartão ou movimento no período.

**A bancada passou a imitar o gatilho do 017**: todo cartão que nasce, muda
de etapa ou sai deixa uma linha em `zorvin_movimentos`, e mudar de etapa
carimba `movido_em`. Sem isso o relatório só teria o que a semente plantou, e
a cena do caminho inteiro (mudar a etapa na conversa e ver no relatório) não
mediria nada.

Prova: `o-relatorio-do-funil`, 38 conferências, **7 sabotagens e 7 pegas**
(o tempo de quem ficou no lugar do de quem saiu; a falha virando funil vazio;
o administrador sem o aviso do script; o período ignorado; o telefone que não
recorta; a seção sem dizer o que é de agora; a tabela de zeros). E cinco no
SQL, num Postgres de verdade, as cinco pegas — uma vazou primeiro: tirar a
regra "a chegada é ANTES da saída" passava, porque nenhum cliente da cena
voltava a uma etapa onde já tinha estado. Entrou o cliente que volta.

### O caminho do cliente no funil (07/10)

Pedido do Rodrigo depois da auditoria: ver **por onde o cliente passou** no
funil. O banco guardava cada passo desde o 017 (`zorvin_movimentos`: de qual
etapa para qual, quem e quando) e a tela mostrava só **onde ele está** —
não por onde passou, quem o moveu nem quanto tempo ficou parado em cada
etapa, que é o que se pergunta antes de cobrar alguém por um acordo que não
anda.

**Mora no "Histórico de atendimento"**, numa seção *Caminho no funil*, entre
o "Já tratei" e a lista de telefones — o mesmo lugar do que já se fez por
esta pessoa. **Nenhum SQL e nenhuma rota nova**: a regra de leitura dos
movimentos (`zorvin_ve_no_funil`) já libera os dos departamentos em que a
pessoa vê alguma conversa do cliente.

**Um caminho por departamento**, o mexido por último primeiro, com *"Agora
em X · há N dias"* ou *"Fora do funil agora"* no alto e os passos do mais
recente ao mais antigo. Cada passo diz quem moveu — **"O Zorvin"** quando o
cliente entrou sozinho, ao escrever pela primeira vez (`quem` nulo no
gatilho); **"Você"**; ou o nome do colega.

**"Ficou N dias em X" é da ÚLTIMA chegada a X até a saída**, no mesmo
departamento — a régua do relatório do funil (script 019), aplicada a um
cliente. **Sem chegada conhecida, o tempo não é inventado**: fica fora, e a
entrada no funil nunca diz "ficou". A conta mora em `caminhoNoFunil.js`, e
não dentro da tela, porque a prova e a tela leem a mesma.

**As etapas são lidas pelo id** do que está no caminho, e não pelo
departamento aberto: o caminho tem etapas desativadas (que continuam tendo
nome, e é por isso que não se apagam) e de outros departamentos.

**Três estados, como o "Já tratei" do histórico:** sem o 017 a seção não
existe; a leitura que falha — dos movimentos ou das etapas — diz que falhou,
com o código, e **nunca** vira "ainda não passou pelo funil" (armadilha nº
2); e o caminho vazio é dito. Quem não administra lê que o caminho é **dos
departamentos que atende**: a regra do banco recorta, e a lista recortada não
pode se ler como inteira.

**E a seção acompanha o clique:** mudar a etapa ou tirar do funil com o
histórico daquele cliente aberto relê o caminho.

Prova: `o-caminho-no-funil`, 39 conferências, **9 sabotagens e 9 pegas** (a
chegada que conta a PRIMEIRA passagem e não a última; a falha virando caminho
vazio; a seção que não relê depois de mudar a etapa; a entrada sozinha
atribuída a uma pessoa; o caminho do mais antigo ao mais recente; os passos
de outro cliente; a seção aparecendo sem o funil; o tempo inventado sem
chegada; a falha das etapas ignorada). **Três vazaram na primeira escrita, e
eram minhas:** duas mexiam em linhas que o resto do código conserta sozinho
(a régua de 25/09), e a terceira sabotava um nome que o texto da entrada não
usa. Refeitas como defeitos de verdade, as três pegam. **E o `innerText` de
um nome com bolinha** (bloco em linha) quebra linhas que a tela não mostra:
a prova normaliza o espaço antes de comparar frases.

### O funil de cada telefone (02/11)

Pedido do Rodrigo, junto com o funil movido pela IA: *"Haverão etapas
diferentes no funil de cada departamento, ideal também ter a opção de funil
para cada telefone."* Medido em 02/11: o Sucesso do Cliente tem cinco
telefones com trabalhos que não se parecem — SAC (871 clientes), SDC CCR
(280), Subsídio Emenda (241), Audiências (232) e Sucesso do Cliente (31). Num
funil só, a jornada de quem recebe um aviso de audiência e a de quem pede a
segunda via teriam de caber nas mesmas colunas.

**A opção é por telefone, e o padrão é o de sempre**: todo telefone usa o funil
do departamento até alguém dar a ele um funil próprio. A conta é do script 043
da ponte (`zorvin_funis` e `advogado_id` nas três tabelas do funil, ver o
CLAUDE.md dela).

| onde | o que mudou |
|---|---|
| a conversa aberta | a etapa é a do funil do telefone, se ele tiver um; senão a do departamento |
| a tela de colunas | a escolha do alto lista o funil de cada departamento e, logo abaixo, o de cada telefone que tem o seu ("Sucesso do Cliente · Audiências"); abre no funil do telefone aberto na barra |
| Etapas do funil (administração) | dentro de cada departamento, cada telefone, com "usa o do departamento" ou "funil próprio"; **Criar um funil só para este telefone** e **Voltar a usar o funil do departamento** |
| o caminho do histórico | um caminho por FUNIL, com o nome dele |
| o relatório do funil | um bloco por funil |

**Um funil é um par (departamento, telefone)**, e o telefone nulo é o funil do
departamento. As contas moram em `src/funis.js` (`funilDoTelefone`,
`telefonesDoFunil`, `listaDeFunis`, `nomeDoFunil`, `noFunil`), e nenhuma tela
decide sozinha: divergir aqui seria a etapa da conversa ser de um funil e o
cartão da tela de colunas ser de outro.

**Criar o funil de um telefone** (`zorvin_funil_do_telefone`, pela
administração): as etapas nascem copiadas das do departamento, e os clientes
dele no funil do departamento ganham cartão no novo, **na etapa de mesmo
nome**. Quem foi tirado do funil não volta. O cartão do departamento não é
apagado: o de quem só fala com aquele telefone fica guardado, sem aparecer, e
volta se o funil próprio for desligado. **A frase sai do que o banco
devolveu** ("7 etapas copiadas do departamento, e 2 clientes… ganharam cartão
nele"), e não de uma conta daqui. Ela fica em verde, na seção, e não na faixa
de erro da administração.

**Voltar ao funil do departamento não apaga nada**: quem só tinha cartão no
funil do telefone ganha um no do departamento, e o funil do telefone fica
guardado, com os cartões, para quando voltar.

**`funilConv` tem três estados**, pela régua de `temVantoro.js`: o funil;
`null` sem funil (grupo, telefone sem departamento); `undefined` ainda não se
sabe — a lista dos funis não chegou, ou não deu para ler. **No terceiro, a
etapa não é lida nem oferecida**: com o funil errado, a conversa das Audiências
mostraria, e mudaria, o cartão do funil do departamento. A leitura que falha é
DITA no menu da etapa e na tela de colunas (`data-falha-dos-funis`), e não vira
"nenhum telefone tem funil próprio".

**Sem o 043, nada muda**: `lerFunisDosTelefones` diz que a tabela não existe, e
nenhuma consulta menciona a coluna do telefone (`noFunil` só a usa com o 043) —
num banco sem ela, a consulta morreria com 42703.

**O cartão posto pela conversa nasce no funil que ela mostra**: o do telefone
leva `advogado_id`. **"Trazer conversas" no funil de um telefone** manda
`p_telefone`; no do departamento manda só departamento e dias, a chamada que o
banco de antes também entende. **O clique no cartão** abre a conversa por um
telefone DESTE funil: no do departamento, nunca pelo telefone que tem o seu.

**Os funis são relidos quando a administração fecha**, como as etapas: é lá
que um telefone ganha ou perde o funil próprio.

**A bancada aprendeu o 043**: `zorvin_funis`; `__SEM_FUNIS_DOS_TELEFONES` (a
tabela que falta e a coluna `advogado_id` recusada com 42703 nas três tabelas);
a regra de leitura que esconde o cartão guardado do departamento (só quando a
pessoa conversa no departamento SÓ com telefones de funil próprio — o cartão de
um cliente sem conversa, que as provas de antes plantam, continua aparecendo);
o movimento com o telefone; o "trazer" com `p_telefone`;
`zorvin_funil_do_telefone`; e o relatório por funil.

**E a prova pegou um defeito de desenho, no banco, antes da PR.** O histórico
do funil do departamento sumia junto com o cartão guardado: o caminho de quem
só fala com as Audiências mostrava só o funil novo. O 043 passou a deixar o
passo do departamento com a regra do 017 — o cartão guardado some da tela; por
onde o cliente já passou, não.

**A escolha do funil do departamento continua sendo o número sozinho**
(`chaveDoFunil`: "3", e "3|<telefone>" o de um telefone). A primeira escrita
usava "3|" também para o departamento, e a prova `o-funil-de-etapas` reprovou:
quem escolhe o departamento pelo número, como ela faz, passou a cair noutro
departamento sem nada dizendo isso.

**Duas mentiras da bancada, achadas nesta rodada:**

- **o cartão posto pela tela nascia sem data.** No banco, `criado_em` e
  `movido_em` nascem em `now()`, e o gatilho do 017 grava `movido_por`. Na
  bancada eles ficavam vazios, e o relatório do funil da bancada estourava
  ("Invalid time value") ao ler a data do cartão que a conversa acabou de pôr
  no funil. Hoje a bancada dá a eles o padrão do banco;
- **o filtro `is` não contava como pedir a coluna.** O PostgREST recusa
  `advogado_id=is.null` com 42703 num banco sem a coluna; a bancada filtrava
  sem reclamar. A sabotagem que fazia o painel perguntar pelo telefone num
  banco sem o 043 **vazou** por isso. Hoje `is` e `not` contam como pedir a
  coluna, como `eq` e `in` já contavam.

Prova: `o-funil-de-cada-telefone`, 58 conferências. **20 sabotagens e 20
pegas**, todas limpas, rodadas em cópias e lidas uma a uma:

- o painel de antes inteiro (30 reprovações);
- **a conversa:** a consulta pedindo o telefone mesmo sem o 043 (a que vazou
  antes de a bancada aprender o `is`); o funil próprio do telefone ignorado
  (12); a falha dos funis virando "nenhum telefone tem funil próprio"; a falha
  virando "lendo" para sempre; o cartão posto pela conversa sem o telefone;
- **a tela de colunas:** abrindo no funil do departamento (8); "Trazer" sem o
  telefone; o funil do departamento com os telefones de funil próprio; a lista
  do alto sem os funis dos telefones (8); sem o aviso da falha dos funis;
- **a administração:** sem os telefones (26); o telefone sem funil próprio sem
  o aviso de que usa o do departamento (25); a etapa nova do funil do telefone
  sem o telefone; a frase do que o banco fez apagada ao reler; sem reler os
  funis ao fechar a administração (13); o funil do departamento escolhido por
  "3|" (pega pela `o-funil-de-etapas`);
- **o caminho e o relatório:** o caminho por departamento; o relatório sem o
  nome do telefone;
- **e a bancada:** o cartão posto pela tela sem as datas.

### A IA move o funil (02/11)

Pedido do Rodrigo, junto com o funil de cada telefone: *"funil movido pela
IA"*. Decidido com ele: a IA muda a etapa **sozinha**, o cartão diz que foi
ela e por quê, e qualquer pessoa desfaz arrastando de volta. Por enquanto, só
no Sucesso do Cliente. **Quem lê e decide é a ponte** (script 044 e a rodada
`moverOFunilComAIA`, ver o CLAUDE.md dela); a tela liga, desliga e mostra.

| onde | o quê |
|---|---|
| Etapas do funil (administração) | a chave **"A IA move os clientes de … de etapa"**, por funil (`IaDoFunil.jsx`, `data-ia-do-funil`), com **Ler todos de novo**; e a **descrição** de cada etapa (`data-etapa-descrever`) |
| o cartão do funil | "**IA:** o porquê", em até duas linhas (`data-cartao-pela-ia`) |
| a conversa | a marca da IA no selo da etapa (`data-etapa-pela-ia`), e o porquê no menu dela (`data-motivo-da-ia`) |
| o caminho do histórico | "**A IA** moveu de X para Y", com o porquê (`data-motivo-no-caminho`) |

**Desde 05/11 a tela chama a IA do funil de Quazar**, com o rosto dele no
lugar das estrelinhas e do robô — ver "A IA do funil também é o Quazar
(05/11)", logo abaixo. A tabela acima é a de 02/11.

**A chave é de cada funil de verdade**: o do departamento, ou o de um
telefone com funil próprio. O telefone que usa o funil do departamento não
tem chave. A frase de ligar diz o número que o **banco** devolveu ("a IA vai
ler os 871 clientes deste funil"), e não uma conta daqui. A falha é dita com o
código, e a chave fica como estava.

**A descrição da etapa é o que a IA lê** para saber o que a etapa quer dizer:
"Proposta enviada" sozinha diz menos do que "mandamos a proposta e esperamos
a resposta do cliente". Até 500 caracteres, numa linha; vazia vira nula.

**A ponte que não move o funil é DITA, e a chave fica**, e é a régua daqui —
ao contrário do "Resumir", que some. `avisoDaIaDoFunil` (em `copiloto.js`)
diz qual é o caso: a ponte de antes desta função (respondeu sem falar do
funil), a ponte sem a chave da Anthropic, ou `FUNIL_IA=desligada`. Esconder a
chave deixaria quem administra sem saber por que nada acontece — e ela fica
guardada, valendo assim que a ponte puder. A dúvida (a pergunta que falhou)
não vira aviso.

**O motivo da IA só fala da etapa que ela escolheu.** Uma pessoa que move o
cartão apaga o motivo: no banco é o gatilho do 044 que apaga; na tela, o
quadro já o tira junto com a etapa, e o menu da conversa avisa ("escolher
outra etapa apaga este motivo"). E quem escreve o motivo é só a ponte: o
gatilho desfaz o que a tela mandar.

**Sem o 044, nada aparece**: a chave pergunta pela coluna `ia_ligada` (a que
falta, ou a tabela, sem o 043, é o único "não tem"), e as descrições
perguntam por `descricao` uma vez, quando a seção abre. Os cartões e o caminho
só mostram o "IA" quando o banco manda o motivo.

**A bancada aprendeu o 044**: as colunas (com `__SEM_IA_DO_FUNIL` tirando
todas, e sem o 043 também não há 044); o gatilho que não deixa a tela escrever
o que é da IA e apaga o motivo quando a tela muda a etapa; o passo de gente
com `pela_ia: false`; e `zorvin_ia_do_funil`, com as regras da função do
banco (quem administra, o funil do telefone em uso, duas etapas, a linha do
departamento, ler de novo, o número de clientes). As chamadas ficam em
`__CHAMADAS_IA_DO_FUNIL`.

Prova: `a-ia-move-o-funil`, 57 conferências, com a ponte fingida pela prova
(a de agora, a de antes, a sem a chave da Anthropic e a com
`FUNIL_IA=desligada`). As vizinhas passam sem mudança: as quatro do funil, as
tarefas, o copiloto, o resumo, o assunto do Finalizar, a auditoria de 27/10,
o cabeçalho e os menus que cabem na janela.

**21 sabotagens e 21 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro, o da PR #299 (31 reprovações);
- **a chave:** a coluna que falta virando falha (a chave aparece sem o 044);
  a chave que some quando a ponte não move o funil (6); a ponte de antes não
  dita; a ponte que não fala do funil lida como "move o funil"; ligar sem o
  telefone; a frase com um número que não é o do banco; "ler de novo" sem
  pedir de novo; a falha deixando a chave no que se pediu; a chave no telefone
  que usa o funil do departamento;
- **a descrição:** descrever sem o 044; sem arrumar os espaços; a vazia
  gravada como texto vazio;
- **o cartão e a conversa:** o cartão sem o "IA"; mover pelo quadro sem apagar
  o motivo na tela; o menu da etapa sem o porquê; o selo sem a marca da IA;
- **o caminho:** sem saber que foi a IA; sem o porquê;
- **e a bancada:** sem o gatilho do 044 (a pessoa que move não apaga o
  motivo); o passo de gente dito da IA.

### A IA do funil também é o Quazar (05/11)

Pedido do Rodrigo, logo depois de o Copiloto virar o Quazar: *"Pode trocar a
IA do funil para Quazar também."* Na entrega do nome (PR #319, a v3.19) a IA
do funil tinha ficado de fora, de propósito: ela é outra rodada da ponte
(`moverOFunilComAIA`), e não o assistente que conversa com a equipe. Para
quem olha a tela, é a mesma IA do Zorvin, e dois nomes fariam pensar em dois
programas.

| onde | antes | agora |
|---|---|---|
| o cartão do funil | estrelinhas e "**IA:** o porquê" | o rosto de 14 pontos e "**Quazar:** o porquê"; o `title` diz "O Quazar pôs aqui: …" |
| o selo da etapa, na conversa | estrelinhas, e "(a IA pôs aqui)" no `title` | o rosto de 14 pontos, e "(o Quazar pôs aqui)" |
| o menu da etapa | estrelinhas e "A IA pôs aqui:" | o rosto de 16 pontos e "O Quazar pôs aqui:" |
| o caminho do histórico | uma bolinha com as iniciais de "A IA", e "A IA moveu…" / "A IA pôs no funil…" | o rosto de 24 pontos no lugar da foto, "O Quazar moveu…" / "O Quazar pôs no funil…", e o rosto no porquê |
| Etapas do funil (administração) | o robô e "A IA move os clientes de … de etapa" | o rosto de 20 pontos e "O Quazar move…", na chave, na explicação e em cada frase (ligar, ler de novo, desligar, e as três falhas) |
| o botão de descrever a etapa | "é o que a IA lê" | "é o que o Quazar lê" |
| os avisos da ponte que não move o funil | "a IA não move ninguém" | "o Quazar não move ninguém" (a ponte sem a chave, a de antes e a com `FUNIL_IA=desligada`) |

**E três frases que a PR do nome não viu**: as respostas vazias do copiloto
(`pedirSugestao`, `pedirAjuste` e `pedirResumo`, em `copiloto.js`) diziam "A
IA não devolveu…". Elas são do PAINEL, e não da ponte, e nenhuma cena da
prova do Quazar mandava uma resposta vazia. Hoje dizem "O Quazar não
devolveu…".

**O que não muda:** os `data-*` das provas (`data-cartao-pela-ia`,
`data-etapa-pela-ia`, `data-motivo-da-ia`, `data-ia-do-funil`…), as colunas do
banco (`ia_motivo`, `pela_ia`, `ia_ligada`), o nome da variável `FUNIL_IA`
(ela aparece escrita na frase, porque é o nome que se procura na Render), o
rótulo do console (o terceiro argumento de `comOCodigo`, que não vai à tela)
e os comentários do código. **A ponte não mudou**: o que ela manda é o
porquê, nas palavras da IA, e os avisos sobre ela são escritos aqui
(`avisoDaIaDoFunil`).

**A prova olha só o que é do Quazar.** Em cada lugar ela confere o nome
escrito, o rosto PINTADO (`elementFromPoint`) e do tamanho certo, e que nada
ali diz "IA" — nem o texto, nem um `title`, nem um `aria-label` (a palavra
inteira: `FUNIL_IA` não conta). Os clientes da prova se chamam "IA CLIENTE…",
e uma varredura da tela inteira acharia o nome deles.

**E ela ganhou quatro frases que nenhuma cena exercitava:** a falha de
desligar; a leitura da chave que falha (`__RECUSAR_LEITURA`, posta só depois
de o painel abrir, porque a lista de funis da conversa lê a mesma tabela); o
funil do telefone sem cliente para ler; e a entrada no funil feita pelo
Quazar (a cena 8b). Essa entrada é plantada: o banco não produz hoje esse
passo, porque o Quazar só move quem já está no funil, e o ramo existe na
tela.

**A primeira rodada reprovou o rosto certo, fora da vista.** A seção da
administração mora abaixo da dobra da janela, e no ponto do rosto o
`elementFromPoint` não achava nada. Hoje a conferência traz o rosto à vista
antes de medir (`scrollIntoView`), como quem rola até ele.

Provas: `a-ia-move-o-funil`, agora com 94 conferências (eram 57 em 02/11);
`o-assistente-se-chama-quazar`, 115 (as duas respostas vazias); e
`o-resumo-da-conversa`, 82 (a frase do resumo vazio, invertida). As
vizinhas passaram sem mudança: as cinco do funil (etapas, caminho, cada
telefone, relatório e o que não se desmancha), o acompanhamento por etapa, as
tarefas, o responsável, o copiloto (sugerir e aprender), a auditoria de
27/10, o cabeçalho, o celular e as telas.

**33 sabotagens e 33 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma (e a cópia de controle, sem sabotagem nenhuma, passou inteira):

- o painel de antes inteiro (36 reprovações — é o pedido reproduzido), e o
  nome trocado na constante (22);
- **o cartão:** "IA:" de volta; o `title` com "A IA pôs aqui"; as
  estrelinhas no lugar do rosto; o rosto maior;
- **a conversa:** o menu da etapa com "A IA pôs aqui:" e com as estrelinhas;
  o selo com "(a IA pôs aqui)" no `title`, com as estrelinhas de volta (3) e
  com "a IA" no `aria-label`;
- **o caminho:** "A IA moveu"; "A IA pôs no funil" (só a cena 8b pega); a
  bolinha com as iniciais no lugar do rosto (4); as estrelinhas no porquê;
- **a administração:** o título (3), o robô de volta, a chave e a explicação
  (3) dizendo "a IA"; e cada frase com "a IA": ligar, ler de novo, desligar,
  o funil sem cliente, a falha de ligar, a falha de desligar e a leitura que
  falha. As três últimas e a do funil sem cliente só as conferências novas
  pegam;
- **descrever a etapa** com "é o que a IA lê";
- **os três avisos da ponte** com "a IA";
- **e as respostas vazias** do copiloto: a sugestão e a mensagem refeita
  (pela prova do Quazar) e o resumo (pela do resumo).

## As tarefas do Zorvin saíram; o lembrete vem da OS do Vantoro (02/12)

Pedido do Rodrigo: *"Essas tarefas eu prefiro que sejam zeradas todas as que
existem atualmente, e que elas de alguma forma sejam vinculadas às tarefas que
temos no Vantoro... O Zorvin puxar a OS, que é algo que já faz e mostra na
'Ficha no Vantoro' mas também aparecer se caso houver tarefas atrasadas um
lembrete, vinculado a essa opção."* Decidido com ele: apagar todas, tirar o
"Lembrar" e a tela de Tarefas (com o sino), e avisar todas as atrasadas.

| onde | agora |
|---|---|
| as tarefas do banco | **apagadas** pelo script 081 da ponte (602 em 02/12, 566 criadas pelo Quazar); a nota do Quazar continua, sem tarefa |
| o "Lembrar", o selo da tarefa, o sino e a tela de Tarefas | **saíram** (`temTarefas = false`, pela régua do `temFunil`); `?tela=tarefas` abre as conversas |
| o alto da conversa | a faixa vermelha **"N tarefas atrasadas na OS"** (`data-aviso-da-os`), com a mais antiga e o prazo, e "Ver na ficha" |
| a Ficha no Vantoro | cada pendência da OS diz o prazo (`data-prazo-da-pendencia`), e a atrasada diz "atrasada, prazo …" em vermelho (`data-atrasada="sim"`) |

- **A conta é do Vantoro** (PR #647 de lá): cada pendência da OS manda `prazo`
  e `atrasada`. Um Vantoro de antes não manda `atrasada`, e aí não há faixa: a
  falta não se lê como "nada atrasado" (`src/tarefasDaOs.js`);
- **a pergunta é a da faixa do repasse** (`lerFichaInteira`, uma por cliente a
  cada cinco minutos), e a resposta guarda de qual cliente é;
- **o clique abre a ficha e rola até a caixa da OS** (`data-os-na-ficha`);
- **sem Vantoro, e no contato sem ficha, nada**: nem faixa, nem pergunta.

**As seções abaixo, das tarefas e do acompanhamento por etapa, são a
história.** A cena 10 de `a-auditoria-de-07-10` foi INVERTIDA, e não apagada.

Prova: `as-tarefas-atrasadas-da-os`, 41 conferências: a conta direto na
função; a faixa pintada com quantas e a mais antiga; o clique que abre a ficha
na caixa da OS, com o prazo de cada pendência; sem atrasada, o Vantoro de
antes, sem OS e sem ficha (sem faixa e sem pergunta); o sino, o "Lembrar" e
`?tela=tarefas` que não voltam; o celular a 390; e sem Vantoro.

### O código das tarefas e do funil de etapas saiu (05/12)

Pedido do Rodrigo, depois da revisão geral: *"Pode remover esses pedaços de
código que sobraram"*. Desde 02/12 as tarefas e o funil de etapas estavam
desligados por duas constantes (`temTarefas` e `temFunil`, sempre falsas), e
o código continuava lá, sem rodar.

- **Saíram do `Painel.jsx`** (umas 1.250 linhas): os estados, as leituras e os
  menus da etapa e das tarefas da conversa, o selo dos dois na linha do
  número, o sino e o item "Tarefas" do ⋮, o filtro "Com tarefa para hoje", o
  aviso na hora dos lembretes, a tela de Tarefas e a janela de criar tarefa, o
  "Caminho no funil" do histórico, o aviso entre guias do funil e das tarefas,
  a pílula da ordem de antes dos filtros em ícone (`controleDaOrdem`) e o seu
  menu, e o que só eles usavam;
- **saíram os arquivos** `Tarefas.jsx`, `NovaTarefa.jsx`, `tarefas.js`,
  `funis.js`, `caminhoNoFunil.js` e `acompanhamento.js`;
- **e umas sobras pequenas**: a lista de emojis de antes do `Emojis.jsx`, o
  número de não lidas da aba e dos grupos que ninguém mostrava, e importações
  sem uso em `FichaVantoro.jsx`, `PainelNumeros.jsx` e `PalavrasDaCasa.jsx`;
- **fica, e é decisão**: o endereço `?conversa=…&tarefa=…` continua abrindo a
  conversa (a guia antiga de um lembrete não quebra), e as tabelas continuam
  no banco, sem uso. Os `catch (_)` sem uso e o `import React` são o jeito da
  casa, e não sobra;
- **nada muda na tela**: as provas que conferem que as tarefas e o funil de
  etapas não voltam passaram sem mudança.

As seções abaixo citam funções que já não existem: são a história.

## Tarefas e lembretes (06/10)

Pedido do Rodrigo como terceiro passo para CRM: *"pode começar pelas tarefas
e lembretes"*. Responsável e funil dizem de quem é o cliente e em que pé ele
está; faltava **quando agir de novo** ("ligar na quinta para confirmar o
acordo") — que hoje fica na cabeça de quem atende, e o cliente esfria no dia
em que ela esquece.

**Decidido com ele:** quem vê a conversa vê as tarefas dela (a equipe do
telefone, para um colega cobrir quem faltou); uma tela própria **mais** um
filtro na lista; e **só quem recebeu a tarefa é avisado** na hora.

SQL: `sql/automaticos/018-tarefas-e-lembretes.sql`, no repo da ponte. As
contas de "atrasada / hoje / próxima" e do aviso moram em **`tarefas.js`**,
e é a MESMA régua na conversa, na tela, no filtro e no cartão do funil —
quatro contas divergiriam.

### Onde ela mora na tela

| | |
|---|---|
| **criar e ver as da conversa** | na linha do número, depois da etapa: o selo diz a PRÓXIMA (vermelho atrasada, âmbar hoje) ou oferece **"Lembrar"**; no celular a linha só diz a próxima — escrita onde cabe, e o sino quando não cabe (27/10) —, e criar é pelo ⋮ |
| **a janela** | `NovaTarefa.jsx` — o que fazer, para quem (começa em você), quando; o mesmo desenho da janela de agendar |
| **a tela** | o **sino da barra lateral**, com o número de atrasadas + hoje (vermelho se alguma atrasou); também no menu ⋮ do topo. Abre numa guia nova desde 02/11 |
| **o filtro** | "Com tarefa para hoje", na gaveta da fita — de qualquer pessoa, porque quem vê a conversa vê as tarefas dela |
| **o funil** | o cartão diz a tarefa aberta mais urgente do cliente |

**A tela (`Tarefas.jsx`) tem duas abas, e a diferença é de pergunta:**
*Minhas* (atrasadas, hoje, próximas, e as concluídas dos últimos sete dias,
para desfazer um clique errado) e *Da equipe* (tudo o que está aberto nas
conversas que eu vejo, com a conta de cada pessoa no alto — é a cobrança da
fila, e a ordem é de quem tem mais atrasada).

### O aviso na hora

**É do painel**, e não do banco: o navegador de quem recebeu relê as
próprias abertas **de 30 em 30 segundos** e, vencida uma, toca o som que a
pessoa escolheu para as mensagens, mostra a tarja (pela mesma chave de
`notificarDesktop`) e escreve o lembrete na faixa.

**Toca uma vez só por navegador** (`zorvin-tarefas-avisadas`, no
`localStorage`): recarregar não toca de novo, e duas abas não tocam duas
vezes. **A chave é o id mais a hora**: adiar a tarefa para amanhã é um
lembrete novo, e toca de novo.

**A vencida há mais de 12 horas não toca ao abrir**: doze tarefas de ontem
tocando juntas às 8h é susto, e não aviso. Ela continua no número vermelho
e na tela.

**O número da barra conta atrasadas e de hoje**, e não as de amanhã: um
número que nunca zera se aprende a não ler.

### Três decisões pequenas

- **Apagar existe e pergunta antes**; "concluída" é para o que foi feito.
- **A falha ao criar fica NA JANELA**, que continua aberta com o que foi
  escrito. Na faixa de aviso ela ficaria por baixo do fundo escuro da
  janela, e o clique pareceria mudo.
- **Toda gravação relê tudo o que conta tarefas** (`tarefasMudaram`): a
  conversa, o número da barra e o filtro. Sem isso o número diria o que era
  verdade antes do clique.

### E a linha do número estava se sobrepondo desde o funil

A primeira foto desta rodada mostrou **"Assumir" pintado por cima de "Pôr
no funil"** a 1400 com a ficha aberta — e conferido sem as tarefas, **já era
assim desde o funil (02/10)**. Ninguém tinha medido a linha do número depois
de o funil pôr o segundo selo nela.

**Medido:** a linha tem a largura do bloco do nome, e com a ficha aberta a
1400 são **187px** para o número (~95) e três selos que pedem ~300 escritos.

**O conserto tem duas partes:**

1. **a linha é CALCULADA** (`espacoDaLinha`), pela régua do cabeçalho — as
   mesmas parcelas da fila mais 56px, conferidas em sete larguras com e sem
   a ficha — e, sem espaço para ~92px por selo, os três viram **ícone** (o
   rosto, a bolinha da etapa, o sino), com o texto no `title` e por extenso
   no menu de cada um. Medido com 66px por selo, a linha dizia "Assum",
   "Pô…" e "L…": três palavras cortadas dizem menos que três ícones;
2. **`overflow: hidden` em cada BOTÃO**, e não na linha: a linha ancora os
   menus, e recortá-la os sumiria — a régua de 29/09. No botão, faltando
   espaço, o selo é cortado na própria borda em vez de pintar no vizinho.

**O número nunca encolhe**, como sempre.

**E a suíte inteira pegou duas provas que liam a PALAVRA do selo a 1400**
(`o-funil-de-etapas` e `o-responsavel-pela-conversa`): ali, com a ficha
aberta, o selo agora é ícone — de propósito, é onde ele se sobrepunha. As
duas cenas rodam a 1920, com o motivo escrito. É a lição de 02/10 com outra
roupa: **ao mexer na linha do número, rode toda prova que lê um selo dela**,
e não só a que tem o nome do recurso novo.

Prova: `tarefas-e-lembretes`, **113 conferências**, **10 sabotagens e 10
pegas** (sem a janela de 12 horas; sem guardar o que tocou; o número contando
as de amanhã; a recusa calada virando "concluída"; a falha ao criar calada;
os selos que nunca viram ícone; o filtro sem o "até hoje"; a falha da tela
virando "nenhuma"; o cartão do funil sem a tarefa; a leitura das minhas sem
o recorte da pessoa). A cena dos selos mede **o que está pintado**
(`elementFromPoint` no centro de cada selo), em seis larguras.

**E uma vazou, com razão:** tirar de `quemTocaAgora` a pergunta "é minha?"
passava, porque a leitura já pede só as minhas ao banco — a função é a
segunda guarda. É a régua de 25/09, *sabotagem que o resto do sistema
conserta sozinho não prova nada*. O defeito de verdade é a LEITURA sem o
recorte, e esse é pego pelo número da barra.

**Ainda em aberto:** tarefa repetida ("toda segunda"). ~~E tarefa que nasce
sozinha de uma etapa do funil.~~ **Feito** — ver "O acompanhamento por etapa
(02/11)", logo abaixo.

## O acompanhamento por etapa (02/11)

Pedido do Rodrigo: *"acompanhamento por etapa do funil"*, com a escolha
**"Lembrar a equipe"**. Quando um cliente fica parado numa etapa sem responder
(por exemplo, 3 dias em "Aguardando cliente"), quem cuida dele recebe uma
**tarefa com a mensagem de cobrança já escrita**. A pessoa abre, confere e
manda. **Nada sai para o cliente sem uma pessoa.**

**Quem decide quando o lembrete nasce é o banco** (script 045 da ponte,
`zorvin_acompanhar_funil`, que ela chama de 10 em 10 minutos). Lá estão o
relógio do silêncio, a regra que só vale para o que vence depois de existir,
o expediente, o teto de 20 por pessoa, quem recebe e o lembrete que se fecha
sozinho — ver o CLAUDE.md da ponte. A tela faz três coisas: escreve as regras,
mostra o lembrete e leva a mensagem para a caixa.

| onde | o quê |
|---|---|
| Departamentos e acessos → Etapas do funil | em cada etapa em uso, **"Lembrete de acompanhamento"** (`AcompanhamentoDaEtapa.jsx`): depois de quantos dias sem resposta do cliente, e com qual mensagem pronta. Mais de um por etapa é a cadência (2 dias, depois 5) |
| a tela de Tarefas | o lembrete diz **"lembrete automático"**, mostra o começo da mensagem e o botão **"Abrir a conversa com a mensagem pronta"** — que, desde 02/11, abre a conversa noutra guia, com a mensagem na caixa (`?tarefa=`, ver "As telas abrem numa guia nova") |
| o menu de tarefas da conversa | o mesmo, com **"Usar a mensagem pronta"** |
| o lembrete que se fechou sozinho | diz "fechou sozinho às …: a conversa andou", no lugar de "feita" |

As contas sem tela moram em `src/acompanhamento.js`.

### As regras de cada etapa

- **A mensagem é guardada com as variáveis, nunca preenchida** — a régua das
  mensagens rápidas: ela vale para todos os clientes da etapa. São os mesmos
  botões que põem a variável onde está o cursor, a mesma prévia (com a cliente
  de exemplo em maiúsculas) e o mesmo aviso âmbar da variável que o Zorvin não
  conhece.
- **De 1 a 60 dias, e uma regra por dias em cada etapa.** A tela confere antes,
  e o banco confere de novo (23505): outra pessoa pode ter criado a mesma no
  meio.
- **O erro mora ao lado do botão**, e não na faixa do alto da administração: a
  lista das etapas é longa, e a frase lá em cima ficaria fora da vista — o
  "Salvar" pareceria não fazer nada.
- **Quem criou, quem mudou e desde quando a regra vale são do banco** (o
  gatilho do 045). **Mudar os dias recomeça a conta da regra**: a de 30 dias
  que vira de 3 não pode lembrar de uma vez todo mundo quieto há mais de 3.
  Mudar só o texto, não.
- **Apagar pergunta antes**, e diz que os lembretes que já nasceram continuam
  nas tarefas.
- **O Esc fecha só o formulário**: a escada do Esc ouve a janela, e sem o
  `stopPropagation` ela fecharia junto a administração.
- **Só nas etapas em uso, e só num funil que tem etapas**: o telefone que usa o
  funil do departamento não tem lembretes próprios; o que tem funil próprio
  tem os das etapas dele.
- **Sem o 045, nada aparece.** A leitura das regras que falha por outro motivo
  é DITA, com o código e "Tentar de novo", e os lembretes não são desenhados:
  desenhados vazios, convidariam a escrever de novo um lembrete que existe.

### A mensagem pronta na caixa (`usarMensagemPronta`)

O botão abre a conversa (no telefone dela, pelo caminho do histórico,
`verConversaDoHistorico`) e põe a mensagem na caixa, **preenchida pela conta
das rápidas**: o nome do alto da conversa, a saudação pela hora e quem está
atendendo. **Não manda nada.**

- **A caixa que já tem texto pergunta antes de trocar**, na conversa aberta e
  no rascunho guardado de uma fechada. "Não" deixa o que estava escrito. Com a
  mesma mensagem já na caixa, não há o que perguntar.
- **Uma edição em curso não é trocada**: o texto dela é a correção de uma
  mensagem que já foi, e o Enter mandaria a cobrança como correção. A tela
  diz para terminar ou cancelar a edição.
- **A nota vira mensagem**: a cobrança é para o cliente.
- **O rascunho de uma conversa fechada só é escrito depois de a linha ser
  lida** (`antesDeAbrir`, um gancho novo de `verConversaDoHistorico`, que
  passou a devolver se abriu): a conversa que não abre não fica com uma
  cobrança esperando na caixa para o dia em que abrir.
- **O cliente que escreveu por último é dito numa faixa** ("leia a conversa
  antes de mandar a mensagem do lembrete"). O lembrete nasce também nesse caso
  — o "ok, mando amanhã" é justamente o "Aguardando cliente" —, e a cobrança
  não pode sair sem alguém ler o que ele disse. A pergunta é ao banco (a
  última linha de `mensagens`), e a leitura que falha não avisa nada. É
  decisão: o aviso é um empurrão a mais, e a conversa está na tela, logo acima
  da caixa.
- **O grupo não ganha nome**: "{saudacao}, {nome}!" vira "Bom dia!".

**O lembrete automático é a tarefa com mensagem e sem quem criou**
(`ehLembreteAutomatico`): só o banco cria tarefa com `mensagem`, e o gatilho do
018 grava `criada_por` com quem entrou. **E "fechou sozinho" é o lembrete
concluído sem `feita_por`** (`fechouSozinho`): o que uma pessoa concluiu
continua dizendo "feita".

**O aviso na hora já servia, sem mudar nada**: o lembrete nasce vencido
(`vence_em` = agora) para quem o recebe, e o painel dessa pessoa toca,
notifica e escreve na faixa em até 30 segundos — o caminho de qualquer tarefa.
**O lembrete sem dono** (a pessoa desativada, ou que não vê o telefone) não
toca para ninguém, e aparece em "Da equipe".

### A bancada

`zorvin_acompanhamentos` (vazia, como o script a entrega) e
`__SEM_ACOMPANHAMENTO` (a tabela que falta, e a coluna `mensagem` das tarefas
recusada com 42703). E o que o banco faz ao gravar uma regra: só quem
administra (a inserção recusa com 42501; a edição e a exclusão não acham
linha), as conferências de dias e texto (23514), a regra única por dias
(23505) e o gatilho (quem criou, `vale_desde`, quem mudou).

Prova: `o-acompanhamento-por-etapa`, 113 conferências, com o relógio fixado às
9h de São Paulo. As vizinhas passaram de novo: as tarefas, as quatro do funil
(e a que vigia o funil), a IA no funil, a conversa que se manda abrir, as
variáveis das rápidas, as duas de editar, o copiloto, a sessão que acaba, as
duas auditorias, o cabeçalho, os menus que cabem na janela, a pesquisa nos
menus, a faxina e o aviso de quem espera demais.

**40 sabotagens e 40 pegas**, rodadas em cópias e lidas uma a uma:

- o painel de antes inteiro (63 reprovações — é o pedido reproduzido);
- **as regras:**
  - a regra gravada preenchida, e não com a variável;
  - a variável no fim, e não onde está o cursor;
  - sem a prévia;
  - sem o aviso da variável desconhecida;
  - sem conferir antes de gravar;
  - o erro fora do formulário (8 reprovações);
  - os mesmos dias recusados pelo banco ditos como um erro qualquer;
  - a edição que o banco não deixou lida como salva;
  - apagar sem perguntar;
  - apagar que o banco não deixou lido como apagado;
  - o Esc fechando a administração junto (12);
  - editar gravando uma linha nova;
- **a seção das etapas:**
  - a falha da leitura virando "sem o 045";
  - a dica aparecendo antes de saber se há o 045 (o piscar);
  - a falha desenhando os lembretes vazios;
  - os lembretes na etapa desativada;
  - o "Tentar de novo" que não relê;
- **a mensagem pronta:**
  - a mensagem crua na caixa (7);
  - o grupo emprestando o nome;
  - a nota que não vira mensagem;
  - a edição em curso trocada;
  - a conversa aberta trocada sem perguntar;
  - o rascunho da fechada trocado sem perguntar;
  - a pergunta mesmo com a mesma mensagem na caixa;
  - o rascunho escrito antes de ler a linha;
  - sem o aviso de quem escreveu por último;
  - o aviso sempre, sem olhar quem escreveu;
  - o menu da conversa sem o botão (9);
  - o menu que não fecha;
  - no menu, o que fechou sozinho dito como feita;
  - a tela de tarefas abrindo a conversa sem a mensagem;
- **a tela de tarefas:**
  - sem o botão (19);
  - o botão no lembrete já fechado;
  - sem o selo de automático;
  - o que fechou sozinho dito como feita;
  - "fechou sozinho" sem olhar quem concluiu;
- **a bancada:**
  - sem o gatilho do 045 (mudar os dias não recomeça a conta);
  - sem a regra dos mesmos dias (23505);
  - sem a tabela que falta.

**O piscar foi achado relendo o código, com a rodada de sabotagens no meio.**
A primeira escrita começava a seção como se o 045 existisse, e num banco sem
ele a dica e os botões apareciam até a primeira resposta. A rodada foi parada,
as cópias apagadas, e refeita inteira sobre a versão final — a régua de 13/10:
rodada de sabotagens não convive com edição.

**E a sabotagem que devolvia o piscar VAZOU na primeira rodada.** A bancada
responde "a tabela não existe" NA HORA, e o piscar durava um desenho só: o
relógio de 20 ms da prova não o via. Hoje ela vigia cada mudança do documento
(um `MutationObserver` no próprio `document`, que existe antes do `<html>`), e
confere o contraste: com o 045, o vigia vê os lembretes. **Na bancada, "não
existe" é instantâneo; no Supabase, leva o tempo da rede — o que pisca aqui
por um desenho, lá pisca por um décimo de segundo.**

**E uma armadilha da prova, achada na primeira rodada:** o aviso do gesto
anterior dura oito segundos, e a conferência de que o gesto seguinte NÃO avisou
leu de novo o aviso de antes. Hoje ela espera a faixa sumir antes de conferir
a ausência. **Antes de conferir que algo não apareceu, espere sumir o que
apareceu antes.**

## Quem está esperando demais (31/10)

Pedido do Rodrigo, da lista de recomendações de 31/10: *"Pode seguir para a
segunda recomendação"* — *"Ao abrir o Zorvin, cada pessoa vê quantas conversas
dela esperam há mais de 3 dias, com um botão que mostra quais. E um aviso
quando um cliente novo passa de X minutos sem resposta no expediente."* O X
ficou em **30 minutos**, pela medição (ver o script 041 no CLAUDE.md da ponte),
e quem administra troca por departamento.

**Medido em 31/10, só contando**, nos 30 dias anteriores: dos 297 clientes que
escreveram primeiro dentro do expediente, a mediana até a primeira resposta
foi **1 h 46 min**, só 19% foram respondidos em 30 minutos e **40% não tinham
resposta nenhuma**. E 596 conversas esperavam há 3 dias ou mais — 193 com
responsável (17 pessoas, de 1 a 56 cada).

### Onde aparece

| | |
|---|---|
| ao abrir, sem conversa escolhida | o resumo na tela da direita (`data-resumo-da-espera`): *"2 clientes sem resposta há mais de 30 min de expediente"*, *"12 conversas suas esperando resposta há 2 dias ou mais"* (eram 3 até 02/11), e **Ver quais** |
| a barra lateral | a ampulheta (`data-abrir-esperando`), com a soma das duas listas — **vermelha** quando há cliente sem resposta, **âmbar** quando são só as suas |
| o ⋮ do topo | "Esperando resposta", com o mesmo número: no celular a tela da direita não aparece ao abrir, e a barra e o ⋮ são o caminho |
| a tela | `Esperando.jsx` (`data-tela="esperando"`), com uma aba para cada lista (02/11, ver "As duas abas da tela Esperando resposta", mais abaixo) e os filtros de responsável, etiquetas, telefones e departamentos (05/11, ver "Os filtros da tela"). Abre numa guia nova desde 02/11, e clicar num cliente abre a conversa noutra guia, já no telefone dela |
| o aviso | o som escolhido, a tarja (pela chave de `notificarDesktop`) e a faixa |
| a administração | a aba **Aviso de espera**, em Departamentos e acessos (`AvisoDeEspera.jsx`) |

**Nada aparece quando não há o que dizer**: o resumo só nasce com alguém
esperando, ou com uma leitura que falhou.

### As duas listas

- **Clientes sem resposta** — da função do banco
  (`zorvin_clientes_sem_resposta`, script 041): quem abriu um atendimento e
  espera a primeira resposta além do limite do departamento, **contado só no
  expediente**. Os minutos são do banco, pela mesma semana que decide a
  resposta fora do horário: uma segunda conta aqui divergiria dela no primeiro
  feriado. **São "meus" os sem responsável e os de que sou o responsável**
  (`ehParaMim`), a régua do aviso de mensagem nova: o cliente da colega
  aparece só para ela.
- **As minhas há 2 dias ou mais** (eram 3 até 02/11 — ver "Os 3 dias viraram
  2", mais abaixo) — as conversas em que sou o responsável e a espera começou
  antes da meia-noite de ontem (`corteDasAtrasadas`), pela conta de dias da
  lista (`diasDesde`). A tela confere de novo com `diasDesde`: o corte do
  banco é o mesmo, e a segunda conferência é o que impede os dois de
  divergirem calados. **Sem a linha desativada** (a régua do
  relatório por responsável) **e sem a arquivada**; até 500, e a tela diz
  quando cortou.

### O aviso: uma vez só, e só o que acabou de acontecer

- **De minuto em minuto**, a pergunta ao banco.
- **Toca quem passou do limite há menos de 15 minutos** (`JANELA_DO_AVISO_MIN`).
  Quem passou há mais está na lista e no número da barra, e não no susto: sem
  a janela, quem abre o Zorvin às 10h ouviria de uma vez todos os que passaram
  do limite às 9h30 — a régua das doze horas do lembrete das tarefas.
- **Uma vez por navegador, por PROTOCOLO** (`zorvin-esperas-avisadas`), marcado
  ANTES de tocar: recarregar não toca de novo, e duas abas não tocam duas
  vezes. O cliente que volta a escrever depois de finalizado abre um protocolo
  novo, e toca de novo.
- **A conversa aberta na minha tela não toca**: quem está olhando para ela não
  precisa ser avisado dela.
- **Vários de uma vez são um som só**, uma tarja por cliente (até três) e uma
  faixa com quantos.

### A primeira pergunta espera cinco segundos

`ESPERA_ANTES_DA_PRIMEIRA_MS`. A das minhas vai à tabela de conversas, e na
partida as idas a essa tabela saem todas juntas, numa rodada — a prova
`partida` mede isso. Perguntada na hora, ela começaria depois de a lista
chegar (é a lista que diz se a coluna do responsável existe), e a abertura
voltaria a esperar em fila. Os cinco segundos contam **de quando a lista
chega**: o relógio recomeça quando ela diz que a coluna do responsável existe
(`podeContarAtrasadas` vira `true`), e é depois de a lista aparecer e antes de
alguém ter escolhido a primeira conversa.

**O que entra nas dependências do relógio é a PERGUNTA** (`podeContarAtrasadas`,
um booleano que vira `true` uma vez), e o que muda a cada desenho
(`advogadosPermitidos`) entra por espelho — a lição do relógio órfão de 20/10.

### E a prova da pesca aprendeu a separar esta leitura

`a-pesca-enquanto-o-canal-esta-fora` conta as idas a `conversas` com o canal
de pé e exige **zero** — e reprovou: as minhas há 3 dias caíram dentro da
janela dela, cinco segundos depois de a lista chegar. Até aqui a pesca era a
única leitura de `conversas` com relógio próprio, e por isso "nenhuma ida a
mais" queria dizer "nenhuma pesca". Agora são duas.

**Esta leitura não é pesca**: ela tem o relógio dela, com o canal de pé ou
fora. A prova passou a deixá-la de fora das duas contas (idas e rodadas)
**pelo formato**, e estreito de propósito: ela pede `esperando_desde` no começo
das colunas E filtra por `responsavel_id`; a releitura da lista pede `*` e
nunca casa com isso. **Uma sabotagem confere que a prova continua vendo a
pesca**: com a pesca correndo de canal de pé, ela reprova.

**E o custo dela não ficou sem dono**: a prova nova confere a cadência — uma
leitura das minhas por rodada, nem a mais nem nunca —, com o mesmo formato. Se
a consulta mudar de forma, a conferência daqui reprova dizendo zero, e é o
lembrete de mudar o formato lá também. **Ao criar outra leitura de `conversas`
com relógio próprio, ela entra nesse mesmo formato, ou a pesca reprova.**

### Três estados, e a falha dita

`temAvisoDeEspera`, pela régua de `temVantoro.js`: **só a função que falta
esconde** (o 041 não rodou), e ela é perguntada **uma vez**; qualquer outro
tropeço é dito no resumo, na faixa âmbar e na tela, com o código — e nunca vira
"ninguém esperando", que faria a pessoa ir embora achando que a fila está em
dia. A das minhas também: sem a espera (004) ou sem o responsável (008), não há
o que contar, e a consulta pela coluna que falta nem sai.

### A aba Aviso de espera

Por departamento: a chave, os minutos (de 5 a 480) e o expediente da aba Fora
do horário, em três frases — o escrito; *"sem horário escrito: o aviso conta
o relógio inteiro"*; *"todos os dias fechados: o aviso nunca toca"*.

- **Sem linha, vale o padrão** (ligado, 30), e é o que a tela desenha.
- **A leitura que falha é dita, e o padrão não é desenhado por cima**: quem
  visse "30" poderia salvar 30 por cima dos 45 que estão gravados.
- **Gravar manda a linha inteira e relê do banco**; a recusa é dita com o
  código.
- **A recusa calada (zero linhas) não existe num `upsert`**: o Postgres levanta
  42501 quando a regra de acesso recusa. O ramo de `naoGravouNada` fica, pela
  régua da aba Distribuição, mas não tem cena — a bancada só sabe recusar
  calada uma edição ou uma exclusão, e uma cena ali mediria a bancada.

### A bancada

A tabela `zorvin_aviso_de_espera` (vazia, como o script a entrega) e
`__SEM_AVISO_DE_ESPERA`; a função **ditada** pela prova (`__SEM_RESPOSTA`),
pela régua de `zorvin_saude` — a conta foi conferida num Postgres de verdade na
seção 86 da ponte —, com cada pergunta contada (`__PERGUNTAS_DA_ESPERA`);
`__QUEBRAR_AS_QUE_ESPERAM`, que derruba só a pergunta das minhas; e
`__ESPERA_PRIMEIRA_MS` e `__ESPERA_A_CADA_MS`, para a prova não esperar
minutos.

Prova: `o-aviso-de-quem-espera-demais`, 77 conferências.

**Duas armadilhas da primeira escrita, e as duas eram da prova:**

- **as duas leituras chegam em tempos diferentes.** A da função é uma ida
  curta; a das conversas espera a lista. A prova contava no meio do caminho e
  reprovava dizendo "0 conversas suas", enquanto o título do ícone, lido um
  instante depois, já dizia 2. Hoje ela espera o número chegar
  (`esperarValor`);
- **o telefone que a bancada abre primeiro é o a7.** A cena da conversa aberta
  clicava numa conversa do a1, que não estava na lista: o clique não fazia
  nada, e a prova reprovava o painel certo. Hoje a cena confere, pelo nome no
  alto, que a conversa abriu mesmo.

**35 sabotagens e 35 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- **o resumo e a barra:**
  - sem o resumo (16 reprovações);
  - sem o número da barra;
  - o número sem as minhas;
  - sem o item no ⋮;
- **as listas:**
  - o cliente da colega contando como meu (8 reprovações);
  - a tela mostrando o cliente da colega;
  - as minhas com a linha desativada;
  - as minhas com a arquivada;
  - as minhas de todo mundo (11);
  - a régua de dois dias;
  - a tela sem a seção das minhas;
- **o aviso:**
  - sem a janela de 15 minutos;
  - tocando sempre;
  - sem marcar antes de tocar;
  - a chave pela conversa, e não pelo protocolo;
  - tocando na conversa aberta;
- **a falha:**
  - a do banco virando "ninguém sem resposta";
  - a do banco escondendo o recurso;
  - o resumo sem o código;
  - a das minhas virando "nenhuma";
  - a função que falta perguntada sempre;
  - o "Tentar de novo" sem reler os clientes sem resposta, e sem reler a
    minha carteira (a segunda também é pega pela
    `a-aba-que-falha-diz-que-falhou`);
- **a cadência:**
  - a primeira pergunta sem esperar a abertura, pega pela `partida`: a espera
    da abertura dobra, de 736 para 1440 ms;
  - as minhas lidas duas vezes por rodada;
  - as minhas lidas só na primeira;
- **a tela:**
  - sem o Esc;
  - abrir a conversa sem trocar de telefone;
- **a aba:**
  - o padrão desenhado por cima da falha;
  - sem linha valendo desligado;
  - os minutos fora da faixa sendo salvos;
  - sem reler depois de gravar;
  - a recusa com erro calada;
  - sem semana dizendo "todos os dias fechados";
- **e a pesca correndo com o canal de pé**, pega pela
  `a-pesca-enquanto-o-canal-esta-fora` com 5 reprovações, entre elas *"foram
  29 idas em 6000ms"*: a separação nova não a deixou cega.

**A das minhas de todo mundo também reprova a cadência** ("0 leituras das
minhas"): sem o filtro do responsável, a consulta muda de forma. É a
conferência do formato fazendo o que foi feita para fazer.

### A primeira rodada no GitHub reprovou duas provas (01/11)

**Uma era minha.** O "Tentar de novo" da faixa âmbar relê o que acendeu a
faixa — e não relia as duas leituras novas. Ela ficava de pé até a próxima
volta do relógio delas, um minuto depois, com a leitura já de volta. Quem
pegou foi `a-aba-que-falha-diz-que-falhou`: ela quebra a leitura das conversas
por uns 2,5 s ao trocar de aba, e a das minhas há 3 dias cai bem nessa janela,
cinco segundos depois de a lista chegar. Hoje o botão relê as duas
(`sem-resposta` e `minhas-atrasadas`), e a conferência "e a faixa apaga"
daquela prova passou a dizer o texto da faixa quando reprova: "a faixa não
apagou", sozinho, manda procurar em todas as leituras.

**E a cena 3 da prova nova ganhou o contraste**, nas duas metades — que vazou
duas vezes antes de valer:

- **o relógio das leituras estava em 1,2 s em todas as cenas**, e não em um
  minuto, como dizia o comentário que eu tinha escrito: a próxima volta dele
  apagava a faixa antes de o botão fazer diferença. A cena 3 roda com o
  relógio em dez minutos;
- **a bancada decide se quebra na hora de RESPONDER**, e não na de perguntar.
  A leitura pedida ao abrir a tela "Esperando resposta" ainda estava no ar
  quando a cena desfez a quebra, e voltou certa. Hoje a cena espera não haver
  leitura da carteira no ar (`semCarteiraNoAr`, pelo `fim` do diário) antes de
  desfazer. **Antes de desfazer uma quebra da bancada, espere as leituras no
  ar voltarem** — senão quem apaga a faixa é a leitura velha, e não o gesto
  que se quer medir.

**A outra não era desta PR, e reprovava na `main` também.** A cena 4 de
`o-periodo-e-a-pessoa-do-painel` planta um "Já tratei" no mês mais antigo da
lista "Escolher mês", calculado no relógio da MÁQUINA — que no GitHub está na
hora universal —, enquanto o navegador da prova está no fuso de São Paulo.
Entre 00h e 03h do dia 1º (das 21h à meia-noite do último dia do mês, em
Brasília) os dois discordam de mês: a semente caía no penúltimo mês da lista,
e a cena reprovava seis conferências sem defeito nenhum. A rodada desta PR
caiu às 00h21 de 01/11. Hoje a semente é contada no calendário de São Paulo.
**Prova que abre o navegador num fuso e calcula datas no Node calcula no
fuso do navegador**, e não no da máquina.

### Cada pessoa conta só os telefones que atende (conferido em 02/11)

Pergunta do Rodrigo, com a foto do resumo (*"22 clientes sem resposta há mais
de 30 min de expediente"*): *"quero que apareça para cada usuário apenas os
números referente aos telefones que o usuário tem acesso, é assim que
funciona? Se não for, faça essa correção."*

**Já era assim, e nada mudou.** As duas contas passam pela regra de acesso de
`conversas` (`meus_telefones()`, que lê `permissoes` por departamento e por
telefone): a função do 041 é `security invoker`, e a leitura das suas
conversas é uma leitura de `conversas` como qualquer outra. **Medido no banco,
no papel de cada pessoa, só contando:**

| quem | a função devolveu | o resumo contava | de telefone que ela não atende |
|---|---|---|---|
| uma atendente com 5 telefones | 30 | 16 (os sem responsável e os dela) | nenhum |
| uma atendente com 1 telefone | 0 | 0 | — |
| quem administra (a foto) | 35 | 22 | — |

**Quem administra vê todos os telefones** (`zorvin_admin()` passa pela regra
de `conversas`), e foi isso que a foto mostrou: os 22 eram de 6 telefones, de
3 departamentos. Contar só o departamento aberto, para quem administra, ficou
oferecido a ele, e não foi feito.

### As duas abas da tela "Esperando resposta" (02/11)

Pedido do Rodrigo, junto com a pergunta acima: *"na tela 'Esperando
resposta', precisa ter duas abas para mudar entre 'CLIENTES SEM RESPOSTA' e
'SUAS CONVERSAS ESPERANDO HÁ 3 DIAS OU MAIS'"*. Eram duas seções, uma embaixo
da outra: num dia com muitos clientes sem resposta, as suas conversas ficavam
depois da rolagem.

| | |
|---|---|
| as abas | os dois nomes do pedido, em maiúsculas, cada um com o número da sua lista (vermelho nos clientes, âmbar nas suas conversas, cinza no zero) |
| a escolhida | um traço embaixo e o nome na cor dela; só a lista dela fica à vista |
| onde ficam | fora da parte que rola (`data-abas-da-espera`): com a lista rolada até o fim, a outra aba continua a um clique |
| trocar de aba | a lista começa do alto: a parte que rola leva a aba como chave |
| o teclado | as setas andam entre as abas, e o foco vai junto (`role="tab"`, `aria-selected`, `aria-controls`) |
| no celular | os nomes quebram em linhas e não são cortados, e a tela não rola de lado |

**Em qual aba a tela abre** (`abaDeComeco`, em `Esperando.jsx`): nos clientes
sem resposta, se há algum; senão, nas suas conversas, se há alguma; senão, na
primeira. **A falha conta como ter o que mostrar**: a aba que não carregou
abre dizendo isso, em vez de a tela abrir na outra com a falha escondida atrás
de um clique.

**A escolha espera as duas leituras.** A dos clientes é uma função do banco, e
a das suas conversas uma leitura da lista, e elas chegam em tempos diferentes.
Decidindo com a primeira que chegasse, a tela abriria nas suas conversas e
esconderia o cliente sem resposta que chega um instante depois. Enquanto não
se sabe, a tela mostra a primeira aba. **E desde 02/11 as duas abas aparecem
enquanto não se sabe**, sem número e dizendo "Procurando…": a tela abre numa
guia nova e nasce antes de saber se o banco tem a função e a espera, e a aba
que chegasse um segundo depois empurraria a outra. Só some a aba do que o
banco NÃO tem. Ver "As telas abrem numa guia nova (02/11)".

**Decidida, ela não muda sozinha**: a leitura de minuto em minuto que esvazia
a lista não tira a pessoa da aba em que ela está. E quem clicou numa aba antes
de a decisão chegar continua nela.

**O número só aparece com a leitura feita.** "0" enquanto ela vem diria que
não há ninguém antes de a pergunta voltar. A aba que falhou leva o ícone de
alerta no lugar do número.

**Sem o script 041, só a aba das suas conversas**, pela régua dos três
estados: só a função que FALTA esconde a aba dos clientes.

A prova `o-aviso-de-quem-espera-demais` acompanhou: as conferências das suas
conversas clicam antes na aba delas, e a do "(0) no título da seção" virou
*"nem conta zero na aba"*.

Prova: `as-abas-da-tela-esperando`, 79 conferências em 8 cenas. **26
sabotagens e 26 pegas**, todas limpas, rodadas em cópias e lidas uma a uma:

- a tela de antes inteira (46 reprovações — é o pedido reproduzido);
- **as abas:** as duas listas à vista ao mesmo tempo; sem a fileira de abas;
  o nome em minúsculas; o nome da segunda aba encurtado; as abas na ordem
  trocada; o número sem aparecer; a aba sem dizer qual lista controla; a
  escolhida sem parecer escolhida;
- **em qual aba a tela abre:** sempre nos clientes; as suas conversas na
  frente dos clientes; decidindo antes de saber se há a contagem dos
  clientes; a falha dos clientes sem contar como ter o que mostrar, e a das
  suas conversas; a decisão valendo de novo a cada mudança; o clique sem
  trocar de aba;
- **o número:** a aba dos clientes que falhou dizendo 0; a das suas conversas
  dizendo 0 enquanto a lista vem; a das suas conversas que falhou sem a
  marca;
- **a rolagem e o teclado:** as abas dentro da parte que rola; sem a chave que
  zera a rolagem; sem as setas; as setas sem levar o foco;
- **o celular:** o nome sem quebrar; as abas sem encolher;
- **e sem o 041:** a aba dos clientes aparecendo assim mesmo.

**Uma pegou por menos conferências do que devia, e a culpa era da cena.** A
decisão que vale de novo a cada mudança foi pega pela cena 5 e passou pela 6,
que existe só para ela: a cena esvaziava a lista com as suas conversas ainda a
caminho e conferia antes de elas voltarem — e a tela sabotada só trocaria de
aba depois da conferência. Hoje a cena espera as duas contagens na tela antes
de esvaziar e depois (`esperarContagens`), e a rodada foi refeita inteira na
versão final. **Sabotagem pega por menos conferências do que devia é
informação**: aqui, a de que a cena conferia antes da hora.

**E para provar que trocar de aba começa a lista do alto, as DUAS listas têm
de ser longas.** Com a das suas conversas curta, trocar para ela leva a
rolagem a zero sozinho (o navegador encolhe a rolagem até onde a lista curta
deixa), e voltar à longa a deixa lá. **Medido:** com 2 conversas suas no lugar
de 16, as duas conferências da rolagem passam com a sabotagem que tira a
chave. A cena planta 16 de cada.

### Os 3 dias viraram 2 (02/11)

Pedido do Rodrigo, logo depois das abas: *"Ao invés de ser o cliente
esperando resposta há 3 dias ou mais, altere para há 2 dias ou mais."*

**Um número só**, `DIAS_DAS_ATRASADAS` (em `esperandoDemais.js`), e as frases
saem dele (`HA_DIAS_OU_MAIS`, "há 2 dias ou mais"). Eram cinco frases com o 3
escrito à mão, e a conta noutro lugar; o próximo ajuste deixaria uma frase
dizendo um número e a conta usando outro. Os nomes deixaram de ter número:
`corteDosTresDias` virou `corteDasAtrasadas`, e `esperaHaTresDias` virou
`ehAtrasada`.

| onde | agora |
|---|---|
| o resumo do alto | *"3 conversas suas esperando resposta há 2 dias ou mais"* |
| a aba da tela Esperando resposta | "SUAS CONVERSAS ESPERANDO HÁ 2 DIAS OU MAIS", a nota de dentro e a aba vazia |
| a ampulheta e o ⋮ | o número conta as de 2 dias, e o título diz a régua |
| a frase de quando a leitura falha | *"Não consegui ler as suas conversas que esperam há 2 dias ou mais."* |

**O corte vai ao banco** como antes, agora a meia-noite de ONTEM (era a de
anteontem): quem espera desde antes disso espera há 2 dias de calendário ou
mais. A conta continua sendo de dias de calendário, como a do rótulo da
lista: quem escreveu anteontem às 23h entra hoje.

**O que NÃO mudou, e é decisão** (dito ao Rodrigo): o pedido foi sobre esta
lista.

- **o rótulo "esperando há N dias" da lista de conversas** continua âmbar com
  1 e 2 dias e vermelho a partir de 3;
- ~~**o relatório por responsável do Painel de números** continua com a coluna
  "Há 3+ dias", contada no banco (script 011 da ponte). Mudar para 2 pede um
  script novo na ponte.~~ **Feito em 05/11, a pedido do Rodrigo**: o script 051
  da ponte conta a partir de 2 dias, e a coluna diz "Há +2 dias" — ver "A
  Visão geral do Painel".

**E a cor das linhas da aba passou a ser a da lista.** Com os 3 dias, toda
linha da aba era vermelha, e estava certo: todas tinham 3 ou mais. Com os 2,
a de 2 dias sairia vermelha na aba e âmbar na lista — a mesma espera mais
grave numa tela do que na outra. Hoje a régua do vermelho é uma constante só,
`DIAS_DO_VERMELHO` (em `espera.js`), lida pelo rótulo da lista e pelas linhas
da aba. **O rótulo da lista não tem prova própria da cor**; a constante é
coberta pela conferência da aba (a de 2 dias âmbar, a de 5 vermelha).

**Medido no banco em 02/11, só contando** (conversas com responsável, não
arquivadas, de linhas ativas): 243 esperando há 2 dias ou mais contra 241 há
3 ou mais — só 2 a mais, porque era segunda-feira de feriado e o sábado tinha
tido 2 conversas. Num dia de semana a diferença é o dia de anteontem: entre
17 e 29 conversas por dia na semana de 26 a 30/10, espalhadas por 17 pessoas.

**As provas foram INVERTIDAS, e não apagadas.** `o-aviso-de-quem-espera-demais`
pedia "sem as de 1 e 2 dias"; hoje a semente é a mesma, e a fronteira é o que
ela guarda: a conversa de 2 dias ENTRA, a de 1 dia não. Os números da prova
subiram junto (3 minhas, 5 na ampulheta). E ganharam conferência as frases
que nenhuma prova lia: o título da ampulheta, a nota da aba e a aba vazia
(esta em `as-abas-da-tela-esperando`, cena 3).

Provas: `o-aviso-de-quem-espera-demais` (82 conferências) e
`as-abas-da-tela-esperando` (80). **15 sabotagens, 14 pegas e uma que vaza
com razão**, todas rodadas em cópias e lidas uma a uma:

- o painel de antes inteiro (19 reprovações — é o pedido reproduzido);
- a régua de volta a 3, na constante (19);
- a conta com 2 e as frases com 3 (9);
- o corte do banco um dia antes (12);
- a conferência da tela com `>` no lugar de `>=` (12);
- o corte de hoje, sem a segunda conferência da tela (10);
- cada frase escrita à mão com 3, uma por vez: o título da aba (3), a nota
  da aba, a aba vazia, o resumo, o título da ampulheta e a frase da falha;
- as linhas da aba todas vermelhas, a cor de antes;
- o vermelho a partir de 2 dias;
- **e a que vaza:** o corte de hoje com a segunda conferência no lugar. O
  banco devolve também as de 1 dia, e a tela as tira (`ehAtrasada`): é para
  isso que a segunda conferência existe, e é a régua de 25/09. O que esse
  corte custaria é uma ida maior ao banco, e o teto de 500 alcançado antes.

**A rodada foi parada no meio, e refeita inteira.** A cor das linhas da aba
foi achada com ela em andamento; consertar com as cópias rodando faria metade
da rodada provar um código e metade outro. A régua de 13/10: *rodada de
sabotagens não convive com edição*.

### Os filtros da tela (05/11)

Pedido do Rodrigo: *"Na tela de "Esperando resposta" eu preciso ter um
filtro de responsável, também filtro de etiquetas, telefones e
departamentos."*

**Quatro pílulas acima das abas** (`data-filtros-da-espera`): Responsável,
Etiquetas, Telefones e Departamentos. Elas recortam as duas abas, e o número
de cada aba é o do recorte. Ficam fora da parte que rola, como as abas. As
contas sem tela moram em `src/filtrosDaEspera.js`.

| a pílula | o que se escolhe |
|---|---|
| Responsável | "As suas" (o padrão), "Todos os responsáveis", "Sem responsável" e as pessoas, uma ou várias |
| Etiquetas | uma ou várias: vale a conversa com qualquer uma delas |
| Telefones | um ou vários |
| Departamentos | um ou vários, e os telefones oferecidos passam a ser só os deles |

**Os quatro somam ("e"), e dentro de cada um vale qualquer escolha ("ou")**:
a Jenifer ou a Isabela, no SAC, com a etiqueta Urgente. Cada pílula só
aparece quando serve: o responsável com a coluna do 008, as etiquetas com
alguma etiqueta, os telefones com dois ou mais, os departamentos com dois ou
mais que tenham telefone.

**O padrão é "As suas", e não "Todos"**, e a pílula o escreve
("Responsável: As suas"). É o que a tela mostrava antes dos filtros, e o que
a ampulheta e o resumo do alto contam: os clientes sem resposta seus ou sem
responsável, e as conversas em que você é o responsável. Abrir com "Todos"
faria a aba dizer um número e a ampulheta outro. E um rótulo neutro
("Responsável") se leria como "todos".

- **marcar uma pessoa não fecha o menu**: escolher várias é o comum. "As
  suas" e "Todos os responsáveis" fecham, e o Esc e o clique fora também;
- **desmarcar a última pessoa volta ao padrão** (`arrumarFiltros`): uma
  lista vazia deixaria a tela num estado que nenhum rótulo diz;
- **quem saiu do escritório não é oferecido**, pela régua de 04/11
  (`podeSerEscolhida`), a menos que já esteja escolhido;
- **a segunda aba deixa de dizer "SUAS"** quando a lista não é só sua
  ("CONVERSAS ESPERANDO HÁ 2 DIAS OU MAIS"), e as frases de dentro das duas
  abas dizem de quem são;
- **cada linha diz com quem está** ("com JENIFER", "com você", "sem
  responsável") quando a tela mostra as de outras pessoas. No padrão, só o
  "sem responsável": repetir "com você" em todas seria ruído.

**A pílula de uma lista escreve a primeira escolha na ordem do menu**, e
quantas mais ("Aguardando cliente +1"): o mesmo recorte escreve sempre a
mesma coisa, como o seletor de responsáveis do alto da lista. Pela ordem dos
ids, que no banco são aleatórios, ela escreveria uma etiqueta qualquer.

**O departamento recorta os telefones oferecidos**, e trocá-lo tira da
escolha os telefones que saíram dele (`comOsDepartamentos`): escondidos e
marcados, eles recortariam a lista sem nada na tela dizendo por quê.

**Fora do padrão aparece "Limpar os filtros"**, e a lista vazia diz que é o
recorte ("…com estes filtros"), com o mesmo botão. Sem isso, "nenhum
cliente" se leria como "a fila está em dia".

#### Quem recorta

- **os clientes sem resposta** vêm inteiros da função do banco (041), e a
  tela os recorta, como já fazia com "as suas";
- **as conversas que esperam vão ao banco recortadas**
  (`recortarAsQueEsperamNoBanco`): o responsável, os telefones e, com
  etiquetas, só as conversas delas (`.in("id")`, em lotes de 150). Elas vêm
  com um teto (as 500 que esperam há mais tempo), e recortar só o que veio
  mostraria "as da Jenifer entre as 500" com cara de "as da Jenifer";
- **as etiquetas vêm numa pergunta própria** (`conversa_tags`, paginada), e
  só com etiqueta escolhida;
- **as colunas da leitura começam como sempre** (`id, advogado_id,
  esperando_desde`): é por elas que as provas da pesca e da cadência a
  reconhecem.

**Trocar o filtro diz "Procurando…"**, e não a lista de antes com cara de
nova: a resposta diz de quais filtros ela é (`chave`), e a de outros não é
desenhada. A aba fica sem número até a resposta chegar, e **vale a última
pergunta** (`geracaoDasQueEsperamRef`).

**A leitura das etiquetas que falha é dita nas duas abas**, com o código, e
nunca vira "nenhum cliente".

**A escolha vale enquanto a guia estiver aberta**, e não é guardada, pela
régua do seletor de responsáveis: quem deixou "Jenifer" ontem abriria hoje
uma lista curta sem lembrar por quê. A leitura de minuto em minuto continua
com os filtros.

**Só na guia da tela.** A ampulheta e o resumo do alto, na guia das
conversas, continuam contando as suas, sem filtro nenhum.

**No celular**, as pílulas quebram em linhas, com os 40 pontos de alvo de
dedo, e os menus cabem na tela: `encaixarNaJanela` saiu do `Painel.jsx` para
um arquivo próprio, e a tela usa a mesma conta dos menus do painel.

Prova: `os-filtros-da-tela-esperando`, 105 conferências em 9 cenas: o
padrão; o responsável (uma pessoa, duas, sem responsável, todos, o menu e
quem saiu); as etiquetas (com a Zebra, uma etiqueta plantada cujo id vem
antes e o nome depois, que separa a ordem do menu da ordem dos ids); os
telefones e os departamentos; o recorte no banco, com 500 conversas mais
antigas no caminho; a falha das etiquetas; o "Procurando…"; a leitura de
minuto em minuto; e o celular, a 360 e a 390. As conversas da bancada
nascem esperando (as não lidas de cada telefone), e a prova tira a espera
delas depois de abrir: as contas são só as das conversas que ela planta.

**33 sabotagens e 33 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (74 reprovações — é o pedido reproduzido);
- **o padrão:** "todos" no lugar de "as suas" (7); o rótulo do padrão
  dizendo "Todos"; desmarcar a última pessoa sem voltar ao padrão; as suas,
  nos clientes, sem os sem responsável;
- **o menu do responsável:** marcar fechando o menu (6); "Todos os
  responsáveis" sem fechar; sem o Esc; sem o clique fora; quem saiu
  oferecido;
- **o que a tela diz:** a segunda aba sempre "Suas"; a frase das conversas
  sempre a do padrão, e a dos clientes; a linha sem dizer com quem está; o
  número da aba dos clientes sem o recorte (5);
- **as etiquetas:** procuradas pelo id errado nos clientes (5); a pílula pela
  ordem dos ids; só a primeira etiqueta valendo; sem o "Limpar os filtros"; a
  falha das etiquetas calada;
- **os telefones e os departamentos:** o departamento sem recortar os
  telefones oferecidos; trocar o departamento sem tirar o telefone que saiu
  dele; a lista vazia sem dizer que é o recorte;
- **o recorte no banco**, cada um fora dele e pego pela cena das 500
  conversas: as suas (7), o responsável escolhido, o telefone e a etiqueta;
- **trocar e reler:** trocar o filtro mostrando a lista de antes; os filtros
  trocados sem reler (10); a leitura com os filtros do primeiro desenho, sem
  o espelho (11);
- **o desenho:** a barra depois das abas; a barra sem quebrar no celular (4);
  o menu sem encaixar na janela.

**Três lições desta rodada, as três da prova:**

- **a pílula pela ordem dos ids passaria**: nas duas etiquetas da bancada, a
  ordem dos ids e a dos nomes coincidem. A Zebra entrou para separá-las.
  **Uma ordem que coincide na bancada não prova nada sobre a ordem;**
- **a barra numa linha só não rolava de lado nem saía da tela**: as pílulas
  encolhiam, e os rótulos viravam reticências ("Responsável: As s…"). A cena
  pegava pela conta das linhas, e ganhou depois da rodada a conferência que
  diz o defeito ("nenhum rótulo cortado"); a sabotagem, rodada de novo, é
  pega por ela;
- **uma espera sem conferência não pega nada**: a cena das 500 conversas
  esperava as suas chegarem sem conferir que chegaram. Ganhou a conferência
  antes da rodada, e é ela que pega "as suas fora do banco" ali.

**E a primeira escrita da prova reprovou três vezes, e as três eram minhas:**
o telefone "Arquivo" da bancada também é de Acordos; a conta dos clientes do
Sucesso do Cliente (são três, e não dois); e a pílula, que eu esperava pela
ordem do clique.

**Fica de fora, e é decisão:** a corrida de duas trocas seguidas
(`geracaoDasQueEsperamRef`, e a chave das etiquetas em
`lerEtiquetasDaEspera`). Na bancada as respostas chegam na ordem em que foram
pedidas, e a prova não as cruza.

**E a integração contínua pegou uma prova vizinha que contava largo
demais.** A leitura das suas conversas que esperam passou a pedir o
responsável (`responsavel_id`, para o filtro), e a cena 9 de
`o-aviso-vai-para-o-responsavel` conta como "pergunta pelo dono" toda leitura
de `conversas` que pede essa coluna. A primeira rodada da leitura, cinco
segundos depois de a lista chegar, cai dentro da cena, e ela reprovava sempre
("foram 2"), com o painel certo. Eu não tinha rodado essa prova: ela não tem
"espera" no nome. Hoje ela conta só a pergunta sobre UMA conversa (a que
filtra só pelo id), e as duas sabotagens da junção do aviso (a rajada sem
junção, e juntar virando guardar) continuam sendo pegas por ela. **Ao pôr uma
coluna nova numa leitura com relógio próprio, procure as provas que contam
leituras por coluna**, e não só as que têm o nome da tela.

## "Marcar todas como lidas" e a "Faxina da fila" saíram (12/11)

Pedido do Rodrigo, com a foto do menu ⋮ do topo: *"'Marcar todas como
lidas' e 'Faxina da fila', pode remover do sistema."*

- **saíram do menu ⋮**, e o código junto: `marcarTodasLidas`,
  `finalizarDaFaxina`, `Faxina.jsx`, `faxina.js` e a tela `faxina` de
  `guias.js`. O endereço `?tela=faxina` (de um favorito) abre as conversas,
  como qualquer nome que não é tela;
- **a janela do Finalizar perdeu o modo em lote** (`lote`, em
  `JaTratei.jsx`), que só a faxina usava. O Finalizar de cada conversa
  continua igual;
- **o "Marcar como lida" de cada conversa continua** (o cabeçalho e o ⋮ da
  conversa): saiu só o de todas de uma vez;
- **nada no banco muda**: a faxina só lia e gravava pelo Finalizar.

**As provas foram INVERTIDAS, e não apagadas:** `a-faxina-da-fila` virou
`a-faxina-e-o-marcar-todas-sairam` (o menu sem os dois, no computador e no
celular; o endereço da faxina abrindo as conversas; o Finalizar de pé), e o
painel de antes reprova 6 conferências dela. A cena da faxina de
`a-ia-nao-sugere-o-assunto` saiu; `as-telas-abrem-numa-guia-nova` confere o
F5 na guia do Funil; a cena 4 de `a-auditoria-de-07-10` mede o menu pelo
primeiro item que ficou (Configurações); e `a-revisao-do-leiaute` deixou de
abrir a tela da faxina.

## A faxina da fila (01/11) — SAIU EM 12/11

**Saiu em 12/11, a pedido do Rodrigo** — ver a seção logo acima. O que está
escrito abaixo é a história de como ela funcionava.

Pedido do Rodrigo, da lista de recomendações de 31/10: *"Pode seguir para a
terceira recomendação"* — *"Uma tela de faxina da fila. As 313 conversas
paradas há mais de um mês, uma embaixo da outra, cada uma com a última
mensagem à vista e o Finalizar a um clique. Dá para limpar a fila numa tarde,
sem abrir conversa por conversa."*

**Medido em 01/11, só contando** (nenhum texto de cliente lido):

| | |
|---|---|
| conversas não finalizadas (Novos e Em Atendimento) | 1.805 |
| sem mensagem nenhuma há mais de 30 dias | 1.058 |
| delas, sem mensagem nenhuma na vida (conversa vazia) | 286 |
| **paradas de verdade** | **772** |
| o cliente falou por último | 295 |
| a equipe falou por último | 477 |
| em "Novos" | 88 |
| com responsável | 35 |
| grupos | 4 |

**Os "313" da recomendação eram outra conta**: conversas *esperando* há mais
de 30 dias (316 em 01/11). A faxina conta *paradas* — sem mensagem de nenhum
lado. O cliente que esperava desde 40 dias atrás e escreveu de novo anteontem
espera há 40 dias e **não** está parado: a resposta dele é responder, e não
faxinar. A prova tem uma cena só para ele.

### Onde fica

| | |
|---|---|
| a entrada | o ⋮ do topo → **Faxina da fila** (`data-abrir-faxina`), antes de "Painel" |
| a tela | `Faxina.jsx` (`data-tela="faxina"`), numa guia nova desde 02/11 (era por cima de tudo, como as Tarefas) |
| as contas sem tela | `faxina.js` |
| quem grava | o painel, `finalizarDaFaxina` — a mesma montagem do Finalizar da conversa (`linhasDoTratamento`) |

**Só com o 028, a marca do "Já tratei" e os assuntos** (`podeFaxina`). Sem as
abas não há o que finalizar; sem os assuntos, a janela do Finalizar não tem o
que marcar.

### O que entra, e o que não entra

- **Parada** é sem mensagem nenhuma há mais de N dias (`ultima_atividade`), e
  ainda em Novos ou Em Atendimento;
- **fora**: a finalizada, a arquivada e **a vazia**. Medido na tabela inteira
  em 01/11: "tem prévia" (`ultima_mensagem`) e "tem mensagem" são a mesma
  coisa, sem nenhuma exceção nos dois sentidos — e a prévia é coluna da
  própria conversa, então a página e a conta saem certas do banco numa ida;
- **os grupos entram**, marcados como grupo: grupo parado também ocupa a fila;
- **dois grupos de conversas**, e é a pergunta que muda o que fazer:
  - *O cliente espera resposta* (`esperando_desde` preenchido): pode ser um
    "obrigado" ou um pedido que ficou para trás. Pede leitura;
  - *A equipe falou por último*: a conversa que ficou em "Em Atendimento" para
    sempre. Se limpa em lote.

**Os filtros**: o telefone (padrão: todos os que a pessoa vê), o responsável
(qualquer um, as minhas, sem responsável) e os dias (15, 30, 60 ou 90; padrão
30, o "mais de um mês" da recomendação).

**Tudo vem do banco, em páginas de 50**, a parada há mais tempo primeiro, com
o id desempatando. Os números de cada grupo também (`count: "exact"`, sem
trazer as linhas). As paradas de um telefone podem estar fora das 200
conversas que a lista carregou — a faxina é justamente das esquecidas.

### A linha

O nome, o telefone, o responsável, a aba, *"parada há N dias"* e *"esperando
há N dias"* (a régua de calendário da lista, `diasDesde`), e **a última
mensagem com quem a escreveu e quando** — o anexo com o rótulo
("📄 Documento"), e não o "[anexo]" cru da prévia. Por linha:

- **Ver as últimas mensagens**: as oito últimas, ali mesmo, sem sair da tela.
  É o bastante para saber se o "ok" do fim encerrou alguma coisa;
- **Abrir a conversa**: abre a conversa noutra guia, já no telefone dela, e
  a faxina fica onde estava (desde 02/11; antes, fechava a faxina);
- **Finalizar**.

**O responsável que não está na lista da equipe vira "alguém da equipe"**, e
nunca "sem responsável": são coisas diferentes, e a segunda mudaria quem limpa
o quê. A primeira escrita caía em "sem responsável", e foi a prova que pegou.

### Finalizar

**A mesma janela e o mesmo registro do Finalizar da conversa**
(`JaTratei.jsx`, `linhasDoTratamento`): a marcação dos assuntos continua
obrigatória, o OUTROS continua pedindo o que foi tratado, e quem finaliza é o
gatilho do 028. Limpar a fila não pode virar o botão de sumir com cinquenta
conversas sem registro.

**Antes de cada finalização, a conversa é relida**, e são três desfechos:

| a conversa agora | a faxina |
|---|---|
| igual à da lista | registra, e relê se o banco finalizou |
| **recebeu mensagem** (`ultima_atividade` mudou) | não finaliza, e a linha diz por quê |
| já finalizada por outra pessoa | não registra de novo (o relatório contaria duas vezes), e tira da lista |

**A do meio é a que importa.** Pela regra do 028, a mensagem com data de antes
do clique não reabre a conversa. Sem a conferência, o cliente que escrevesse
enquanto alguém limpava a fila teria a mensagem coberta pela finalização, e
ninguém leria.

### Em lote

Marcar as linhas (ou a caixa do alto, que marca as da página) e **Finalizar
N conversas**. A janela é a mesma, com o título do lote e a frase *"sem mandar
mensagem a nenhum cliente"*.

- **Uma de cada vez, com 300 ms entre elas** (`PAUSA_ENTRE_FINALIZACOES_MS`):
  cada finalização é um aviso do tempo real para cada aba aberta do
  escritório, e cinquenta de uma vez seriam a rajada que entupiu o canal em
  20/10. Um lote de 50 leva uns 30 segundos;
- **o andamento aparece na faixa do lote** ("Finalizando 12 de 50…"), e as
  linhas vão saindo da lista uma a uma;
- **"Parar"** termina a que está em voo e não começa a seguinte;
- **o Esc no meio do lote não faz nada**: fechar a tela pararia o lote sem
  querer. E o botão de voltar fica desligado;
- **no fim, uma frase só**: *"48 conversas finalizadas; 2 não foram — o motivo
  está em cada uma, na lista"*. As que não foram ficam, com o porquê.

**"Marcar todas" marca no máximo 50**, mesmo com "Carregar mais" já tendo
trazido 100 — e a caixa diz *"Marcar as primeiras 50"*: um lote fica do
tamanho que a tela mostra de uma vez.

**No celular**, os botões e as caixas de escolha ganham os 40 pontos de alvo
de dedo pela regra geral do painel, e a faxina não os repete. **As caixas de
marcar ficam fora dessa regra** (esticadas, viram retângulos), e na faxina
marcar é o gesto do lote: o alvo delas é o rótulo em volta
(`data-faxina-alvo-marcar`), com 40 pontos e o mesmo desenho.

### O "Carregar mais" conta só as que o banco ainda conta

A próxima página é pedida pela posição. A conversa que recebeu mensagem no
meio da faxina **continua na tela**, com o porquê, mas **o banco já não a
conta** entre as paradas. Contada pela tela, a posição andaria uma a mais, e
uma conversa parada pularia sem nunca aparecer. Hoje a posição desconta as
que saíram do recorte (`foraDoRecorteRef`). Achado relendo o código antes da
PR, e não por relato; a cena 8 da prova o reproduz.

### ~~A escolha fica na memória da aba~~

~~Quem abre uma conversa para conferir e volta pelo ⋮ encontra a faxina como a
deixou: o grupo, o telefone, o responsável e os dias (`ULTIMA_ESCOLHA`, no
módulo). Recarregar a página volta ao padrão.~~ **Saiu em 02/11**: a faxina
mora numa guia própria, e a conversa aberta para conferir abre noutra — a
faxina continua como estava, sem precisar lembrar de nada.

### O que fica de fora, e é decisão

- **O desempate pelo id não se prova na bancada**: ela ordena com a ordenação
  estável do JavaScript, e empates saem sempre na mesma ordem. No Postgres não
  há essa garantia, e é por isso que o desempate está lá;
- **a recusa calada (zero linhas) de uma gravação nova não se prova**: a
  bancada só sabe recusar calada uma edição ou uma exclusão. A conferência
  (`naoGravouNada`) fica, pela régua das outras gravações;
- **a tela não ouve o tempo real**: a conferência antes de cada finalização é
  o que a protege da conversa que mudou.

**Sugestão dada ao Rodrigo:** criar o assunto *"SEM RETORNO DO CLIENTE"*
(Departamentos e acessos → Assuntos do "Já tratei"). Sem ele, a faxina entra
no relatório misturada com o trabalho do dia, no nome de quem limpou.

Prova: `a-faxina-da-fila`, 96 conferências, sobre onze conversas plantadas
no telefone a8 (que na bancada não tem nenhuma parada) e as centenas do a13,
onde a prova mede a página, a conta e o lote grande. A cena do lote grande
roda com o atraso da bancada em zero (`__ATRASO_UNIFORME`) e mede a pausa
pelo diário: o intervalo entre uma gravação e a seguinte passa a ser só ela.

**29 sabotagens: 27 pegas e 2 que vazam com razão**, rodadas em cópias e
lidas uma a uma:

- **o que entra:** sem as vazias de fora; sem as arquivadas de fora; os dois
  grupos trocados (54 reprovações); a ordem invertida; sem o "Carregar mais";
  a conta de um grupo no lugar do outro; o menu sem a guarda do 028 e dos
  assuntos;
- **a conferência antes de finalizar:** sem ela (11 reprovações); a já
  finalizada registrada de novo; sem reler se o banco finalizou;
- **o lote:** sem a pausa; o Parar que não para; o assunto opcional no lote;
  o lote sem a frase de nenhum cliente receber mensagem; o OUTROS sem o texto
  no lote; o Esc no meio do lote fechando a tela; o "marcar todas" sem o teto
  de 50;
- **a tela:** a marca da montagem que não religa (59 — a lista em
  "Procurando…" para sempre); o Esc da janela fechando também a tela; abrir a
  conversa sem trocar de telefone; a escolha esquecida ao voltar; o "Carregar
  mais" contando a que saiu do recorte;
- **a falha:** a leitura que falha virando "nenhuma conversa parada"; a conta
  que falha virando zero;
- **o celular:** as duas caixas de marcar sem o alvo de 40 pontos;
- **o responsável:** as duas guardas tiradas juntas (sem o nome do painel e
  com a reserva "sem responsável") — o defeito da primeira escrita.

**As duas que vazam, e por que vazam:**

- **a reserva da faxina dizendo "sem responsável"**: o nome vem do painel
  (`nomeDaPessoa`), que nunca devolve vazio — quem não está na lista da equipe
  já sai como "alguém da equipe". A reserva é a segunda guarda, e a sabotagem
  que tira as duas é pega;
- **os botões sem os 40 pontos no celular**: a regra geral do painel já os
  dá. A faxina repetia isso em três lugares, e a repetição saiu — é a régua
  escrita na própria regra: ninguém tem de lembrar caso a caso.

**Três coisas que a prova ensinou nesta rodada:**

- **a marca de "a tela está montada" tem de religar a cada montagem.** Em
  desenvolvimento o React monta, desmonta e monta de novo, e os `useRef`
  sobrevivem. Só desligando na saída, a tela remontada achava que tinha sido
  fechada e jogava fora toda resposta do banco;
- **entre o clique num filtro e a resposta, a tela mostra a lista de antes.**
  A primeira escrita conferia a lista velha. Hoje a tela escreve quantas
  leituras terminaram (`data-faxina-leituras`), e a prova espera a leitura que
  o gesto provocou;
- **o responsável que não está na equipe virava "sem responsável"** na
  primeira escrita, que decidia o nome sozinha. Hoje ela usa o nome do painel.

## A resposta automática fora do horário (09/10)

Pedido do Rodrigo, o nº 1 da lista de ideias de 08/10: quem escreve à noite,
no fim de semana ou no feriado recebe na hora o texto do departamento.
Decidido com ele: **texto e horário por departamento**, **uma vez por período
fechado**, e **a conversa continua na fila de espera**.

**Quem decide e manda é a PONTE**, a cada mensagem de cliente, com a conta do
banco (script 021 — ver o CLAUDE.md da ponte, onde estão as regras de quando
NÃO sai). O painel faz duas coisas: configura, e mostra na conversa o que
saiu.

### A aba "Fora do horário", em Departamentos e acessos

`ForaDoHorario.jsx`, com os nomes, os fusos e as frases em
`foraDoHorario.js`. **Uma aba própria**, e não mais uma seção no fim de
"Departamentos e telefones": são o texto, sete dias, o fuso e os feriados, e
é para cá que se volta na véspera de cada feriado. Ela só aparece com o
script (`temForaDoHorario`, três estados pela régua de `temVantoro.js`: a
pergunta que falha por outro motivo MOSTRA a aba, e o erro é dito lá dentro).

**Nasce desligada**, departamento por departamento. Ligar pede texto e um dia
aberto — a tela diz antes, e o gatilho do banco recusa em português se
passar; a frase dele (23514) vai inteira para a tela. **As variáveis das
rápidas não funcionam aqui** (`{nome}` iria com as chaves para o cliente,
porque ninguém lê antes de sair), e o aviso âmbar diz isso — avisa e não
impede, como o da variável desconhecida das rápidas.

**A PRÉVIA É A CONTA DO BANCO** (`zorvin_horario_de`) feita com o que está NA
TELA, ainda não salvo: "Agora está fechado — volta terça-feira, 13/10, às
08:00". É a mesma conta que decide se o cliente recebe a resposta, então o
que se lê é o que vai acontecer — e é ali que se descobre a sexta esquecida.
**A conta não tem segunda escrita aqui**: a prévia diria "volta segunda" e o
cliente receberia a resposta pensando na terça. A hora da frase é a do FUSO
do departamento, e não a do computador de quem olha.

**E os feriados entram na prévia** — a prova pegou: tirar o de segunda não
refazia a conta, e a frase continuava dizendo "terça".

**Salvar relê do banco** (o gatilho arruma "8:00" em "08:00" e guarda as sete
chaves da semana), e trocar de departamento com algo por salvar pergunta
antes. Os **feriados** são do escritório inteiro, numa lista só; os nacionais
vêm com o script, Carnaval e Corpus Christi não (ponto facultativo).

### Na conversa, a resposta é uma bolha nossa — lida do registro

A resposta **não está em `mensagens`** (de propósito: ali ela tiraria o
cliente da fila de espera e trocaria a prévia da lista). O painel lê
`zorvin_respostas_automaticas` junto das notas e das mensagens que não saíram
— uma quarta ida, ao mesmo tempo, sem fila indiana — e mistura na linha do
tempo como `origem: "automatica"` (`bolhaDaRespostaAutomatica`).

| a bolha | por quê |
|---|---|
| à direita, verde, "Resposta automática · fora do horário" | é nossa, mas ninguém escreveu: não leva nome de gente |
| **sem menu nenhum** | não está em `mensagens`: não se responde, não se edita, não se apaga daqui |
| "saiu" (tique), "saindo" (relógio), **"Não saiu: motivo. O cliente não recebeu"** | o registro da ponte diz o que houve |
| "a ponte não confirmou se ela saiu" depois de 5 minutos "saindo" | a ponte caiu no meio, e a tela não promete o que não sabe |

**Com a conversa aberta, ela aparece sozinha**: o registro não vem pelo tempo
real (pôr uma tabela a mais no canal é mexer no canal de todas as conversas,
que este painel já viu morrer), então a mensagem de cliente que chega na
conversa aberta faz o painel reler SÓ o registro, aos 3,5 e aos 12 segundos.

**Sem o script, tudo como antes**, e calado: a tabela que falta não acende a
faixa âmbar (o recurso só não existe). **A leitura que falha por outro motivo
acende**, com "as respostas automáticas" — "nenhuma resposta saiu" no lugar
de "não consegui ler" faria alguém achar que o cliente não foi avisado.

Prova: `a-resposta-fora-do-horario`, 68 conferências, **14 sabotagens e 14
pegas** (a prévia do que foi salvo, e não do que está na tela; a prévia sem
os feriados; ligar sem texto; sem o aviso das chaves; salvar sem reler; a
recusa virando "salvo"; a tabela que falta acendendo a faixa; a falha de
leitura calada; sem a releitura do tempo real; a aba sem o script; o fuso do
navegador no lugar do departamento; o registro não lido; a resposta virando
bolha comum; e a bolha do lado do cliente).

**A última VAZOU primeiro, e é a lição de sempre — medir a coisa certa, e não
a coisa próxima.** A conferência comparava a borda DIREITA da nossa bolha com
a ESQUERDA da do cliente; com as duas encostadas à esquerda, a direita da
nossa continuava longe, e passava. Hoje ela confere as duas bordas.

### E ela não interrompe uma conversa (script 022, 09/10)

Pedido do Rodrigo no dia em que ligou e testou: *"se eu estiver conversando
com o contato antes ou após o horário do expediente, a mensagem automática
não pode aparecer"*. O 021 já calava a resposta quando a equipe escrevia
DEPOIS do fechamento; faltava a conversa que vem de ANTES (nós às 17:55, o
cliente às 18:05). A regra é do banco — o script 022 da ponte, onde estão as
cenas e o porquê de cada escolha. **Aqui mudou só a explicação da aba**,
porque a de antes passaria a dizer metade da regra.

**A janela da frase vem do BANCO** (`zorvin_carencia_da_espera`, a carência
da fila de espera, que é a mesma régua da regra nova), e não de um "30"
escrito aqui: trocá-la lá é uma linha, e a tela continuaria prometendo o
número antigo. As contas moram em `foraDoHorario.js` (`minutosDaJanela`,
`fraseDaJanela`). **Sem conseguir ler, a frase diz "pouco antes"** — que é
verdade com qualquer número — em vez de prometer um que talvez não seja o
de lá.

Prova: `a-resposta-fora-do-horario`, cena 2b, 9 conferências novas (77 no
total), com a bancada devolvendo a janela que a prova escolhe
(`__CARENCIA`: 10 minutos, uma hora, e a falha). **5 sabotagens e 5
pegas** (a frase de antes; o 30 escrito na tela; a falha prometendo 30; a
hora do intervalo ignorada; a hora virando minutos).

## A distribuição das conversas novas (13/10)

Pedido do Rodrigo, o nº 3 da lista de ideias de 08/10: o cliente novo já
chega com um responsável, em rodízio entre quem atende o departamento.
Decidido com ele: entra quem atende o departamento, com a chave *"recebe
conversas novas"* para férias e folga; rodízio simples (cada um na sua vez);
e só a conversa de cliente novo — as antigas sem responsável ficam como estão.

**Quem decide é o BANCO** (script 023 da ponte), chamado pela ponte a cada
mensagem de cliente — ver o CLAUDE.md dela, onde estão o que é "cliente
novo", de quem é a vez e a trava contra duas escolhas ao mesmo tempo. O painel
faz duas coisas: configura, e diz na conversa que o dono veio da distribuição.

### A aba "Distribuição", em Departamentos e acessos

`Distribuicao.jsx`, logo depois de "Atendentes" — é sobre as mesmas pessoas, e
a aba ao lado é onde se libera o telefone que decide quem recebe o quê. Só
aparece com o script (`temDistribuicao`, três estados pela régua de
`temVantoro.js`: a pergunta que falha por outro motivo MOSTRA a aba).

| | a linha mostra |
|---|---|
| cada departamento | a chave (**nasce desligada**) e para quem as conversas novas vão |
| cada pessoa | a chave "recebe conversas novas", o que ela vê, a última que recebeu e quantas hoje |

**O padrão de cada pessoa vem do BANCO** (`zorvin_rodizio_pessoas` devolve
`recebe` e `escolhido`): quem atende começa dentro, quem administra começa
fora, e a linha diz por quê. Refazer aqui "recebe, a não ser que administre"
seria uma segunda escrita da regra — e divergir é a tela dizer que alguém está
no rodízio e as conversas irem para outra pessoa.

**"Para quem vão" sai da mesma lista**: quem recebe e vê algum telefone
daquele departamento. **Ligado e sem ninguém acende um aviso âmbar** — é o
único caso que pede ação: as conversas continuam chegando sem dono, e quem
ligou acha que estão sendo entregues. **A ordem da vez não aparece**: ela é
do banco ("quem recebeu há mais tempo"), e escrevê-la aqui seria uma segunda
conta.

**Falha de leitura é dita, e nunca vira "desligada" nem "ninguém"** — a
armadilha nº 2. As chaves que não carregam não são desenhadas (desligadas por
falha fariam alguém ligar de novo); a lista que não carrega diz que não
carregou, com o código e "Tentar de novo"; e com a lista falhando o aviso de
"ninguém vai receber" não acende — não se sabe.

**Gravar relê do banco**, como em Fora do horário: a recusa é dita com o
código, e a chave recusada volta sozinha.

### Na conversa

O menu do responsável diz *"JENIFER ALMEIDA desde 13/10, 09:12 — pela
distribuição automática."* quando quem pôs o dono foi o Zorvin
(`responsavel_por` nulo COM dono; assumir e passar adiante sempre gravam quem
foi). Fora isso, nada novo para quem atende: a conversa chega com o rosto da
pessoa na lista e entra no "Você" do seletor de responsáveis dela pelo caminho que já existia
— o tempo real traz o dono pela presença da chave.

~~**O aviso de mensagem nova NÃO mudou**: enquanto ninguém responde, todo mundo
continua sendo avisado (a regra de 15/09 — "participei" sai das mensagens).
Avisar só o dono quando a distribuição está ligada é outra decisão, e não foi
tomada.~~ **Feito no mesmo dia, a pedido do Rodrigo** ("pode fazer o aviso só
para quem recebeu") — ver "O aviso vai para o responsável (13/10)", em "O aviso
de mensagem nova".

### A chave liga-desliga virava um círculo no celular

A foto do celular mostrou: a regra que põe todo botão em 40px de altura (alvo
de dedo, abaixo de 768px) alcançava `Chave.jsx`, que ERA o próprio botão de
40×22 — e ela virava um círculo de 40×40 com a bolinha solta no alto. Não se
via se estava ligada. **Acontecia em toda tela com chave** (Fora do horário,
Avisos, a equipe sem Vantoro); nenhuma prova media a forma dela. Hoje o botão
é a área de toque e a pílula é um desenho dentro dele (`data-pilula-da-chave`):
o dedo ganha os 40, o olho continua vendo uma chave.

### Uma conferência minha media um caso que o banco não produz

Escrevi *"a conversa sem a chave `responsavel_por` não é atribuída à
distribuição"* — e ela reprovou contra a própria bancada. Com razão: o banco
devolve a coluna em TODA linha (`select *`), e a bancada imita isso de
propósito, então "falta a chave" nunca acontece. Trocada pelos dois casos que
ela queria guardar e que existem: a conversa que a própria pessoa assumiu
(`responsavel_por` = o dono) e a conversa sem dono (`responsavel_por` também
nulo — é o DONO que separa um caso do outro).

Prova: `a-distribuicao-das-conversas-novas`, 79 conferências, **15
sabotagens e 15 pegas**, todas limpas, rodadas em cópias (a aba sem o script;
a falha escondendo a aba; quem administra contando como dentro; a vez de quem
não vê o telefone; a falha das pessoas virando "ninguém"; a falha das chaves
virando "desligada"; o clique encaixado em vez de relido; a recusa calada; sem
o aviso de ligada sem ninguém; o aviso acendendo com a lista falhando; sem
linha valendo ligado; o menu sem a frase; o nulo sem dono virando
distribuição; passar adiante virando distribuição; e a chave voltando a ser o
próprio botão).

**E uma lição de processo, a mesma de sempre com outra roupa:** mexi na chave
NO MEIO de uma rodada de sabotagens — e cada sabotagem copia o repositório na
hora em que começa. Metade da rodada teria provado um código e metade outro.
Ela foi parada, os servidores órfãos derrubados pelo grupo, e a rodada refeita
inteira sobre a versão final. **Rodada de sabotagens não convive com edição.**

## O copiloto — "Sugerir resposta" (13/10)

Pedido do Rodrigo: *"dá para pegar uma amostragem para a IA aprender como
funciona o nosso trabalho e criarmos um agente de IA?"* — e, depois, *"pode
começar pelo copiloto, o escritório autoriza"*. A IA é o **Claude Haiku
5.5**, escolhido por ele entre o Claude e o Groq; quem fala com ela é a
**ponte** (`POST /copiloto/sugerir`, script 024 — ver o CLAUDE.md dela), onde
mora a chave.

**Nenhuma conversa de cliente foi usada para "ensinar" nada.** A amostra
anonimizada era o plano; a verificação de segurança do ambiente recusou
prepará-la, e o caminho que ficou dá menos trabalho a ele: a cada clique, a
ponte lê a conversa aberta, as mensagens rápidas da equipe e o **manual** que o
escritório escreve na aba nova. As notas internas não vão.

### Onde ele mora na tela

| | |
|---|---|
| computador | um ✨ dentro da caixa de escrever (desde 05/11, o **rosto do Quazar** — ver "O Quazar", mais abaixo), **só com a caixa vazia** — no lugar em que o relógio de agendar aparece quando há texto |
| celular | "Sugerir resposta" no ⋮ da conversa, pela mesma regra |
| administração | aba **Copiloto** (desde 05/11, **Quazar**) em Departamentos e acessos (`ManualDoCopiloto.jsx`) |

**Só com a caixa vazia, e é a decisão que segura o resto.** A barra nunca
ganha um botão a mais (o ✨ some quando o relógio aparece), e uma sugestão
nunca apaga o que a atendente começou a escrever — então não existe a
pergunta "trocar o que você escreveu?". **No celular, só no ⋮**: a caixa já
divide 390px com quatro botões, e mais um faria "Digite uma mensagem" deixar
de caber numa linha.

**A sugestão entra na caixa e NÃO sai sozinha.** O cursor fica no fim,
pronto para ajustar; quem envia é a atendente. ~~O sucesso não tem faixa — a
resposta é a caixa, e quem clicou está olhando para ela.~~ **Desde 05/11, com
a ponte que tem a rota do agente, o sucesso deixa a faixa com o campo de pedir
uma mudança** — ver "O Copiloto aprende com a equipe (05/11)", logo abaixo. A
ponte de antes não diz `ajustar`, e aí continua sem faixa.

### Os marcadores, e de qual conversa

A ponte manda a IA escrever `{saudacao}`, `{nome}` e `{atendente}`, e o painel
os preenche com `preencherVariaveis` — **a conta das mensagens rápidas**: a
saudação pela hora, o primeiro nome do alto da conversa ("ANDREIA CRISTINA
MARTINS" vira "Andreia", e "Deus", o nome do WhatsApp, fica para trás), e o
grupo sem nome ("Bom dia!", e não "Bom dia, Mutirão!").

**O contexto é guardado NO CLIQUE**, e não na chegada: a resposta demora
segundos, e a conversa aberta pode ser outra. Ler o nome na chegada poria
"Olá, José!" na conversa da Andreia.

### A corrida da troca de conversa — três desfechos

O estado do copiloto é **por conversa** (`copiloto`, um objeto por id), pela
lição de sempre: uma resposta da conversa anterior pintada na nova.

| quando a sugestão chega | o que acontece |
|---|---|
| a conversa do pedido está aberta, com a caixa vazia | entra na caixa |
| aberta, mas com texto, na nota interna ou numa edição | **não entra**: a faixa diz que chegou depois, com "Usar a sugestão" |
| fechada | vira o **rascunho dela**, se ele estiver vazio — é o que a pessoa encontra ao voltar |

**A faixa do copiloto** fica logo acima da caixa, como a do "respondendo":
"lendo a conversa…" enquanto pensa (e o botão fica desligado — um segundo
clique não manda outro pedido), a frase da ponte quando falha, e a da
sugestão que chegou depois.

### Está ligado? Quem responde é a ponte

`copiloto.js` pergunta `GET /copiloto/estado` **uma vez por abertura**, com os
três estados de `temVantoro.js`: só `ligado: false` esconde o botão; a ponte
que não responde **mostra**, e o clique diz o que houver. Uma variável do
painel poderia discordar da chave que mora na Render.

### A aba "Copiloto"

Diz se a ponte tem a chave (e qual variável falta, quando não tem), o que o
copiloto lê, e o **manual** numa caixa grande. Só aparece com o script 024
(três estados, pela régua das outras abas). **A leitura que falha é dita com
o código, e não vira caixa vazia** — salvar uma caixa vazia por cima apagaria
o manual que existe e não chegou. **Salvar relê do banco** (a "última
alteração" vem do gatilho do 024), a recusa calada da RLS é dita como recusa,
a recusa com erro leva o código, e acima de 8000 caracteres o botão não liga (desde 08/12, 40 mil: o manual da UNG não cabia em 8 mil; a regra do banco e a leitura da ponte acompanham, script 088).

**A bancada** tem `zorvin_copiloto` com o começo do modelo, `__SEM_COPILOTO`
para o banco sem o 024, e imita o gatilho (quem mudou e quando) — sem isso,
"a tela relê depois de salvar" não teria o que medir.

Prova: `o-copiloto-sugere-a-resposta`, 62 conferências, com a ponte fingida
pela prova e o relógio fixado às 9h de Brasília. **27 sabotagens e 27 pegas**,
todas limpas, rodadas em cópias, cada pega lida e não só contada. As que
importam mais:

- a sugestão saindo sozinha para a fila de envio;
- o nome da conversa ABERTA na chegada ("Bom dia, José!" na conversa da
  Andreia);
- a entrega na conversa aberta, e não na do pedido;
- a sugestão por cima do que a atendente escreveu;
- a dúvida da ponte escondendo o botão, e o "desligado" mostrando;
- os marcadores sem preencher;
- a aba sumindo na falha de leitura, e a falha virando caixa vazia;
- a recusa calada virando "salvo";
- salvar sem reler.

## O Copiloto aprende com a equipe (05/11)

Pedido do Rodrigo: *"O Copiloto precisa ser mais inteligente e sempre
aprender, ficar cada vez mais inteligente. Faça ele ler todas as mensagens que
temos no banco de dados e aprender com as conversas, isso para cada
departamento, cada telefone. E outra função que preciso é de um agente […]: o
usuário pode interagir com o Copiloto e pedir essa alteração, e o Copiloto tem
que aprender com isso para caso aconteça novamente com outro cliente no
futuro."* Decidido com ele: **a lição vale na hora**, e **para o escritório
inteiro**.

**Quem lê as conversas, refaz a mensagem e guarda a lição é a PONTE** (script
050 e `POST /copiloto/ajustar` — ver "O copiloto aprende (script 050, 05/11)"
no CLAUDE.md dela). "Aprender" não é treinar a IA: muda o que ela LÊ antes de
sugerir — as lições da equipe e as notas que ela escreve lendo as conversas de
cada telefone e departamento. Aqui moram o pedido e o que quem administra vê.

### Pedir uma mudança ao Copiloto

Depois da sugestão na caixa, a faixa do Copiloto (logo acima da caixa) fica
com o campo **"Pedir uma mudança ao Copiloto"** (`data-copiloto-pedido-campo`):

| a faixa | quando |
|---|---|
| "sugeriu" — a sugestão está na caixa, e o campo | depois da sugestão, e depois de cada mensagem refeita |
| "ajustando" — refazendo a mensagem | o pedido está na ponte: o campo trava, o Pedir desliga, e não há X |
| "atrasada" com "Usar a mensagem refeita" | a pessoa mexeu na caixa enquanto o Copiloto refazia |
| só a lição (`soLicao`) | a mensagem saiu com uma lição ainda à vista: fica o "Aprendi", com o Desfazer |

- **A mensagem refeita entra na caixa e NÃO sai sozinha**, com os marcadores
  preenchidos pela conta das rápidas — com o nome da conversa EM QUE se
  pediu, guardado no clique.
- **Só troca o que estava na caixa quando se pediu.** Quem mexeu na caixa
  enquanto o Copiloto refazia não perde o que escreveu: a faixa oferece usar a
  refeita. Com a conversa trocada, ela vira o rascunho da conversa do pedido,
  se o rascunho ainda for o que foi mandado.
- **A lição é dita** (`data-copiloto-licao`: *"Aprendi: “…” — vale para a
  equipe toda a partir de agora."*), com o **Desfazer** ao lado, que apaga a
  lição do banco (a regra do 050 deixa quem a ensinou apagar a sua). A recusa
  calada é dita como recusa, e o erro com o código — nunca "desfeito" sem ter
  desfeito.
- **O aviso da ponte é dito** (`data-copiloto-aviso`): a lição que não pôde
  ser guardada, calada, se leria como "o Copiloto aprendeu".
- **O erro do pedido é dito, e o pedido fica no campo**, para tentar de novo.
- **A faixa some quando a caixa esvazia** (a mensagem foi enviada, ou
  apagada) — **menos com uma lição à vista**: aí fica só a lição, e o campo não
  volta por cima da próxima mensagem, que é de quem escreve.
- **Só dentro da mesma conversa.** Na troca, a conversa chega antes do
  rascunho dela, e por um desenho a caixa parece vazia: sem essa guarda, a
  faixa da conversa de volta sumia sem ninguém ter mexido. **Foi a prova que
  achou**, na cena da troca durante o pedido.
- **O Esc apaga o pedido, e o segundo fecha a faixa** (ela entrou na escada do
  Esc, antes da citação). Com a faixa à vista, um Esc não fecha mais a
  conversa de primeira.
- **Na nota interna e na edição de uma mensagem, o campo some**: não há o que
  mudar ali.
- **Só com a ponte que tem a rota** (`ajustar` em `/copiloto/estado`,
  `ajusteAparece`): a de antes não oferece o campo, e a sugestão entra sem
  faixa, como antes.
- **O texto digitado no campo segura a atualização sozinha** do Zorvin, pela
  regra geral do texto digitado (`atualizacao.js`).

As contas sem tela (o campo e a faixa à vista, e a faixa que o Esc fecha)
moram em `copiloto.js` (`campoDoAjusteAparece`, `faixaDoCopilotoAparece`,
`faixaDoCopilotoFecha`): o desenho e o Esc usam as mesmas.

### A aba "Copiloto": o que ele aprendeu

Em Departamentos e acessos → Copiloto, depois do manual, duas seções novas
(`AprendizadoDoCopiloto.jsx`):

| seção | o quê |
|---|---|
| **O que o Copiloto aprendeu com a equipe** (`data-licoes-do-copiloto`) | as lições, da mais recente para a mais antiga: o texto, quem ensinou e quando, o pedido que a ensinou, e quem corrigiu. **Corrigir** e **Apagar** (que pergunta antes). A partir de 7, a pesquisa dos menus |
| **O que o Copiloto aprendeu lendo as conversas** (`data-notas-do-copiloto-secao`) | as notas de cada departamento e, embaixo dele, de cada telefone, fechadas como sanfona: quantas mensagens leu e quando, o texto para **corrigir** (a ponte continua a partir dele) e **Ler tudo de novo** (que pergunta antes) |

- **Uma frase diz o que a ponte faz com a leitura** (`fraseDaLeitura`, pelo
  `aprende` de `/copiloto/estado`): lendo; desligada pela variável
  (`COPILOTO_APRENDER=desligado`); a ponte de antes desta função; o Copiloto
  desligado (sem a chave); e a pergunta que falhou.
- **Sem o 050, as duas seções somem** (a tabela que falta não é falha). **A
  leitura que falha é dita, com o código**, e nenhuma lista é desenhada: vazia,
  ela se leria como "o Copiloto não aprendeu nada".
- **Gravar relê do banco**, e a recusa calada é dita como recusa. **Quem
  corrigiu e quando são do gatilho**, e não da tela.
- **O departamento sem telefone não aparece**: não há conversa para ler, e a
  ponte não cria as notas dele.
- **Os nomes vêm da vista `equipe`**; quem a equipe não conhece vira "alguém
  da equipe".
- **A aba não diz quantas lições entram em cada sugestão.** O número é da
  ponte (`COPILOTO_LICOES`), e escrito aqui divergiria no primeiro ajuste. A
  frase diz que vão as mais recentes, e que vale apagar as que não servem
  mais.

### A bancada

`zorvin_copiloto_licoes` e `zorvin_copiloto_aprendido` (vazias: cada prova
planta o que precisa), `__SEM_COPILOTO_QUE_APRENDE` (o banco sem o 050), os
gatilhos do 050 (quem corrigiu, e o `atualizado_em` das notas a cada
gravação) e `zorvin_copiloto_ler_de_novo` (só quem administra; as chamadas
ficam em `__CHAMADAS_LER_DE_NOVO`).

Prova: `o-copiloto-aprende-com-a-equipe`, 145 conferências em 18 cenas, com a
ponte fingida pela prova — que grava a lição na bancada antes de responder,
como a de verdade grava no banco. O relógio fica fixado às 9h de Brasília.

**43 sabotagens e 43 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (105 reprovações — é o pedido reproduzido);
- **a faixa e o pedido:** sem a faixa depois da sugestão (63); a ponte de
  antes ganhando o campo; a refeita sem os marcadores preenchidos (7); a
  refeita por cima do que a pessoa escreveu (4); a conversa trocada sem a
  refeita como rascunho; a refeita sempre na conversa aberta; o pedido sem a
  mensagem da caixa; o erro apagando o pedido do campo (4); o erro do pedido
  calado; sem o aviso da ponte;
- **a lição:** sem dizer a lição (15); o Desfazer sem conferir a recusa
  calada (4); o Desfazer com o erro calado; o Desfazer só na tela, sem o
  banco (5); usar a refeita atrasada sem a lição;
- **quando a faixa sai:** a faixa que não sai quando a mensagem vai; com a
  lição à vista, a faixa sumindo ao enviar (4); sem o `soLicao` (o campo volta
  por cima da mensagem nova); a troca de conversa sumindo com a faixa (3);
- **o Esc, a nota e o pedido em voo:** o Esc sem o degrau da faixa (a
  conversa fecha); o Esc no campo fechando a faixa de primeira; a nota interna
  com o campo; o campo sem travar enquanto refaz; o X enquanto refaz;
- **as lições, na aba:** sem a seção (18); da mais antiga para a mais nova;
  sem quem ensinou (3); corrigir sem reler; corrigir sem conferir a recusa
  calada; apagar sem perguntar; a leitura que falha virando lista vazia; a
  falha virando "sem o 050";
- **as notas, na aba:** sem a seção (24); sem a linha do departamento (13);
  "Ler tudo de novo" sem pedir ao banco (3); sem perguntar; salvar sem
  conferir a recusa calada; `Departamentos.jsx` sem passar os telefones (18);
- **a frase da leitura:** a da ponte de antes sumindo; a da leitura desligada
  sumindo; a ponte de antes lida como "desligada";
- **e a bancada** sem o gatilho das notas.

**A troca de conversa sumindo com a faixa é pega também por onde não se
espera.** Sem a guarda, a conversa de volta passa por um desenho com a caixa
vazia, e a faixa vira só a lição (`soLicao`) sem ninguém ter enviado nada. Daí
em diante ela não sai mais quando a mensagem vai — e é por aí que a cena 4 a
pega, além da cena 8, que é a dela.

**A primeira rodada de sabotagens foi parada no começo, e as duas razões eram da prova:**

- **o controle (sem defeito nenhum) reprovou**, com três cópias rodando juntas.
  A sugestão leva o cursor para a caixa de escrever no quadro seguinte
  (`colocarNaCaixa`, com `requestAnimationFrame`), e numa máquina lenta a prova
  já tinha começado a escrever o pedido: o cursor mudava de lugar no meio, e o
  pedido ia em parte para a caixa. O campo ficava vazio, o Pedir desligado, e o
  Enter não mandava nada. Uma pessoa não digita tão depressa; a prova sim. Hoje
  ela espera o cursor chegar à caixa (`cursorNaCaixa`), confere que cada pedido
  saiu (`pedirMudanca` espera a ponte de mentira receber), e as esperas que
  dependem da ponte vão até 8 segundos — voltando assim que a condição vale.
  Seis rodadas seguidas, três ao mesmo tempo, passaram antes de recomeçar;
- **duas sabotagens pegaram estourando**: `fill` e `press` num campo que a
  sabotagem tinha tirado esperam 30 segundos e derrubam a prova, sem dizer as
  conferências seguintes. Hoje os gestos são guardados (`preencher`, `apertar`),
  como os cliques.

## O Quazar — o assistente oficial do Zorvin (05/11)

Pedido do Rodrigo: *"O Copiloto tem que ter um nome, pois ele será o
assistente oficial do Zorvin. Ele tem que ser um "mascote" do sistema. Então
dê o melhor nome possível pra ele, e escolhe qual mascote ele será."* E, nas
voltas seguintes, ele mesmo foi escolhendo: de cachorro para lobo, de lobo
para **pato** (*"foi esse o primeiro som de aviso do Zorvin, lembra?"*), um
**pato malandro**, de óculos escuros, *"esperto, bom de papo"*; e o nome tinha
de ser *"diferente, fora do comum"*, sem precisar lembrar a palavra "pato".

**O nome é QUAZAR**: o "quá" do pato, o primeiro som de aviso do Zorvin, e o
quasar, o objeto mais brilhante do universo (daí os óculos escuros). O Z é o
do Zorvin.

**O desenho é de frente e simétrico.** O de três quartos foi reprovado (*"uma
lente maior que a outra"*). Os caminhos saíram de um script, com uma lente
espelhada da outra: mexer numa sem mexer na outra é o defeito de volta.

| onde | antes | agora |
|---|---|---|
| o botão da caixa de escrever | estrelinhas | o **rosto do Quazar**, de 28 pontos no alvo de 40 |
| a faixa da sugestão | estrelinhas e "Copiloto ·" | o rosto e "Quazar ·" |
| o campo de pedir uma mudança, o Pedir, o fechar, o Desfazer | "ao Copiloto" | "ao Quazar" |
| o ⋮ do celular | "Sugerir resposta" com estrelinhas | com o rosto |
| o quadro do resumo | estrelinhas, e "Feito pela IA" | o rosto, e "Feito pelo Quazar, a IA do Zorvin" |
| o resumo copiado | "(feito pela IA do Zorvin)" | "(feito pelo Quazar, a IA do Zorvin)" |
| a aba da administração | "Copiloto" | "Quazar", com o título "O Quazar, o assistente do Zorvin" |
| as frases de falha da faixa e da aba | "do copiloto" | "do Quazar" |

**O nome mora num lugar só** (`NOME_DO_ASSISTENTE`, em `src/assistente.js`),
e o rosto num componente só (`src/RostoDoAssistente.jsx`). **A ponte tem o
dela**, também `NOME_DO_ASSISTENTE`: as frases de erro que ela manda à faixa
já dizem o nome ("O Quazar preferiu não sugerir…"). Trocar o nome é trocar os
dois. E as frases dizem "o Quazar": um nome feminino pede trocar o artigo
junto.

**O que NÃO muda com o nome:** os `data-copiloto-*` das provas, as rotas da
ponte (`/copiloto/...`), as tabelas (`zorvin_copiloto*`), as variáveis
(`COPILOTO_*`) e os nomes do código. **E o que se pede à IA**: a sugestão sai
como se fosse a atendente, e um cliente nunca lê "Quazar". O nome é para a
equipe.

**"A IA do Zorvin" continua escrito onde o texto sai da tela.** O resumo
copiado vai para uma nota, um e-mail ou o Vantoro, e ali "feito pelo Quazar"
sozinho não diz que foi uma IA. A régua de 01/11 continua: colado longe da
tela, o resumo não pode passar por anotação de alguém da equipe.

**Os ids dos gradientes levam o `useId`.** O rosto aparece duas vezes na mesma
tela (o do botão, com a caixa vazia, e o do quadro do resumo). Com o mesmo id,
o segundo pintaria com os gradientes do primeiro, e, com o primeiro escondido,
sem cor nenhuma. A prova esconde o primeiro e mede o verde da cabeça do
segundo numa foto da tela.

**Fica de fora, e é decisão:**

- ~~**a IA que move o funil** continua dizendo "A IA pôs aqui", "A IA moveu…".
  É outra rodada da ponte, e não o assistente que conversa com a equipe. Ficou
  oferecido ao Rodrigo;~~ **Feito no mesmo dia, a pedido dele** — ver "A IA
  do funil também é o Quazar (05/11)", na seção do funil;
- **enquanto o Quazar escreve, o botão mostra o giro de sempre**, e não o
  rosto: o giro é o sinal de "espere";
- **o rosto não tem prova de feitio** (as lentes iguais, por exemplo): ele é
  um desenho gerado e conferido na tela uma vez. A prova confere que ele está
  lá, pintado, colorido e do tamanho certo.

**Desde quando o Zorvin grava (medido em 05/11).** A apresentação do Quazar
dizia que ele estudou as mensagens "desde 2022", e o Rodrigo corrigiu: o
Zorvin é deste ano. Ele começou a gravar em **17/07/2026** (os 3 primeiros
telefones entraram nesse dia; os 16, até 20/08). As mensagens mais antigas do
banco, de 07/12/2022 em diante, vieram do histórico importado de arquivos do
WhatsApp (o `id_uazapi` delas começa com `txt-` ou `grp-`): 3.650 mensagens,
em 76 conversas de 5 telefones. **Ao dizer "desde quando", conte de
17/07/2026, e diga as importadas à parte**: a data mais antiga do banco não é
a do Zorvin.

Prova: `o-assistente-se-chama-quazar`, 109 conferências em dez cenas: o botão
(o rosto pintado, o tamanho, o rótulo, a cor e o title enquanto ele escreve);
a faixa, com a lição pedida e desfeita; a lição que o banco não deixa desfazer;
o erro da ponte; o resumo, e o texto copiado; dois rostos na tela; o tema
escuro; o celular; a aba; e a aba com a ponte calada e as três leituras
falhando. Em cada cena, nada à vista diz "copiloto" — nem o texto, nem um
title, aria-label ou placeholder.

**31 sabotagens e 31 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma (e uma cópia sem sabotagem nenhuma, de controle, passou inteira):

- o painel de antes inteiro (62 reprovações — é o pedido reproduzido), e o
  nome de volta a "Copiloto" na constante (41);
- **o botão:** as estrelinhas de volta (14); o rosto maior que o alvo; o rosto
  sem o `aria-hidden`; e o `title`, o `aria-label` e o `title` de quando ele
  escreve dizendo "copiloto";
- **o desenho:** os ids fixos, sem o `useId` (com o primeiro rosto escondido,
  a cabeça do segundo mede 0,04 de verde, e a prova pede 0,15); a cabeça
  apontando para um id sem o prefixo (5); o rosto quase transparente (3);
- **a faixa:** "Copiloto" no nome (9); as estrelinhas (4); o campo do pedido
  (4); o fechar (5); o "Desfeito" e o Desfazer; e a lição que não se desfaz
  mandando à aba "Copiloto";
- **o resumo:** o quadro sem o rosto (6); o "Feito pela IA" de volta; o texto
  copiado sem dizer que é a IA do Zorvin; o botão com "(IA)"; e o "Resumir de
  novo" pedindo "à IA";
- **o celular:** o item do ⋮ com as estrelinhas;
- **a aba:** o nome "Copiloto" de volta; o título sem o rosto; a explicação e
  as notas dizendo "o copiloto" (3 cada); e o manual, as lições e a ponte
  calada dizendo "do copiloto".

**As provas que liam as frases de antes foram INVERTIDAS, e não apagadas**:
`o-copiloto-aprende-com-a-equipe` (o placeholder e a frase das notas que não
vieram) e `o-resumo-da-conversa` (a frase de baixo do quadro e o texto
copiado).

## O "Sugerir resposta" fica marcado na mensagem, e tem relatório (18/11)

Pedido do Rodrigo: *"Quando for usado o 'Sugerir resposta' eu preciso saber
que o usuário usou essa opção, tem que aparecer de alguma forma
discretamente na mensagem (apenas para a equipe, não para o contato).
Preciso também de um relatório para isso."*

A marca e os pedidos moram no banco (script 060 da ponte: ver o CLAUDE.md
dela). Aqui:

| onde | o quê |
|---|---|
| a bolha | um **rosto pequeno do Quazar** (13 pontos) ao lado da hora (`data-sugestao-quazar`), com o `title` dizendo *"enviada sem mudanças"* ou *"editada por quem enviou"*, e *"Só a equipe vê esta marca"* |
| o envio (`enviar`) | a mensagem vai à fila com `sugestao_quazar`: `'igual'` se o texto é o que o Quazar escreveu, `'editada'` se a pessoa mexeu |
| Painel de números | a seção **"Sugerir resposta" do Quazar** (`data-relatorio-sugestoes`), a última da tela: sugestões pedidas (e mudanças pedidas), mensagens enviadas com a sugestão (e a parte das pedidas), sem mudança · editadas, e a parte das mensagens escritas que saiu com o Quazar; e uma linha por pessoa |

- **Quem lembra a sugestão é a tela** (`sugeridaRef`, por conversa): o último
  texto que o Quazar pôs na caixa ou no rascunho (o "Sugerir resposta", o
  "Usar a sugestão" que chegou atrasada e o "Pedir uma mudança"). **A caixa
  que esvazia, na mesma conversa, apaga a lembrança**: quem apaga a sugestão
  e escreve sozinha manda a mensagem sem marca. Na troca de conversa a caixa
  parece vazia por um desenho, e não conta (a régua da faixa do copiloto).
- **A bolha que está saindo já tem a marca** (a provisória leva o campo).
- **O cliente não recebe nada disto**: a marca é uma coluna da fila e da
  mensagem.
- **Banco sem o 060**: a gravação na fila que falha pela coluna é feita de
  novo sem ela, e o módulo lembra (`FILA_SEM_A_MARCA_DA_SUGESTAO`): a
  mensagem sai, sem a marca.
- **O relatório**: a conta é do banco (`zorvin_relatorio_sugestoes`), com a
  mesma barra de filtros do Painel. Quem atende vê só o que é dela; quem
  administra clica numa pessoa para recortar a tela. Sem a função, quem
  administra lê que falta a atualização; quem atende não vê a seção. A falha
  vem com o código.
- **As seções do Painel passaram a nove**, e `o-painel-de-gestao` foi
  INVERTIDA, e não apagada (o menu de imprimir e os atalhos com a seção nova
  no fim).

**Fica de fora, e é decisão:** o reenviar de uma mensagem que falhou não leva
a marca; e a nota interna e a edição de uma mensagem não são marcadas (a
sugestão é para o cliente).

Prova: `a-sugestao-do-quazar-fica-marcada`, 34 conferências em quatro cenas:
o envio (igual, editada, apagada e escrita sozinha, sem o Quazar, e a bolha
que sai com a marca); a marca na conversa (o title de cada uma, pintada, do
tamanho certo, na linha da hora); o banco sem o 060; e o relatório (os
cartões, a linha de cada pessoa contra as mensagens da bancada, o atalho, a
falta e a falha).

**11 sabotagens e 11 pegas**, rodadas em cópias e lidas uma a uma (e a cópia
de controle passou inteira): sem a marca na fila; sempre 'igual'; a caixa
vazia sem apagar a lembrança; sem lembrar a sugestão; a bolha sem a marca; o
mesmo title nos dois casos; sem a volta do banco sem o 060; a bolha que sai
sem a marca; o relatório sem a seção (pega também pela `o-painel-de-gestao`);
a falta calada para quem administra; e a parte das escritas contada pelas
pedidas.

**A primeira escrita da prova errou as porcentagens**: as "escritas" contam
todas as mensagens de texto da equipe no período, e a bancada já traz muitas.
Hoje a conta esperada sai das mensagens da bancada, pela régua da função.

### A tabela por pessoa se ordena (19/11)

Pedido do Rodrigo, com a foto da tabela: *"Deixe as tabelas do relatório do
Sugerir resposta, com a possibilidade de ordenar do mais crescente para
decrescente e vice e versa."*

- **Cada cabeçalho é um botão** (`data-ordenar-sugestoes`): clicar ordena por
  ele, clicar de novo inverte, com ▲ ou ▼ e o `aria-sort`, como a tabela da
  equipe;
- **de começo, quem pediu mais vem primeiro** (Pedidas ▼). Uma coluna nova de
  número começa pelo maior; "Pessoa", de A a Z;
- **o "—" do "% das escritas"** (quem não escreveu nada no período) vai sempre
  para o fim, nos dois sentidos;
- **a ordem é da tela** (`ordenarAsSugestoes`): o banco manda as linhas, e a
  função não mudou. Ordenar não escolhe ninguém: o clique na linha continua
  sendo o de recortar a tela numa pessoa.

Prova: `a-sugestao-do-quazar-fica-marcada`, agora 42 conferências. A
sabotagem que nunca inverte é pega por três.

## O Quazar melhora o texto (24/11)

Pedido do Rodrigo: *"O que eu preciso agora é de uma atualização onde após
digitar um texto na conversa, a opção do Quazar estar disponível para
melhorar o texto."* Quem melhora é a ponte (`POST /copiloto/melhorar`, script
063; ver "Melhorar o texto" no CLAUDE.md dela): o texto volta corrigido e no
jeito da equipe, **sem mudar o sentido**, e igual quando já estava bom.

| onde | o quê |
|---|---|
| a barra de escrever, no computador | **com texto na caixa, o rosto do Quazar melhora** (`data-copiloto-melhorar`), no mesmo lugar em que, com a caixa vazia, ele sugere |
| conversa abaixo de 540 pontos | o rosto não cabe na barra (a caixa guarda o piso de 200), e o caminho é o ⋮ do cabeçalho (`data-copiloto-melhorar-item`) |
| o celular | o "+" diz **"Melhorar o texto"** com texto na caixa, e "Sugerir resposta" com ela vazia; o ⋮ também tem o item |
| a faixa do Quazar | "melhorando o seu texto…"; depois, "o texto melhorado está na caixa", com o campo de pedir uma mudança e **Voltar ao meu texto** (`data-copiloto-voltar-ao-texto`) |
| a bolha | a marca **'melhorada'** ao lado da hora, com o rosto pequeno e o `title` "Escrita por quem enviou e melhorada pelo Quazar" |
| o Painel de números | o cartão **Textos melhorados** (`data-cartao-da-sugestao="melhoradas"`), com os pedidos, e a coluna **Melhoradas** na tabela |

- **O texto melhorado entra na caixa e NÃO sai sozinho**, a régua da sugestão;
- **só troca o que estava na caixa quando se pediu**: quem continua
  escrevendo enquanto o Quazar pensa não perde nada, e a faixa oferece "Usar o
  texto melhorado". Trocada a conversa, ele vira o rascunho dela, se o
  rascunho ainda for o mandado;
- **o texto que já estava bom** (a ponte diz `igual`) fica como está, a faixa
  diz que nada mudou, e a mensagem sai sem marca: ela é toda da pessoa;
- **"Voltar ao meu texto"** põe de volta o que a pessoa escreveu, sem marca;
- **a marca 'melhorada' vale até a caixa esvaziar**: mexida depois, a
  mensagem continua 'melhorada' (a pessoa escreveu, o Quazar melhorou). O
  "Pedir uma mudança" depois de uma melhoria continua 'melhorada', e o
  "Sugerir resposta" depois troca a marca para a dele (`guardarDeOndeVeio`);
- **não na nota interna, nem na edição de uma mensagem, nem com o "/" das
  respostas rápidas aberto** (`melhorarAVista`);
- **só com a ponte que melhora** (`melhorar` em `/copiloto/estado`,
  `melhorarAparece`): com a ponte de antes, o rosto com texto não aparece, e
  o "+" continua dizendo "Sugerir resposta";
- **o banco sem o 063** tem a coluna da marca e recusa 'melhorada' (23514): a
  mensagem sai sem a marca (`FILA_SEM_A_MARCA_MELHORADA`), e as marcas do
  "Sugerir resposta" continuam;
- **o relatório**: `usadas` passou a contar só o "Sugerir resposta" ('igual' e
  'editada'), e o "% das escritas" soma as sugeridas e as melhoradas (as que
  saíram com o Quazar).

**A régua da largura** (`MELHORAR_NA_BARRA_A_PARTIR`, 540 = o pergaminho mais
40): com texto, a barra tem o relógio de agendar e o pergaminho, e o rosto
custa mais 40 pontos. Entre 540 e 590 o cabeçalho ainda recolhe no ⋮, e o ⋮
não repete o item que está na barra.

Prova: `o-quazar-melhora-o-texto`, 100 conferências em 13 cenas, com a ponte
fingida pela prova: o rosto com texto e sem texto (e a ponte de antes); o
texto melhorado na caixa, com a marca na fila e na bolha que sai, também
mexido depois; o "Voltar ao meu texto"; o texto que já estava bom; a caixa
mexida enquanto o Quazar pensa; a troca de conversa no meio; a falha; o
"Pedir uma mudança" e o "Sugerir resposta" depois de melhorar; a conversa
estreita, com a fronteira dos 540 pontos medida de 920 a 1020; o celular a
390; o banco sem o 063; e o relatório.

**29 sabotagens, 28 pegas e uma que vaza com razão**, rodadas em cópias e
lidas uma a uma (e a cópia de controle passou inteira):

- o painel de antes inteiro (52 reprovações — é o pedido reproduzido);
- **quando o rosto aparece:** sem olhar a ponte; com o "/" das rápidas; na
  barra em qualquer largura (a 900 a caixa cai para 181); a régua igual à do
  pergaminho; a régua alta demais;
- **a marca:** o envio sem ela (6); a caixa vazia sem apagá-la; o "Voltar" sem
  tirá-la; o texto igual guardando-a; o "Pedir uma mudança" perdendo a
  melhoria; o "Usar o texto melhorado" sem ela;
- **a faixa e a caixa:** a caixa mexida sobrescrita; sem o "Voltar ao meu
  texto" (6); sem o "melhorando"; a falha calada; o botão sem desligar; o
  texto de outra conversa entrando na aberta; o pedido sem tirar os espaços;
- **o banco sem o 063:** sem a volta; a volta desligando a marca do
  "Sugerir resposta";
- **os caminhos:** o "+" sem o item; o ⋮ sem o item; o ⋮ repetindo o item da
  barra;
- **o relatório:** a parte das escritas sem as melhoradas; sem o cartão; a
  tabela sem a coluna; a bancada contando as melhoradas nas usadas;
- **e a que vaza:** o "Sugerir resposta" sem apagar a marca 'melhorada'. Ele
  só aparece com a caixa vazia, e a caixa que esvazia já a apagou: é a
  segunda guarda — a régua de 25/09.

**A primeira rodada achou um defeito da prova:** com o painel de antes, a
medida do rosto lia um botão que não existe, e a prova parava ali, em vez de
reprovar até o fim. A medida passou a ser guardada, e a sabotagem, rodada de
novo, é pega por 52 conferências.

**`a-sugestao-do-quazar-fica-marcada` foi INVERTIDA, e não apagada**: os sete
cabeçalhos da tabela viraram oito.

## A mensagem pronta pelo link do Vantoro — a Vanda e o Quazar (26/11)

Pedido do escritório: *"A Vanda precisa ser amiga do Quazar. Por exemplo, se
alguém falar para ela enviar uma mensagem no WhatsApp do cliente, ela diz que
vai pedir para o nosso amigo pato Quazar que é bom de papo melhorar o texto e
enviar para o cliente, aí abre o Zorvin na conversa com o cliente, e ao clicar
em qual telefone queremos ter a conversa já abrir com a mensagem escrita pronta
para enviar ao cliente."* A Vanda é a assistente de IA do Vantoro.

O link de sempre (`?telefone=55…&nome=…&de=…`) ganhou dois parâmetros:

| parâmetro | o quê |
|---|---|
| `texto` | a mensagem que a Vanda escreveu. Entra **na caixa de escrever**, como rascunho, cortada em 2000 caracteres (por caractere: não parte emoji) e sem mexer no conteúdo. As variáveis das rápidas (`{nome}`, `{saudacao}`, `{atendente}`) são preenchidas |
| `melhorar` | `1` chama o "Melhorar o texto" do Quazar (`melhorarComCopiloto`) depois que o texto está na caixa da conversa aberta |

- **Nada sai sozinho**, nem o texto do link, nem o melhorado: quem envia é a
  pessoa, depois de ler. É a régua da sugestão e do lembrete;
- **vale nos três caminhos do link**: o telefone único, o `de=` que casa e a
  janela "Falar por qual telefone?" — a mensagem espera a escolha;
- **o caminho é o da mensagem pronta do lembrete** (`mensagemProntaNaCaixa`,
  a mesma regra para os dois): a caixa com outro texto pergunta ("Trocar pela
  mensagem que veio do Vantoro?"), a edição em curso não é trocada, a nota
  vira mensagem, e o rascunho só é escrito depois de a linha ser lida
  (`antesDeAbrir`, que `abrirConversaContato` passou a aceitar);
- **entrou, a tela diz**: "A mensagem que veio do Vantoro está na caixa.
  Confira e envie.";
- **o Quazar só é chamado uma vez, e só com o rascunho de fato na caixa**
  (`melhorarDoLinkRef`): a conversa abre em passos, e o botão lê a caixa da
  conversa aberta. Enquanto a ponte não respondeu se melhora, espera; a ponte
  que não melhora deixa o texto como veio, sem erro; quem mexeu na caixa ou
  saiu da conversa antes decidiu por si, e o pedido é esquecido;
- **sem `texto=`, nada muda.**

Prova: `a-mensagem-pronta-pelo-link`, 43 conferências em cinco cenas: o `de=`
que casa (o `{nome}` preenchido, a fila vazia, o Quazar não chamado); a janela
de escolha com `melhorar=1` (um pedido só, com o texto e a conversa certos, o
melhorado na caixa com a faixa, nada na fila, e o "Voltar ao meu texto"
devolvendo o que veio do Vantoro); a ponte que não melhora; o corte em 2000
com o emoji no limite, para o contato novo; e o link sem `texto=`.

**Sabotagens, rodadas uma a uma:** o painel de antes inteiro (17
reprovações); o corte por pedaço do JavaScript (parte o emoji); o melhorar
sem olhar a ponte (3). **E uma que vaza com razão:** chamar o Quazar sem
conferir que a caixa já tem o texto do link. O `podeMelhorar` exige texto na
caixa da conversa aberta, e a conversa do link abre com a caixa vazia: é a
segunda guarda — a régua de 25/09.

## O Quazar de dia no SAC, em ensaio (19/11)

Pedido do Rodrigo: o Quazar lê as conversas, os andamentos e as intimações do
Vantoro e as tarefas do ADVBOX e do Vantoro, e responde sozinho, em ensaio, os
clientes novos do telefone do SAC. Quem escreve é a ponte (script 061 e a
rodada `quazarDeDia`; ver o CLAUDE.md dela). A resposta mora no mesmo registro
do ensaio da noite (`zorvin_quazar_noturno`), com `periodo = 'dia'`.

- **A bolha é a do ensaio** (`EnsaioDoQuazar.jsx`), tracejada no meio, com
  "Ensaio do Quazar de dia" (`data-ensaio-periodo="dia"`), "não foi enviada ao
  cliente" e o mesmo Boa/Ruim;
- **o que ele leu do caso** aparece numa linha (`data-ensaio-contexto`), só com
  contagens ("Leu o caso no Vantoro: 2 processo(s), …"), ou por que não leu;
- **a aba Fora do horário lista só o ensaio da noite**: o de dia é avaliado na
  conversa.

Prova: `o-quazar-a-noite-em-ensaio`, cena 8 (48 conferências ao todo).

## O "Sugerir resposta" pesquisa na internet (19/11)

Pedido do Rodrigo, com a foto de uma cliente perguntando sobre "a nova lei que
bloqueia o salário": quando a pergunta não está no banco nem na conversa, o
Quazar pesquisa na internet ao clicar em "Sugerir resposta", sempre depois de
consultar o que o escritório já sabe, sem inventar e com a linguagem da equipe.
**Quem pesquisa e decide quando é a ponte** (ver o CLAUDE.md dela). Aqui:

- **a sugestão entra na caixa como sempre**, sem link nenhum;
- **a faixa do Quazar diz que ele pesquisou** (`data-copiloto-fontes`) e mostra
  as fontes que a resposta citou (`data-copiloto-fonte`, até cinco, só
  http(s)), cada uma numa aba nova com `noopener noreferrer`, para a atendente
  conferir antes de mandar. Sem fonte citada, a faixa diz isso;
- **depois de "Pedir uma mudança", as fontes saem**: a mensagem já é outra;
- **sem pesquisa, e com a ponte de antes**, a faixa fica como era
  (`fontesDaSugestao`, em `copiloto.js`).

Prova: `o-quazar-pesquisa-na-internet`, 14 conferências.

## O Quazar à noite, em ensaio (06/11)

Pedido do Rodrigo: *"Como agora temos o Quazar, o que acha de começarmos a
testar"* responder com a IA quem escreve depois do expediente, no lugar da
mensagem pronta. Decidido com ele, em três respostas:

1. **começa pelo ensaio**: o cliente continua recebendo a mensagem pronta, e
   o Quazar escreve a resposta que daria, **sem enviar**. De manhã a equipe lê
   na conversa e marca se ele acertou;
2. **sozinho, ele diz que é o assistente virtual do escritório**;
3. **ele conversa**: responde cada vez que o cliente escreve.

**Quem escreve é a ponte** (script 055 e a rodada `quazarDaNoite`; ver "O
Quazar à noite, em ensaio" no CLAUDE.md dela), e guarda em
`zorvin_quazar_noturno`. O painel mostra e avalia. As contas sem tela e os
dois componentes moram em `src/EnsaioDoQuazar.jsx`.

| onde | o quê |
|---|---|
| a conversa | a resposta do ensaio (`data-ensaio-do-quazar="pronta"`), **no meio e tracejada**, com o rosto do Quazar, "não foi enviada ao cliente", o texto e o resumo "Para a equipe" |
| a conversa | o "não responderia" (`"calada"`), com o porquê ("O cliente só agradeceu.") |
| as duas | **Boa** e **Ruim** (`data-avaliar-ensaio`); o mesmo botão de novo desfaz; "Ruim" pede, sem obrigar, o que estava errado (`data-ensaio-comentario`) |
| Departamentos e acessos → Fora do horário | a seção **O Quazar à noite** (`data-quazar-a-noite`): o modo do departamento (Desligado ou Ensaio) e as respostas dos últimos 7 dias, com as contas (boas, ruins, sem avaliação) e o link que abre cada conversa numa guia nova |

- **No meio e tracejada, e não uma bolha verde à direita**: à direita ela
  seria lida como algo que o cliente recebeu;
- **só o que ficou pronto** (`pronta` e `calada`): a que a ponte ainda está
  escrevendo (`pensando`) não aparece, nem conta;
- **avaliar grava só a avaliação e o comentário** (as colunas que o 055 deixa
  a tela mudar); quem avaliou e quando são do gatilho. **A tela mostra o que o
  banco guardou**, e não o que pediu: a recusa calada (zero linhas) é dita na
  bolha (`data-ensaio-erro`), e o botão fica como estava;
- **a leitura vai junto das outras** da conversa (as notas, a fila, as
  respostas automáticas, os marcos), ao mesmo tempo. **Sem o 055**, calada
  (`SEM_ENSAIO_DO_QUAZAR`); **a falha**, na faixa âmbar ("o ensaio do
  Quazar");
- **não se relê sozinha**: o ensaio sai de noite e é lido de manhã, quando a
  conversa abre (a ponte não pôs a tabela no tempo real, de propósito);
- **o modo se grava sozinho**, sem o "Salvar" da resposta: são duas decisões,
  e o "Ainda não salvo" de uma não pode segurar a outra. Só com a coluna do
  055 (alguma linha traz `quazar`); sem a linha do departamento, a seção pede
  para salvar a resposta primeiro;
- **a lista da aba são três perguntas simples** (as respostas, as conversas,
  os contatos), e não uma com tabelas embutidas: a regra de acesso de
  `conversas` vale em cada uma, e a bancada não resolve tabela embutida com
  apelido. **Só as do departamento escolhido.**

**O que não está aqui, e é o próximo passo:** mandar de verdade. Depende de a
equipe ler as respostas do ensaio, e de decidir como a mensagem que sai
aparece na conversa (ela vai precisar entrar em `mensagens`).

Prova: `o-quazar-a-noite-em-ensaio`, 42 conferências em sete cenas, com uma
conversa plantada que tem uma resposta pronta, uma calada e uma ainda sendo
escrita, e uma conversa de outro departamento com a sua resposta.

**24 sabotagens e 24 pegas**, rodadas em cópias e lidas uma a uma (e a
cópia sem sabotagem passou inteira):

- o painel de antes inteiro (30 reprovações — é o pedido reproduzido);
- **a leitura:** sem ler o ensaio (21); lendo também a que está sendo
  escrita; a falha calada; a tabela que falta acendendo a faixa;
- **a bolha:** à direita, como a que saiu; sem dizer que não foi enviada; sem
  o tracejado; sem o resumo; a calada sem o porquê; sem o rosto do Quazar; a
  bolha que não encolhe no celular;
- **avaliar:** o mesmo botão sem desfazer; "Ruim" sem perguntar o que estava
  errado (3); o comentário sem ir ao banco (2); sem conferir a recusa calada;
  a tela marcando o que pediu, e não o que o banco guardou (2);
- **a aba:** a seção sem a guarda da coluna; mudar o modo regravando a
  resposta; mudar o modo sem reler; as contas com a que está sendo escrita
  (2); a lista com outros departamentos (2); o link na mesma guia; o link sem
  a conversa.

**A primeira rodada ensinou duas coisas, as duas da rodada:**

- **"a bolha larga demais" vazava com razão**: a bolha mora numa caixa
  `flex`, que encolhe a largura escrita até caber. O defeito de verdade é a
  bolha que não encolhe (`flexShrink: 0`), e esse é pego;
- **uma cópia caiu na porta 6566**, que o Chrome recusa (`ERR_UNSAFE_PORT`),
  e a prova estourou antes de começar. As duas foram rodadas de novo noutras
  portas. **Ao escolher portas para cópias, fuja das que o Chrome recusa**
  (6566, 6665 a 6669, 6697, 10080…).

## O Quazar à noite, valendo (18/11)

Pedido do Rodrigo: *"Sobre os ensaios do Quazar, quero já começar a usar. Não
revi todas as respostas, mas todas que eu vi são muito boas. Importante é que
a IA demore 1 minuto para responder, para dar tempo do contato enviar mais de
uma mensagem dentro da conversa, antes de uma resposta do Quazar. Importante
também o Quazar se apresentar com seu nome"*.

**Quem decide e manda é a ponte** (script 059 e a rodada `quazarDaNoite`; ver
"O Quazar à noite, valendo" no CLAUDE.md dela). A resposta vai ao cliente pela
fila, e entra em `mensagens` marcada `automatica` e `pelo_quazar`. O painel
faz duas coisas:

| onde | o quê |
|---|---|
| a conversa | a bolha do Quazar diz **"Quazar · assistente virtual"** (`data-autor-quazar`), com o rosto dele na linha do autor e no avatar (`data-avatar-quazar`), e o `title` diz que ninguém da equipe a escreveu. Nunca as iniciais de quem olha a tela |
| Departamentos e acessos → Fora do horário | o modo **Valendo** (`data-quazar-modo="valendo"`): "ele responde o cliente (a mensagem pronta não sai)". A explicação diz que ele espera 1 minuto depois da última mensagem do cliente |
| a lista da aba | as respostas enviadas aparecem com " · enviada", e as contas dizem quantas foram enviadas ao cliente |

- **`pelo_quazar` vem antes de `automatica`** em `quemFalou`: as duas marcas
  estão na mensagem do Quazar, e o aviso de audiência do Vantoro (só
  `automatica`) continua com o robô e "Aviso automático do Vantoro";
- **a conversa não mostra a resposta enviada como bolha de ensaio**: a leitura
  do ensaio pede só `pronta` e `calada`. A enviada já está nas mensagens;
- **avaliar a enviada é só pela lista da aba**, e é decisão: na conversa, a
  bolha é uma mensagem como as outras.

Prova: `o-quazar-responde-a-noite`, 18 conferências em duas cenas: a bolha (o
autor, o rosto pintado, o `title`, o `aria-label`, nenhuma inicial, e o aviso
do Vantoro com o robô) e a aba (a opção Valendo, a frase do 1 minuto, as
enviadas nas contas e na linha, e gravar 'valendo' sem mexer no resto). **2
sabotagens e 2 pegas**: a mensagem do Quazar sem o seu caso em `quemFalou` (5
reprovações) e a opção Valendo tirada (4).

## As conversas do Quazar, e ele entre quem participou (25/11)

Pedido do Rodrigo: *"Tem alguma forma de eu ver todas as mensagens que o
Quazar conversou com o cliente que estava aguardando há mais de 7 dias? Cria
uma tela só para isso, e também cria ele como pessoa que participou da
conversa ou como responsável pelo atendimento, algo do tipo."*

**Nada mudou no banco nem na ponte.** A mensagem do Quazar já entra em
`mensagens` marcada `pelo_quazar` (script 059 da ponte), e a tela lê só isso,
com a regra de acesso de quem olha. As contas sem tela moram em
`src/conversasDoQuazar.js`; a tela, em `src/ConversasDoQuazar.jsx`.

| onde | o quê |
|---|---|
| menu ⋮ do topo | **Conversas do Quazar** (`data-abrir-quazar`), com o rosto dele, numa guia nova (`?tela=quazar`, título "Conversas do Quazar · Ropelimi Zorvin"). Para toda a equipe |
| o alto da tela | três escolhas, cada uma com quantas: **Esperavam há 7 dias ou mais** (o padrão: é o pedido), **2 dias ou mais** e **Todas** (`data-filtro-quazar`) |
| cada linha (`data-conversa-do-quazar`) | o cliente, o telefone, a frase da espera ("O cliente esperava há 9 dias quando o Quazar respondeu (25/11 às 10:00)", em negrito a partir de 7 dias e na cor da espera da lista), quantas mensagens o Quazar mandou, se o cliente respondeu depois, se a equipe entrou depois e quando, a aba e o responsável com a data |
| **Ver as mensagens** | abre ali mesmo o que o cliente escreveu enquanto esperava e a conversa com o Quazar, na hora de Brasília, com o rosto dele nas mensagens dele |
| **Abrir a conversa** | um link de verdade (`target="_blank"`, `noopener`) para a conversa, no telefone dela |

### A espera, e de qual momento é a linha

- **A espera começa na primeira mensagem do cliente depois da última mensagem
  de GENTE da equipe** e vai até a primeira mensagem do Quazar, em dias de
  calendário de São Paulo, a régua do "esperando há N dias" da lista. **Nem o
  Quazar nem o aviso automático do Vantoro param a espera**
  (`ehDaEquipe` exige `!automatica && !pelo_quazar`): ninguém da equipe os
  escreveu;
- **um momento do Quazar** (`episodiosDoQuazar`) é o trecho em que ele falou
  sem ninguém da equipe no meio. Uma conversa pode ter vários (uma noite,
  depois o dia). **A linha mostra o da maior espera** (no empate, o mais
  recente), que é a pergunta do pedido, e a conversa aberta diz quantos
  outros houve;
- **a ordem é a da mensagem mais recente do Quazar.**

### O que a tela lê, e quando para

- **As 500 mensagens mais recentes do Quazar** (eram ~237 no banco inteiro em
  25/11), as conversas e os clientes delas, e de cada conversa só quem
  escreveu e quando (páginas de 1000, até 10 por lote de 50 conversas). **O
  texto só vem ao abrir a linha**: as 10 mensagens finais da espera e as 30
  primeiras do momento. Cortando, a tela diz (`data-quazar-cortado`);
- **três estados, e cada um diz o seu**: sem a coluna do 059, *"falta a
  atualização do banco"* (`data-quazar-sem-coluna`), e não falha; a leitura
  que falha diz com o código e tem **Tentar de novo** (`data-falha-do-quazar`),
  e não vira "nenhuma conversa"; e nenhuma conversa é dita
  (`data-quazar-vazio`).

### O Quazar entre quem participou da conversa

- **No grupinho do cabeçalho e na lista dele**, com o rosto e o nome "Quazar ·
  assistente virtual" (`data-rosto-participante-quazar`,
  `data-participante-quazar`). Até aqui ele ficava de fora com o aviso
  automático (`q.automatica`); agora a exceção vai escrita
  (`q.automatica && !q.quazar`), e o aviso do Vantoro continua de fora;
- **a frase conta as pessoas à parte**: "1 pessoa do escritório e o Quazar
  escreveram aqui", ou "Só o Quazar, o assistente virtual, escreveu aqui";
- **a nota do Quazar** (o aviso de quem pede atenção, 068), assinada "Quazar"
  sem conta, conta como ele, e não como uma segunda pessoa;
- **no filtro "Quem participou da conversa"** ele vem primeiro, à parte das
  pessoas (`data-participou-quazar`), e a pesquisa vale para ele. Ele não tem
  conta: as conversas dele são perguntadas ao banco pela marca das mensagens
  (`pelo_quazar`, as 2000 mais recentes), e as das pessoas à função de sempre.
  "Qualquer um" soma as duas respostas, e "Todos juntos" fica com as que estão
  nas duas;
- **ao lado dele, quantas conversas ele tem neste telefone** (27/11, pedido do
  Rodrigo: *"precisa também mostrar a quantidade do Quazar"*;
  `data-conversas-do-quazar`), como o número de cada pessoa. É contado só com o
  menu aberto (as conversas das 2000 mensagens mais recentes dele, recortadas
  pelo telefone), e a contagem que falha diz "?", e não zero;
- **o banco sem o 059**: marcar o Quazar diz que o filtro não está disponível,
  e a opção sai (`QUAZAR_NAS_MENSAGENS`). **A leitura que falha** acende a
  faixa âmbar ("as conversas do Quazar"). **Não se pergunta nada na abertura**:
  a prova `partida` conta as idas.

### E a Vanda também, no filtro (01/12)

Pedido do Rodrigo, com a foto do menu: *"Igual aparece o Quazar em "Quem
participou da conversa", também faça aparecer a Vanda."*

- **A Vanda vem logo depois do Quazar** (`data-participou-vanda`), com o rosto
  dela, "IA do Vantoro" e quantas conversas tem neste telefone
  (`data-conversas-da-vanda`, "?" quando falha);
- **as conversas dela são as dos avisos automáticos**: `automatica` (037) e não
  `pelo_quazar` (a mensagem do Quazar também é automática). Pela marca, como o
  Quazar (`mensagensDoAssistente`, uma escrita só para os dois);
- **"Qualquer um" e "Todos juntos" valem com os dois** e com as pessoas;
- **sem a coluna, a opção some**, com o aviso (`VANDA_NAS_MENSAGENS`).

Prova: `as-conversas-do-quazar`, cena 6b.

**As legendas saíram (02/12)**, a pedido do Rodrigo, com a foto do menu
("Qua…"): *"O nome do Quazar ficou cortado. Melhor remover a legenda que diz
"assistente virtual" e pode remover também o da Vanda, que diz "IA do
Vantoro"."* Com o número "deste telefone/de todos" (179/362), a legenda
espremia o nome. Hoje a linha é o rosto, o nome e o número; o "assistente
virtual" e a "IA do Vantoro" continuam no `title` e na pesquisa do menu. A
prova confere que as legendas não voltam e que o nome do Quazar sai inteiro.

### A nota interna do Quazar tem o rosto dele (27/11)

Pedido do Rodrigo, com a foto de uma nota do Quazar com um "Q" num círculo:
*"Quando o Quazar deixar uma nota interna, deve aparecer a foto dele também,
igual os demais usuários."* A nota dele (o aviso de quem pede atenção, script
068 da ponte) é assinada "Quazar", sem conta (`autor_id` nulo), e o `Avatar`
desenhava as iniciais do nome.

- **A nota do Quazar** (`ehNotaDoQuazar`: origem nota, sem id de quem escreveu,
  e o autor é o nome do assistente) mostra o rosto dele
  (`data-avatar-nota-quazar`), 28 pontos, com o `title` dizendo que foi ele;
- **a nota de uma pessoa** continua com a foto ou as iniciais dela.

Prova: `a-nota-do-quazar-tem-o-rosto-dele`, 14 conferências (no computador e no
celular: o rosto pintado, do tamanho dos outros, o desenho e não a letra, o
`title`, e a nota da pessoa sem o rosto do Quazar). A sabotagem que tira o
rosto (o "Q" de antes) é pega por 10.

### O Quazar NÃO vira responsável, e é decisão

O pedido oferecia as duas coisas ("como pessoa que participou da conversa ou
como responsável pelo atendimento"), e ficou a primeira:

- `responsavel_id` aponta para `usuarios`, e o Quazar não tem conta. Uma conta
  falsa para ele entraria na equipe, no rodízio da distribuição, nos
  relatórios por pessoa e nas listas de escolher;
- **o aviso de mensagem nova vai só para o responsável**: com o Quazar como
  dono, o cliente que respondesse a ele não avisaria ninguém;
- o que ele fez já aparece onde se procura: entre quem participou, na tela
  nova, no "Já tratei" sem pessoa ("O "Já tratei" do Quazar (25/11)") e nos
  protocolos.

Prova: `as-conversas-do-quazar`, 110 conferências em nove cenas: a conta
direto na função (a maior espera, e não a do momento mais recente nem a do
primeiro; o aviso automático e o Quazar fora de "gente da equipe"); o menu
(o link e a guia nova, com o título); a tela (as escolhas e as contas, cada
campo da linha, a espera que não para no aviso automático, as mensagens
abertas na ordem, o link que abre a conversa noutra guia, "2 dias ou mais",
"Todas" e a conversa de dois momentos); o banco sem o 059; a leitura que falha
e o "Tentar de novo"; nenhuma conversa; o filtro (a opção antes das pessoas, o
recorte, o rastro, "Todos juntos" e "Qualquer um", o banco sem o 059 e a
falha); quem participou (o grupinho, a lista, as duas frases, e ele fora do
seletor de responsáveis); e o celular a 360 e a 390.

**20 sabotagens e 20 pegas**, rodadas em cópias e lidas uma a uma (e a cópia
de controle passou inteira):

- o painel de antes inteiro (73 reprovações — é o pedido reproduzido);
- **a conta:** a espera parando no aviso automático do Vantoro; o Quazar
  contando como gente da equipe (43); a espera desde a última mensagem do
  cliente, e não da primeira; a linha pelo primeiro momento, e pelo mais
  recente, e não pelo da maior espera; no empate, o primeiro momento;
- **a tela:** o padrão "Todas"; o link da conversa sem `noopener`; a tela
  fora das guias (49); o item do menu na mesma guia;
- **os estados:** a coluna que falta virando falha; a falha virando "nenhuma
  conversa";
- **o filtro:** sem perguntar ao banco pelo Quazar; "Todos juntos" somando; a
  falha calada; o banco sem a marca com a opção ficando;
- **quem participou:** o Quazar de fora (como antes); a frase contando o
  Quazar como pessoa; o grupinho sem o rosto dele.

**A primeira rodada ensinou duas coisas, uma da rodada e uma da
prova:**

- **a sabotagem do "primeiro momento" não sabotava nada.** Ela trocava só a
  primeira metade da condição (`false && A || B`), e o empate continuava
  escolhendo pelo resto — a lição do 044 da ponte, outra vez. Refeita
  trocando a condição inteira, ela é pega; e a prova ganhou a cena 0, com a
  conta direto na função, porque a semente da tela não separava "a maior
  espera" de "o primeiro momento";
- **o painel de antes e o Quazar como equipe paravam a prova**, em vez de
  reprovar: a medida do negrito lia a frase da espera sem perguntar se ela
  existia. Hoje a medida é guardada, e as duas são pegas até a última cena.

## A comparação dos modelos (09/12)

Pedido do Rodrigo: *"Pode montar a comparação dos modelos."* Para decidir, por
volta de 16/12, se o Quazar que responde quem espera pode ir para o Haiku (um
vigésimo do preço do Sonnet), a ponte pede cada resposta aos dois modelos e
guarda as duas (script 089 da ponte). Só a do modelo de sempre vai ao cliente.

| | |
|---|---|
| abrir | menu ⋮ do topo → **Comparação dos modelos** (`data-abrir-comparacao`), só para quem administra, numa guia própria (`?tela=comparacao`, `ComparacaoDosModelos.jsx`) |
| cada caso (`data-comparacao`) | "Resposta 1" e "Resposta 2" na ordem sorteada pela ponte (`ordem`), **sem o nome do modelo**; a que não responderia diz o porquê; "Abrir a conversa" noutra guia |
| escolher (`data-escolher`) | "A 1 é melhor", "A 2 é melhor", "As duas servem igual", "Nenhuma serve". Grava `escolha` (o lado `a`/`b` de verdade, e não a posição); escolhida, a tela revela qual modelo escreveu cada uma, com o custo. Clicar de novo desfaz |
| o placar (`data-placar-da-comparacao`) | por modelo: quantas vezes foi escolhido, o custo somado e quantas disse que resolveu; e quantas faltam escolher |
| "Falta escolher" | tira as já escolhidas |

- **Quem não administra** não vê o item, e a guia diz que é só de quem
  administra (`guiaPronta`, a régua das Ligações);
- **sem o 089**, a tela diz qual atualização falta; **a leitura que falha** é
  dita com o código, e não vira "nenhuma resposta".

Prova: `a-comparacao-dos-modelos`, 21 conferências em quatro cenas.

## O resumo da conversa — "Resumir" (01/11)

Pedido do Rodrigo, da lista de recomendações de 31/10: *"…em seguida pode
continuar com a recomendação 4"* — *"Um botão 'Resumir' que diz em poucas
linhas o que o cliente quer, o que já foi combinado e o que falta. Serve para
quem pega a conversa de uma colega e para o cliente que volta depois de
semanas. Usa a mesma chave do copiloto."*

Quem fala com a IA é a ponte (`POST /copiloto/resumir`, ver "O resumo da
conversa" no CLAUDE.md dela): ela lê até 300 mensagens e as notas internas, e
devolve as três partes. **Nada é gravado**: o resumo é só de quem pediu, e some
ao recarregar a página. As contas sem tela moram em `src/resumoDaConversa.js`;
o quadro, em `src/ResumoDaConversa.jsx`.

### Onde ele mora na tela

| | |
|---|---|
| computador | um ícone de pergaminho (`data-resumo-botao`) na barra de escrever, ao lado do ✨ |
| computador com a conversa abaixo de 500 pontos | "Resumir a conversa" no ⋮ do cabeçalho (até 05/11, era o cabeçalho recolhido que decidia — ver logo abaixo) |
| celular | "Resumir a conversa" no ⋮ (`data-resumo-item`), logo depois de "Sugerir resposta" |
| o resultado | um quadro por cima do alto da conversa (`data-resumo-da-conversa`) |

**Na barra de escrever, e não no cabeçalho**: a fila de botões do cabeçalho
tem a conta de largura de 29/09 (`FILA_ESCRITA`), e um botão a mais nela
apertaria o nome do cliente em todas as larguras de notebook.

~~**E onde o cabeçalho recolhe no ⋮ (`cabecalhoRecolhido`), o botão vai
junto.**~~ **Mudou em 05/11** — ver "E com a ficha aberta, o pergaminho fica",
logo abaixo. São 40 pontos a menos na caixa de escrever, e a prova
`a-auditoria-de-27-10` mediu: numa janela de 900, a caixa caía para **181
pontos**, abaixo do piso de 200. O cabeçalho recolhe quando a conversa tem
menos de ~590 pontos; acima disso, com o botão, a caixa fica com ~290 ou
mais. E não é uma régua nova: no recolhido o ⋮ do cabeçalho está lá, com
"Resumir a conversa" escrito. A primeira escrita não tinha essa guarda, e foi
a prova vizinha que reprovou.

### E com a ficha aberta, o pergaminho fica (05/11)

Relato do Rodrigo: *"Quando a Ficha do Vantoro está aberta, não está
aparecendo o pergaminho de Resumir a conversa. Corrija para mim."*

**A régua era a errada.** O pergaminho seguia o cabeçalho recolhido no ⋮
(`cabecalhoRecolhido`), e com a ficha em coluna o cabeçalho recolhe numa tela
de 1280 a 1366 pontos. A do escritório é de 1280 (1920 a 150%): ali a
conversa fica com 530 pontos, o nome do alto não cabe ao lado dos botões, e o
pergaminho ia junto para o ⋮ — com a caixa de escrever sobrando.

**O que o pergaminho custa é a caixa de escrever**, e não o nome do alto.
Hoje ele fica na barra enquanto a conversa tiver 500 pontos ou mais
(`resumoNaBarra`, `RESUMO_NA_BARRA_A_PARTIR`). **Medido na bancada**, com a
ficha em coluna:

| janela | a conversa | o pergaminho | a caixa de escrever |
|---|---|---|---|
| 1240 | 490 | no ⋮ | 232 |
| 1250 | 500 | na barra | **200** (o piso) |
| 1280 | 530 | na barra | 230 |
| 1366 | 616 | na barra | 316 |

**Abaixo de 500 ele continua no ⋮**, que existe ali: com a conversa abaixo de
590 pontos o cabeçalho sempre recolhe. A janela de 900 da `a-auditoria-de-27-10`
(a conversa com 480) continua sem o pergaminho, e a caixa com mais de 200.

**O ⋮ do cabeçalho continua dizendo "Resumir a conversa"** onde ele existe,
mesmo com o pergaminho na barra. Dois caminhos para o mesmo gesto não
atrapalham, e tirar o item do menu mudaria o que o menu recolhido promete:
dizer o nome de cada coisa.

Prova: `o-resumo-da-conversa`, cena 13, com a ficha em coluna (a ponte de
mentira diz que há Vantoro, e só nessa cena): a 1250, 1280 e 1366, a ficha
aberta, o cabeçalho recolhido, o pergaminho PINTADO na barra
(`elementFromPoint`), a caixa com o piso e o resumo vindo por ele; e a 1240,
o pergaminho fora da barra, a caixa com o piso e o item no ⋮. E, na cena 11,
o tablet em pé.

**E o tablet em pé (744) fica com o ⋮.** Lá o leiaute é o do celular, mas a
conversa tem 684 pontos, acima da régua: só a guarda do celular (`!estreito`)
segura o pergaminho no ⋮. Num telefone, a largura sozinha já o tira.

**6 sabotagens e 6 pegas**, rodadas em cópias e lidas uma a uma:

- o painel de antes (o pergaminho seguindo o cabeçalho recolhido: 6
  reprovações, a 1250, 1280 e 1366 — é o relato reproduzido);
- sem a régua (sempre na barra): a caixa cai para 181 a 900 e para 190 a
  1240;
- a régua alta demais (550) e baixa demais (480);
- a conta da largura sem descontar a ficha;
- o pergaminho também no celular.

**A última vazou na primeira rodada, e era a prova.** As cenas do celular
rodam a 390, onde a conversa tem menos de 500 pontos e a largura sozinha já
tira o pergaminho. Entrou a cena do tablet em pé, e a mesma sabotagem é pega
ali; as outras cinco foram rodadas de novo contra a prova final.

**Ao contrário do ✨, ele não some com texto na caixa**: resumir não mexe no
que está escrito. Por isso ele vem antes do lugar que o ✨ e o relógio de
agendar dividem, e fica parado enquanto o vizinho troca.

**Um clique com o quadro aberto fecha o quadro**, sem pedir outro resumo.
Pedir de novo é o "Resumir de novo", dentro do quadro; no celular, o mesmo
item do ⋮ muda de nome.

### E na nota interna, o pergaminho sai (06/11)

Pedido do Rodrigo, com a foto da caixa âmbar: *"Nota interna não deve ter a
função de resumir a conversa."* Com a caixa virada para nota
(`modoNota`), o pergaminho não aparece na barra; saindo da nota, ele volta.
A nota é o que a equipe escreve para a equipe, e o botão ali parecia resumir
a nota, ou pôr o resumo dentro dela. O "Resumir a conversa" do ⋮ continua.

Prova: `o-resumo-da-conversa`, cena 14 (117 conferências ao todo). **2
sabotagens e 2 pegas**, rodadas em cópias (e a cópia sem sabotagem passou
inteira): o pergaminho também na nota (2 reprovações), e o pergaminho sumindo
sempre (17).

### O quadro

**Por cima do alto da conversa**, pendurado numa âncora de altura zero logo
acima da lista (o truque do "Ir para o fim"). Embaixo, ele cobriria as
mensagens mais novas, que são as que a pessoa precisa ler para responder; no
meio do fluxo, encolheria a lista e a rolagem pularia. Em cima, ele cobre o
que é mais velho e some num clique. A prova mede o que está PINTADO
(`elementFromPoint`): o quadro por cima, e a mensagem mais nova à vista.

Três fases: *"Lendo a conversa…"*, o resumo, e o erro, com a frase da ponte
(que diz o que fazer) e "Tentar de novo".

**Pronto, ele diz:**

- as três partes (*O que o cliente quer*, *O que já foi combinado*, *O que
  falta*). A lista vazia é escrita: "Nada combinado ainda.", "Nada pendente.";
- quando foi feito e **o que a IA leu** (`fraseDaLeitura`): *"Leu a conversa
  inteira: 5 mensagens e 1 nota interna"*, ou *"Leu as últimas 300 mensagens…
  — as mais antigas ficaram de fora"*. Dizer "a conversa inteira" de um resumo
  que não viu o começo do caso faria quem lê confiar no que ele não sabe;
- os avisos da ponte (as notas internas que não vieram);
- **as mensagens que chegaram depois do resumo**
  (`mensagensDepoisDoResumo`), contadas pelo `criado_em` do banco contra o
  `ate` que a ponte devolve (a mensagem mais nova que ela leu), e não pelo
  relógio do computador. Só contam as do cliente e as da equipe; a bolha que
  ainda está saindo, não;
- e, sempre, *"Feito pela IA a partir da conversa e das notas internas:
  confira na conversa antes de agir."* É um escritório de advocacia: um resumo
  que inventasse um acordo e fosse lido como fato é o pior desfecho, e a frase
  custa uma linha.

**Copiar leva o texto puro** (`textoDoResumo`), com o nome do alto da
conversa, a hora e *"(feito pela IA do Zorvin)"*. Colado numa nota ou no
Vantoro, longe da tela, ele não pode passar por anotação de alguém da equipe.

### Por conversa, e a corrida da troca

O estado é **por conversa** (`resumos`, um objeto por id), pela lição do
copiloto: trocar de conversa no meio não pinta o resumo de A em B, e ao voltar
para A o resumo dela está lá.

**Cada pedido leva um número** (`pedidoDoResumoRef`). Fechado o quadro
enquanto a IA lia, a resposta que chega depois não o reabre; e "Resumir de
novo" troca o resumo pelo novo. Enquanto a IA lê, o botão fica desligado: um
segundo clique não manda outro pedido.

**O Esc fecha o quadro antes da conversa**: ele está por cima, e a escada do
Esc fecha o que está por cima.

### Está ligado? A mesma pergunta do copiloto

`GET /copiloto/estado` ganhou `resumo: true`. **A ponte que respondeu sem essa
chave é a de antes do resumo**, e aí só o "Resumir" some. O painel pode chegar
ao ar antes da ponte (em 14/10 a Render passou um dia sem publicá-la), e o
botão de uma rota que ainda não existe daria 404 a cada clique. Os três
estados de `temVantoro.js` valem aqui: só a resposta que CHEGOU sem a chave
esconde; a pergunta que falhou mostra (`resumoAparece`, em `copiloto.js`).

**A resposta é conferida antes de virar quadro** (`pedirResumo`): o resumo
com as três partes vazias vira o erro *"A IA não devolveu resumo desta vez"*,
e não um quadro em branco.

**As notas internas vão para a IA no resumo, e não no copiloto**, e é
decisão. A sugestão do copiloto entra na caixa de escrever, a um Enter do
cliente; o resumo só é lido pela equipe, e é nas notas que ela escreve o que
combinou.

Prova: `o-resumo-da-conversa`, 82 conferências em 12 cenas (108 em 13
desde 05/11), com a ponte
fingida pela prova e o relógio fixado às 9h de Brasília. **26 sabotagens, 25
pegas e uma que vaza com razão**, todas rodadas em cópias e lidas uma a uma:

- **o botão:** some com texto na caixa; sem a guarda da ponte de antes; a
  dúvida escondendo; não desliga enquanto a IA lê (10 reprovações); não fecha
  o quadro; aparece também no celular; aparece também no cabeçalho recolhido
  (a caixa de 181 pontos de volta);
- **o pedido e a corrida:** a resposta sem o número do pedido; um quadro só
  para todas as conversas; o pedido pelo contato, e não pela conversa; o Esc
  sem o degrau do resumo;
- **o quadro:** o erro calado (6); o resumo vazio virando quadro; sem dizer
  que cortou; sem dizer o que leu; a lista vazia em branco; sem os avisos;
  sem a frase da IA; o quadro embaixo, cobrindo as mensagens novas; o quadro
  mais largo que a tela do celular;
- **as mensagens que chegam depois:** a última lida contada como nova; a
  conta pelo relógio do computador;
- **o Copiar** sem dizer que é da IA;
- **o ⋮:** sem o item no celular; o item só no celular (o computador com o
  cabeçalho recolhido ficaria sem caminho);
- **e a que vaza:** o X do quadro sem os 40 pontos de dedo no celular. A regra
  geral do painel já os dá a todo botão que é só ícone, e o quadro repetia
  isso. A repetição saiu, pela régua da faxina: ninguém tem de lembrar caso a
  caso.

**E uma armadilha da prova:** a bolha de texto guarda, junto do texto, a hora
e os tiques num `<span>`, e por isso não é "folha". A conferência do que está
pintado procurava a última mensagem entre os elementos sem filhos, e não a
achava. Hoje ela procura o elemento que tem o texto como filho direto.

## O Quazar ouve o pedido e lê o resumo (24/11)

Dois pedidos do Rodrigo, no mesmo dia: *"No "Sugerir resposta" quando vou
pedir uma mudança ao Quazar, quero que seja possível pedir a mudança também
enviando um áudio e não só digitando."* E: *"no ícone de pergaminho onde temos
o resumo da conversa, quero também a possibilidade de darmos voz ao Quazar!
Uma opção dele ler o resumo para o usuário. Crie uma voz única, que seja
marcante, difícil de não reconhecer, de forma natural com o jeito do nosso
pato Quazar."* O serviço da voz é a **ElevenLabs**, escolhida por ele.

**Quem fala com o Groq e com a ElevenLabs é a ponte** (`POST /copiloto/ouvir`,
as rotas `/copiloto/voz…` e o script 062 — ver "Pedir a mudança ao Quazar
falando" e "A voz do Quazar (script 062, 24/11)" no CLAUDE.md dela). A chave
da ElevenLabs (`ELEVENLABS_API_KEY`) mora na Render, no serviço da ponte.

### O pedido falado

| onde | o quê |
|---|---|
| a faixa do Quazar, depois da sugestão | um **microfone** entre o campo e o "Pedir" (`data-copiloto-gravar`) |
| um toque | grava: o botão fica vermelho, com um **quadrado** e o tempo (`data-copiloto-gravando-tempo`), e um **X** ao lado cancela (`data-copiloto-gravar-cancelar`); o campo e o "Pedir" travam |
| o quadrado | termina e manda: o campo diz "Ouvindo o seu pedido…", e o microfone gira |
| a resposta da ponte | o texto entra no campo e **sai como pedido**, pelo caminho do digitado: a mensagem refeita, a lição, o "Aprendi" e o Desfazer são os de sempre |

As contas sem tela moram em `src/gravadorDoPedido.js` (`useGravadorDoPedido`,
`fraseDoMicrofone`, `relogioDoPedido`) e em `copiloto.js` (`ouvirAparece`,
`ouvirPedido`).

- **Só com a ponte que ouve** (`ouvir` em `/copiloto/estado`, a chave do
  Groq): a ponte de antes, e a sem a chave, não oferecem o microfone. **Na
  dúvida (a pergunta falhou), oferece**, pela régua dos três estados. E só no
  navegador que sabe gravar (`MediaRecorder`).
- **Um minuto no máximo** (`TETO_DO_PEDIDO_FALADO_S`): passando, a gravação
  termina sozinha e vai como está.
- **O microfone é devolvido ao terminar** (as trilhas param), também no
  cancelar e na tela que sai. Sem isso, o ponto vermelho do navegador ficaria
  aceso, e o microfone preso para a ligação ou para um áudio ao cliente.
- **O X e o Esc cancelam sem mandar nada.** O Esc com a gravação aberta fecha
  só a gravação; o seguinte fecha a faixa, como antes.
- **A conversa trocada no meio da gravação cancela** (a gravação é sobre a
  mensagem desta conversa). **Trocada enquanto a ponte ouve**, o texto fica no
  campo da conversa dele, e **nada sai sozinho**: nem nela, nem na conversa
  aberta agora.
- **Passando de 500 caracteres** (o teto do campo e da ponte), o texto fica no
  campo com a frase de encurtar, e não sai.
- **O que não serve é dito na faixa** (`data-copiloto-erro-do-pedido`): o "não
  ouvi nenhuma fala" da ponte, a gravação vazia, e o microfone recusado pelo
  navegador, com o que fazer (o cadeado ao lado do endereço). O microfone
  volta a ficar parado, para tentar de novo.
- **A gravação segura a atualização sozinha do Zorvin**
  (`useMotivoParaEsperar`), como o áudio ao cliente.
- **Nada é gravado em lugar nenhum**: nem o áudio, nem o texto.

### O "Ouvir" do resumo

| onde | o quê |
|---|---|
| o quadro do resumo, pronto | o botão **Ouvir** (`data-resumo-ouvir`), antes do Copiar; no celular, só o ícone |
| o clique | "Preparando a voz…" (a ponte pede à ElevenLabs), depois **Parar** enquanto toca; no fim, volta a dizer Ouvir |
| a recusa | a frase da ponte embaixo do cabeçalho (`data-resumo-voz-erro`), e o botão volta para tentar de novo |

- **Só com a voz ligada E escolhida** (`voz` e `voz_pronta` em
  `/copiloto/estado`, `vozAparece`): sem a chave, ou sem ninguém ter escolhido
  a voz, o botão daria só a frase "ainda não tem voz" a quem não pode
  escolher. **"Não sei" mostra** (a ponte que ainda não leu a voz, ou a
  pergunta que falhou).
- **O que a voz lê é o resumo em frases** (`textoParaOuvir`, em
  `resumoDaConversa.js`), e não a lista do quadro: *"Quazar aqui. Resumo da
  conversa com Andreia Cristina Martins."*, as três partes com os títulos, e
  **"Confira na conversa antes de agir."** no fim: ouvido, o resumo também não
  pode passar por fato. O nome vai arrumado (`nomeCompleto`): em maiúsculas, a
  voz pode soletrar. Até 2.400 caracteres (a ponte aceita 2.500). **O grupo
  não ganha nome.** A ponte tira os dados pessoais antes de mandar à
  ElevenLabs.
- **O áudio fica guardado na guia**, pelo texto (até 10): ouvir de novo o
  mesmo resumo não pede outra vez. Um resumo novo é outro texto.
- **Fechar o quadro e pedir outro resumo calam a voz**, e a voz que chega
  depois de fechar não toca (fica guardada para a próxima vez).
- **`chamarPonte` aprendeu `comoArquivo`**: a resposta boa é o mp3, e a recusa
  continua vindo em JSON, com a frase.

### A voz do Quazar, na aba Quazar

Departamentos e acessos → **Quazar** → **A voz do Quazar**
(`src/VozDoQuazar.jsx`, `data-voz-do-quazar`), antes das lições. **A voz é
desenhada, e não escolhida numa lista**: a ElevenLabs cria uma voz nova a
partir de uma descrição e devolve três opções, e **quem escolhe é quem ouve**,
a régua dos sons de aviso (*quem não ouve o som não o fabrica*).

- **a descrição de partida** vem da ponte (em inglês, a língua em que a
  ElevenLabs desenha melhor: um pato malandro de óculos escuros, voz um pouco
  nasalada e brilhante que lembra um pato sem grasnar, falando português do
  Brasil). Quem administra muda na tela, e é **essa** que vai para a
  ElevenLabs (`data-voz-descricao`, de 20 a 1.000 caracteres;
  `data-voz-descricao-de-partida` volta a de partida);
- **"Gerar 3 opções"** (`data-voz-gerar`) devolve três tocadores com a amostra
  em português (`data-voz-opcao`); **"Escolher esta"** (`data-voz-escolher`)
  guarda a voz, diz quem escolheu e quando (`data-voz-escolhida`), e o "Ouvir"
  aparece no resumo **sem recarregar** (`aVozFoiEscolhida`, que avisa as telas
  abertas nesta guia);
- **cada "Escolher esta" cria uma voz na biblioteca da ElevenLabs**: a conta
  tem um limite de vozes, e as velhas se apagam por lá. Dito na tela;
- **sem a chave**, a seção diz qual variável falta (`data-voz-sem-chave`);
  **sem o 062**, qual atualização (`data-voz-sem-tabela`); **a ponte de antes**
  (404) é dita como tal (`data-voz-erro`). Nos três, não oferece gerar;
- **a recusa da ElevenLabs** (os créditos, a cota, a chave) vem com a frase da
  ponte (`data-voz-recado="erro"`).

**A frase da aba sobre o que o Quazar lê foi corrigida junto**: ela dizia "as
últimas 40 mensagens", e desde 24/11 ele lê a conversa inteira (ver "O Quazar
lê a conversa inteira", no CLAUDE.md da ponte). A conferência de
`o-assistente-se-chama-quazar` que lia a frase foi trocada.

**Fica de fora, e é decisão:**

- **a ElevenLabs não foi chamada daqui**: a prova usa uma ponte de mentira, e
  a ponte segue a documentação da ElevenLabs. Um erro de verdade aparece na
  tela, com a frase;
- **o microfone no navegador que não grava** (sem `MediaRecorder`) e **o
  motivo que segura a atualização** não têm cena própria;
- **o som tocando de verdade**: o navegador de prova não tem alto-falante; o
  espião conta o `play` e o `pause` pedidos, e o fim do áudio (um WAV curto de
  verdade).

Prova: `o-quazar-ouve-e-fala`, 166 conferências em nove cenas, com o microfone
de mentira do Chromium (`--use-fake-device-for-media-stream`) e os fluxos dele
à vista da prova (as trilhas abertas): o microfone e quem o oferece; gravar,
ouvir e pedir; o teto, o X, o Esc e a troca de conversa; o que não serve; a
conversa trocada enquanto a ponte ouve (com uma sugestão também na outra
conversa, que é onde um pedido perdido cairia); quem oferece o "Ouvir"; a voz
lendo o resumo; a aba da voz; e o celular a 390.

**39 sabotagens e 39 pegas**, rodadas em cópias e lidas uma a uma (e a
cópia de controle passou inteira):

- o painel de antes inteiro (99 reprovações — é o pedido reproduzido);
- **o microfone:** sem olhar a ponte; escondido na dúvida; o campo sem travar
  gravando; o Pedir sem travar gravando; o X que manda em vez de cancelar; o
  Esc sem o degrau da gravação; a troca de conversa sem cancelar a gravação; o
  microfone não devolvido (4); sem o teto de tempo; a recusa do microfone
  calada; a gravação sem o tipo;
- **o que foi dito:** não sai como pedido (6); sai com o texto antigo do campo
  (6); sem o teto de 500 (3); sai na conversa trocada; sem o "Ouvindo…"; a
  recusa da ponte calada;
- **a voz no resumo:** o Ouvir sem olhar a voz (4); escondido na dúvida; a voz
  lendo a lista do quadro (3); o nome em maiúsculas; sem a frase da IA no fim;
  sem guardar a voz; o Parar que não para (3); fechar o quadro sem calar; a
  voz que chega depois de fechar tocando; outro resumo sem calar; a recusa da
  voz calada; a ponte lendo o mp3 como JSON (12); o Ouvir com a palavra no
  celular;
- **a aba da voz:** gerar sem a descrição da tela; escolher sem a descrição;
  escolher sem avisar as telas; a voz escolhida sem os ouvintes; sem o mínimo
  de 20 caracteres; a ponte de antes dita como erro qualquer; gerar oferecido
  sem a chave; a escolhida sem quem escolheu.

**A primeira rodada achou dois furos, e os dois eram da prova:**

- **o painel de antes estourava a prova**, em vez de reprovar: `isDisabled`
  num botão que não existe espera 30 segundos e para a prova ali. Hoje os
  quatro lugares que perguntam se um botão está desligado passam por um
  ajudante que antes pergunta se ele existe (`desligado`);
- **o Pedir sem travar gravando passava**: gravando, o campo do pedido está
  vazio, e o Pedir sem texto já fica desligado. A cena 3 passou a escrever um
  pedido no campo antes de gravar, e confere que o Pedir trava, que o Enter
  não manda o escrito, e que o X devolve o campo com o texto e o Pedir de
  volta.

**E uma da rodada:** a sabotagem do painel de antes o montava a partir do
`HEAD`, e um commit de rascunho no meio do caminho fez o `HEAD` ser o painel
novo — ela "vazou", passando inteira. Hoje ela parte do commit de base,
escrito pelo número. **A cópia do "antes" sai de um commit nomeado, e nunca
do `HEAD`.**

## O assunto do Finalizar — a IA sugere (01/11) — SAIU EM 04/11

**Saiu em 04/11, a pedido do Rodrigo:** *"A sugestão da IA no Finalizar, pode
remover. Não gostamos do uso dela, está mais atrapalhando do que ajudando."*

- **a janela do Finalizar voltou a ser a de antes de 01/11**: abre com nada
  marcado, sem a caixa da sugestão, sem o selo "IA" nos itens e sem o botão
  *Marcar a sugestão*. Vale para a conversa, para a faxina e para o "Já
  tratei" de antes do 028;
- **saíram** `assuntoAparece` e `pedirSugestaoDeAssunto` (`copiloto.js`), o
  `assunto` do estado do copiloto, a prop `sugerir` de `JaTratei.jsx`, a
  `sugerirAssunto` de `Faxina.jsx` e `gravarTratamento` (o clique voltou a
  ser o `insert` de antes, sem mencionar `sugestao_ia`);
- **a ponte saiu primeiro** (a rota e o `assunto: true` do estado, na PR
  dela): o painel publicado antes desta limpeza já deixava de pedir, porque
  `assuntoAparece` lia a falta da chave como "esta ponte não sugere";
- **fica no banco o que já foi gravado**: a coluna `sugestao_ia` (script 042)
  e os cliques de 01 a 04/11 que a levam. Nada foi apagado. A conta do acerto
  escrita abaixo continua servindo para ler esses cliques;
- **a prova foi INVERTIDA, e não apagada**: `a-ia-sugere-o-assunto` virou
  `a-ia-nao-sugere-o-assunto`, e roda contra o pior caso — a ponte de ANTES
  da remoção, que ainda diz `assunto: true` e ainda responde a rota com uma
  sugestão. Ela confere, na conversa, na faxina, sem o 028 e no celular, que
  a janela não pede nada, não marca nada e não mostra nada da IA, e que o
  clique não leva a coluna da sugestão. **5 sabotagens e 5 pegas**: o painel
  de antes inteiro (20 reprovações); a sugestão de volta só na conversa (17 —
  a cena da faxina passa, e é ela que mostra que cada cena vê por si); a
  janela marcando o primeiro assunto sozinha (13); e o clique levando
  `sugestao_ia: null`, na conversa e na faxina (uma cada) — num banco sem o
  042, esse `null` daria 42703 e o Finalizar morreria. **Com a ponte de
  agora, o painel de antes também não pede**: é a falta do `assunto` que
  desligou a sugestão no ar antes desta limpeza.

O que está escrito abaixo é a história de como ela funcionava.

Pedido do Rodrigo, da lista de recomendações de 31/10: *"Siga para a
recomendação 5"* — *"A IA sugere o assunto no Finalizar. A lista já abre com o
assunto provável marcado, e a pessoa só confere. Finalizar fica mais rápido, e
o relatório mais certo."*

Quem fala com a IA é a ponte (`POST /copiloto/assunto`; ver "O assunto do
Finalizar — a IA sugere (01/11)" no CLAUDE.md dela): ela lê o atendimento de
agora e devolve até dois assuntos da lista ativa, com um porquê. **Medido em
01/11, só contando:** 346 cliques de "Já tratei" em 14 dias (uns 25 por dia), e
só 15 (4%) marcaram mais de um assunto.

### Três regras, e cada uma tem prova

- **Só marca sozinha se a pessoa ainda não mexeu na lista.** Quem já começou a
  marcar recebe a sugestão como **dica**, com o botão *Marcar a sugestão*, que
  **soma** ao que ela marcou e não tira nada. Marcar e desmarcar também conta
  como mexer.
- **Nada é gravado sem o clique.** A marcação obrigatória continua valendo: a
  sugestão só adianta o gesto, e o botão é o de sempre.
- **O que a IA sugeriu vai junto do clique**, em `zorvin_tratamentos.sugestao_ia`
  (script 042 da ponte): `{"assuntos": [ids], "marcou": true|false}`, igual em
  todas as linhas do clique. `marcou` diz se a janela marcou sozinha. **É o que
  dá para medir o acerto depois.** Sem isso, uma sugestão que erra muito,
  confirmada por quem conferiu com pressa, viraria o assunto errado no
  relatório sem ninguém saber.

### A caixa da sugestão (`data-sugestao-do-assunto`)

Ela fica entre a frase da janela e a lista, porque é sobre a lista.

| estado | quando | a caixa diz |
|---|---|---|
| `pedindo` | a IA está lendo | "A IA está lendo a conversa para sugerir o assunto. Você pode marcar enquanto isso." |
| `marcou` | chegou, e ninguém tinha mexido | "Sugestão da IA: ACORDOS. Já veio marcado — confira antes de finalizar." (a segunda frase some quando a pessoa mexe) |
| `dica` | chegou depois de a pessoa mexer | "Sugestão da IA: ACORDOS." e o botão *Marcar a sugestão* |
| `nenhum` | a IA não arriscou, ou sugeriu só o que não está entre os ativos da janela | "A IA não arriscou um assunto desta vez. Marque à mão." |
| `erro` | a ponte não respondeu, ou respondeu com a frase de uma falha | "Sem a sugestão da IA desta vez:" e a frase da ponte, em âmbar |

O porquê da IA vai embaixo (`data-sugestao-motivo`). Cada item sugerido ganha
o selo **IA** (`data-sugerido-pela-ia`).

**A falha é dita, sem cor de erro.** O Finalizar funciona sem a IA, mas uma
janela que simplesmente não sugere se leria como "a IA não soube": a ausência
no lugar da falha. **E só com a frase da ponte**, que já diz o que fazer ("A
IA preferiu não sugerir o assunto desta conversa. Marque à mão."). A primeira
escrita acrescentava "Marque o assunto à mão." depois dela, e a caixa dizia a
mesma coisa duas vezes.

**A sugestão é conferida contra a lista desta janela.** O id que não está entre
os ativos dela não é marcado: um assunto desativado entre o pedido e a
resposta, ou um id que a ponte não deveria ter mandado. Marcado, ele ligaria o
botão de Finalizar com um assunto que não aparece na tela.

### O que vai ao banco

| o clique | `sugestao_ia` |
|---|---|
| a janela marcou sozinha | `{"assuntos": ["<id>"], "marcou": true}`, mesmo que a pessoa tenha trocado o assunto depois (é assim que o erro da IA aparece) |
| a sugestão chegou como dica | `{"assuntos": ["<id>"], "marcou": false}` |
| a IA disse "não sei" | `{"assuntos": [], "marcou": false}`: quantas vezes ela se abstém também se mede |
| a sugestão não chegou até o clique, ou falhou | nada (a coluna fica nula) |

**`assuntos` é o que a IA disse, como ela disse**, inclusive o id que a janela
não conhecia: medir o acerto é comparar com o que ela sugeriu, e não com o que
sobrou dele.

**Num banco sem o 042, o clique é gravado sem a coluna** (`gravarTratamento`,
pela régua de `gravarSemAsQueFaltam`, com o lembrete
`COLUNAS_QUE_FALTAM_EM_TRATAMENTOS`). A sugestão some do registro calada, e é
decisão: ela não é uma escolha da pessoa. Os assuntos são, e eles vão. A
mesma gravação serve o Finalizar da conversa e o da faxina.

**A conta do acerto, para quando houver cliques**, conferida no banco do
escritório em 01/11 (com zero cliques, só para ver que roda):

```sql
with cliques as (
  select conversa_id, quem, quando, sugestao_ia,
         array_agg(assunto_id::text order by assunto_id::text) as gravados
    from zorvin_tratamentos
   where sugestao_ia is not null and desfeito_em is null
   group by conversa_id, quem, quando, sugestao_ia)
select count(*) as cliques,
       count(*) filter (where (sugestao_ia->>'marcou')::boolean) as marcou_sozinha,
       count(*) filter (where jsonb_array_length(sugestao_ia->'assuntos') = 0) as nao_soube,
       count(*) filter (where gravados = (select array_agg(x order by x)
                                            from jsonb_array_elements_text(sugestao_ia->'assuntos') x)) as acertou
  from cliques;
```

### Quando a janela pede, e quanto se paga

- **Só quando a ponte sabe sugerir** (`assunto: true` em `/copiloto/estado`,
  `assuntoAparece` em `copiloto.js`, pela régua dos três estados): a ponte de
  antes e o copiloto desligado não pedem; a pergunta que falhou pede.
- **E só com assunto ativo na lista.** A lista que não carregou, ou sem nenhum
  ativo, não pede: a ponte responderia "nenhum assunto" a cada abertura, e a
  janela já diz isso sozinha.
- **A resposta fica guardada por dez minutos**, por conversa, protocolo e
  última atividade (`pedirSugestaoDeAssunto`). Abrir, fechar e abrir de novo
  não paga outra ida à IA. **Uma mensagem nova pede de novo**: a guardada
  falaria de uma conversa que já não é aquela. **O que falhou não fica
  guardado**: a próxima abertura pede de novo.
- **Na faxina, só a finalização de UMA conversa pede.** No lote, uma sugestão
  valeria para cinquenta clientes que a IA não leu (`sugerirAssunto`, em
  `Faxina.jsx`). A janela também não pede em lote (`!emLote`), como segunda
  guarda.
- **Sem o 028**, a janela do "Já tratei" de antes ganha a mesma sugestão: a
  checklist é a mesma.

**A marca de "a janela está aberta" religa a cada montagem** (`aberta`). Em
desenvolvimento o React monta, desmonta e monta de novo, e os espelhos
sobrevivem. Só desligando na saída, toda resposta seria jogada fora, e a caixa
ficaria em "lendo" para sempre: é a lição da faxina, e uma sabotagem a
confere.

### Nas provas vizinhas aparece a caixa de erro, e está certo

A bancada aponta a ponte para `127.0.0.1:5199/ponte-de-mentira`, e as provas
que não fingem a ponte recebem a página do próprio servidor no lugar do JSON do
estado. Isso conta como "a pergunta falhou", e na dúvida a janela pede. Então,
em toda prova antiga que abre o Finalizar, a caixa aparece em `erro`, embaixo
da frase, sem mexer em nada do que essas provas conferem. É o que aconteceria
no escritório com a ponte fora do ar.

Prova: `a-ia-sugere-o-assunto`, 96 conferências em 15 cenas, com a ponte
fingida pela prova. As vizinhas passam sem mudança: as cinco do "Já tratei", a
da faxina, a das abas, a do copiloto, a do resumo e as duas auditorias.

**35 sabotagens e 35 pegas**, todas limpas, rodadas em cópias (cada uma com o
seu servidor da bancada, porta e `cacheDir` próprios) e lidas uma a uma:

- **o painel de antes inteiro** (54 reprovações — é o pedido reproduzido);
- **a janela:** marcar sozinha com a pessoa mexendo; *Marcar a sugestão*
  trocando o que a pessoa marcou; o clique na lista sem contar como mexer;
  `marcou` sempre falso, e sempre verdadeiro; a sugestão fora do clique; o
  "não sei" fora do clique; gravar só os ids que a janela conhece; sem
  conferir contra a lista (a janela gravava um assunto desativado, que nem
  aparecia na tela); a falha calada; a falha virando "não sei"; sem a frase do
  "lendo"; sem o "confira"; o "já veio marcado" continuando depois de mexer;
  sem o selo; sem o botão; a marca da janela que não religa (45 reprovações:
  a caixa em "lendo" para sempre); o lote pedindo (as duas guardas tiradas
  juntas); a frase da falha repetindo "à mão";
- **o pedido:** o estado ignorando a ponte de antes; o desligado ignorado; a
  dúvida escondendo; sem guardar; guardando a falha; a guardada sem a
  conversa na chave, e sem a última atividade;
- **a gravação:** sem a volta do banco sem o 042; a sugestão numa linha só do
  clique; o Finalizar da conversa sem a sugestão, e o da faxina; sem conferir
  se há assunto ativo; a janela sem pedir (50); a faxina sem pedir; a faxina
  sem passar a sugestão adiante.

**A da última atividade vazou primeiro, e a culpa era da cena.** As conversas
da prova nasciam sem protocolo, e a mensagem nova da cena 14 abria um
protocolo novo na bancada (o 028 abre um quando o cliente escreve numa
conversa sem atendimento). O protocolo novo mudava a chave sozinho, e a cena
passava sem medir a última atividade. Hoje toda conversa da prova nasce com o
seu protocolo aberto, como no escritório, e a cena confere que ele não muda.

**E a primeira rodada emperrou na sabotagem do painel de antes, e a culpa era
da prova.** `getAttribute` num elemento que não existe espera 30 segundos, e
sem a caixa cada pergunta por ela custava isso. Hoje os ajudantes contam antes
de ler (`attr`), e o resto tem um teto de 8 segundos (`setDefaultTimeout`). É
a lição da prova da prévia do PDF (29/10), que estava escrita aqui e eu não
apliquei na primeira escrita.

**E um tropeço meu ao parar a rodada:** `pkill -f sabotar-painel.py` matou
também o comando que o chamava e o vigia que lia a saída das sabotagens — os
dois tinham o nome do script na linha de comando. **Para parar uma rodada,
mate os grupos de processos pelo número**, e não por um pedaço do nome.

**Uma armadilha da máquina, e não do painel.** A sessão foi reiniciada, e o
`npm install` de depois trouxe um Playwright mais novo que o navegador da
máquina: toda prova parou em *"Executable doesn't exist"*. O conserto é apontar
o navegador que já está lá (`PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`),
que é o que `testes/navegador.mjs` já aceita. A versão do Playwright do
`package.json` não mudou, e é ela que a integração contínua instala junto com
o navegador.

## Aguardando, em aberto e finalizados (19/10)

Pedido do Rodrigo, com a descrição do DataCrazy ao lado: *"para facilitar a
organização"*. A lista ganha **três abas que a separam** — o cliente que a
equipe ainda não atendeu, o que já foi atendido e não foi finalizado, e o
finalizado —, com **um protocolo por atendimento**. Decidido com ele:

- **o "Já tratei" vira o "Finalizar"**: um botão só, com a mesma checklist. O
  registro do que foi tratado É a finalização, e o relatório continua contando
  como sempre contou;
- **nada muda de sentido**, nas palavras dele: *"o que está aguardando
  continua aguardando, o que estiver como Já tratei fica como finalizado. Caso
  o cliente tenha enviado mensagem após já ter sido finalizado, então a
  conversa deve ficar aberta novamente, porém já com a tratativa
  (finalizado)"*;
- **Aguardando e Em aberto são abas separadas**;
- **o protocolo é só da equipe**: não vai para o cliente.

**Quem decide em qual aba cada conversa mora é o BANCO** (script 028 da ponte,
com as regras no CLAUDE.md dela). A tela lê `conversas.situacao` e
`conversas.protocolo`, e a única mudança de situação que ela pede é o Reabrir.
Uma tela que gravasse a situação por conta própria faria a aba e o protocolo
discordarem — e o banco recusa (42501).

**Os nomes das abas mudaram em 20/10**: "Aguardando" virou **"Novos"** e "Em
aberto" virou **"Em Atendimento"** — ver "Os nomes das abas: Novos e Em
Atendimento", mais abaixo. Este texto usa os nomes de quando foi escrito.

### As abas

Entre a busca e a fita de filtros (`data-abas-da-situacao`). **Abas, e não
pílulas**: as pílulas da fita FILTRAM a lista da tela; as abas a SEPARAM, e
cada conversa mora em uma só. Duas fileiras de pílulas iguais fariam pensar
que fazem a mesma coisa.

| | |
|---|---|
| **o número** | do banco (`zorvin_contar_situacoes`), e não das linhas carregadas |
| **Finalizados** | ~~**sem número**: só cresce, e um número que nunca zera se aprende a não ler~~ **com número desde 20/10**, cinza como o de "Em aberto", a pedido do Rodrigo — ver "O número de "Finalizados" (20/10)", mais abaixo |
| **Aguardando** | âmbar com qualquer conversa dentro — é o cliente que ninguém atendeu |
| **ao abrir** | sempre "Em aberto", e **não é guardado** no navegador: quem deixou "Finalizados" aberto ontem abriria hoje a lista de quem já foi atendido |
| **na pasta de arquivadas** | não há aba: lá moram as arquivadas das três |

**A aba vai ao BANCO** (`situacao=eq.aberto` na consulta), e não só à lista
carregada: a página de 200 viria com as três abas misturadas, e "Finalizados"
mostraria as finalizadas ENTRE as 200 mais recentes com cara de "as
finalizadas". É a armadilha do filtro de grupos, e a prova tem a cena: a
finalizada parada há 1300 horas no telefone de 1200 conversas.

**O que entra nas dependências de `carregarConversas` é a PERGUNTA**
(`abaDaLista`), e não `temSituacao` — a lição de 25/09 (`ordenarPelaEspera`).
A descoberta de que a coluna existe mora no módulo (`SITUACAO_NO_BANCO`): sem
o 028, o filtro derruba a consulta com 42703, a bandeira baixa e a lista é
refeita sem aba, **uma vez por sessão**.

**Trocar de aba não afirma uma ausência que ainda não apurou.** Entre o clique
e a resposta, a lista ainda é a da aba de antes, e o recorte da tela a esconde
inteira: sem `abaDasConversas` (a régua de `conversasDe`), "Finalizados" diria
"nenhuma conversa finalizada" durante a ida ao banco. Hoje diz "Carregando as
conversas…".

**A pílula "Não lidas" conta a aba**, e não o telefone. O banco devolve as
não lidas de cada aba junto com o número delas. Com o do telefone inteiro, ela
diria 10 numa aba em que o filtro mostra 6, e as outras 4 pareceriam ter
sumido. O selo da barra lateral continua sendo o do telefone: lá a pergunta é
outra. Enquanto a conta da aba não chega, a pílula fica sem número.

**A busca atravessa as abas** (`naAba` deixa passar tudo com busca escrita),
e a linha da outra aba ganha um selo (`data-selo-da-situacao`: "aguardando",
"em aberto", "finalizada"), pela régua do selo de arquivada. Procurar um
cliente e não achá-lo porque ele mora noutra aba seria o "nada encontrado" que
faz a pessoa concluir que ele não está no Zorvin.

**O tempo real muda a conversa de aba na tela de todo mundo**: o tratador de
`conversas` traz `situacao` e `protocolo` pela presença da chave. A conta das
abas é pedida de novo **só quando a situação, o protocolo ou o "tem não lida"
mudam**, com uma espera de 2,5 s e uma conta por vez — quase todo aviso dali é
outra coisa (a prévia, o "digitando…", o "estou atendendo" de minuto em
minuto). E **a conversa de fora da lista que entra na aba aberta** (um colega
finalizou com "Finalizados" na tela, ou reabriu) relê a página
(`agendarReleituraPelaAba`), pulando a vez se o aviso da mensagem já releu.

### Finalizar

A mesma checklist (`JaTratei.jsx`, `finalizar`), com o título "Finalizar", o
protocolo que vai ser fechado e o que acontece se o cliente escrever de novo.
**Quem finaliza é o gatilho do banco, na mesma gravação do registro**: a tela
NÃO grava `tratada_em` nem `situacao` — seria uma segunda escrita da mesma
regra. **A tela relê a linha** em vez de supor (o gatilho desiste calado se
tropeçar, de propósito), e a frase diz o que o banco fez: *"Finalizada —
protocolo 2026-000123"*, ou *"o banco não finalizou"*.

**Larguras medidas** (`LARGURA_DO_JA_TRATEI`, a 1920): "Já tratei" deu os 90
de sempre, o que confere a régua; "Finalizar" 92,7 e "Reabrir" 85,8.

### Reabrir — dois sentidos, e os dois existem

| | o que acontece | o registro |
|---|---|---|
| **Reabrir para continuar** | volta para "Em aberto" com um **protocolo novo** | fica — a finalização aconteceu |
| **Desfazer (foi engano)** | o **mesmo** protocolo volta a ficar aberto | é marcado como desfeito |

`Reabrir.jsx`. Um botão só teria de escolher por quem clica, e os dois erros
são caros. **"Continuar" vem primeiro**: o engano se percebe na hora.

- **Continuar** grava `situacao = 'aberto'` com `.eq("situacao",
  "finalizado")` — entre abrir a janela e apertar, o cliente pode ter escrito
  e a conversa já ter outro protocolo. **Zero linhas tem duas causas**, e a
  linha relida diz qual: o banco não deixou, ou ela já não estava finalizada.
- **Desfazer** marca o ÚLTIMO clique como desfeito (é o que reabre, pelo
  gatilho), relê a conversa e só então devolve a fila de espera
  (`tratada_em` nulo e `zorvin_recontar_espera`) — **a espera ORIGINAL**, a
  conferência mais cara do "Já tratei". A ordem se inverte em relação ao
  "Voltar para a fila" de sempre, pela mesma régua: primeiro o que se vê, e
  aqui o que se vê é a aba. Sobrou outro clique no mesmo protocolo (duas
  pessoas finalizaram juntas)? A conversa continua finalizada, e a frase diz.

### Os marcos dos protocolos na conversa

Cada atendimento vira até dois marcos na linha do tempo
(`data-marco-do-atendimento`): *"Protocolo 2026-000100 aberto — o cliente
escreveu"*, *"… finalizado por Jenifer"*, *"… reaberto por Rodrigo"*. É assim
que "o cliente em si já foi tratado" aparece para quem abre a conversa depois.

- **Lidos de `zorvin_atendimentos`**, numa quinta ida junto das notas; sem a
  tabela, calados; com a leitura falhando, a faixa âmbar.
- **Só os do trecho que está na tela**: com mensagens mais antigas por
  carregar, um protocolo de três meses atrás no alto da conversa diria que ele
  começou logo antes das mensagens desta semana. Entram junto das mensagens
  antigas.
- **Na frente da mensagem que abriu o protocolo**: a ordenação é estável, e o
  marco tem a mesma hora dela.
- **Relidos pelo tempo real da conversa**, quando a situação ou o protocolo
  dela mudam — e não a cada aviso.

**E dois defeitos de antes saíram junto.** O ponto de partida das "mensagens
anteriores" era o primeiro item que não fosse nota — e a **resposta
automática** (lida inteira, 50 de uma vez) mais velha que a janela fazia pular
tudo o que ficava entre ela e a janela. Hoje é a mais antiga de `mensagens`
(`ehDeMensagens`). E as anteriores eram **emendadas na frente**, sem
reordenar: a nota mais velha que a janela ficava acima delas, fora da ordem do
tempo. Hoje a lista é reordenada.

### A bancada

Imita os gatilhos do 028 (o clique que finaliza, o desfeito que reabre, a
mensagem do cliente que reabre com protocolo novo, a guarda que recusa a
situação gravada pela tela). **As conversas de sempre nascem "em aberto" e sem
protocolo**, e é decisão: em "aguardando", a lista de toda prova antiga
perderia as conversas que nunca tiveram resposta, e cada prova passaria a
medir a aba. `__MENSAGEM_PELA_PONTE` é "o cliente escreveu", com os dois
avisos do tempo real; `__SEM_SITUACAO` é o banco sem o 028, e o filtro por uma
coluna que a base não tem responde 42703, como no PostgREST — sem isso a
bancada devolveria lista vazia, e a prova aprovaria o pior dos dois.

### O que fica para depois

~~A **contabilização** do DataCrazy (relatório por protocolo, tempo até a
primeira resposta, tempo até finalizar): os campos nascem no 028, a tela
não.~~ **Feita** — ver "A contabilização dos atendimentos (20/10)", mais
abaixo. **Continua em aberto** a **busca por protocolo**.

### As provas

Prova: `aguardando-em-aberto-e-finalizados`, 120 conferências, **27
sabotagens e 27 pegas**, todas limpas, rodadas em cópias e lidas uma a uma.
As que importam mais:

- a aba que não vai ao banco (a finalizada parada há 1300 horas some);
- o "Finalizar" que segue o caminho do "Já tratei" de antes (oito
  conferências reprovam);
- a tela que supõe a finalização em vez de reler a linha (o banco que
  registra e não finaliza);
- o Reabrir que desfaz, e o Reabrir sem a trava da situação (o cliente que
  escreveu com a janela aberta);
- o Desfazer que desfaz todos os cliques, e o que não reconta a espera;
- a pílula contando o telefone inteiro;
- os marcos de fora do trecho que está na tela, e os que entram depois da
  mensagem que abriu o protocolo;
- a mensagem de outra aba relendo a lista.

**As provas antigas do "Já tratei" rodam no banco SEM o 028**
(`o-ja-tratei`, `o-ja-tratei-em-toda-conversa`, `o-historico-do-ja-tratei` e
a cena 8 de `a-auditoria-de-07-10`), com o porquê escrito no alto de cada uma.
Elas medem o caminho de quem não tem o 028, que continua existindo e tem de
continuar igual. O caminho com o 028 tem as mesmas réguas na prova nova.
**`o-topo-mais-baixo` mede o topo sem a fileira das abas**, que ganhou teto
próprio: menos de 40px no computador e de 50 no celular.

**Três coisas que as provas me ensinaram nesta rodada:**

- **a 1400 com a ficha aberta, o botão do cabeçalho não tem texto.** Ele
  vira ícone de propósito (`cabecalhoApertado`), e a conferência que lia o
  `textContent` reprovava o painel certo. Hoje ela lê o `aria-label`;
- **"releu a lista" se mede pela consulta das FIXADAS**, que só a releitura
  da página faz, e não por um número de idas ao banco escrito no chute.
  Escrevi "no máximo 2 idas" sem medir, e a primeira rodada mediu 4 sem
  releitura nenhuma: o aviso de mensagem nova já pergunta ao banco pelo dono
  e pela conversa;
- **conversa plantada sem `situacao` não entrava na aba.** Duas provas que
  inserem conversas na bancada (`busca-que-oferece` e
  `o-aviso-vai-para-o-responsavel`) reprovaram: a conversa sem a coluna não
  passava pelo filtro "em aberto". A bancada lê a coluna que falta como "em
  aberto", que é o padrão dela.

## Os nomes das abas: Novos e Em Atendimento (20/10)

Pedido do Rodrigo, junto com a contabilização: *"altere os nomes:
'Aguardando' para 'Novos' e 'Em aberto' para 'Em Atendimento'"*.

**Só a tela muda.** Os valores do banco (`conversas.situacao`) continuam
`aguardando`, `aberto` e `finalizado`: trocar o valor seria regravar cada
conversa e mexer nos gatilhos do 028. Os nomes moram num lugar só,
`src/abasDaSituacao.js` (`ABAS_DA_SITUACAO`, `NOME_DA_SITUACAO`), porque três
telas dizem o nome da aba — a lista, a janela do "Finalizar" e a do
"Reabrir". Com três cópias, a próxima troca deixaria uma frase mandando
procurar uma aba que não existe mais.

**`NOME_DA_ABA` já existia** no `Painel.jsx`: é o nome da aba do NAVEGADOR
("Ropelimi Zorvin"). A primeira escrita colidiu com ele e o build reprovou —
por isso o nome da aba da lista é `NOME_DA_SITUACAO`.

**"Em Atendimento" não cabia num terço da fileira.** Medido: com o número ao
lado, ele pede 118px, e um terço são 109 no computador e 89 num Android de
360. E os números de verdade pioram a conta: as conversas que ninguém
finalizou passam de mil no escritório, e "Em Atendimento 1523" com "Novos
214" pediam 298px numa fileira que tem 275 por dentro — a página passava a
rolar de lado. A bancada, com os poucos números dela, nunca mostraria isso.

| | o que faz |
|---|---|
| a largura sai do nome (`flex: 1 1 0` e `min-width: max-content`) | cada aba começa no tamanho do que escreve, e as que sobram dividem o resto por igual |
| ~~no celular, letra de 12 e menos folga~~ | ~~sobra espaço a 360, com os números de mil~~ — **superado no mesmo dia**: com o número de "Finalizados" não sobrava, e no celular o número desceu para baixo do nome (ver "O número de "Finalizados"", logo abaixo) |
| a largura do negrito, guardada | a aba escolhida fica em negrito; sem uma cópia escondida do nome em negrito, ela engordaria ao ser clicada e empurraria as vizinhas |

**Dois limites, escritos:** ~~a 320px a fileira ainda não cabe (a régua desta
casa é o Android de 360)~~ — **cabe desde o mesmo dia**, com o número embaixo
do nome no celular; e a reserva do negrito **não se mede aqui** — a fonte das
provas não tem o peso 600 e o desenha igual ao 700. No Windows do escritório
(Segoe UI) os dois diferem. ~~(DejaVu Sans)~~ **A fonte das provas é a
Liberation Sans**, que desenha a Arial dos botões — este parágrafo dizia DejaVu
Sans, e estava errado (ver "A fonte que se mede aqui", logo abaixo).

**O selo da busca virou o NOME DA ABA** ("Finalizados", "Novos"), e não um
adjetivo da conversa: "nova", sozinho numa linha, se leria como mensagem
nova. **E a aba vazia** diz "Nenhum cliente novo. Aqui ficam os clientes que
a equipe ainda não atendeu." — "nenhuma conversa nova" teria o mesmo
problema.

Prova: `aguardando-em-aberto-e-finalizados`, agora com 135 conferências:
entraram a cena dos nomes inteiros a 1360, 390 e 360px **com os números do
escritório** (`__CONTAGEM_DAS_ABAS_FIXA`, que a bancada devolve no lugar da
conta dela), a frase do Reabrir e a aba vazia. **8 sabotagens e 8 pegas**,
todas limpas, rodadas em cópias e lidas uma a uma: os nomes antigos de volta;
um terço para cada aba; o celular sem o aperto (a página rolando de lado a
360); o Reabrir, o Finalizar e o Desfazer dizendo "Em aberto"; o selo da busca
com o adjetivo de antes; e a aba vazia com a frase velha.

## O número de "Finalizados" (20/10)

Pedido do Rodrigo, com foto, no mesmo dia dos nomes novos: *"Onde está escrito
'Finalizados' precisa ter o número da quantidade também."*

**O banco já devolvia a conta** (`zorvin_contar_situacoes.finalizado`, desde o
028): era a tela que a escondia, por uma decisão de 19/10 — *"só cresce, e um
número que nunca zera se aprende a não ler"*. A decisão era minha, e não dele;
ele viu a tela e pediu o número. **A conferência que exigia a aba sem número
foi INVERTIDA, e não apagada**: escrita ao contrário, é ela que impede o número
de sumir de novo numa limpeza futura.

**Cinza, como o de "Em Atendimento".** Âmbar continua sendo só o de "Novos",
com qualquer conversa dentro: é o único dos três que pede ação de quem lê.

### A conta da fileira, medida — e o celular mudou de forma

Com três números a fileira não cabia, e o celular **já não cabia com os
números de hoje**. Medido a 360px, onde ela tem 283 por dentro:

| os números | ao lado do nome | embaixo do nome |
|---|---|---|
| 18 · 507 · 612 (os de hoje, da foto) | ~298 — **não cabe** | 229 |
| 214 · 1523 · 4812 | 316 — **não cabe** | 229 |

**No celular, o número desceu para baixo do nome.** Embaixo, cada aba tem a
largura do NOME, e a fileira cabe com qualquer número, até num celular de 320.
**E a aba não cresce:** ela já tinha 40px no celular, pelo alvo de dedo, e
nome e número somam 38. Espremer letra e vão até caber ao lado deixaria as três
abas grudadas umas nas outras, e só até o próximo dígito.

**No computador, continua ao lado**, como no WhatsApp Web. A fileira tem 336px
por dentro, e "Novos 214 · Em Atendimento 1523 · Finalizados 4812" pedia 346.
Com 2px entre as abas (eram 4), 4 entre o nome e o número (eram 5) e a pílula
mais justa (letra de 10,5 e folga de 4 de cada lado), pede 330. **O limite,
escrito:** com quatro dígitos nas três abas, ou cinco em "Finalizados", sobra
meio pixel; um dígito a mais e a última aba entra na folga da fileira — sem
cortar nada, e sem a página rolar de lado.

**O lugar do número fica guardado no celular** enquanto a conta não chega (ou
quando ela falha): sem isso, o nome ficaria no meio da aba e subiria quando o
número chegasse — um pulo a cada telefone escolhido. A pílula e o lugar
guardado têm uma escrita só (`pilulaDoNumero`), porque têm de ter o mesmo
tamanho.

### A fonte que se mede aqui — e um engano meu que ficou escrito

**Botão não herda a fonte da página.** As abas saem na fonte de botão do
navegador: aqui ele pede Arial, e quem a desenha é a Liberation Sans, com a
mesma largura — perguntado ao próprio navegador
(`CSS.getPlatformFontsForNode`). A entrada anterior dizia que a fonte das
provas era a DejaVu Sans, e estava errada. **E pôr outra fonte na fileira não
mede nada**: foi o que eu fiz para conferir "uma fonte mais larga", e os
números saíram idênticos — quem tem a fonte são as abas, que são botões, e não
a fileira.

**A conta vale para o escritório e para o celular.** Pelas métricas publicadas
das fontes (o pacote `@capsizecss/metrics`), a largura média das letras é
Arial 0,4458 em, **Segoe UI 0,4434** e Roboto 0,4448 — meio por cento de
diferença.

### Arquivar tira a conversa do número da aba

O número de "Finalizados" deixou à vista uma lacuna que já valia para os outros
dois: a conta do banco deixa de fora as arquivadas, como a lista, mas só era
pedida de novo quando uma conversa **mudava de aba** — e arquivar não muda a
aba. Arquivar uma finalizada a tirava da lista e deixava o número contando com
ela.

- **o gesto desta tela** (`gravarMarcaDaConversa`): arquivar e desarquivar
  pedem a conta, como marcar como lida já pedia;
- **a colega que arquiva** (o tempo real): a mudança de `arquivada` pede a
  conta. O "antes" é o da lista; da conversa que não está nela, o do último
  aviso (`arquivadasVistasRef`, ao lado de `situacoesVistasRef`). A que nunca
  passou por aqui já pedia a conta, por ser nova para esta tela.

Prova: `aguardando-em-aberto-e-finalizados`, agora com 165 conferências: a de
"Finalizados" invertida; os três números a 1360, 390, 360 e 320px, com quatro
dígitos em "Finalizados" — no computador ao lado do nome e sem entrar na folga
da fileira, no celular embaixo do nome e com a aba nos 40px; o nome que não
pula quando a conta falha; e o arquivar pelos três caminhos (esta tela, a
colega com a conversa na lista, a colega com ela fora). **11
sabotagens e 11 pegas**, todas limpas, rodadas em cópias e lidas uma a uma:

- "Finalizados" sem número de novo (18 reprovações);
- o número ao lado do nome também no celular (a página rolando de lado a 360 e
  a 320);
- os vãos de antes no computador (a última aba entrando na folga da fileira);
- sem o lugar guardado do número no celular (o nome pulando 8,5px);
- o lugar guardado com outro tamanho (a fileira mudando de altura quando a
  conta chega);
- arquivar por esta tela sem pedir a conta;
- a colega que arquiva sem pedir a conta;
- a conversa de fora da lista sem a memória do arquivar;
- o número de "Finalizados" em âmbar;
- no celular, o número em cima do nome;
- a aba do celular crescendo para 46px.

**E o vigia `provas-que-reprovam` pegou três conferências minhas antes da PR**:
`.every(...)` com a guarda do tamanho numa variável à parte, fora do bloco do
`if` — uma lista vazia passaria por elas. Hoje o tamanho está escrito em cada
uma.

## A conversa que se manda abrir abre — esteja em que aba estiver (22/10)

Dois relatos do mesmo dia, sobre o mesmo defeito por duas portas: *"quando eu
clico no ícone do Zorvin [no Controle de atendimento do Vantoro], não está
abrindo direto na conversa"* e *"no histórico de atendimento, ao clicar para
ver a conversa [do cliente por outro telefone] não está abrindo a conversa"*.

**A tela da direita não guarda a conversa aberta: ela a PROCURA na lista da
esquerda** (`conversas.find`) — a regra do relato de 10/09, em "a conversa
aberta atravessa a recarga". E desde as abas (19/10) a lista vem do banco
recortada pela aba. Quem abria trocava de telefone e relia a lista; a conversa
que morava em "Novos", em "Finalizados" ou atrás das 200 mais recentes não
vinha nela, e o clique terminava em "Selecione uma conversa", sem uma palavra.

**O conserto da aba veio em duas PRs**, cada uma por uma porta: #281 (o link)
e #283 (o histórico), as duas pela mesma função, `abrirNaAbaDela` — que lê a
linha, a põe na lista e leva a lista para a aba dela. **Quatro portas passam
por ali**: o link e a "Nova conversa" (`abrirConversaContato`), e o histórico,
o cartão do funil e a tarefa (`verConversaDoHistorico`).

### O que ainda faltava às quatro portas

| | antes | agora |
|---|---|---|
| a leitura que falha | o clique mudo — e o telefone já trocado | a frase com o código (`lerConversaParaAbrir`), e nada muda: nem o telefone, nem a janela da "Nova conversa" |
| a conversa arquivada | abria à direita com a esquerda fora da pasta, sem a linha dela | a lista vai para a pasta de arquivadas |
| um filtro ou uma busca ligados antes | escondiam a linha que se acabou de abrir | voltam para "Tudo", a regra de `trocarAdvogado` |
| o cliente que ninguém respondeu | o histórico dizia *"a conversa existe, mas só com o que ele mandou"* e **não oferecia abrir** | a lista "Por telefone" é uma escrita só (`porTelefone`), mostrada nos dois casos |

**A leitura vem antes de mexer na tela, e quem chama a faz.** Lida depois de
trocar o telefone, a falha deixava a pessoa num telefone que ela não escolheu,
com a direita vazia. **A pasta é um lugar, como a aba:** a pergunta que a lista
faz ao banco (`abaDaLista`) é a aba dela, ou nenhuma dentro da pasta, e quando
essa pergunta muda quem relê é o efeito, e não uma chamada daqui com a aba de
antes.

**A frase "não achei"** diz *"ela pode ter sido juntada a outra"*: o funil e as
tarefas guardam o id de uma conversa que a ponte pode ter juntado depois.

### A prova

`a-conversa-do-historico-abre`, 67 conferências: a conversa do outro telefone
em "Em Atendimento", em "Finalizados", em "Novos", arquivada e atrás de 210
mais recentes (e ela continua aberta quando a lista é relida), com o filtro
"Não lidas" ligado, o cliente que ninguém respondeu, a "Nova conversa" com o
cliente finalizado, a tarefa da tela de Tarefas, e as duas leituras que
falham — pelo histórico e pela "Nova conversa". A bancada ganhou
`__QUEBRAR_SO_A_LEITURA`: a "Nova conversa" GRAVA a conversa e depois a lê, e é
a segunda ida que precisa poder falhar sozinha — com `__QUEBRAR` a gravação
falharia antes, e a cena mediria a frase de outro tropeço.

**11 sabotagens, 10 pegas e uma que vaza com razão**, todas rodadas em cópias
e lidas uma a uma:

- o painel da `main` de antes do #283 (25 reprovações — o relato reproduzido);
- o painel do #283, sem o que esta entrega acrescenta (13);
- sem levar a aba (9);
- a falha calada (4);
- a lista por telefone só com resposta (4);
- sem a pasta de arquivadas (2);
- sem a emenda (2: a conversa antiga não abre);
- trocar o telefone antes de ler (1);
- fechar a janela da "Nova conversa" antes de ler (1);
- sem limpar o filtro (1);
- **e a que vaza:** reler daqui com a aba de antes ao entrar na pasta. A
  resposta chega e é jogada fora pela trava da aba em `carregarConversas` — a
  régua de 25/09, *sabotagem que o resto do sistema conserta sozinho não prova
  nada*. O `return` fica: é uma ida ao banco a menos, e não depende de a trava
  existir.

**Uma armadilha da prova, e era minha:** a conferência "a linha dela entra na
lista" procurava a linha no documento, e a lista desenha só o que cabe — a
conversa mais antiga das 211 estava na lista e não no documento. A prova rola
até ela, como quem procura.

## A contabilização dos atendimentos (20/10)

Pedido do Rodrigo, depois das abas: *"pode seguir com a contabilização do
DataCrazy"*. Uma seção nova, **"Protocolos de atendimento"**, no ALTO do
Painel de números, embaixo da mesma barra de filtros. A conta é do banco
(`zorvin_relatorio_atendimentos`, script 029 da ponte, com as regras no
CLAUDE.md dela).

**A página de ajuda do DataCrazy não abriu daqui** — o endereço não resolve,
e o proxy recusa. As definições saíram da descrição que o Rodrigo copiou e do
que a busca mostrou, e isso foi dito a ele.

**Um atendimento é um protocolo, e só entra no total quando a equipe
começa** — respondeu, finalizou, ou abriu ela mesma. É a regra que ele
copiou: o que está aguardando *"não soma no volume de 'Quantidade Total' até
que a interação humana de fato comece"*. O que ninguém tocou aparece à
parte, em **"Esperando resposta"** — inclusive o protocolo novo do cliente
que voltou a escrever numa conversa finalizada: a conversa está em "Em
Atendimento", e o protocolo dela só conta quando alguém responder. **É
decisão**, e foi dita ao Rodrigo, com a outra leitura (contar pela aba) a um
pedido de distância.

| cartão | o que é |
|---|---|
| Total de atendimentos | os protocolos do período em que a equipe começou, comparados com o período anterior |
| Em atendimento | começados e ainda não finalizados |
| Finalizados | fechados pelo "Finalizar" — somados aos de cima, dão o total |
| Esperando resposta | o que ninguém tocou: fora do total, e só para quem administra |
| Até a primeira resposta | só nos protocolos que o CLIENTE abriu; mediana, com a média ao lado |
| Até finalizar | da abertura do protocolo ao "Finalizar" |

E um gráfico **por dia** (verde com atendimento, âmbar esperando, os dias
vazios como zero), uma tabela **por pessoa** (todo mundo, com "Pelo celular"
numa linha própria; para quem administra, clicar recorta a tela) e ~~**a lista
dos protocolos**, com a planilha~~ **a planilha dos protocolos** (a lista saiu
da tela em 06/11 — ver "O Painel sem as listas de protocolos e de registros").

**Tudo é do período da abertura**, e é isso que faz o total fechar com os
dois cartões ao lado. **Só o total compara com o período anterior**: comparar
quantos ainda estão em atendimento mediria só que o mês velho teve mais
tempo para ser finalizado.

**Vem primeiro na tela, e diz que o "Atendimentos" de baixo é outra conta.**
O resumo de mensagens de sempre chama de "atendimento" um trecho de conversa
entre silêncios de 6 horas, e a "Situação dos atendimentos" dele (aguardando
resposta, em andamento, encerrados) sai da mesma conta. Juntar os dois
sentidos é decisão do Rodrigo, e ficou oferecido.

**Quem não administra** vê os protocolos de que participou — respondeu
primeiro, finalizou ou reabriu —, e os tempos são os dela. O recorte é do
banco: pedir "todo mundo" por fora devolve o recorte assim mesmo. O
"Esperando resposta" não aparece para ela, porque ainda não é de ninguém.

**O aviso de falta não manda colar SQL.** As seções de baixo ainda dizem
"rode o script … no SQL Editor", que era verdade antes de 08/10. Esta diz
que a atualização (029, ou 028) entra sozinha quando a ponte é publicada, e
onde conferir: Departamentos e acessos → Atualizações do banco.

**A planilha leva os tempos em MINUTOS inteiros**, que se somam e se ordenam
no Excel — "2 h 10 min" não.

**A prova `painel` reprovaria, e foi ajustada junto.** A cena "banco sem a
função do Painel" exige nenhum cartão de número fora dos relatórios, e a
seção nova tem os seus. A conferência passou a descontar também os de
`[data-relatorio-protocolos]`; a régua dela continua valendo para os números
que dependem do `painel_dashboard`.

**E um caractere invisível entrou no código, e saiu antes do commit.** O
começo da planilha (o BOM, que faz o Excel ler o acento) foi gravado como o
próprio caractere, e não como `\ufeff` — a armadilha que esta casa já
registrou com os acentos dentro de uma expressão regular. Quem achou foi a
montagem das sabotagens: a troca procurava `\ufeff` e não achava. Hoje está
escrito como no resto do arquivo, e a varredura de caracteres invisíveis no
que mudou deu zero nos dois repositórios.

Prova: `a-contabilizacao-dos-atendimentos`, 50 conferências, sobre dez
protocolos com as contas feitas à mão — a bancada faz a conta do 029
(`zorvin_relatorio_atendimentos`, com `__SEM_CONTABILIZACAO` e
`__CONTABILIZACAO_FALHA`). Ela termina pelo caminho inteiro: finalizar na
conversa o protocolo que esperava e vê-lo entrar no total. **20 sabotagens e
20 pegas**, todas limpas, rodadas em cópias e lidas uma a uma. As que importam
mais:

- a seção abaixo do resumo de mensagens, e a seção que some;
- o período anterior que some do total, e o que aparece em todo cartão;
- o "Esperando resposta" para quem atende;
- a falha da função virando "falta uma atualização", e a falta do 028
  ignorada (cartões zerados com cara de número);
- os dias sem nada sumindo do gráfico;
- a planilha sem o BOM, e com os tempos em segundos;
- a média no lugar da mediana;
- o "por pessoa" sem o celular, e o clique nele que não recorta;
- a espera inventada na conversa começada pela equipe;
- o filtro de telefone ignorado.

## O Painel de gestão — a pessoa, a equipe e o relatório impresso (05/11)

Pedido do Rodrigo: *"Faça uma revisão completa da tela "Painel", preciso que
essa tela seja um Dashboard interativo onde eu consiga acessar os dados mais
relevantes sobre o atendimento individual de cada usuário, com a
possibilidade de imprimir um relatório. O painel precisa ter gráficos,
precisa ser visualmente agradável para a gestão."*

**O atendimento de cada pessoa estava em quatro tabelas**, no fim de quatro
seções: o "Por atendente" do Painel (atendimentos, enviadas, tempos), o "Por
pessoa" dos protocolos (primeiras respostas e finalizações), o do "Já
tratei" e a carteira de cada responsável. Quem queria saber como a Jenifer
foi no mês rolava a tela quatro vezes e juntava de cabeça.

| no alto da tela | o que é |
|---|---|
| **A equipe** (`data-tabela-da-equipe`) | uma linha por pessoa, com as dez colunas das quatro contas (eram nove até a Visão geral, de 05/11): Atendimentos, Enviadas, Resposta, Atender, 1ª resposta, 1ª resp. (exped.), Finalizou, Já tratei, Carteira e Há +2 dias |
| o gráfico (`data-ranking-da-equipe`) | a métrica escolhida, uma barra por pessoa, com a mediana da equipe tracejada |
| **a ficha** (`data-ficha-da-pessoa`) | escolhida uma pessoa, cada número dela ao lado da mediana da equipe, com a posição |
| **Imprimir relatório** | o menu do que vai no papel, e a folha no tema claro |
| os atalhos (`data-nav-do-painel`) | um botão por seção, na barra |

As contas sem tela moram em `src/painelDeGestao.js`.

### As quatro leituras subiram para o alto da tela

`useLeitura` (em `PainelNumeros.jsx`) faz a pergunta de cada conta (o Painel,
os protocolos, o "Já tratei" e a carteira) **uma vez**, e ela desce para a
seção e para a tabela da equipe. Antes cada seção lia a sua, e a tabela, que
junta as quatro, teria de ler tudo de novo. **Cada uma com o seu estado**: a
falta de uma função não esconde as outras, a régua das seções. A chave da
pergunta são os argumentos (o texto), e não o objeto, que nasce de novo a
cada desenho. **A carteira não depende do período**, e trocar o período não
a pergunta de novo. O funil continua com a leitura dele.

**A tabela espera as quatro responderem**: desenhada no meio do caminho, ela
ganharia colunas uma a uma, empurrando o que está embaixo a cada resposta.

### Como a tabela junta (`juntarAEquipe`)

- **pelo id da pessoa**, e nunca pelo nome: duas pessoas podem ter o mesmo;
- **numa conta que veio inteira, quem não aparece nela tem zero** (não fez
  aquilo no período), e numa que não veio, "—". **O tempo nunca vira zero**:
  quem não respondeu ninguém não tem tempo de resposta, e zero seria
  "respondeu na hora";
- **a carteira de quem não administra é "parcial"**: o banco devolve só a
  linha dela (o `so_meu` da resposta). A dos colegas não veio, e não é zero:
  a coluna sai da tabela, e a ficha mostra a sua, dizendo que a dos colegas é
  só para quem administra. **A sua, vazia, é zero**: ela veio, e não há
  conversa nenhuma nela;
- **a linha "pelo nome"** (mensagens de antes de ago/2026, sem conta) entra
  com os números do Painel, marcada, e não junta com ninguém: o nome não é a
  pessoa. Ela não é clicável, e não entra na mediana nem na posição;
- **o protocolo respondido pelo celular do escritório fica fora**, e a nota
  embaixo da tabela diz quantos: não dá para saber quem estava com o aparelho;
- **a conta que não veio tira só as colunas dela**, e a nota diz quais
  ("Ficaram de fora as colunas de …, que não carregaram: o motivo está na
  seção de cada uma, mais abaixo").

**`data-atendente` continua marcando quem está no ranking de atendimentos do
Painel** (`por_atendente`), agora nas linhas da tabela da equipe: é o que o
bloco "Por atendente", que a tabela substitui, mostrava. Quem só tem "Já
tratei" ou carteira não tem a marca. As provas `painel` e
`o-periodo-e-a-pessoa-do-painel` passaram sem mudar o que conferem (só a
redação, que falava do bloco que saiu).

### O gráfico, a ordem, e com quem se compara

- **a métrica do gráfico e a ordem da tabela andam juntas**: escolher
  "Finalizou" (no botão da métrica ou no cabeçalho da coluna) ordena as duas;
  o mesmo cabeçalho de novo inverte a tabela. "Pessoa" ordena só a tabela;
- **o tempo começa pelo mais rápido**, e o resto pelo maior. **O vazio vai
  sempre para o fim**, nos dois sentidos;
- **o gráfico só leva quem tem o número**: uma barra de zero no tempo seria
  "respondeu na hora";
- **uma cor só para as barras, e o verde numa**: a da pessoa escolhida, ou a
  sua quando ninguém está escolhido (a régua do ranking de antes);
- **o selo "você" usa o verde dos botões** (`cores.selo`, #008069), e não o
  das barras: com o #00a884 do escuro, a letra branca dava 3,0:1. Vale para os
  cinco selos da tela, os de antes desta entrega também;
- **a mediana e a posição contam só quem fez aquilo** (`baseDaComparacao`):
  na tabela aparece quem fez qualquer coisa no período, e a mediana dos
  atendimentos contando quem só marcou "Já tratei" daria zero — comparar
  alguém com zero não diz nada. No tempo, contam os que têm tempo; no "há 3+
  dias", os que têm carteira;
- **sem posição quando ela não diz nada**: na carteira e no "há 3+ dias"
  (são volume de trabalho, e não desempenho — "1º de 5" se leria como o
  melhor, e é só o maior), com a pessoa fora da base, e com todo mundo
  empatado. O empate divide a posição: duas com 10 são as duas "1º".

**Quem administra clica numa pessoa** (na barra ou na linha) e a tela inteira
se recorta nela, como o filtro de atendente da barra, que passou a oferecer
quem aparece em qualquer uma das quatro contas (antes, só no ranking de
atendimentos). **A tabela não se recorta**: ela é para comparar. Clicar de
novo desfaz. **Quem não administra** vê a própria ficha desde a abertura, e
as barras não são botões.

### Imprimir

O navegador imprime a tela, e a tela tem de ser outra no papel
(`CSS_DA_IMPRESSAO`):

- **a tela é um quadro fixo que rola**, e o navegador imprimiria só o pedaço
  à vista: no papel ela vira um bloco comum, e o Zorvin que mora atrás dela
  (esta guia monta o painel inteiro) some;
- **sempre no tema claro**: o tema troca no `beforeprint`, com `flushSync` (o
  navegador monta a folha logo depois do evento, e um desenho agendado
  chegaria tarde), e volta no `afterprint`. Vale também para o Ctrl+P. O
  `Painel.jsx` passa a paleta clara (`CClaro={TEMAS.claro}`);
- **o tema escuro mora também no `<html>`** (`aparencia.js` põe ali o fundo e
  o `color-scheme`): sem desfazê-los, a margem da folha saía preta. Só se viu
  desenhando o PDF;
- **sem os controles** (`data-nao-imprime`): a barra de filtros vira o
  cabeçalho da primeira folha (`data-so-impressao`), com o período por
  extenso, a pessoa, o telefone, o departamento e quem gerou, e quando. Um
  relatório impresso não tem a barra ao lado;
- ~~**sem as listas de registros** dos protocolos e do "Já tratei"~~ —
  desde 06/11 as listas nem existem na tela: cada protocolo e cada "Já
  tratei" estão na planilha de cada seção, e o botão da planilha também fica
  fora do papel. O cabeçalho diz isso;
- **o menu do que vai no papel**: as seções (sete desde 05/11, com a Visão
  geral primeiro), marcadas; a desmarcada sai,
  e o cabeçalho diz quais ficaram fora "por escolha". Sem nada marcado, o
  botão desliga e diz por quê;
- **o título da guia vira o nome do arquivo** do "Salvar como PDF"
  ("Relatório de atendimento — JENIFER ALMEIDA — …"), e volta depois;
- **a tabela da equipe cabe na folha em pé**: dez colunas com o recheio da
  tela davam 882 pontos numa A4 de 718, e o navegador cortava a última
  coluna. No papel, o cabeçalho delas quebra em linhas e a letra encolhe.
  Com a coluna da 1ª resposta em expediente (05/11), a folha em pé continua
  cabendo, e a prova confere;
- **as cores saem impressas** (`print-color-adjust: exact`), e cartão e linha
  de tabela não se partem entre duas folhas (`break-inside: avoid`).

### No celular

- **a barra não gruda no alto**: com o período, os três filtros, o
  "Filtrando por" e os atalhos, ela cobria um terço da tela o tempo todo;
- **o ranking em duas linhas**: o nome e o número em cima, a barra de ponta a
  ponta embaixo. Numa linha só, a 390 o nome ficava com 107 pontos;
- **as métricas numa linha que rola de lado** (quebradas, eram três linhas de
  botões antes do gráfico), e **os números da ficha dois por linha**;
- **o botão de imprimir só com o ícone**, com o alvo de dedo;
- **a tabela "Por telefone" rola de lado dentro do cartão**: a 360 ela pedia
  377 pontos, e a tela inteira rolava de lado por causa dela. Era assim antes
  desta entrega, e a prova nova pegou.

### O que fica de fora, e é decisão

- **o tempo até finalizar, por pessoa**, continua no "Por pessoa" dos
  protocolos. O até responder entrou na tabela da equipe em 05/11, em
  expediente ("1ª resp. (exped.)"), e não no relógio: é a conta que não cobra
  de quem chega às 8h a fila da noite (ver "A Visão geral do Painel");
- **a tabela da equipe não tem planilha**: o pedido era o relatório impresso,
  e cada seção continua com a dela;
- **os atalhos não somem no celular**: com a barra solta, eles ficam no alto
  da tela, e levam a cada seção dali.

Prova: `o-painel-de-gestao`, 140 conferências em nove cenas, sobre cinco
protocolos, três "Já tratei" e uma carteira plantados, com as contas feitas
à mão, e os números do Painel conferidos contra os da bancada
(`__ESPERADO.painel`): a tabela junta as quatro (e cada número é o da seção
de onde ele vem, na mesma tela); o gráfico e a ordem; a pessoa escolhida e a
ficha; quem não administra; a conta que falta; uma ida ao banco por conta; a
impressão (no mesmo instante do evento, com a emulação do papel e com um
PDF de verdade); o celular a 360 e a 390; e os atalhos.

**49 sabotagens e 49 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (103 reprovações — é o pedido reproduzido);
- **a conta da equipe:** a carteira parcial virando coluna da tabela; o tempo
  de quem não respondeu virando zero; sem o zero de quem não aparece numa
  conta; a linha "pelo nome" ganhando os zeros das outras; os protocolos
  juntados pelo nome; o celular virando pessoa; sem a marca de quem está no
  ranking de atendimentos, e todo mundo marcado; a mediana contando os zeros;
  a posição com todo mundo empatado; a carteira com posição; a posição do
  tempo como a de um número; o vazio no começo da ordem crescente; o tempo
  começando pelo mais lento; a minha carteira vazia como "—";
- **o gráfico, a tabela e a escolha:** a métrica sem trocar o gráfico, e sem
  levar a tabela; barra para quem não tem o número; o verde sempre meu, com
  outra pessoa escolhida; a linha que não escolhe ninguém; as barras como
  botão para quem não administra; a ficha só para quem administra; a carteira
  inteira para quem não administra; sem dizer quais colunas faltaram; a
  tabela lendo as contas de novo; a carteira relida a cada troca de período;
- **a impressão:** sem o tema claro no papel; o tema agendado, e não na hora;
  o título sem o nome do arquivo, e sem voltar; o quadro fixo no papel; o
  Zorvin de trás no papel; a barra de filtros no papel; sem o cabeçalho; as
  listas de registros no papel; desmarcar sem tirar do papel; o esquema
  escuro na margem da folha; a tabela larga demais para a folha em pé; o
  Imprimir que não imprime; imprimir sem nada marcado; o menu sem o Esc;
- **o celular e os atalhos:** a barra grudada no alto; o ranking numa linha
  só; as métricas quebrando em linhas; os números da ficha um por linha; a
  tabela dos telefones fazendo a tela rolar de lado; o rótulo de imprimir no
  celular; o atalho sem descontar a barra.

**A primeira rodada achou três coisas, e a segunda foi refeita sobre elas:**

- **a minha carteira vazia aparecia como "—"**, e quem achou foi a saída de
  uma sabotagem, e não uma conferência. A que trata a carteira de quem não
  administra como inteira mostrou na ficha um "0" onde o painel certo
  escrevia "—": sem conversa nenhuma, a carteira da própria pessoa veio, e
  está vazia. Hoje a fonte parcial dá o zero a quem pergunta, e só a ele
  (`juntarAEquipe`), e a prova confere;
- **o Esc do menu de imprimir estava escrito duas vezes**: o `useFora` já
  fechava o menu com o Esc, e um segundo ouvinte fazia o mesmo. A sabotagem
  que tirava o segundo vazou, com razão, e ele saiu. O defeito de verdade é
  o `useFora` sem a tecla, e esse é pego;
- **o painel de antes fez a prova parar na última cena**: ela media a seção
  do "Já tratei" sem perguntar se ela existia. Hoje a medida é guardada, e o
  painel de antes é pego até a última conferência.

**Duas lições desta rodada, as duas da prova:**

- **`page.pdf()` depois de `emulateMedia({ media: "screen" })` imprime a
  TELA**, e não o papel: o Playwright usa a emulação também para o PDF. A
  primeira escrita da cena saiu com uma folha só, a da tela, e eu ia procurar
  defeito no CSS de impressão. Antes do PDF a emulação sai (`media: null`);
- **o tema que troca "depois" passaria**: a cena esperava 150 ms entre o
  `beforeprint` e a conferência, e um tema agendado (sem o `flushSync`) já
  teria chegado. No navegador, a folha é montada logo depois do evento. Hoje
  a conferência é feita no mesmo instante do evento.

**E duas expectativas minhas que a primeira rodada corrigiu**: a carteira,
que não depende do período, não é perguntada de novo quando ele muda (a cena
esperava que fosse); e as linhas "pelo nome" da bancada são três, e não uma
(a cena conferia só a do `autorSemId`).

### A prova dependia da hora do dia (05/11, na PR do Quazar)

A rodada do GitHub da PR do Quazar caiu às 11h37 de Brasília, e esta prova
reprovou uma conferência: *"mediana da equipe: 14 min"* saía "13 min". Na
`main`, a mesma reprovação. **Não era o painel, era a prova.** A bancada põe os
atendimentos "de hoje" das 8h às 16h (no fuso de São Paulo, o da prova), e os
que ainda não aconteceram ficam fora do período. Medido de hora em hora, o
tempo de resposta da Camila e o meu:

| horário de Brasília | Camila | eu | a mediana da equipe |
|---|---|---|---|
| da meia-noite às 8h | 13 min | 15 min | **14 min** (o da prova) |
| das 8h às 11h | 15 min | 15 min | empatados, sem posição |
| das 11h às 14h | 10 min | 15 min | 13 min |
| depois das 14h | 10 min | 10 min | empatados, sem posição |

A prova tinha sido escrita de madrugada, e passava só até as 8h. **Hoje o
relógio da tela fica parado às 7h30 de hoje** (`ctx.clock.setFixedTime`), e a
semente conta desse mesmo agora, e não do relógio da máquina: a tela e a
semente concordam a qualquer hora. Rodada de novo às 11h50, ela passou
inteira. Com o relógio parado às 20h, ela reprova (a dupla empata em 10 min),
e é a conferência certa que reprova.

**Régua que fica: prova que lê a bancada num período "até agora" fixa o
relógio**, ou ela mede a hora em que rodou.

## A Visão geral do Painel — os números que servem para cobrar (05/11)

Pedido do Rodrigo: *"A tela "Painel" preciso de um dashboard de verdade, que
seja inteligente e interativa. Com cards, gráficos de pizza, etc. Tem que
fazer sentido também as informações que me ajudem a melhorar o atendimento,
organizar a equipe e dar feedbacks e fazer cobranças de forma correta. Existe
lá números sobre "Há 3+ dias", que na verdade deve ser "Há +2 dias". Faça
essas atualizações e me diga como tudo vai funcionar, o que significa cada
indicador, etc."*

**Uma seção nova, a primeira da tela**: a **Visão geral**
(`data-visao-geral`, `src/VisaoGeral.jsx`), com as contas sem tela em
`src/visaoGeral.js`. O resto da tela (a equipe, os protocolos, os
atendimentos, a carteira, o funil e o "Já tratei") continua embaixo, como
estava. O título e o envelope de gráfico (`Titulo`, `Grafico`) saíram de
`PainelNumeros.jsx` para `src/blocosDoPainel.jsx`, que as duas telas usam.

| de cima para baixo | o que é |
|---|---|
| **os indicadores** (`data-indicadores`, `data-indicador`) | No prazo · 1ª resposta · Atendimentos · Esperando resposta · Sem responsável |
| **os destaques** (`data-destaques`, `data-destaque-da-visao`) | as frases do que fazer, o mais urgente primeiro, cada uma com o caminho até o lugar de agir |
| **as roscas** (`data-roscas`, `data-rosca`) | o prazo do período, os protocolos do período e os protocolos por departamento |

### O prazo é em horário de expediente (script 052 da ponte)

A conta do 029 media o tempo até a 1ª resposta **no relógio**: o cliente que
escreve na sexta às 19h e é respondido na segunda às 8h05 entrava com 61
horas, e quem chega às 8h e responde a fila da noite parecia a pessoa mais
lenta da equipe. O 052 conta **só o expediente** de cada departamento (o da
aba "Fora do horário", com os feriados), e julga cada protocolo que o
CLIENTE abriu contra o **prazo do departamento** (o da aba "Aviso de espera",
30 minutos se ninguém mudou) — a mesma régua do aviso de quem espera demais.

| desfecho | quando |
|---|---|
| no prazo | a equipe respondeu ou finalizou antes de o prazo vencer |
| atendido fora do prazo | respondeu ou finalizou depois |
| sem resposta, prazo vencido | ninguém agiu, e o prazo já venceu |
| ainda no prazo | ninguém agiu, e o prazo não venceu: **fica fora da porcentagem** |

**"Ainda no prazo" fora da conta, e é decisão:** contado como no prazo, daria
por atendido quem ainda espera; como fora, cobraria o que não venceu. A rosca
do prazo não o desenha, e a frase embaixo dela diz quantos são.

**O prazo é da EQUIPE, e não de uma pessoa.** Quando ninguém agiu a tempo,
quem finalmente responde não foi quem atrasou: quem pega a conversa esquecida
levaria a culpa de um atraso que é de todos. Com uma pessoa escolhida, o banco
manda o prazo nulo, e a tela não desenha o cartão nem a rosca do prazo — e o
alto da seção diz por quê.

**Sem o 052, nada de prazo**: o cartão, a rosca e os destaques do prazo não
aparecem, a 1ª resposta é a do relógio e diz isso, e a coluna "1ª resp.
(exped.)" não entra na tabela da equipe. Nada de 0% no lugar do que o banco
não contou.

### A régua da carteira é a do banco (script 051 da ponte)

"Há 3+ dias" virou **"Há +2 dias"**, a escrita do pedido. A conta é do banco
(o 051 mudou `zorvin_relatorio_responsaveis` para 2 dias, a régua da tela
"Esperando resposta" desde 02/11), e **a resposta diz a régua**
(`dias_atrasada`): o rótulo sai dela (`rotuloDasAtrasadas`), e nunca de um
número escrito na tela. Num banco sem o 051 a resposta não diz, a conta é a
de 3 dias, e a tela escreve **"Há +3 dias"**. Rótulo e conta não discordam
em nenhum dos dois bancos. Vale para o cabeçalho da carteira, a coluna da
tabela da equipe, o indicador e os destaques.

### Os indicadores

| o cartão | o que diz | usa o período? |
|---|---|---|
| **No prazo** | dos clientes que abriram atendimento, a parte atendida antes do prazo vencer; e o período anterior, em pontos | sim |
| **1ª resposta** | a mediana do tempo até a 1ª resposta, em expediente; o relógio ao lado | sim |
| **Atendimentos** | os protocolos que a equipe começou (respondeu, finalizou ou abriu), com os finalizados e os em atendimento | sim |
| **Esperando resposta** | as conversas com cliente esperando, e quantas há +2 dias | **agora** |
| **Sem responsável** | a fila de onde todo mundo puxa trabalho | **agora** |

- **O que é de agora tem a marca "agora"**, na linha de baixo: a carteira é
  uma foto, e o período da barra não vale para ela;
- **a comparação com o período anterior só com 5 julgados nos dois**
  (`MINIMO_PARA_COMPARAR`): com três clientes, um a mais fora do prazo muda
  33 pontos, e a tela anunciaria uma piora que é só o acaso;
- **os atendimentos comparam pelo número** quando o anterior teve menos de
  10: "de 6 para 12" é "+100%", que soa a erro;
- **os números na mesma altura**: o rótulo de cada cartão cabe numa linha.

### Os destaques

`destaques()`, em `visaoGeral.js`. Cada um com o **nível** (o ícone e a
palavra — Urgente, Atenção, Bom sinal, Para saber —, nunca a cor sozinha), o
título com o número, o detalhe e o caminho:

| o destaque | nível | o caminho |
|---|---|---|
| clientes que passaram do prazo sem resposta | Urgente | a guia "Esperando resposta" |
| a carteira com conversas há +2 dias (o total, com os nomes e a fila sem dono) | Atenção | a seção da carteira |
| a fila sem responsável esperando | Atenção | a seção da carteira |
| o departamento 10 pontos ou mais abaixo da equipe | Atenção | recorta a tela nele |
| o prazo melhorou ou piorou 5 pontos ou mais | Bom sinal ou Atenção | a seção dos protocolos |
| uma carteira no dobro da mediana ou mais, e 10 conversas acima dela (o título diz os dois números) | Para saber | a seção da carteira |
| a 1ª resposta típica, em expediente, com o relógio ao lado | Para saber | — |
| o volume que mudou 20% ou mais (com 10 ou mais no anterior) | Para saber | — |

**O que eles não fazem, e é decisão: apontar a pessoa "mais lenta".** O prazo
é da equipe. O que é de uma pessoa — a carteira dela — aparece com o nome; o
desempenho de cada uma fica na ficha, ao lado da mediana da equipe.

**O link da guia é um link de verdade** (`<a target="_blank" rel="noopener"
data-abre-guia>`), como os do menu ⋮.

### As roscas

- **Um anel fino, com 2 pontos da cor do cartão entre as fatias**, e o número
  do meio. **O mouse numa fatia** (ou na linha dela, na legenda) faz o meio
  dizer o número dela, e as outras esmaecem. Cada fatia tem também o
  `<title>` com o número;
- **a legenda é a leitura exata**: o nome, o número e a parte. A do prazo leva
  o ícone de cada desfecho;
- **cada rosca tem a sua tabela** (o botão "Tabela", como os outros
  gráficos). A dos departamentos traz o prazo e o tempo de cada um;
- **a rosca dos departamentos é clicável**: cada linha da legenda é um botão
  que recorta a tela inteira no departamento (o filtro da barra). **É por ela
  que o teclado chega à rosca**: os desenhos não pegam o foco;
- **só com dois departamentos ou mais, e sem um escolhido na barra**: com um
  só, seria uma fatia. **Até cinco fatias**; o resto vira "Outros (N)", e a
  tabela tem todos.

### As cores

Conferidas no validador de paleta, nos dois temas (`CORES_DA_VISAO`):

- **o status** (verde, âmbar, vermelho) **é o mesmo nos dois temas**, e
  sempre com o ícone e a palavra. A palavra de cada nível usa a cor de TEXTO
  do tema (`C.erroTexto`, `C.ambarTexto`, `C.verdeTexto`), que passa no
  contraste; a cor do status escrita em letra pequena sumiria no branco;
- **a situação** usa o azul e o verde da tela (claros no escuro) e o âmbar do
  aviso;
- **cada departamento tem a sua cor, a da posição dele na lista de
  departamentos**, e não a da posição na rosca: trocar o período, ou um
  departamento crescer, não pinta ninguém de outra cor.

### A pessoa, e a conversa de feedback

Escolhida uma pessoa (ou para quem não administra, desde a abertura), a visão
geral é dela: os atendimentos de que ela participou e a carteira dela, sem o
prazo (é da equipe) e sem a fila sem responsável. **"A sua carteira"**, e não
"a carteira sua" (`carteiraDe`).

**A ficha ganhou os pontos para a conversa de feedback**
(`data-pontos-da-ficha`, `pontosDaFicha`): os fortes e os de atenção, **cada
um com o número e a mediana da equipe** — "responde devagar" sem o número é
opinião.

| o ponto | quando |
|---|---|
| responde rápido | a 1ª resposta em expediente até 75% da mediana da equipe |
| a 1ª resposta demora mais | 150% da mediana ou mais |
| mais (ou menos) atendimentos, mais (ou menos) finalizações | 125% da mediana ou mais (50% ou menos) |
| conversas da carteira há +2 dias | sempre que houver |
| carteira em dia | com carteira e nenhuma atrasada |

**Só com 3 primeiras respostas ou mais**, e só contra quem fez aquilo no
período (`aPessoaNaEquipe`): com uma resposta, o tempo é o acaso. **O prazo e
o "Já tratei" não entram**, e é decisão: o prazo é da equipe, e o "Já tratei"
mede o registro, e não o atendimento.

### Nenhuma leitura nova

**A visão geral lê o que a tela já lê** (os protocolos e a carteira, pelo
`useLeitura` do alto): uma seção que perguntasse por si dobraria as idas ao
banco a cada troca de período. O que não carregou é dito
(`data-visao-ficou-de-fora`), com o resto de pé; a função que FALTA é dita
só a quem administra (é quem pode fazer alguma coisa), e a que FALHA, a todo
mundo.

### Imprimir, e o celular

- **A Visão geral é a primeira seção do papel** (o menu de imprimir tem sete
  seções), **sem os botões dos destaques nem os de "Tabela"**, e sem a frase
  "Clique num departamento…", que no papel não se faz. Cada rosca e os
  destaques não se partem entre duas folhas;
- **no celular**, os cartões ficam um embaixo do outro, e a legenda de cada
  rosca desce para baixo dela.

### A tabela da equipe acompanhou

- **"1ª resp. (exped.)"**, ao lado da "1ª resposta": a mediana de cada pessoa
  em expediente (`primeiraExpediente`). Sem o 052, a coluna não entra;
- **"Há +2 dias"** no lugar de "Há 3+ dias", pela régua do banco
  (`comARegua`).

### O que fica de fora, e é decisão

- **o prazo de cada pessoa**: é da equipe (acima);
- **o gráfico de colunas por dia na Visão geral**: os dias estão na seção dos
  protocolos, logo abaixo;
- **a fatia "Outros" não é provada**: ela só nasce com seis departamentos ou
  mais, e a semente tem três (o escritório tem quatro);
- **a conta do expediente não é provada aqui**: na bancada, o 052 é o de um
  departamento sem semana escrita (o relógio inteiro, em minutos cheios). A
  conta com a semana e os feriados está provada num Postgres de verdade, na
  seção 104 da prova da ponte.

### A prova

`a-visao-geral-do-painel`, 152 conferências em 13 cenas, sobre
protocolos plantados em três telefones de três departamentos, com as contas
feitas à mão (no comentário da semente): os indicadores; os destaques e os
três caminhos (a guia, a seção, o departamento); as roscas (o anel do
tamanho da parte, o mouse na fatia e na legenda, a tabela, o teclado); a cor
que segue o departamento; a pessoa escolhida e a ficha; quem não administra;
o banco sem o 052 e sem o 051; a falha e a falta; o celular; o tema escuro e
o contraste das palavras; a impressão; as idas ao banco; e, numa semente
própria, o prazo que piorou, o volume que mudou e a carteira desigual — os
três destaques que a semente de sempre não mostra.

- **Os números "de agora" são conferidos contra a seção da carteira**, linha
  a linha: a bancada tem a sua carteira, e o indicador tem de dizer o mesmo
  que a outra escrita dos mesmos números;
- **cada resposta da semente tem 30 segundos a mais**: na bancada o
  expediente é o relógio em minutos cheios, e sem os 30 segundos as duas
  contas dariam o mesmo número — trocar uma pela outra passaria. Com eles, o
  relógio diz "21 min" e o expediente "20 min";
- **o anel é conferido pelos números, e não pelo desenho**: a prova calcula
  onde cada fatia tem de estar (o anel começa às 12h e anda no sentido do
  relógio, uma parte depois da outra, na ordem da legenda), pergunta o que a
  tela pinta ali (`elementFromPoint`) e põe o mouse no meio de cada uma.

**46 sabotagens e 46 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (121 reprovações — é o pedido reproduzido);
- **os indicadores:** o prazo contando quem ainda está no prazo; a comparação
  sem o mínimo de julgados; a variação com o sinal trocado; a 1ª resposta do
  relógio com cara de expediente; o que espera agora sem a fila sem dono; o
  prazo com a marca "agora"; a régua da carteira sempre a de antes (3 dias), e
  sempre 2, mesmo no banco de antes; os atendimentos sempre comparados pelo
  número;
- **os destaques:** sem ordenar pelo nível; o nível sem o ícone (a cor
  sozinha); o urgente sem o prazo por extenso; a guia "Esperando resposta" na
  mesma aba, e sem o `noopener`; "Ver a carteira" sem levar à seção; "Ver só
  este departamento" sem recortar; o departamento escolhido pelo melhor, e
  não pelo pior; "a carteira sua"; a carteira da pessoa pelo total da equipe;
  as carteiras desiguais sem os 10 a mais, e sem o destaque; o volume sem o
  mínimo de 10 no anterior, e nunca dito; o prazo que piorou sem virar
  atenção;
- **as roscas:** quem ainda está no prazo dentro da rosca do prazo; o anel sem
  o respiro entre as fatias; o anel com o deslocamento ao contrário; a cor do
  departamento pela posição na rosca; a legenda dos departamentos sem botões;
  o mouse na fatia sem esmaecer as outras; a rosca dos departamentos com um
  departamento escolhido; a frase do clique no papel; as roscas partidas no
  papel;
- **a pessoa e a ficha:** a fila sem dono com uma pessoa escolhida; a régua do
  "devagar" em 3 vezes a mediana; a carteira em dia sem ponto forte;
- **as faltas e as falhas:** a falha dos protocolos calada; a falta da função
  dita a quem atende; sem o 052, a 1ª resposta dita como de expediente, e a
  coluna do expediente na tabela;
- **o celular e o tema:** a legenda com largura fixa; os indicadores sempre em
  cinco colunas; o escuro com as cores do claro; a palavra do nível na cor do
  status;
- **e uma ida por fonte:** a visão geral lendo a carteira por conta própria.

**A primeira rodada achou três defeitos da PROVA, e não do painel, e foi
refeita inteira** depois do conserto:

- **o link que abre na mesma aba estourava a prova.** A tela do Painel saía da
  guia, e o passo seguinte (voltar ao alto) lia um elemento que não existia.
  Hoje o passo é guardado, e as conferências seguintes dizem o que viram;
- **o painel de antes estourava na cena do celular**, pela mesma razão: a
  medida lia a Visão geral, que não existe nele. Hoje a medida diz que ela
  não está lá;
- **a sabotagem do deslocamento ao contrário vazou.** A prova calculava o meio
  de cada fatia pelo atributo do desenho, e o ponto acompanhava o desenho
  errado. Hoje ela calcula onde cada fatia TEM DE ESTAR pelos números e
  pergunta o que a tela pinta ali. **O lugar de um desenho se confere pela
  conta, e não pelo próprio desenho.**

**E faltavam três destaques com cena.** O do prazo que piorou, o do volume que
mudou e o da carteira desigual só tinham a conferência de NÃO aparecerem (a
cena 2), e uma sabotagem que os sumisse passaria. Entrou a cena 13, com uma
semente própria. E, relendo para escrever as sabotagens, a frase da carteira
desigual dizia "mais que o dobro da mediana" com uma conta que vale também no
dobro exato: hoje ela diz os dois números ("tem 16 conversas; a mediana da
equipe é 2").

**`o-painel-de-gestao` foi INVERTIDA, e não apagada**: as seis seções viraram
sete (com a Visão geral primeiro), as nove colunas da equipe viraram dez (com
a 1ª resposta em expediente), e quem volta ao alto é o atalho da Visão geral
— o da equipe agora leva a seção dela para logo abaixo da barra.

## O Painel premium: as cores dos cartões, o pódio e o atalho aceso (23/11)

Pedido do Rodrigo: *"E a tela "Painel", quero que você melhore ela. Deixe ela
uma tela premium, uma tela interativa, com os dados que mais importam
apresentados em gráficos, com fácil entendimento do usuário que acessar a
tela, prezando a qualidade dos dados com uma ótima experiência para o
usuário."*

**Nenhum número novo, e nenhuma ida a mais ao banco**: o que mudou é como os
números de sempre se leem.

| onde | o quê |
|---|---|
| os cartões da Visão geral | uma **faixa de cor no alto** de cada um (`data-faixa-do-indicador`), a cor do assunto: o prazo verde, a resposta roxa, os atendimentos azuis, quem espera âmbar (vermelho com atrasadas), sem responsável o âmbar escuro; o número maior (34) |
| a comparação do prazo | um **selo** (`data-tom-da-comparacao`): verde quando melhorou, vermelho quando piorou, com a mesma frase ("↑ 28 pontos…"). Nos atendimentos a comparação fica neutra: mais atendimentos não é bom nem ruim |
| a equipe | um **pódio** (`data-podio-da-equipe`) com os três primeiros da métrica escolhida, com medalhas, desenhado 2º-1º-3º. Quem administra clica num lugar e abre a ficha da pessoa |
| os atalhos da barra | o da seção que está na tela fica **aceso** (`data-secao-atual`, `aria-current`) |

- **O pódio só vale para desempenho**: na carteira e no "Há +2 dias" (volume
  de trabalho, `semPosicao` e `alerta`) não há pódio, pela régua da posição de
  05/11. Ele conta só quem está na base da comparação: a linha "pelo nome" e
  quem não fez aquilo no período ficam de fora. Com menos de duas pessoas, não
  aparece;
- **a ordem do documento é a do ranking** (o 1º primeiro, para o leitor de
  tela); a do desenho, a de um pódio, pelo `order` do CSS;
- **as cores do status vêm com a seta e a frase**, nunca sozinhas.

Prova: `o-painel-de-gestao`, cena 10, e `a-visao-geral-do-painel`, cena 14.
**7 sabotagens e 7 pegas**, rodadas em cópias e lidas uma a uma: o pódio na
carteira e nas atrasadas; o pódio com a linha "pelo nome"; o pódio na ordem
do documento; sem a faixa; o tom sempre neutro; o tom invertido; sem o atalho
aceso.

**Fica de fora, e é decisão:** a ordem dos três lugares não é provada com
três pessoas: na semente, cada métrica tem duas.

## A jornada da equipe, ao vivo no Painel de números (07/12)

Pedido do Rodrigo: *"Sobre o novo relatório, eu preciso dos dados em tempo
real, e poder fazer filtros de datas específicas, departamentos, telefones,
usuários, etc."* A jornada (o que cada pessoa fez a cada 30 minutos) saía só
no PDF da noite. Agora é uma seção do Painel de números, logo depois da
equipe (`data-jornada`, `src/JornadaDaEquipe.jsx`). As contas sem tela moram
em `src/jornada.js`. A conta é do banco: `zorvin_relatorio_jornada`, o script
085 da ponte.

| no cartão de cada pessoa (`data-jornada-pessoa`) | o quê |
|---|---|
| os números (`data-jornada-kpi`) | conversas, mensagens, finalizou, tempo ativo, primeira · última ação e a maior pausa. Num período de vários dias, por dia trabalhado. Cada um vem com a comparação com a média dela nos 30 dias antes (verde acima, âmbar abaixo, "na média" a 10%) |
| o gráfico (`data-jornada-grafico`) | uma barra por meia hora (as mensagens), um ponto embaixo onde ela finalizou, e a linha tracejada da média. A meia hora em que ela costuma mandar 2 ou mais e mandou 40% disso ou menos ganha uma faixa rosa (abaixo do normal). O mouse numa barra lê a meia hora; "Tabela" dá os números |
| o resumo (`data-jornada-resumo`) | o horário, o tempo ativo, as conversas contra a média e o **ponto de atenção**: o trecho mais longo abaixo do normal entre a primeira e a última ação, ou uma pausa de 90 minutos ou mais |
| a tabela dos dias (`data-jornada-dias`) | só num período de vários dias com uma pessoa só |

- **Ao vivo** (`data-jornada-ao-vivo`): com o período chegando até hoje, a
  seção pergunta de novo a cada minuto, com a aba à vista, e com o fim do
  período em "agora". O selo diz "Ao vivo · atualizado às HH:MM". **A
  releitura não apaga a tela** (só filtros novos dizem "Lendo…"). Período que
  terminou (ontem, mês passado) não pergunta de novo.
- **Os filtros são os da barra**: datas (com o período escolhido),
  pessoa, telefone e departamento. Quem administra clica no nome de uma
  pessoa e recorta o Painel inteiro nela.
- **As réguas do banco**: quem não administra vê só os próprios números; a
  conversa arquivada e a mensagem automática não contam. Por isso o Painel
  pode diferir um pouco do PDF da noite, que conta as arquivadas.
- **Sem a função**: quem administra lê que falta a atualização 085; quem
  atende não vê a seção. A falha é dita com o código.
- **Até 8 pessoas à vista**, com "Mostrar todas as N pessoas".
- **No papel**, a seção vai (é a quarta do menu de imprimir), sem os botões.
- **A bancada** faz a conta pela régua do 085 (`__SEM_JORNADA`,
  `__JORNADA_FALHA`, e cada pergunta em `__JORNADAS_PEDIDAS`), e
  `__JORNADA_A_CADA_MS` encurta o minuto do ao vivo.

**`o-painel-de-gestao` foi INVERTIDA, e não apagada**: as oito seções do menu
de imprimir e dos atalhos viraram nove, com a Jornada depois da equipe.

### A comparação é com o período anterior, do mesmo tamanho (07/12)

Pedido do Rodrigo, com a foto da Jornada: *"A média não deve ser dos últimos
30 dias, tem que ser proporcional com os dias que estão filtrados. Por
exemplo, se eu filtrar pelo mês de novembro, deve ter comparação com o mês de
outubro. Comparação deve ser justa."* A regra é do banco (script 086 da
ponte), e a resposta diz as datas (`media_desde`, `media_ate`):

| o período | se compara com |
|---|---|
| começa no dia 1º de um mês | os mesmos meses antes: novembro → outubro; o ano → o ano anterior; de 1º a 7/12 → de 1º a 7/11 |
| menos de 7 dias | os mesmos dias da semana anterior: hoje (segunda) → a segunda passada |
| 7 dias ou mais | os mesmos tantos dias logo antes |

- **A tela diz contra o quê** (`periodoDaComparacao`, em `jornada.js`): na
  frase do alto (`data-jornada-comparacao`, "01/10 a 31/10"), na legenda
  ("Média dela (01/10 a 31/10)") e no resumo. Com o banco do 085, que não diz
  as datas, "30 dias antes", como era;
- **a conta continua por dia trabalhado**: um mês de 31 dias se compara com
  um de 30 sem vantagem.

Prova: `a-jornada-da-equipe`, 54 conferências em sete cenas (a comparação com o mesmo dia da semana anterior, e o dia de três dias atrás que não entra), com o relógio
parado às 14h de hoje em São Paulo e a semente sozinha na bancada: hoje (os
números contra a conta feita à mão, as barras, a finalização, a faixa abaixo
do normal, o resumo, o mouse e a tabela); ao vivo (pergunta de novo sozinha,
com o fim em agora, a mensagem nova aparece e a seção não pisca); os filtros
(os argumentos, o nome que recorta, a tabela dos dias); ontem (sem ao vivo);
sem a função e com ela falhando; quem não administra; e o celular a 390.

## O Painel sem as listas de protocolos e de registros (06/11)

Pedido do Rodrigo: *"A tela "Painel" está com muita informação, tem coisa que
não é necessária, por exemplo "Os protocolos" e "Os registros"."*

| o que saiu | o que ficou no lugar |
|---|---|
| "Os protocolos": cada protocolo do período, um por linha, com o estado, o prazo, quem respondeu e quem finalizou, e o "Mostrar mais" | o botão **Baixar planilha** (`data-protocolos-baixar`), com a frase de quantos ela leva |
| "Os registros": cada "Já tratei", com os assuntos, o texto do OUTROS e o desfeito, e o "Mostrar mais" | o botão **Baixar planilha** (`data-relatorio-baixar`), com a mesma frase |

- **A planilha é a mesma de antes**, com as mesmas colunas: tudo o que a lista
  mostrava continua nela (no "Já tratei", o texto do OUTROS em "O que foi
  tratado" e o desfeito na última coluna);
- **a frase diz quantos ela leva** (`BotaoDaPlanilha`, `data-…-contagem`): "A
  planilha leva os 8 protocolos do período, um por linha"; e, quando o banco
  cortou (no máximo os 1000 mais recentes), *"os N mais recentes, de M no
  período. Para ter o resto, encurte o período"* — senão a planilha se leria
  como o período inteiro;
- **sem registros, nem o botão**: a seção já diz, nos cartões, que não houve
  nada;
- **o botão não vai ao papel** (`data-nao-imprime`), e o cabeçalho do papel
  diz que cada protocolo e cada "Já tratei" estão na planilha da seção.

**As provas que liam as listas foram INVERTIDAS, e não apagadas**: o que a
lista conferia passou a ser conferido NA PLANILHA baixada, e entrou a
conferência de que a lista não aparece mais (nem o título).

- `a-contabilizacao-dos-atendimentos`: os 8 protocolos na ordem, o da cliente
  que voltou esperando resposta, o do celular, o finalizado (quem respondeu,
  quem finalizou, em quantos minutos), o começado pela equipe sem espera, nada
  do período anterior, o recorte do telefone, os 4 de quem não administra e o
  protocolo finalizado pela tela;
- `o-relatorio-do-ja-tratei`: os três registros na ordem, o desfeito marcado
  (e só ele), o texto do OUTROS no registro dele, o recorte da pessoa e do
  telefone, e o "Já tratei" gravado pela tela;
- `o-painel-de-gestao`: as listas não existem nem na tela nem no papel, e os
  botões da planilha ficam fora do papel.

**8 sabotagens e 8 pegas**, todas limpas, rodadas em cópias e lidas uma a uma
(e a cópia de controle passou inteira): as listas de volta (o painel de antes
inteiro); a planilha dos protocolos que some (12 reprovações); a do "Já
tratei" que some (11); a planilha sem o desfeito; sem o texto do OUTROS; sem
quem respondeu; a contagem errada; e o botão indo para o papel.

## As tendências do Painel (06/11)

Pedido do Rodrigo: *"Aproveita que está trabalhando no Painel e melhore ele…
Sinto que ainda está muito básico, quero algo profissional, um dashboard
inteligente e interativo de verdade, com informações que ajudem a estudar os
números, fazer uma boa gestão e tomar as melhores decisões."*

**Uma seção nova, logo depois da Visão geral** (`data-tendencias`,
`src/TendenciasDoPainel.jsx`), com as contas sem tela em `src/tendencias.js`.
Três perguntas, um gráfico cada, e **uma frase com os números em cima de cada
gráfico**: o gráfico mostra, a frase diz o que ele mostra.

| o gráfico | a pergunta | a frase |
|---|---|---|
| **Entrada e saída, dia a dia** (`data-grafico-fluxo`) | a fila cresce ou encolhe? | "Entraram 18 protocolos; 5 já foram finalizados (28%) e 13 continuam abertos — 3 sem nenhuma resposta ainda. O dia de mais entrada foi (o dia), com 6." |
| **O prazo, dia a dia** (`data-grafico-prazo-dia`) | em que dia o prazo estourou? | "No período, 50% dos clientes foram atendidos no prazo (8 de 16). O pior dia foi (o dia): 17%, em 6 clientes." |
| **O prazo pela hora em que o cliente escreveu** (`data-grafico-prazo-hora`) | em que hora falta gente? | "A hora que mais precisa de gente: 14h — 13% no prazo, em 8 clientes…" |

E **uma faísca** (o desenho pequeno da tendência) em dois cartões da Visão
geral: o do prazo e o dos atendimentos (`data-faisca`).

### Nenhuma leitura nova

**Tudo sai dos protocolos que a tela já lê** (`zorvin_relatorio_atendimentos`,
029 e 052, pelo `useLeitura` do alto): o `por_dia` e os `registros`. A prova
confere que a leitura dos protocolos não ganhou uma ida a mais. **Nenhum script
de banco**: o pedido foi usar o que já vem.

### O dia de cada protocolo é o da abertura

`por_dia.finalizados` conta, dos protocolos abertos naquele dia, quantos já
foram finalizados, e não quantos foram finalizados naquele dia. Por isso o
gráfico do fluxo diz "o dia em que os protocolos ENTRARAM, dividido no que
aconteceu com eles até agora", e nunca "saíram no dia": o banco não manda a
data da saída por dia. Lido assim, a coluna antiga quase toda verde é o
normal, e **muito azul ou âmbar num dia antigo é atendimento esquecido** — o
rodapé do gráfico diz isso.

- **Sem o 052**, o banco não manda `finalizados`: o dia se divide só em "com
  atendimento" e "esperando resposta", a frase não diz quantos saíram, e o
  rodapé diz por quê. Nada de zero inventado;
- **o prazo é da equipe** (a régua de 05/11): com uma pessoa escolhida, e para
  quem não administra, os dois gráficos do prazo e a faísca do prazo não
  aparecem. Fica o fluxo da pessoa;
- **o dia sem cliente para julgar fica sem coluna e sem número** ("sem número"
  no `aria-label`, "—" na tabela), e nunca 0%, que seria "ninguém foi atendido
  a tempo". O dia de 0% de verdade tem coluna;
- **a hora com menos de 5 clientes fica clara** (`MINIMO_POR_HORA`) e não
  entra na conta da pior hora: ali a porcentagem é o acaso;
- **os registros têm teto** (os 1000 mais recentes): passando dele, o gráfico
  das horas diz que contou só os que vieram (`data-prazo-hora-cortado`);
- **a faísca junta dias vizinhos** quando o período é longo (no máximo 30
  pontos), somando as contagens e, no prazo, pela razão das somas — nunca pela
  média das porcentagens, que daria o mesmo peso ao dia de 1 cliente e ao de
  40. O destaque vai no último ponto com número: o dia de hoje, vazio de
  manhã, apagaria o destaque.

### Clicar num dia recorta a tela inteira

**Cada coluna de dia é um botão** (`role="button"`, Enter e espaço também):
clicado, o período da barra vira aquele dia, e TODA a tela (a Visão geral, a
equipe, os protocolos) passa a falar dele. A barra diz *"Vendo só 01/11/2026,
o dia clicado num gráfico."* e oferece **"Voltar para Últimos 30 dias"**
(`data-recorte-do-dia`, `data-voltar-do-dia`), que devolve o período de antes.
**Escolher outro período na barra esquece a volta**: ela é do clique. **Num dia
só, as colunas deixam de ser botões**: o recorte de um dia dentro de um dia não
muda nada.

### O desenho, pela régua dos gráficos

- **colunas de no máximo 24px**, com a ponta de cima arredondada em 4px e reta
  no chão, e **2px da cor do cartão entre as fatias de uma pilha**;
- **duas linhas de grade finas, por baixo das colunas** (a primeira escrita as
  pintava por cima: o elemento posicionado vem depois na pintura);
- **a leitura em cima de cada gráfico** (`data-leitura-das-colunas`): o mouse
  ou o foco do teclado num dia lê o dia por extenso, o total e cada série, com
  o traço da cor dela. O alvo do mouse é a faixa inteira do dia, e não só a
  tinta da coluna;
- **a régua do período** no prazo dia a dia e por hora (a linha com "50% no
  período");
- **cada gráfico tem a sua tabela** (o botão "Tabela", como os outros), e a
  legenda quando há duas séries ou mais;
- **as cores são as da Visão geral** (`CORES_DA_VISAO`), passadas no validador
  de paleta nos dois temas: o verde dos finalizados, o azul de quem está em
  atendimento e o âmbar de quem espera. O âmbar no claro fica em 2,99 de
  contraste com o fundo, um centésimo abaixo de 3: o alívio é a tabela e a
  legenda, que dizem o número e o nome sem depender da cor;
- **no celular** (360 e 390), os três gráficos cabem na tela sem rolar de lado,
  e os rótulos dos dias se espaçam pela largura que há (o primeiro encosta à
  esquerda, para não sair do cartão);
- **no papel**, a seção vai (é a segunda do menu de imprimir, marcada), sem os
  botões de tabela, e sai quando desmarcada.

**As seções do Painel passaram a oito**, e `o-painel-de-gestao` foi
**INVERTIDA, e não apagada**: o menu de imprimir e os atalhos têm as
Tendências logo depois da Visão geral, e "A pessoa e a equipe" passou a ser a
terceira.

### O que fica de fora, e é decisão

- **a saída do dia** (quantos foram finalizados naquele dia, e não dos que
  entraram nele): pediria uma conta nova no banco, e o pedido foi não criar
  script;
- **o prazo por dia da semana**: com 30 dias, cada dia da semana teria 4
  pontos, e a conta seria o acaso. A hora do dia responde a mesma pergunta
  ("quando falta gente") com mais casos.

Prova: `as-tendencias-do-painel`, 64 conferências em nove cenas: as contas
direto nas funções (com as datas na hora de quem roda, para valer em qualquer
fuso); a seção e a ordem; o fluxo (a frase, as 30 colunas, a pilha, o vão, a
largura, a leitura, a tabela); o prazo dia a dia (a frase, a régua, o dia sem
número e o de 0% de verdade); o prazo por hora (a pior hora, a clara de poucos
casos); as faíscas; o clique que recorta e a volta, e o teclado; quem atende;
o banco sem o 052; o escuro; o celular a 360 e a 390; o papel; e as idas ao
banco. A semente planta os protocolos num telefone só, com as contas feitas à
mão no comentário dela.

**22 sabotagens, 21 pegas e uma que vaza com razão**, todas rodadas em cópias
e lidas uma a uma (e a cópia de controle, sem sabotagem nenhuma, passou nas
três provas, a nova, a `o-painel-de-gestao` e a `a-visao-geral-do-painel`):

- o painel de antes inteiro (42 reprovações — é o pedido reproduzido);
- **as contas:** entraram sem os que esperam; sem o 052 inventando
  finalizados; o dia sem cliente julgado com 0%; a pior hora sem o mínimo de
  casos; a faísca do prazo pela média das porcentagens; os registros cortados
  dizendo que são completos;
- **o clique:** o dia que não recorta (4); o recorte sem a volta; a volta que
  não volta ao período de antes; num dia só, as colunas continuando
  clicáveis; sem o teclado;
- **o desenho:** a pilha sem o vão de 2px; a coluna mais larga que 24px; a
  frase do fluxo sem os números; a hora de poucos casos sem esmaecer; o escuro
  com as cores do claro; a faísca sem o título de cada dia; a Visão geral sem
  as faíscas;
- **as seções:** as tendências fora do menu de imprimir e dos atalhos; e antes
  da Visão geral (pega pela `o-painel-de-gestao`);
- **e a que vaza:** a pessoa escolhida com o prazo (`quem == null` tirado de
  `temPrazo`). Com uma pessoa escolhida, o banco manda o prazo nulo, e
  `prazo.existe` já é falso: a guarda da tela é a segunda, e fica, para o dia
  em que o banco mandar outra coisa — a régua de 25/09.

## A revisão do leiaute — o que se lê (05/11)

Pedido do Rodrigo: *"Faça uma revisão geral do layout, para que o visual seja
agradável para o usuário, de forma responsiva. Veja se nada está quebrado, se
está tudo alinhado e em harmonia, o sistema precisa ser funcional, ser fácil
de entender as informações e prático para o trabalho no dia a dia."*

**Uma varredura abriu o Zorvin em seis larguras (360, 390, 768, 1024, 1366 e
1920) e nos dois temas**, em cada estado de todo dia (a lista, a conversa, a
ficha, o menu, as Configurações, Departamentos e acessos e as cinco telas), e
mediu o que costuma quebrar sem ninguém ver:

| o que se mediu | o que achou |
|---|---|
| a tela rolando de lado | nada |
| algo saindo da tela | nada |
| texto cortado sem reticências | nada |
| alvo de dedo menor que o dedo, no celular | nada |
| campo com letra menor que 16, no celular (o iPhone amplia a tela) | nada |
| erro de JavaScript | nada |
| **a letra com contraste abaixo do pedido** | **em quase toda tela, no tema claro** |

**O que estava errado era a LEITURA.** A WCAG pede 4,5:1 para a letra miúda
(3:1 para a grande), e a letra miúda do Zorvin é a tela inteira: o número do
telefone, a hora, a prévia, o "esperando há N dias".

| o quê | antes | agora |
|---|---|---|
| o cinza do texto secundário, no claro (`textSecondary`) | #667781: 4,65 no branco, mas **4,14** no cinza do alto da lista e da conversa escolhida, **4,19** na bolha verde (a hora de quem envia) e **3,9** no fundo da conversa | **#54656f**, o do WhatsApp Web de hoje: 6,1 / 5,4 / 5,5 / 5,1 |
| o botão verde com letra branca ("Criar", "Salvar", a aba escolhida de Departamentos, o papel do pré-cadastro, a pílula da Faxina) | #00a884: **3,0** nos dois temas | **`C.botao`, #008069**: 4,9. O botão que é só ícone (enviar, gravar) continua no `green`: desenho pede 3:1, e ele passa |
| a hora na bolha de quem envia, no escuro | #9aa8b1 sobre #005c4b: **3,3** | **`horaNaSaida`, #bcd1cd**: 5,0 |
| o vermelho de "esperando há 3+ dias" | #e5573f: **3,6** no branco (claro); no escuro **3,3** na conversa escolhida | **`esperaVermelha`**: #c62828 no claro (5,6), #ff8a7a no escuro (5,2 na escolhida) |
| "Sair", "Desconectar" e as frases de erro em vermelho | #e5573f: **3,6** | `C.erroTexto` (5,6 no claro) |
| o nome de quem mandou uma figurinha (fica sobre o bege do fundo, sem bolha) | quatro cores davam **4,27 a 4,42** | um tom abaixo: 4,6 no bege, 5,0 na bolha |

**A cor do "esperando há N dias" mora num lugar só** (`corDaEspera`, em
`espera.js`, com as cores no tema): a lista, as linhas da tela Esperando
resposta e a Faxina tinham cada uma o seu vermelho (#e5573f, #e53935) e o seu
âmbar (#8a6d00, #7a5f00).

**Duas frases que não cabiam:**

- **a busca do computador** dizia "Buscar por nome, mensagem, CPF ou
  proces": a frase pede 300 pontos e a caixa tem 286. Hoje é "Buscar por
  nome, mensagem, CPF…", no jeito da do celular, e a caixa tem reticências
  (`textOverflow`) para uma letra mais larga que a das provas;
- **a caixa de escrever** quebrava "Digite uma mensagem" em duas linhas numa
  conversa estreita (a 768 em pé, com uns 75 pontos para a frase) e no
  celular de 360 — e a caixa nascia com a altura de duas. Hoje, abaixo de 440
  de conversa (`caixaApertada`) e no celular abaixo de 370, a frase é
  "Mensagem" (e as outras, as curtas que o celular já usava). Uma regra de
  folha de estilo (`textarea[data-campo]::placeholder`) mantém a frase numa
  linha se uma letra mais larga a fizer passar da caixa.

**As provas que acham a caixa pela frase continuam achando**: elas procuram
`placeholder*="Digite uma mensagem"` em janelas de 1024 para cima e no
celular de 390, onde a frase é a de sempre; e as da edição procuram "Corrija
a mensagem", que está nas duas formas.

### E a letra dos avisos, que a varredura não via

A varredura abria os estados de todo dia **da bancada**, e a bancada não tem
tarefa vencendo, cartão do funil esperando, cliente sem resposta nem conversa
parada: as cores de aviso nunca apareciam nela. A prova planta esses estados
(a cena 6), e eles mostraram mais letra clara demais:

| o quê | antes | agora |
|---|---|---|
| o âmbar escrito: "Hoje" e "· hoje às 14:00" das tarefas, a espera de 1 e 2 dias e a tarefa de hoje no cartão do funil, o "parada há N dias" da faxina, os números do menu ⋮ | #d99a1e: **2,2 a 2,4** | `C.ambarTexto` (#7a5f00 no claro) |
| o vermelho escrito: "Atrasadas" e "· atrasada", a tarefa atrasada e a espera de 3+ dias no cartão, o "sem resposta há…" da tela Esperando, a espera na janela do Finalizar | #e53935 e #e5573f: **3,4 a 4,2** | `C.erroTexto` e `C.esperaVermelha` |
| os selos de número com letra branca: o sino e a ampulheta da barra, as abas da tela Esperando resposta | âmbar #d99a1e: **2,4**; vermelho #e53935: **4,2** | `AMBAR_DO_SELO`, #8a5a00 (5,9), e `VERMELHO_DO_SELO`, #d92b20 (4,9), em `espera.js`. O âmbar já era o da faixa de "não consegui carregar" |
| letra branca no verde #00a884: as não lidas do cartão do funil, o "Finalizar" da faxina, o confirmar da tarefa e da hora, o "Baixar" do PDF | **3,0** | o verde dos botões (#008069); as não lidas do cartão, o das não lidas da lista |
| o verde escrito: "Começar conversa", o "principal" e os botões de texto da ficha, o "· salvo" das palavras da casa, o recado do Manual do Copiloto | #00a884: **3,0** | `C.verdeTexto`, que já existia |
| o aviso de erro da tela de entrada | branco no #e5573f: **3,6** | #c62828: 5,6 |

**O Painel de números acompanhou:** o "Há 3+ dias" do relatório por
responsável (hoje "Há +2 dias", pelo script 051) é o vermelho da lista (`esperaVermelha`), a nota de aviso da
escolha do período usa o âmbar do tema, e as frases de erro dos relatórios a
letra do tema (o traço da caixa continua vivo). A cena 1 confere a tela
Painel nos dois temas, no computador e no celular.

**Por inspeção, sem prova**, as mesmas trocas onde a bancada não chega: a
aba Atualizações do banco (os tons viraram só traço e fundo de selo, e a
letra usa a do tema), as frases de erro do Manual do Copiloto, da tarefa e da
hora, o "Apagar" do menu da mensagem, os botões vermelhos de contorno e o
aviso de quem importa o histórico.

**O que fica com a cor viva, e é decisão:** ícones, bolinhas, bordas e
traços, onde o pedido é 3:1 e eles passam; as cores das etapas do funil e
das iniciais.

### A varredura também mediu o que se sobrepõe, e foi preciso ensiná-la

Ela contava como "coberto" todo botão em cujo centro estava outro elemento, e
apontou dezenas: os botões ATRÁS de uma janela aberta (as Configurações
cobrem a tela inteira) e os botões de mensagem rolados para debaixo do alto
da conversa. Hoje ela olha só a camada de cima e a parte que se vê de quem
rola — e sobram os menus abertos, que cobrem de propósito.

### O que fica de fora, e é decisão

- **o verde da marca continua o mesmo** (`green`, #00a884): ele pinta
  ícones, selos e bordas, onde o pedido é 3:1, e passa;
- **a fileira de abas das Configurações, no celular, continua rolando de
  lado** (a última aba aparece cortada na borda): é o jeito de caber sete abas
  em 360 pontos, e o corte é o que diz que há mais.

Prova: `a-revisao-do-leiaute`, 98 conferências em seis cenas: o contraste
em dez estados, nas larguras de 1366 e 390 e nos dois temas (a conta é a da
WCAG, com o fundo do primeiro ancestral de fundo sólido, e o controle
desligado e o que está atrás de uma janela aberta de fora); a cor da espera,
uma só na lista e na tela Esperando resposta, e legível na conversa
escolhida; a busca; a caixa de escrever em cinco larguras; nada rolando de
lado a 360 e a 768; e a letra dos avisos, nos estados plantados (as tarefas,
o funil, as duas abas da tela Esperando, a faxina, os selos da barra e do
menu ⋮ em âmbar, e a janela do Finalizar), nos dois temas.

**35 sabotagens e 35 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma:

- o painel de antes inteiro (62 reprovações — é o pedido reproduzido);
- **o tema:** o cinza secundário de antes, no claro (18); o botão com o verde
  de antes, no claro e no escuro; a hora na bolha de quem envia com o cinza de
  sempre, no escuro, e sem o token; o vermelho da espera de antes, no claro e
  no escuro; as cores do nome de antes, no claro;
- **uma cor só para a espera:** a tela Esperando com o vermelho próprio; a
  lista com o vermelho próprio (10);
- **os botões e as abas:** o "Desconectar" com o vermelho de antes; a aba
  escolhida de Departamentos e a pílula da Faxina com o verde de antes;
- **as frases:** a busca com a frase inteira, e sem as reticências; a caixa
  sem a frase curta no computador, e no celular pequeno; a caixa sem a regra
  de uma linha;
- **a letra dos avisos:** o cabeçalho "Hoje" e o "Atrasadas" das tarefas, e o
  horário da tarefa, com as cores de antes; a espera, a tarefa e as não lidas
  do cartão do funil; as duas abas da tela Esperando e o "sem resposta há…";
  o "parada há N dias" e o "Finalizar" da faxina; a espera na janela do
  Finalizar; os selos de letra branca com o âmbar (8) e com o vermelho de
  antes; os números do menu ⋮; e o "Há 3+ dias" do Painel, pego pela
  `o-relatorio-por-responsavel`.

**Sete pegam por uma conferência só, e está certo:**

- **a caixa sem a frase curta**, no computador e no celular pequeno: ela
  continua com uma linha (a regra de não quebrar segura), e só reprova a
  conferência de que a frase cabe;
- **o "Hoje" das tarefas, o "parada há N dias", a espera na janela do
  Finalizar e os números do menu ⋮** reprovam só no tema claro: no escuro, o
  âmbar e o vermelho de antes já se liam (7,1:1 e 4,8:1);
- **o "Há 3+ dias" do Painel**: a `o-relatorio-por-responsavel` confere a cor
  daquela coluna numa conferência só.

**E a rodada aprendeu a rodar outra prova**: cada sabotagem pode pedir
`prova:<nome>` no lugar das cenas, e a do Painel roda a
`o-relatorio-por-responsavel`, que é quem confere aquela coluna.

**Duas provas vizinhas foram INVERTIDAS, e não apagadas**: pediam o vermelho
de antes. `o-aviso-de-quem-espera-demais` pedia #e53935 na linha de 5 dias da
tela Esperando, e `o-relatorio-por-responsavel` pedia #e5573f no "Há 3+
dias"; hoje as duas pedem o vermelho da lista (#c62828 no claro).

**Duas lições das vizinhas, rodadas com a bancada noutra porta:**

- **a prova `entrar` procura a porta 5199 no texto da falha** ("127.0.0.1:5199
  não respondeu"). Com a bancada numa porta de cópia, ela reprova duas
  conferências sem defeito nenhum: a frase está certa e diz o endereço, só
  que outro. Na integração contínua a porta é a 5199;
- **`o-acompanhamento-por-etapa` espera 0,8 s depois de a guia de Tarefas
  abrir** e confere a tarefa. Com duas provas rodando juntas na mesma máquina,
  a lista ainda não tinha chegado ("e mostra as tarefas" reprovou); sozinha,
  passou inteira (119 de 119). Ao rodar vizinhas em paralelo, uma reprovação
  de tempo se confere rodando a prova de novo, sozinha, antes de procurar
  defeito.

## A revisão de 02/12 — os detalhes do WhatsApp Web, e dois defeitos

Pedido do Rodrigo: *"faça uma revisão em todas geral, para encontrar algum bug
a ser corrigido, e melhore o layout também, deixe um visual premium,
priorizando a responsividade e usabilidade do usuário. Mantendo a identidade,
o sistema parecido o máximo possível com o WhatsApp Web"*.

Uma varredura abriu a lista, a conversa, a ficha, o menu, as Configurações e
as quatro telas (Funil, Tarefas, Esperando resposta e Painel) em sete tamanhos
(de 1440 a 360), nos dois temas e com o Natal ligado. Ela mediu rolagem de
lado, o que sai da tela e os erros de JavaScript, e as fotos foram olhadas uma
a uma. Nada rolava de lado nem saía da tela.

| o quê | antes | agora |
|---|---|---|
| **a nota interna no celular** (defeito) | os botões de editar e apagar ficavam pendurados no canto da bolha, e com os 40 pontos de dedo desciam por cima do texto da nota | na fileira do nome (`data-acoes-da-nota`), com margem negativa: a bolha não cresce |
| **o funil vazio** (defeito) | a frase "Ninguém neste funil ainda" era puxada para dentro das colunas (margem de -40) e escrita por cima da borda delas | em cima das colunas |
| a busca do funil | 170 pontos fixos: no celular a frase saía cortada | estica de 150 a 260 |
| o rabinho da bolha | nenhum | na primeira bolha de uma sequência do mesmo lado (`data-rabinho-da-bolha`), como no WhatsApp Web; a figurinha sem fundo não ganha |
| o "⌄" de cada conversa da lista | sempre à vista, meio apagado | só ao passar o mouse, com o foco do teclado e com o menu aberto (`data-opcoes-da-conversa`); no toque, sempre à vista. A faixa dele continua guardada |
| o traço entre as conversas | de ponta a ponta | começa depois da foto, desenhado no fundo sobre a borda transparente: a linha tem a mesma altura |
| a conversa sob o mouse | o cinza do traço (`divider`) | o tom do WhatsApp Web (`listHover`: #f5f6f6 no claro, #202c33 no escuro) |

**Fica de fora, e é decisão:** o sorriso de reagir e o "⌄" de cada bolha
continuam sempre à vista no celular (não há mouse para acendê-los), e o rótulo
"Pelo celular" continua em cada bolha da sequência (as provas dos autores o
leem bolha a bolha).

## A revisão responsiva de 24/11 — o celular de 320 e as cores que faltavam

Pedido do Rodrigo: *"Reveja todas as telas, inclusive na versão mobile para
deixar 100% responsivas."*

**Uma varredura abriu o Zorvin em nove larguras** (320, 360, 390, 430, 768,
1024, 1280, 1366 e 1920), nos dois temas:

- **31 estados**: a lista, a conversa, a ficha, o ⋮ da conversa e o da linha,
  o histórico, o menu do topo, a "Nova conversa", a seta da fita, o seletor de
  responsáveis, a Mídia, as sete abas das Configurações, as oito de
  Departamentos e acessos e as cinco telas (Funil, Tarefas, Esperando
  resposta, Painel e Ligações);
- **12 janelas por cima**, de 320 a 430: a ficha, o Finalizar, o Lembrar, o
  Resumir, a ligação, as etiquetas, o histórico, quem participou, a lupa da
  conversa, os emojis, o agendar e o responsável.

Ela mediu o que a de 05/11 mediu (a tela rolando de lado, o que sai da tela, o
texto cortado sem reticências, o alvo de dedo, a letra dos campos no celular,
o que se sobrepõe na camada de cima, o contraste e os erros de JavaScript), e
olhou as fotos de cada estado.

**Não acharam nada** a lista, a conversa e o histórico (fora o rótulo abaixo),
a ficha, os menus da conversa e da linha, a "Nova conversa", o seletor de
responsáveis, as Configurações (fora a ponta abaixo), Departamentos e acessos
(fora a aba do Quazar), o Funil, as Tarefas, o Esperando resposta, as Ligações
e as doze janelas por cima. Nenhum alvo de dedo pequeno, nenhum campo com letra
menor que 16 no celular, nenhum erro de JavaScript.

| onde | o que acontecia | agora |
|---|---|---|
| a marca no topo da lista, num celular de 320 | a coluna tem 260 pontos, e os três botões de 40 deixam 110 para um nome que pede 138 a 19 pontos: a tela dizia **"Ropelimi Zor"** | a letra é o menor entre 19 e o que cabe na caixa (`TAMANHO_DA_MARCA`, com `container-type`): **14,9 a 320**, 17,6 a 340, e os 19 de sempre de 360 em diante |
| o menu da seta da fita, a 320 | 250 pontos a 12 da borda da coluna: passava da tela | a largura da fita menos as margens, até 250 (no computador, os 250 de sempre) |
| as abas da Mídia, no celular | na linha do título, alinhadas à direita: a 320 o começo de "Mídias" ficava do lado de lá da borda, sem como rolar até ele, e a 390 a sombra da ponta cobria o "Links" mesmo cabendo | numa linha própria, abaixo do título, dividindo a largura (cabem até em 320). No computador, na linha do título, como sempre |
| a ponta que esmaece, no fim de uma fita (`.fita-borda`) | ela ficava por cima dos últimos 14 a 26 pontos do último botão, também com a fita rolada até o fim, e também quando tudo cabia: o "Importar histórico" das Configurações no celular, e, no computador, o "Links" das abas da Mídia e o último atalho do Painel ficavam esmaecidos onde não havia mais nada depois | a margem negativa passou para a direita: rolada até o fim (ou cabendo tudo), a ponta fica depois do último botão; no começo, continua esmaecendo o que transborda |
| os atalhos do Painel, no celular | rolavam de lado, e o último atalho cortado seco na borda se lia como tela quebrada | esmaecem na ponta, como as abas das Configurações |
| o "Ligado" da aba do Quazar | verde da marca: **3,0:1** | o verde de texto do tema (`C.verdeTexto`) |
| "Pelo celular" e o rótulo do histórico importado, na bolha verde do tema escuro | o cinza de sempre: **3,3:1** | o cinza da hora de quem envia (`C.horaNaSaida`), 5,0:1 |
| o número das medalhas do pódio do Painel | letra branca: **2,4:1** no ouro, 3,0:1 na prata e 3,7:1 no bronze | letra escura (`TINTA_DA_MEDALHA`): 6,6 no ouro e 5,3 na prata; o bronze clareou um tom (#c4844a), porque com a letra escura o de antes dava 4,2:1, e agora dá 5,1:1 |

**A marca: o vão entre as duas palavras é em `em`** (`Marca.jsx`): com a letra
em conta de CSS, o `tamanho * 0.2` de antes daria um número inválido e
"RopelimiZorvin" grudado.

**A ponta é uma regra só** (o CSS de `.fita-borda`), usada nas abas das
Configurações no celular, nas da Mídia no computador e agora nos atalhos do
Painel. O conserto vale para as três.

### O que fica de fora, e por quê

- **o "Deus" branco por cima das fotos da Mídia** aparece na varredura com
  1,0:1: ela calcula o fundo pela cor dos ancestrais e não enxerga a foto nem o
  degradê escuro que fica por baixo do nome. Na foto da tela ele se lê;
- **a fileira de abas das Configurações continua rolando de lado no
  celular** (decisão de 05/11: é o jeito de caber sete abas em 360 pontos);
- ~~**a fita de filtros da lista usa duas linhas no celular** (a seta desce
  para a segunda), e é o desenho do celular desde 16/09;~~ **Mudou no dia
  seguinte, a pedido do Rodrigo**: uma linha só — ver logo abaixo, "A seta
  dos filtros na linha do "Recentes", no celular (25/11)";
- **as abas da Mídia no computador andaram 2 pontos para a esquerda**: a ponta
  agora ocupa o vão depois da última aba. Não se vê;
- **o "coberto" da varredura** são os menus e as janelas abertos, que cobrem
  de propósito.

Prova: `a-revisao-responsiva-de-24-11`, 119 conferências em cinco cenas: a
marca a 320, 360, 390 e 1366 (inteira, com o vão, com 19 pontos de 360 em
diante e de 14 a 19 a 320); o menu da seta a 320, 390 e 1366 (no computador
com os 252 de sempre, no celular com folga dos dois lados da fita); as abas da
Mídia a 320 (claro), 390 (escuro) e 1366; a ponta no começo e no fim das abas
das Configurações e dos atalhos do Painel; e o contraste do "Ligado", do
"Pelo celular" e das três medalhas, nos dois temas.

**13 sabotagens, 12 pegas e uma que vaza com razão**, rodadas em cópias e
lidas uma a uma (e a cópia de controle passou inteira):

- o painel de antes inteiro (15 reprovações — é o pedido reproduzido: a marca
  cortada a 320, o menu passando da tela, "Mídias" fora da fita e o "Links"
  debaixo da ponta);
- **a marca:** os 19 pontos fixos; a caixa sem se medir (`container-type`); o
  vão em pontos, como antes (com a letra em conta de CSS, as duas palavras
  grudam, em todas as larguras);
- **o menu da seta** com os 250 fixos;
- **a Mídia:** as abas na linha do título no celular (7: os nomes cortados);
- **a ponta:** a margem de antes, à esquerda (4: o "Importar histórico", o
  último atalho do Painel no celular e no computador, e o "Links" da Mídia no
  computador); os atalhos do Painel sem a ponta;
- **as letras:** o "Ligado" com o verde de antes (3,0:1); o "Pelo celular" com
  o cinza de sempre (3,3:1 no escuro); a medalha com a letra branca; o bronze
  de antes (4,2:1);
- **e a que vaza:** a ponta de volta nas abas da Mídia no celular. Lá as abas
  dividem a largura e sempre cabem, e com a margem à direita a ponta fica
  depois da última aba, sem cobrir nada. A guarda fica: sem a classe `fita`,
  no celular, a ponta não teria o que esmaecer.

**O vigia `provas-que-reprovam` pegou três conferências da primeira escrita**:
o tamanho do menu só no computador (um `if` sem `else`: no celular a prova não
conferia nada ali), e o laço e o `.every` das abas da Mídia sem conferir antes
que as três abas foram medidas. Hoje o menu tem conferência nas duas larguras,
e as abas, a conta delas antes do laço. As conferências só cresceram: a rodada
já começada continuou valendo para as pegas, e a cópia de controle foi rodada
de novo com a prova final (119 de 119).

## A seta dos filtros na linha do "Recentes", no celular (25/11)

Pedido do Rodrigo, com a foto do iPhone (a seta circulada, sozinha numa
segunda linha embaixo do "Tudo"): *"Falei para você melhorar a
responsividade na versão mobile, mas peguei esse print do que pode ser
melhorado, que é essa seta que precisa ficar na mesma linha ali ao lado do
"Recentes". Faça isso, mantendo tudo em uma única linha."*

**Medido na bancada, antes:** Tudo 54, "Não lidas 10" 97, Recentes 73, a seta
40 e três vãos de 5 = 279 pontos. A fita tem a largura da coluna menos 24 de
recheio: 290 a 375 (cabia), 275 a 360 (quebrava). No iPhone a letra do
sistema é mais larga que a das provas, e com "Não lidas 103" quebrava a 393
também (a foto). A revisão de 24/11 tinha deixado as duas linhas como
desenho, e foi essa a decisão revista.

| no celular | antes | agora |
|---|---|---|
| a fita | `wrap` (a seta descia) | `nowrap`: uma linha só |
| o recheio de "Tudo" e "Não lidas" | 11 | 8 |
| o recheio da ordem | 9 | 7 |
| o vão entre as pílulas | 5 | 4 |
| o vão entre "Não lidas" e o número | o espaço | 3 |
| quem cede quando não cabe | — (quebrava) | a PALAVRA "Não lidas", com reticências |
| o rastro de quem participou | na fita | numa linha própria, logo abaixo (`data-rastro-no-celular`) |
| o menu da ordem | saía 90 pontos para a direita, e a tela rolava de lado | `encaixarNaJanela`, que passou a medir a tela de verdade |

**Medido depois, com "Não lidas 103":** 345 pontos de borda direita da seta
a 360, para 347 da fita; com "Esperando", a palavra mais larga da ordem, 347
— cabe cravado, sem cortar nada. De 375 a 430 sobra de 8 a 72.

- **Quem cede é a palavra, e nunca o número, o "Tudo", a ordem ou a seta.**
  O número é o que a pílula diz de útil; a ordem é o contrato da palavra (ver
  "O controle da ordem tem DOIS endereços"); a seta é a única porta das
  etiquetas. Quando cede, o `title` diz "Não lidas: 103". Acontece com
  quatro dígitos a 360 e num celular de 320 ("N… 103"), e com uma etiqueta
  escolhida, que encolhe junto, cada uma pelo seu tamanho ("N… 103" e
  "Agua…" a 360);
- **a seta sozinha não encolhe**: com `nowrap`, o invólucro dela encolhia
  abaixo dos 40 do botão (o `minWidth: 0` de quando ela vira pílula com
  nome), e a seta passava da borda da coluna, a 320 até fora da tela. A
  primeira medição achou;
- **a pílula continua se lendo "Não lidas 103"**: a palavra e o número viraram
  dois pedaços (só a palavra encolhe), e o espaço da frente do número some na
  tela e fica no texto. Quatro provas leem a pílula pelo texto;
- **o rastro de quem participou ganha uma linha própria no celular**: como
  quinta coisa de uma linha de 275 pontos, ele virava um desenho e um X, e as
  pílulas, um número e uma letra. A definição é uma só (`rastroDeQuem`), pela
  régua de `controleDaOrdem`;
- **o menu da ordem cabia mal desde sempre no celular**: ancorado à esquerda
  da pílula (`left: 0`), ele ia até 464 numa tela de 390, e a página rolava de
  lado. A revisão de 24/11 abriu o menu da seta, e não o da ordem;
- **e o `encaixarNaJanela` não empurrava nada no celular, desde 28/10.** Ele
  media a tela por `innerWidth`, e no celular, quando algo transborda, o
  navegador alarga a janela visível até caber: `innerWidth` passa a dizer 465
  numa tela de 390, e o menu que passava da borda "cabia". Hoje ele mede pela
  largura do documento (`clientWidth`), que continua sendo a tela;
- **e empurrado, o menu deixava a página rolando de lado.** O empurrão era
  pela propriedade `translate`, e o Chromium calcula a largura da página
  quando o menu nasce, ainda fora da tela, e não a refaz quando só o
  `translate` muda: o menu aparecia dentro, e a página continuava com 472
  pontos numa tela de 390. Hoje ele anda pela margem da esquerda, que é posição
  de verdade, e a conta é refeita. O menu que pende da direita (`right`) não
  anda pela margem da esquerda, e para ele fica o `translate` de antes: ele só
  transborda pela esquerda, e o que passa da borda esquerda não faz a página
  rolar. As duas mudanças valem para os dez menus que usam o `encaixarNaJanela`
  (os selos da linha do número, o emoji, os filtros da tela Esperando resposta
  e a ordem);
- **no computador, a pílula é o texto de sempre**: os dois pedaços (a palavra e
  o número num `flex`) são só do celular. No computador nada encolhe, e quem lê
  o texto visível (`innerText`) continua lendo "Não lidas 500" numa linha; com
  os dois pedaços, lia em duas, e a `os-filtros-nao-afirmam-ausencia` pegou;
- **no computador, nada muda**: a fita quebra como sempre, e a ordem mora na
  linha da marca.

**Fica de fora, e é decisão:** a letra das pílulas não encolheu (12,5): o que
faltava cabia no recheio. E a 320 a palavra vira "N…", o preço de não cortar o
número nem a ordem num celular de 2016.

Prova: `a-seta-na-linha-do-recentes`, 112 conferências em sete cenas: de
360 a 430 com "Não lidas 103" (uma linha, a seta logo depois da ordem, tudo
dentro, pintado e inteiro, a seta com 40 pontos, o texto da pílula); 360 com
"Esperando"; quatro dígitos e 320 (a palavra cede, o número, o "Tudo", a
ordem e a seta não, e o `title`); a seta abre o menu; a etiqueta escolhida e
o rastro de quem participou (numa linha própria, com o nome à vista); o menu
da ordem na tela, e a página sem rolar de lado, a 390, 360 e 320; e o
computador (a fita quebra, o recheio de sempre, a pílula com o texto de
sempre).

**15 sabotagens e 15 pegas**, rodadas uma a uma (e a cópia de controle passou
inteira):

- o painel de antes inteiro (25 reprovações — é o pedido reproduzido: duas
  linhas a 360);
- **a linha:** o `wrap` de volta no celular; o recheio e o vão de antes; a
  seta sozinha encolhendo (ela sai da fita); o `nowrap` também no computador;
- **quem cede:** a palavra sem encolher (a seta sai da fita); o número
  encolhendo junto; o "Tudo" encolhendo; sem o espaço do número (a pílula se
  lê "Não lidas103"); sem o `title`;
- **o rastro** na fita do celular;
- **o menu da ordem:** sem o `encaixarNaJanela`; o encaixe medindo por
  `innerWidth` (o de antes); o encaixe pelo `translate` (o de antes: o menu
  dentro e a página rolando de lado);
- **e os dois pedaços também no computador**, pegos também pela
  `os-filtros-nao-afirmam-ausencia`.

**A primeira rodada teve duas que vazaram, e as duas eram pontos cegos da
prova:**

- **o menu da ordem sem o encaixe passava**, porque a prova media a tela por
  `innerWidth`, e o celular emulado (`isMobile`) alarga a janela visível até
  caber o que transbordou: 465 numa tela de 390. Medida pelo `clientWidth` do
  documento, a prova reprovou também COM o encaixe: o `encaixarNaJanela`
  media pelo mesmo `innerWidth`, e o `translate` deixava a página rolando. Os
  dois consertos acima vieram daí;
- **o "Tudo" encolhendo passava**, porque o `scrollWidth` não vê o texto
  comendo o recheio da pílula: ele encolhia 10 pontos, o texto colava na
  borda, e as duas contas continuavam iguais. Hoje "cortado" é também o texto
  que sai de dentro do recheio.

**No celular emulado, a tela se mede por `document.documentElement.clientWidth`,
e não por `innerWidth`.** ~~Onze provas medem com `innerWidth` e `isMobile`, e
podem estar cegas do mesmo jeito: fica em aberto.~~ **Trocadas no dia seguinte**
— ver "A varredura do celular, medindo pela largura certa (25/11)", logo abaixo.

## A varredura do celular, medindo pela largura certa (25/11)

Pedido do Rodrigo, logo depois da seta dos filtros (a v3.53): *"E quero que
faça uma varredura no celular medindo do jeito certo"*.

**O jeito errado era o de onze provas.** No celular emulado (`isMobile`), e no
de verdade, quando algo transborda, o navegador ALARGA a janela visível até
caber, e `innerWidth` passa a dizer o tamanho do que transbordou: 465 numa
tela de 390. A prova que compara com `innerWidth` aprova a tela que rola de
lado. Foi assim que o menu da ordem passou por elas indo até 464 pontos (ver
"A seta dos filtros na linha do "Recentes"", logo acima). **A tela se mede por
`document.documentElement.clientWidth`**, e a rolagem de lado por
`scrollWidth > clientWidth` e `innerWidth > clientWidth`.

### Onde ela olhou

Um script de uma vez só, na bancada, com o celular emulado como celular:

| | |
|---|---|
| as larguras | 320×568 (o iPhone SE antigo), 360×780 (o Android pequeno, a régua da casa), 393×852, 430×932, 744×1133 e 768×1024 (o iPad em pé) |
| cada lugar, nas seis | a lista e os menus dela (a ordem, a seta, o seletor de responsáveis, a nova conversa, o ⋮ do topo), a conversa e os dela (o ⋮, o painel do +, as figurinhas), as sete abas das Configurações, as oito de Departamentos e acessos e as cinco telas (Funil, Tarefas, Esperando resposta, Painel e Ligações) |
| cada botão de cada lugar, a 360, 393 e 320 | os quinze itens do ⋮ da conversa, cada opção do painel do +, cada item do ⋮ do topo e cada botão das cinco telas, um por vez, com a medida depois do clique |
| o que mediu | a página rolando de lado; o que sai da tela (o que se VÊ de cada elemento, cortado por quem o recorta de lado: o item de uma fita que rola fica dentro da fita); o texto que sai de dentro do botão; o alvo de dedo; a letra dos campos; o que fica por baixo de outra coisa na camada de cima; os menus que passam do pé da tela; e os erros de JavaScript |

**Achou dois defeitos, e as onze provas cegas.** O resto estava limpo nas seis
larguras. O que aparece "por baixo" são menus abertos, que cobrem de
propósito. A 744 e a 768 o leiaute é o do computador, e lá o painel do + não
existe.

| onde | o que acontecia | agora |
|---|---|---|
| o menu ⋮ da conversa, num celular de 320×568 | ia até depois do pé da tela: "Quem participou" e o que vem depois ficavam fora de alcance, e a tela da conversa não rola | `encaixarNaJanela` dá a ele a altura que sobra, e ele rola por dentro; o ⋮ da conversa passou a usar o encaixe (`ref`) |
| Departamentos e acessos: o "Criar" do novo assunto e do novo departamento, e o "Apagar" de cada departamento | o campo com `flex: 1` não encolhia abaixo do tamanho dele, e o botão era espremido por baixo da palavra: o "Criar" ficava com 40 pontos, e a palavra saía dele | nos estilos da janela (`cx`), o campo cede (`minWidth: 0`) e os botões não encolhem (`flexShrink: 0`, `whiteSpace: nowrap`). Vale para toda aba de Departamentos e acessos |

### O menu que passa do pé da tela rola por dentro

`encaixarNaJanela` (os menus dos selos da linha do número, o emoji, a ordem,
os filtros da tela Esperando resposta e agora o ⋮ da conversa) já empurrava
para dentro o que passava da borda de lado. Agora, também o que passa do pé:

- **só quando passa do pé**, com o topo dentro da tela, e **só com 160 pontos
  ou mais de sobra** (`ALTURA_MINIMA`). Menor que isso, um menu de dois itens
  à vista seria pior do que o de antes;
- **a altura e a rolagem escritas pelo React são guardadas** (`dataset`) e
  devolvidas a cada medida: a conta parte sempre do menu como ele é, e um
  menu que já tinha teto próprio (`maxHeight`) volta a ele;
- **a altura é a do documento** (`clientHeight`), pela mesma razão da largura;
- **o menu que abre para cima não muda**: o topo dele não está dentro da tela.

### As onze provas, trocadas

`window.innerWidth` virou `document.documentElement.clientWidth` em
`a-blindagem-na-ficha`, `a-busca-procura-em-todos-os-telefones`,
`a-ficha-procura-o-cliente`, `a-midia-de-um-cliente`, `celular`,
`o-campo-de-escrever-do-celular`, `o-link-da-os-na-ficha`,
`o-quazar-a-noite-em-ensaio`, `o-zorvin-se-atualiza-sozinho`,
`os-filtros-da-tela-esperando` e `os-menus-cabem-na-janela`. Medidas pela
régua certa, as onze passaram com os dois consertos acima. A da `celular`
(`naoRolaDeLado`) é a que importa mais: era a prova geral do celular, e
estava cega.

**A conta dos cortes também não estava em nenhuma prova**: o botão espremido
por baixo da palavra não faz a página rolar de lado nem sai da tela. É o texto
que sai de dentro do recheio, a régua da seta dos filtros, e quem pega é a
prova nova.

### A prova que fica

`a-varredura-do-celular`: a parte da varredura que fica, nos estados de todo
dia, a 360×780 e, nos que importam no aparelho pequeno, também a 320×568
(39 casos, de 30 estados). Em cada um: abre (e o que tem de aparecer aparece), a página não
rola de lado, nada sai da tela, nenhum texto sai do botão e o menu aberto cabe
na altura; e nenhum erro de JavaScript. A varredura de cada botão em seis
larguras leva mais de meia hora, e não fica como prova.

E `os-menus-cabem-na-janela` ganhou o ⋮ da conversa a 320×568 (cabe na
altura, rola por dentro, e o último botão é alcançado e pintado depois de
rolar) e a 393×852 (cabe sem rolar).

**13 sabotagens: 9 pegas e 4 que vazam com razão**, rodadas uma a uma (e a
cópia de controle passou nas duas provas):

- o painel de antes inteiro (6 reprovações — é o pedido reproduzido);
- **o encaixe:** sem a altura (4); o ⋮ da conversa sem o encaixe (4); a
  altura sempre, mesmo cabendo (1: o menu que cabia ganha teto e rola); a
  altura mínima alta demais (4); a altura pela janela, e não pelo documento
  (4);
- **Departamentos e acessos:** as três guardas tiradas juntas (2), o campo sem
  ceder com o botão encolhendo (2) e com o botão fraco encolhendo (2);
- **e as que vazam:**
  - **cada guarda de Departamentos sozinha** (o botão encolhendo, o botão
    fraco encolhendo, o campo sem ceder). Uma cobre a outra: o campo que cede
    deixa o botão inteiro, e o botão que não encolhe empurra o campo. As
    duas ficam, e tiradas aos pares (logo acima) são pegas;
  - **sem devolver a altura do React.** Ela só faz diferença numa segunda
    medida do mesmo menu, e todo menu que usa o encaixe passa a função como
    `ref` estável, medida uma vez. A guarda fica, para o menu que um dia for
    medido de novo.

**Fica de fora, e é decisão:**

- **a varredura completa não roda de novo sozinha**: ela fica no histórico
  desta entrega, e a prova guarda os estados de todo dia;
- **o tablet em pé (744 e 768) não entra na prova**: lá o leiaute é o do
  computador, que as provas de largura já medem;
- **o encaixe vertical dos outros menus não tem cena própria**: o ⋮ da
  conversa é o único que passava do pé numa tela de 320×568, e é ele que a
  prova mede.

## O campo de escrever do celular, como o do WhatsApp (24/11)

Pedido do Rodrigo, com duas fotos do aplicativo do WhatsApp: *"Na versão
mobile preciso que dentro da conversa, no campo de digitar mensagem, seja o
mais parecido possível com o do aplicativo WhatsApp."* E, logo depois: *"Ele
fica com um ícone de "+" e ao clicar nele aparecem opções para selecionar, e
no lugar do teclado aparecem as mídias, e o ícone muda para um ícone de
teclado, que aí clicar volta para o teclado e volta a ficar um "+""*.

**Só no celular, e só na caixa de baixo** (`comoNoWhatsApp` = `estreito &&
!modoNota`). O computador continua com a barra do WhatsApp Web, e a nota
interna, que sobe para o alto da conversa, continua com a pílula âmbar de
sempre: ali o que se escreve não vai ao cliente, e a roupa diferente é o que
diz isso.

| | antes | agora, no celular |
|---|---|---|
| à esquerda | a carinha, o clipe e a nota, dentro da pílula | o **"+"**, fora da pílula (`data-mais`) |
| a pílula | tudo dentro | só o texto e, à direita, a **figurinha** (`data-pilula-de-escrever="celular"`) |
| à direita, com a caixa vazia | o microfone, dentro da pílula | a **câmera** e o **microfone**, fora da pílula (`data-camera-celular`) |
| à direita, com texto | a seta verde, dentro da pílula | o **botão verde e redondo** de enviar (`data-enviar-celular`) |
| o fundo da barra | transparente | o do alto da conversa (`C.headerBar`), como no aplicativo |

### O "+" que vira teclado

- **Tocado, o "+" abre o painel no lugar do teclado** (`data-painel-do-mais`):
  o campo perde o foco (o teclado do aparelho desce), e o painel aparece
  embaixo da barra, de ponta a ponta, até o pé da tela. **O "+" vira um
  teclado** (`data-mais="aberto"`, "Voltar ao teclado");
- **tocado o teclado, o painel fecha e o foco volta ao campo** (o teclado do
  aparelho sobe), e o teclado volta a ser o "+";
- **o painel também fecha** com o toque no texto (pelo `onFocus` do campo), o
  toque na conversa, o Esc (um degrau só: a conversa não fecha junto), a troca
  de conversa, e o toque em qualquer opção;
- **a barra de escrever não conta como "fora"**. Fechado no `mousedown`, o
  painel sumia debaixo do dedo, a barra descia, e o `click` caía noutro lugar:
  a figurinha, a câmera e o enviar não atendiam com o painel aberto. A prova
  achou. Os botões da barra fecham o painel eles mesmos, no clique.

**As opções do painel** (`opcoesDoMais`), quatro por linha:

| a opção | o que faz | quando fica apagada |
|---|---|---|
| Fotos | o seletor de fotos e vídeos, vários de uma vez | — |
| Câmera | a câmera do aparelho (`capture="environment"`) | — |
| Documento | o seletor de documentos, sem a galeria | — |
| Nota interna | sobe a nota para o alto da conversa | — |
| Respostas rápidas | põe o "/" na caixa e abre o menu de sempre, com o foco no campo | com texto na caixa; e não aparece sem rápidas cadastradas |
| Agendar | a janela da hora, para o texto que está na caixa | sem texto |
| Sugerir resposta | o Quazar sugere | com texto na caixa; e não aparece sem o Quazar |

**A opção apagada continua à vista**, e o toque nela diz por quê ("Escreva a
mensagem primeiro; depois toque no + e em Agendar."), em vez de sumir: quem
procura o Agendar no lugar de sempre e não o acha conclui que ele não existe.

**O que mudou de lugar:** a nota interna, o clipe e o relógio de agendar
moravam na pílula, e passaram para o painel do "+", que é o lugar do
WhatsApp para "o resto". O "Sugerir resposta" do menu ⋮ do celular continua.

### O resto

- **Um campo de arquivo só** (`fileRef`), com o `accept` e o `capture`
  trocados na hora (`escolherArquivos`, com `ACEITA_NO_ANEXO`): as provas e a
  prévia dos anexos conhecem um campo só, e a câmera não pode ficar presa nas
  Fotos de depois;
- **a figurinha abre nas figurinhas** no celular: o emoji está no próprio
  teclado do aparelho, e o desenho promete figurinha. No computador, a carinha
  continua abrindo nos emojis;
- **a frase do campo**: "Digite uma mensagem" a partir de 390, e "Mensagem"
  abaixo disso (`caixaApertada`, que era 370). Com o "+", a câmera e o
  microfone fora da pílula, a 375 sobram uns 160 pontos para os 169 da frase;
- **o vão da barra do celular passou de 6 para 4**: a 390 faltava 1 ponto
  para a frase;
- **o recado (`data-aviso`) deixou de pegar o toque** (`pointerEvents: none`):
  é só texto, e no celular ele cai em cima da segunda fileira do painel. Os
  quatro segundos dele engoliam o toque em Agendar logo depois do recado de
  "escreva antes". **E a integração contínua achou uma prova vizinha que media
  por aí:** a cena 8 de `a-auditoria-de-27-10` confere que a faixa fica
  PINTADA por cima das Mídias com o `elementFromPoint`, e ele pula o que não
  pega toque: a faixa de cima saía "atrás". Hoje a cena liga o toque da faixa
  só durante a medida, e a sabotagem que a põe atrás das Mídias (`zIndex: 1`)
  continua pega. **Ao tirar o toque de um elemento, procure as provas que o
  medem com `elementFromPoint`;**
- **corrigindo uma mensagem, o "+" sai e o botão verde fica**: corrigir é
  mandar o texto de novo, e não anexa nada.

**Fica de fora, e é decisão:**

- **o microfone tocado com o painel aberto não tem cena**: gravar pede o
  microfone de verdade, e a prova não tem. Ele passa pelo mesmo caminho da
  câmera, que tem.

**As provas que abriam a nota pelo botão da barra passaram a abrir pelo
"+"**, no celular: `nota` (`entrarNoModoNota`), `as-notas-com-anexo`
(`ligarNota`) e `nota-no-alto`, que foi INVERTIDA, e não apagada (*"a barra
não tem mais o botão da nota"*, e o botão continua à mão no painel do "+").
`a-mensagem-agendada` (cena 7, a 360) agenda pelo "+".

Prova: `o-campo-de-escrever-do-celular`, 130 conferências em onze cenas: a barra
vazia (a ordem, fora e dentro da pílula, pintada, os alvos de 40 e o campo de
16); o texto e o botão verde, que envia (também com o painel aberto); o "+" e o
teclado (o painel embaixo da barra, de ponta a ponta, as opções pintadas, e os
cinco jeitos de fechar); o seletor de cada opção (e a câmera da barra com o
painel aberto); a nota interna; o Agendar, as rápidas e o Quazar, apagados e
acesos; sem rápidas; a figurinha; o tema claro, 320 e 375; o computador; e a
correção de uma mensagem.

**36 sabotagens e 36 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma (e a cópia de controle passou inteira):

- o painel de antes inteiro (79 reprovações — é o pedido reproduzido);
- **o "+":** dentro da pílula; sem virar teclado; sem tirar o foco do campo;
  o teclado sem devolver o foco; na edição de uma mensagem;
- **o que fecha o painel:** sem o degrau do Esc; sem o toque fora; a barra
  contando como fora (5: o painel some debaixo do dedo); o campo sem fechar ao
  ganhar o foco; o enviar sem fechar; a troca de conversa sem fechar;
- **a barra:** o recado pegando o toque; a frase de sempre a partir de 370; o
  vão de 6; a figurinha à esquerda, como no computador; a figurinha abrindo
  nos emojis; a câmera e o microfone dentro da pílula, como antes (13); o
  enviar quadrado, e sem o verde; o painel acima da barra; a barra sem fundo;
  a barra do celular também no computador (6);
- **as opções:** Fotos pedindo tudo; a Câmera sem o `capture`; o `capture`
  que fica depois da câmera; o Documento com a galeria; a nota interna, o
  clipe e o relógio de volta na barra (o relógio, pega pela
  `a-mensagem-agendada`); Agendar sem texto calado, e aceso sem texto; as
  rápidas por cima do texto, sem o foco, e sem a guarda de existir; o Quazar
  pedindo com texto.

**A primeira rodada achou dois furos, e os dois eram da prova:**

- **a troca de conversa sem fechar passava**: a cena trocava de conversa com
  um toque na lista, e esse toque já fecha o painel (é um toque fora dele).
  Hoje a conversa seguinte é aberta sem toque (`element.click()`);
- **o "+" na edição passava**: nenhuma cena editava uma mensagem no celular.
  Entrou a cena 11, com uma mensagem nossa dentro do prazo de editar.

Consertada a prova, rodaram de novo a cópia de controle e as cinco sabotagens
que tocam nas duas cenas (o toque fora, a barra contando como fora, o campo
que fecha ao ganhar o foco, a troca de conversa e a edição): as cinco pegas.

**A primeira escrita da prova achou três defeitos do painel, e não dela:** a
figurinha que não atendia com o painel aberto (a barra contando como "fora"),
o toque em Agendar engolido pelo recado de antes, e a frase "Digite uma
mensagem" passando 1 ponto do campo a 390 (pega pela `a-revisao-do-leiaute`).
E um da prova: o Playwright não clica num botão com `aria-disabled`, e o dedo
clica. A prova toca nas opções apagadas com `force`.

## O tempo real que entupia — e a mensagem que parecia não ter saído (20/10)

Relato do Rodrigo: *"Quando é enviada uma mensagem demora para aparecer,
muitas vezes parece que falhou o envio."* Ele ligou o conector do Supabase, e
a medição foi feita de lá, **só lendo**: `pg_stat_user_tables`, os registros
do tempo real (`realtime_logs`) e os do portão da API (`edge_logs`), estes
agrupados por quem pediu.

**A ponte não era a demora.** O texto saía em 2 a 4 segundos — 90% em até
3,3 s, de `criado_em` a `enviado_em` na fila. O que demorava era a TELA saber.

| o que o Supabase mostrou em 20/10 | |
|---|---|
| pedidos na hora mais cheia | **614 mil** (170 por segundo), para ~17 abas abertas e 67 mensagens enviadas |
| três abas, de três pessoas | **~100 mil pedidos por hora cada uma**; uma aba normal faz de 2 a 15 mil |
| leituras de etiquetas | 190 mil numa hora |
| contas dos selos de não lidas | 45 mil numa hora |
| gravações na conversa aberta | uma pessoa, 5.619 numa hora (1,5 por segundo) |
| o tempo real | 19 avisos no dia de *"Too many postgres changes messages per second"* |

O limite do plano gratuito é **100 avisos por segundo**, e cada gravação numa
conversa vira um aviso **para cada aba aberta** do escritório. Passando do
limite, a documentação diz que o Supabase derruba as conexões (`tenant_events`)
— e a confirmação do envio é justamente um desses avisos.

### Três defeitos, os três daqui

**1. O relógio órfão — a causa do entupimento.** Sair de um canal faz a
biblioteca chamar de volta com `CLOSED` (`RealtimeChannel.subscribe` registra
isso em `_onClose`), e esse `CLOSED` chega DEPOIS da limpeza do efeito.
`aoMudarDeEstado` não perguntava se o efeito ainda vivia: armava a carência
num efeito morto, e dez segundos depois ela abria uma pesca de 20 em 20
segundos que ninguém tinha mais como fechar. E o efeito do canal era refeito
a cada troca de **aba** (Novos, Em Atendimento, Finalizados), de **telefone**
e de **ordem**, porque `carregarConversas` estava nas dependências e muda com
as três. **Cada troca deixava um relógio para sempre.** Desde as abas (19/10)
quem atende troca de aba o dia todo — à tarde eram dezenas por aba, e a aba
relia a lista, as etiquetas, os selos e a conversa aberta de três a cinco
vezes por segundo. Cada releitura gravava o "estou atendendo", e cada
gravação virava aviso para as outras dezesseis abas.

Hoje:

- **o canal é assinado uma vez por abertura do painel** — a lista entra pelo
  espelho (`carregarConversasRef`), e trocar de aba, telefone ou ordem não
  mexe nele. Sem o vão de rede entre um canal e outro, junto;
- **cada canal fala só por si**: o retorno de chamada leva o canal que o
  criou, e o que já não é o canal de agora não arma nada — nem o da limpeza
  (`vivo`), nem o velho que o vigia acabou de tirar (`canal` fica vazio
  durante a saída).

**2. As etiquetas e os selos a cada aviso.** As etiquetas da lista inteira
eram relidas a cada mudança do array `conversas` — a prévia, o "digitando…",
o "estou atendendo" de cada colega, a lista reordenada. Agora a conta é pelos
**ids** da lista (`idsDaLista`): só muda quando entram ou saem conversas.
Etiqueta muda pelo aviso dela, que já relia. E os selos da barra eram
contados a cada aviso de conversa; eles contam, por telefone, as conversas
com não lida e não arquivadas (`nao_lidas_por_telefone`), então só três
passagens os mexem — ter ou não não lida, ser ou não arquivada, o telefone.
É o que o tratador confere (`selosVistosRef`, pela régua de
`arquivadasVistasRef`). A conversa que esta tela nunca viu conta: conta a
mais é o erro barato. E a mensagem nova só conta selos se for do cliente.

**Os gestos daqui que mudam a lista antes do aviso chegar pedem a conta eles
mesmos** — `marcarLida` já pedia, e `gravarMarcaDaConversa` passou a pedir
quando mexe em não lida ou arquivada. Para eles o aviso não vê diferença.

**3. A releitura apagava a bolha — o "parece que falhou".** Reler a conversa
troca a lista inteira pelo banco, e a mensagem que acabou de entrar na fila
ainda não está em `mensagens`: a ponte só a grava depois que o WhatsApp
aceita. **A bolha sumia da tela** e voltava segundos depois, já como mensagem
de verdade. Nas abas presas no relógio órfão isso acontecia em toda mensagem.

Hoje a provisória ainda sem a linha de verdade **fica** na releitura
(`provisoriasQueFicam`). A regra de casar é uma escrita só
(`confirmaAProvisoria`), a mesma do aviso de INSERT. **E a linha que já
estava na tela não confirma nada**: o "ok" de ontem não é o eco do "ok" de
agora. Uma prova pega isso. A que falhou com a linha da fila conhecida volta
pela fila (a bolha `fila-…`); a que falhou sem chegar à fila fica, com o
texto e o reenviar — antes ela sumia na primeira releitura.

### A conferência do envio

Quem tira o relógio da bolha é o tempo real: a fila dizendo "enviada", ou a
mensagem gravada chegando. Quando o aviso se perde, a bolha ficava "enviando"
até alguém sair e entrar na conversa. Agora, **12 segundos** depois de a
mensagem entrar na fila, se a bolha ainda está saindo, a conversa aberta é
relida — e de novo aos **40** (`CONFERENCIA_DO_ENVIO_MS`). Os números saem da
medição: 90% dos textos saem em 3,3 s, e o anexo espera na fila atrás de
outro anexo (p90 de 13,7 s). **Uma conferência de cada vez** (dez mensagens
seguidas são uma releitura), **e nada é relido quando o aviso chegou.**

O estado do envio passou a ir escrito na bolha (`data-estado-do-envio`:
`enviando`, `saiu`, `gravada`, `erro`), para a prova ler o que o relógio e os
tiques desenham.

### A bancada mentia por omissão — duas vezes, as duas sobre sair do canal

- **`removeChannel` não chamava de volta com `CLOSED`**, e por isso nenhuma
  prova via o relógio órfão. Hoje chama (`avisarQueFechou`), depois de a
  saída terminar, como a biblioteca.
- **E o canal que já tinha saído ainda respondia à entrada.** A biblioteca
  destrói o pedido de entrada ao sair (`joinPush.destroy()`); aqui o
  `SUBSCRIBED` atrasado de um canal removido chegava assim mesmo, e apagava
  por acaso a carência que o `CLOSED` tinha acabado de armar. **A sabotagem
  que tira a guarda do canal PASSOU na primeira rodada por causa disso** —
  escondida pela própria bancada. Hoje o canal removido não responde mais
  (`__saiu`), e a mesma sabotagem é pega por nove conferências.

A guarda é medida na abertura do painel: em desenvolvimento o React monta,
desmonta e monta de novo, de propósito, e é a mesma saída de canal de quem
sai e entra no Zorvin sem recarregar a página.

E o diário marca a conta dos selos pela função (`marca.funcao`): ela pesa em
`conversas`, junto da lista, e sem isso a prova não separava uma da outra.

### O que NÃO foi feito, e por quê

- **A ponte e os gatilhos gravam a conversa sem mudar nada**, e cada gravação
  é aviso para todas as abas: o `upsert` da conversa no webhook (o mesmo valor
  por cima), e o gatilho da espera quando a espera já estava marcada. São
  dois dos quatro avisos de cada mensagem de cliente. Ficou para uma rodada
  da ponte, depois de medir o que este conserto já tirou: mexer no caminho de
  entrada de mensagem por uma economia que talvez nem faça falta não vale o
  risco.
- **O plano do Supabase.** O Pro tem 500 avisos por segundo. É decisão de
  custo do Rodrigo, e só faz sentido se, com este conserto, o limite ainda
  estourar.
- **A bolha de quem troca de conversa** antes de a ponte gravar continua
  sumindo ao voltar — trocar de conversa esvazia a lista de propósito. Na
  volta, a mensagem quase sempre já foi gravada.

### Como medir de novo (só leitura, pelo conector do Supabase)

- `pg_stat_user_tables` duas vezes, com um minuto entre elas: quanto
  `conversas` é gravada por minuto. Em 20/10, sem nenhuma mensagem chegando,
  eram 169 gravações em dois minutos — quase tudo "estou atendendo".
- `realtime_logs` com `MessagePerSecondRateLimitReached`: quantas vezes o
  limite estourou.
- `edge_logs` agrupados por `request.sb.jwt.authorization.payload.subject`,
  por hora: uma aba presa num relógio aparece como dezenas de milhares de
  pedidos de uma pessoa só.

Prova: `o-envio-nao-parece-que-falhou`, 35 conferências, **12 sabotagens e
12 pegas**, todas limpas, rodadas em cópias e lidas uma a uma:

- o painel de antes inteiro (18 reprovações — é o relato reproduzido: com a
  bancada fiel, a bolha recém-enviada some da tela em menos de meio segundo,
  e em menos de três segundos de tela parada há 218 leituras da tabela de
  conversas);
- sem a guarda do canal que saiu;
- o canal refeito a cada troca (nove canais em vez de dois);
- as etiquetas pela lista;
- os selos a cada aviso, os selos nunca pelo aviso, e os selos por toda
  mensagem;
- a releitura apagando a bolha;
- o "ok" de antes confirmando o de agora;
- sem a conferência, a conferência sem perguntar se ainda há bolha saindo, e
  uma conferência por mensagem.

## A sessão que acaba volta para a tela de entrada (22/10)

Um dos três pedidos do Rodrigo em 22/10: *quando o acesso de alguém expirar,
o painel tem de ir sozinho para a tela de entrada, em vez de ficar parado sem
carregar nada.*

**Medido nos registros do Supabase, só lendo:** em 22/10 um navegador do
escritório passou das 09:57 às 16:35 pedindo coisas ao banco SEM sessão. Foram
152 pedidos, todos recusados (401), com o papel `anon`. A tela continuava sendo
o painel, e nada carregava: nem a lista, nem as etiquetas, nem a conversa
aberta.

**A biblioteca do Supabase devolve "sem sessão" sem avisar** em alguns
caminhos, e o `App` só trocava de tela quando ela avisava (`SIGNED_OUT`):

- **a sessão assinada pela ponte** (o caminho de 19/08, com o Auth fora do ar)
  dura 12 horas e não tem com o que renovar, de propósito. A biblioteca a dá
  por vencida 90 segundos antes do fim, e aí ela ESTOURA ao tentar renovar
  (`AuthSessionMissingError`), sem emitir saída nenhuma;
- **a renovação que tropeça na rede** com o bilhete já vencido: a biblioteca
  guarda a sessão para tentar de novo e, enquanto isso, responde "sem sessão";
- **a sessão que some do armário** por outro caminho.

**Os 152 pedidos saíram com a chave pública**, e isso diz qual caminho foi:
um dos dois que respondem "sem sessão" sem estourar. Sem sessão, o
`supabase-js` manda o pedido com a chave pública, e o banco o recusa como de
quem não entrou: a tela recebe `42501`. Com o estouro, o pedido nem sai.

**E havia um quarto caminho, na abertura, que a prova achou.** O estouro da
sessão vencida era lido como "o Auth não respondeu", e o `App` ia buscar a
sessão no armário. Nos 90 segundos finais o bilhete do armário ainda parecia
em dia, e o painel abria com uma sessão que a biblioteca já dava por morta.
Depois disso, a tela de entrada dizia *"a conferência demorou demais para
responder"*, mandando esperar por um serviço que estava de pé.

### O `App` passou a PERGUNTAR — `vigiaDaSessao.js`

`conferirSessao` responde três coisas, e a terceira é a que evita pôr para
fora quem está trabalhando por causa de um soluço:

| resposta | quando | o que o `App` faz |
|---|---|---|
| **serve** | há bilhete em dia — da biblioteca, ou do armário quando o Auth não responde a tempo | nada |
| **acabou** | "sem sessão" sem erro de rede, ou o estouro de "não há com o que renovar" | tira a sessão do armário e vai para a entrada **com o recado** |
| **talvez** | o tropeço de rede, ou o Auth calado com o bilhete do armário já vencido | só vira "acabou" se durar **2 minutos** |

**Quando ela roda:**

- de minuto em minuto;
- quando a aba volta à frente (`visibilitychange` e `focus`);
- **na hora**, quando uma leitura do painel falha com cara de acesso vencido
  (`anotarFalhaDeLeitura` → `pareceAcessoVencido`). É ali que a pessoa está
  olhando para uma tela que não carrega.

**A leitura que falha não decide nada sozinha.** `42501` também é a coluna sem
permissão de quem entrou (a armadilha nº 3), e um "JWT expired" pode ser o
bilhete renovado no meio do caminho. Ela só pede a conferência — quem decide é
a biblioteca.

**A régua de 19/08 continua valendo:** o Auth é necessário para NASCER uma
sessão, e não para usá-la. Com o Auth calado e o bilhete do armário em dia,
ninguém sai. A régua mora agora num lugar só, `conferirSessao`, para a
abertura e para a conferência de depois.

**A sessão sai do armário SEM REDE** (`esquecerSessaoGuardada`), e não por
`signOut`. Ele pergunta a sessão à biblioteca antes de sair, e essa é
justamente a pergunta que está estourando ou voltando vazia. Depois ainda vai
ao Auth avisar.

### O recado, e quem não o recebe

A tela de entrada diz **"Sua sessão terminou. Entre de novo para continuar."**
(`data-sessao-terminou`). Sem ele, a entrada aparece do nada no meio do
trabalho, e a pessoa não sabe se o sistema caiu ou se foi ela.

**Quem aperta "Sair" não recebe o recado.** A saída pelo botão e a renovação
recusada de vez (a conta desativada, a credencial revogada) emitem o MESMO
`SIGNED_OUT`. O botão marca a saída antes (`marcarSaidaPedida`), e só a outra
leva o recado. A marca vale para UMA saída e é apagada no `finally`. Sem isso,
um "Sair" que não chegasse a avisar calaria o recado da próxima saída que
ninguém pediu.

**O recado não sobrevive a uma recarga:** recarregada, a entrada é a de
sempre.

### E o que estava escrito não vai embora junto

A sessão pode acabar com a pessoa no meio de uma resposta. Os rascunhos
moravam dentro do painel (`rascunhosRef`), e só a troca de conversa os
guardava: o painel que sai de cena levaria junto o que estava na caixa.

Hoje eles moram fora do painel, em `rascunhos.js`, **por pessoa**, e o painel
que sai guarda o que estava escrito na conversa aberta. Entrando de novo, a
pessoa abre a conversa e encontra a resposta onde a deixou. **A nota interna
volta como nota**: voltando como mensagem, um Enter mandaria ao cliente o que
a equipe escreveu para não chegar a ele.

- **Só na memória da aba**, como os rascunhos da ficha: recarregar ainda os
  perde. O caminho de entrar de sempre (o bilhete de uso único) não recarrega
  a página. O da ponte, com o Auth fora do ar, recarrega, e ali o rascunho não
  volta.
- **Por pessoa**: numa máquina dividida, quem entra depois na mesma aba não
  encontra na caixa o que a outra pessoa escreveu para um cliente.
- **A edição em curso não vira rascunho**, nas duas horas — a troca de
  conversa e o painel que sai. A regra de 07/10 tem agora uma escrita só
  (`guardarRascunho`).

### A bancada aprendeu a perder a sessão

Ela só sabia estar entrada ou não. Agora tem:

- `__SESSAO_SUMIU` — "sem sessão", sem erro;
- `__SESSAO_SEM_RENOVACAO` — o estouro de "Auth session missing!";
- `__SESSAO_REDE` — "sem sessão" com erro de rede;
- a margem de 90 segundos da biblioteca para a sessão guardada sem
  `refresh_token` (a da ponte), que estoura como a de verdade;
- `signOut` de verdade (tira do armário e avisa `SIGNED_OUT`), no lugar do
  cano vazio de antes;
- `__SAIDA_DA_BIBLIOTECA()` — a saída que a biblioteca faz sozinha;
- `__ENTRADA_DA_BIBLIOTECA(quem)` — a entrada de novo, na mesma página. O
  `verifyOtp` daqui não troca a tela, e a prova `entrar` conta com isso.

**E duas réguas de tempo, para a prova não esperar minutos:**
`__VIGIA_DA_SESSAO` (de quanto em quanto a conferência roda) e
`__TOLERANCIA_DA_SESSAO` (quanto o "talvez" aguenta). Sem elas, valem os 60
segundos e os 2 minutos.

Prova: `a-sessao-que-acaba`, 64 conferências em onze cenas:

- a sessão da ponte que vence;
- a aba que volta à frente e a janela que volta a ter o foco;
- a leitura que falha, e a que falha com a sessão boa (que não põe ninguém
  para fora);
- o tropeço de rede curto e o longo;
- o Auth calado com o bilhete em dia;
- o "Sair", e a saída que a biblioteca faz sozinha;
- a abertura com a sessão já vencida, e a recarga;
- o que estava escrito voltando: a resposta, e a nota como nota;
- os rascunhos por pessoa, com a conta direto na função (na bancada, quem
  entra é sempre a mesma pessoa).

**22 sabotagens e 22 pegas**, todas limpas, rodadas em cópias e lidas uma a
uma. As da sessão:

- o painel de antes inteiro (16 reprovações — é o relato reproduzido);
- sem a conferência de depois da abertura (11);
- o "talvez" pondo para fora na hora;
- o Auth calado pondo para fora quem tem o bilhete em dia;
- sem a conferência na hora da leitura que falha;
- sem a aba que volta à frente, e sem o foco;
- o recado para quem apertou "Sair", e o "Sair" sem a marca;
- a saída da biblioteca sem o recado;
- o estouro lido como "não respondeu" (7 — o quarto caminho, reproduzido);
- a sessão acabada que não sai do armário, na conferência e na abertura;
- o tropeço de rede virando "acabou";
- o recado sempre.

E as dos rascunhos:

- os rascunhos de volta para dentro do painel;
- o painel que sai sem guardar o que estava na caixa;
- o painel que sai esquecendo que era nota, e a nota guardada como mensagem
  (as duas devolvem a nota na caixa de mensagem ao cliente);
- os rascunhos de todo mundo juntos;
- a edição em curso virando rascunho;
- a caixa vazia sem apagar o rascunho.

## A auditoria de 07/10 — o que uma varredura inteira achou

Pedido do Rodrigo: *"faz um diagnóstico geral em todos os arquivos e todas
as telas … uma auditoria completa"*. Seis leituras em paralelo (o
`Painel.jsx` em três pedaços, os componentes, a ponte e os scripts SQL), e
**cada achado conferido no código antes de mexer** — os que não se
sustentaram ficaram de fora. A lista inteira, com o que foi e o que não foi
feito, está na PR.

**A forma que mais se repetiu é a de sempre:** a armadilha nº 2 (falha
desenhada como ausência) e a corrida da troca de conversa (uma resposta ou
um estado da conversa ANTERIOR pintado na nova). Os consertos principais:

| o que acontecia | agora |
|---|---|
| a lista de conversas que não carregava ficava em "Carregando…" para sempre | o recado diz que falhou, com o código, e a faixa âmbar acende; "Tentar de novo" relê a lista (e as agendadas) |
| uma **edição** armada numa conversa ia, no Enter, para a conversa seguinte (a correção da mensagem de A na fila de B, ou a nota de A reescrita) | a troca de conversa desarma a edição, e o texto dela não vira rascunho |
| o **renomear** aberto em A gravava o nome em B | a troca fecha o renomear |
| a **ficha** fixa pintava o cliente da conversa anterior quando a resposta do Vantoro chegava atrasada, e "Salvar" ligava o contato ao cadastro errado | a ficha é remontada a cada conversa (`key`), e as seções abertas sobrevivem; a pergunta em voo é compartilhada (`perguntarFicha`) |
| `avisar(...)` não existia na ficha — acrescentar um número repetido estourava calado | `onAviso` |
| Esc com o "Já tratei" ou o "Falar por qual telefone" abertos fechava a conversa atrás | os dois entraram na escada do Esc |
| o menu ⋮ do alto abria por cima do próprio botão, e o segundo toque caía em "Marcar todas como lidas" | abre abaixo |
| assuntos do "Já tratei" que não carregavam viravam "Nenhum assunto cadastrado — crie a lista" | a janela diz que não carregou, e relê ao abrir |
| fechar "Departamentos e acessos" com a releitura falhando esvaziava a barra de telefones | só se grava o que veio |
| filtro de atendente e de etiqueta: escolhido e sem resposta, mostravam **tudo** | três estados, e a falha é dita |
| a agenda achava a pessoa pelo nome do cadastro e a tela a escondia por o WhatsApp chamá-la de outro jeito | `contatoCasaComABusca`, pelos mesmos campos do banco |
| "Voltar para a fila" desfazia TODOS os "Já tratei" da conversa e não conferia a gravação | só o último clique (o mesmo `quando`), e a falha é dita |
| "Apagar para todos" marcava como apagada a bolha que ainda estava saindo | só as que vão mesmo ser apagadas |
| a agendada que falhava na hora sumia da conversa aberta | ganha a bolha vermelha na hora (`bolhaDaFilaQueFalhou`, uma escrita só) |
| "esperando" sem desempate no banco: a paginação pulava ou repetia conversas | desempate por `ultima_atividade` e `id`, numa função só (`porOrdem`) |
| a citação procurava 120 mensagens para trás, e não 360 | a trava é um ref e o ponto de partida vem do lote |
| cada tecla na legenda de um anexo invalidava as prévias dos outros | só se libera a prévia que saiu da lista |
| importar um `.txt` antigo puxava a conversa para baixo e zerava as não lidas | só avança, e reconta a espera |
| exportação de celular em inglês (mês/dia) entrava com as datas trocadas | a ordem é decidida pelo arquivo inteiro |
| tabela que falta só era reconhecida por `42P01` — o Supabase de hoje responde `PGRST205` | `semATabela`, em `gravar.js` |
| "7 dias" cobria 8 | `ultimosDias` conta hoje |
| tarefa atrasada não se editava sem trocar a hora | a hora de sempre serve, e vai até o segundo (o lembrete não toca de novo) |
| a palavra da casa só mudava na barra depois de F5 | `palavrasMudaram` |
| entrada sem Vantoro podia girar para sempre | o prazo vale também para o Auth |

**A bancada aprendeu a ordenar por várias colunas.** `.order(a).order(b)`
reordenava pela segunda — o desempate virava a ordem principal. Sem isto o
desempate da fila de espera não teria como ser medido.

**O que não foi feito, e por quê:**
- a reação em grupo e o envio para grupo com `@g.us` (ponte) — depende de
  como a Uazapi responde, e a regra é não supor; fica para medir com um
  grupo de verdade;
- a conversa nova que some da lista se a pessoa troca antes de a ponte
  mandar a primeira mensagem — raro e com saída (a busca);
- a transcrição gravável por quem já edita a mensagem — fechar a coluna
  exigiria refazer as permissões da tabela inteira.

**Duas lições de processo:**
- **o Esc não passa pelo botão de fechar.** Escrevi a cena de "fechar
  Departamentos com a releitura falhando" com Esc, e ela passava sem medir
  nada: quem relê é o botão da tela. Hoje a cena clica no X;
- **a suíte inteira pegou a remontagem da ficha**: no desenvolvimento o
  React monta duas vezes, e as duas perguntavam ao Vantoro antes de a
  primeira resposta ficar guardada — "ir e voltar não consulta de novo"
  reprovou. Daí `perguntarFicha`.

Prova: `a-auditoria-de-07-10`, 27 conferências, **11 sabotagens e 11 pegas**.

## A auditoria de 27/10 (28/10)

Pedido do Rodrigo: *"Faça uma auditoria completa, analise todos os arquivos,
encontre possíveis erros, faça os ajustes necessários, me dê sugestões de
melhorias e revise todo o layout, veja se todas as telas estão responsivas"*.
Sete leituras do código em paralelo (o `Painel.jsx` em três pedaços, os
componentes, a ponte em dois e os scripts SQL), mais uma **varredura das telas
em sete larguras** (1920, 1366, 1280, 1024, 768, 390 e 360). **Cada achado foi
conferido no código ou medido na bancada antes de mexer**; os que não se
sustentaram ficaram de fora. A lista inteira está na PR; aqui fica o que mudou
no painel, e por quê. A da ponte está no CLAUDE.md dela.

### O layout

| o que acontecia | agora |
|---|---|
| **a ficha fixa espremia a conversa** entre 768 e ~1170 pontos — MEDIDO: a 1024 a conversa ficava com 274 pontos e a caixa de escrever com uma letra por linha; a 800, com 48. É o notebook com zoom de 125%, ou a tela dividida ao meio | abaixo de `FICHA_EM_COLUNA_A_PARTIR` (a lista, a barra, a ficha e uma conversa de 420) ela vira uma **gaveta** por cima da conversa (`data-ficha-sobreposta`), aberta pelo mesmo botão e fechada pelo X, pelo Esc ou pela troca de conversa. **A lista continua à vista** — o pedido de 28/09. A preferência guardada não muda |
| sem Vantoro, a conta da largura do cabeçalho descontava os 330 da ficha que não é desenhada, e a fila recolhia no ⋮ à toa | só a coluna desconta, e só com Vantoro |
| o "+ Novo" das Configurações ficava debaixo do X de fechar | o cabeçalho de cada aba guarda o canto do X (`CABECALHO_DA_ABA`) |
| no celular, os três botões de cada assunto do "Já tratei" passavam uns por cima dos outros | a linha quebra, e o nome tem piso — a régua que as etapas do funil já seguiam |
| no celular, os selos da linha do número viravam "sem r…", "for…", "se…" | sem espaço, a **etapa e a tarefa viram ícone** (`selosDoCelularCompactos`: a bolinha da cor da etapa e o sino), com o que dizem no `title` e no `aria-label`; **o responsável continua escrito** — é a pergunta de todo dia. Onde cabe (a 700, por exemplo), continuam escritos |
| a 360, a caixa de busca dizia "Buscar por nome, mensagem, CPF ou proc" | no celular a frase é curta: "Buscar por nome, CPF…" |
| o "Mostrar senha" da entrada tinha 26 pontos, e no celular o toque caía no campo | 40 pontos de alvo, sem a caixa do campo crescer |
| a janela de agendar um anexo saía pela esquerda da tela no celular | no celular ela é centrada, presa à tela |
| a faixa de aviso ("Contato salvo!") ficava por baixo das Mídias e das telas por cima | por cima de todas as camadas |
| **num Chrome com leitor de PDF (o do escritório), o menu de um PDF recebido não abria**: a prévia vinha depois da seta no documento e era pintada por cima dela | a seta tem `zIndex: 1`. O navegador das provas não tem leitor de PDF e não desenhava a prévia — por isso nenhuma prova via. A cena 8b **força o leitor** e mede o que está pintado no centro da seta |

### O que é de uma conversa fica nela

- **o áudio gravado em A aparecia na caixa de B, e "Enviar" mandava para A.**
  A gravação termina na troca de conversa e o áudio fica, como prévia, na
  conversa onde foi gravado (`gravandoConv`, `audioPronto.convId`); gravar um
  novo com um áudio pendente noutra conversa pergunta antes;
- **a etapa do funil do cliente de antes aparecia na conversa seguinte** — a
  resposta atrasada passava pela guarda quando a conversa nova não tinha funil
  (um grupo, um telefone sem departamento). Hoje vale a chave pedida por
  último (`funilPedidoRef`);
- **o Esc no menu do "/" e no de departamentos fechava a CONVERSA**, e não o
  menu;
- **a seleção de mensagens atravessava a troca**: marcadas em A, a barra
  "2 selecionadas" ficava no lugar da caixa de B;
- "Respondendo você mesmo" para mensagem que não era sua (a mandada pelo
  celular, as antigas sem `enviado_por_id`): hoje só quando é você;
- a importação de histórico oferecia telefones que a pessoa não alcança, e os
  desativados.

### O envio e o eco (a prova `a-bolha-que-saiu-nao-fica-vermelha`)

Desde 26/10 a ponte confirma pelo eco do WhatsApp a mensagem que tinha dado
tempo esgotado, às vezes um minuto e meio depois. O painel não acompanhava:
**a bolha vermelha não sumia**, e **o "reenviar" gravava "descartada" por cima
de "enviada"** e mandava de novo — o cliente recebia duas vezes, o caso medido
em 26/10. Hoje o reenviar só aposenta o item que ainda está em erro
(`.eq("status", "erro")`); zero linhas, ele relê e diz o que houve (saiu, um
colega já reenviou, ainda está saindo). **Sem conseguir perguntar** (a rede, o
tempo esgotado), ele não manda: diz que não conferiu, e a bolha continua
vermelha. **A recusa do banco é outra coisa**: ela só alcança a linha que ainda
está em erro, então a mensagem não saiu, e reenviar continua valendo — é o
caso da prova `dispensar-aviso`. E três vizinhos da mesma fila: a
reação, a correção e o "apagar para todos" que falham não viram bolha
(`GESTOS_DA_FILA`), encaminhar sem legenda não manda `texto: null`, e o
"reenviar" virou botão, com alvo de dedo no celular.

**E vários anexos saem na ordem da prévia.** Cada um entrava na fila quando o
arquivo dele terminava de subir: a procuração de 200 KB passava na frente do
vídeo de 20 MB escolhido antes dela. Hoje os arquivos sobem juntos e entram na
fila um atrás do outro (`vez`, a vez do anterior). E a bolha que falhou guarda
o nome do arquivo, em vez de dizer só "Documento".

**E três frases do CLAUDE.md passaram a mentir**, e foram corrigidas: a de "E
os outros dezoito lugares" que dizia que o reenviar ficava sem perguntar, e as
das tabelas do funil e das tarefas, que diziam que no celular a linha escreve
a etapa e a tarefa — sem espaço, hoje ela mostra a bolinha e o sino. A do
responsável continua certa: no celular ele segue escrito.

### O que falhava calado

A armadilha nº 2, com oito roupas novas:

| onde | o que a tela dizia | agora |
|---|---|---|
| os filtros de **grupos**, das **minhas**, das **tarefas** (a segunda ida) e de **quem participou** (a segunda ida) | a lista curta, com cara de todas: três grupos onde há sete | a faixa âmbar diz o que não veio, e o que veio fica |
| a lista de **quem atende o telefone** | o botão do filtro sumia, como se o recurso não existisse | sumir, só sem a função no banco (`semAFuncao`); qualquer outra falha é dita |
| **o "Tentar de novo" da faixa** | não refazia os filtros, nem os departamentos e telefones relidos ao fechar a administração — e essas falhas nunca saíam da faixa | refaz todos (`tentativaDosFiltros`, `lerDepartamentosETelefones`), e a faixa sai quando a leitura dá certo |
| **a aba que não veio** | "Carregando as conversas…" para sempre, debaixo de uma faixa dizendo que não carregou | "Não consegui carregar as conversas desta aba", com o código |
| **o contato que não deu para conferir** | era criado de novo — e, gravado noutra forma do número, nascia o duplicado | nada é gravado, e a faixa diz por quê |
| **a equipe que não carregou** (Atendentes) | "Ninguém com esse nome." com a pesquisa vazia | a falha, com "Tentar de novo"; e a equipe vazia diz "Ninguém na equipe ainda" |
| **Fora do horário que não carregou** | o formulário de um departamento nunca configurado — e "Salvar" gravava isso por cima do que existe | sem saber o que está gravado, não há formulário |
| a lista vazia de **Não lidas, Favoritas ou uma etiqueta** | "Nenhuma conversa ainda" | a frase do que foi pedido |
| a aba **Contatos** das Configurações | "Nenhum contato ainda" numa sessão nova, com 1.432 contatos no banco (contados em 28/10) — só a "Nova conversa" carregava a agenda —, e depois só o que a última busca de lá tinha trazido | carrega a agenda também ali (`agendaNaTela`) |

**E uma frase da tela mentia desde 13/10.** A aba Distribuição dizia que *"o
aviso de mensagem nova não muda: até alguém responder, todo mundo continua
sendo avisado"* — e desde aquele dia ele vai só para quem recebeu a conversa.
Hoje ela diz a regra de agora, com o contrapeso: se ninguém do rodízio puder
receber a conversa, todo mundo é avisado.

### O nome que se vê

- **as conversas que a busca e os filtros trazem de fora da lista vinham sem
  etiqueta** — a leitura das etiquetas só conhecia a lista. Hoje ela lê também
  as de fora (`idsDosExtras`), e vale a última pergunta (`geracaoDasTagsRef`):
  as duas leituras podem sair no mesmo instante, e a mais velha não pode
  apagar o que a mais nova trouxe. (Desde 02/11 a linha não mostra etiqueta,
  e a leitura das de fora serve ao primeiro desenho do alto da conversa
  aberta — ver "As etiquetas saíram da lista de conversas".);
- **a citação e o avatar do alto usavam o nome cru do WhatsApp** ("Deusdete"
  debaixo de um cabeçalho que diz "MARIA DAS GRAÇAS PEREIRA"); hoje o nome da
  casa, como a linha da lista;
- **o nome salvo pela agenda sumia na mensagem seguinte do cliente**: ia só
  para `contatos.nome`, que a ponte regrava com o nome do WhatsApp a cada
  mensagem. Hoje vai também para `nome_zorvin` (`gravarNomeDaAgenda`), que a
  ponte não toca e `nomeDoContato` mostra antes; numa base sem a coluna, ela
  sai do pedido uma vez só.

### A ficha

- **"Só abrir o cadastro, sem acrescentar este número" ligava a conversa a
  ele.** É o "não é ele" — a mãe falando pelo celular do filho —, e ligada a
  conversa dela ganhava o nome do filho e as notas subiam para a ficha dele,
  enquanto a ficha, na abertura seguinte, voltava a dizer que o número não tem
  cadastro. Hoje abre só para ver (`escolher(c, { ligar: false })`), e diz;
- o pré-cadastro criado mostrava a lista de telefones de antes (vazia);
- "conversar por este" colava "55" na frente de dígitos que às vezes já têm o
  55 — hoje `numeroCanonico`;
- **o rascunho da ficha era de quem viesse depois.** Desde 22/10 outra pessoa
  pode entrar na mesma aba quando a sessão acaba, e a ficha dela abria com o
  que a anterior deixou por salvar — senhas do SERASA e do GOV inclusive.
  Hoje os rascunhos da ficha são por pessoa (`quem`), como os da caixa de
  escrever.

### O Painel de números

- **as setas do período esticavam o período**: andavam "N dias menos 1 ms", e
  7 dias viravam 8, 9, 10. Hoje andam N dias de calendário;
- o filtro de atendente escrevia o nome de quem olha sobre os números de outra
  pessoa;
- um erro de DENTRO da função ("column … does not exist") virava "falta uma
  atualização" — hoje a falta é reconhecida pelo código (`semAFuncao`), e o
  resto é dito como erro;
- **um nome começando com "=" virava fórmula na planilha** (o nome do cliente
  é ele quem escreve no WhatsApp). `planilha.js` põe um apóstrofo na frente, e
  número de verdade continua número.

### A bancada fora do pacote

`src/bancada.js` (os dados de mentira, ~35 KB) **entrava no pacote que vai
para o ar**, e era carregado em toda abertura. Hoje o `vite.config.js` troca o
import por `bancada-desligada.js` quando `VITE_BANCADA` não é `1`, e a cena 15
monta o pacote de produção e confere que os dados de mentira não estão nele.

### Quatro lições desta rodada

- **a seta do PDF**: a prova passava num navegador que não desenha o que o
  escritório vê. Quando o defeito depende do navegador, a cena força o mundo
  do escritório;
- **o vigia `provas-que-reprovam` pegou três conferências minhas** — um
  `.every` sem o tamanho, um `.every` sobre uma lista escrita ali e um
  `ok(…, false)` dentro de um `if` — **e reclamou do filtro de cenas**
  (`if (vale("13b"))`). O filtro é legítimo, e por isso o vigia foi ENSINADO,
  e não calado (`olho-nas-provas.mjs`): ele aceita a função que só olha
  `CENAS`, lida do ambiente, e só com o nome da cena escrito ali. E a prova
  reprova quando uma cena pedida em `CENAS` não existe — um erro de digitação
  não pode terminar verde sem ter rodado nada;
- **a prova `tarefas-e-lembretes` foi INVERTIDA, e não apagada**: ela exigia,
  a 390, a tarefa escrita na linha — o que o celular não comporta. Hoje confere
  o sino com o rótulo a 390 e o texto a 700, onde cabe;
- **uma conferência minha usava um contato que só outra prova planta** ("ct-deus"),
  e reprovou dizendo que não achou nada. Cena de prova usa o que a bancada tem
  de sempre, ou planta o seu.

### O que ficou como sugestão

O Encaminhar só lista as conversas da aba aberta; "Passar para" oferece a
equipe inteira (inclusive quem não vê o telefone; quem saiu do escritório
deixou de ser oferecido em 04/11); a busca da lista recomeça a
cada conversa nova que chega; a releitura da conversa aberta troca a lista
inteira; colar do Excel abre a prévia de anexo; os colegas não veem ao vivo a
edição e a exclusão; a prévia de mídia só olha as 300 mais recentes; no
celular, o canto da figurinha favorita a remove para a equipe toda sem
perguntar; editar uma mensagem apaga o rascunho da caixa; o CEP sem guarda de
ordem; e no celular as tabelas do Painel de números não têm rolagem própria.

Provas: `a-auditoria-de-27-10` (205 conferências; `CENAS=13b,13c` roda só as
pedidas, para as sabotagens) e `a-bolha-que-saiu-nao-fica-vermelha` (100), mais
a conferência nova da prova do CPF (o "Só abrir" não liga). **64 sabotagens e
64 pegas**, todas limpas, rodadas em cópias e lidas uma a uma — 46 na prova da
auditoria e 18 na do envio:

- **o layout:** a ficha sempre em coluna (14 reprovações); a conta da largura
  descontando a ficha sem Vantoro; o "+ Novo" debaixo do X (8); os selos do
  celular nunca compactos (4); a frase longa da busca no celular; o "Mostrar
  senha" pequeno; a janela de agendar fora da tela no celular; o aviso por
  baixo das Mídias; a seta do PDF por baixo da prévia;
- **o que é de uma conversa:** o áudio de outra conversa na caixa; a etapa do
  funil do cliente de antes; o Esc do "/" fechando a conversa; a seleção
  atravessando a troca; o "você mesmo" sempre; a importação com todos os
  telefones; os anexos fora da vez;
- **o envio:** o painel de antes inteiro (33); o aviso "enviada" sem procurar
  a vermelha; a linha de verdade que não substitui a bolha da fila; a vermelha
  que fica sempre na releitura; as vermelhas na mesma passada das que saem; o
  reenviar de antes (9); o reenviar com o `.eq` e sem reler (8); a reenviada
  pela colega, a que ainda está saindo e a sem conexão indo de novo; a recusa
  do banco que deixa de reenviar; a dispensada antes de decidir; os gestos que
  falharam virando bolha, e o que falha na hora sem aviso; encaminhar com o
  texto nulo; a bolha da fila sem o nome do arquivo; o reenviar de volta a ser
  um texto; a linha do envio presa em 15;
- **o que falhava calado:** os grupos, as minhas, a segunda ida das tarefas e
  quem atende, calados; quem atende sem a função acendendo a faixa; o "Tentar
  de novo" sem refazer os filtros (4), as tarefas e os departamentos; a
  releitura que não limpa a faixa; a aba que fica carregando; o contato que
  não conferiu sendo criado; a equipe que falhou virando "ninguém"; Fora do
  horário que falhou virando formulário; o recado das favoritas; a aba
  Contatos sem a agenda; e a frase antiga da Distribuição;
- **o nome que se vê:** as etiquetas só da lista; sem reler pelos extras; a
  citação e o avatar com o nome cru; a agenda gravando só o nome;
- **a ficha:** o "Só abrir" ligando a conversa; o pré-cadastro sem os
  telefones; o "55" colado; o rascunho de todo mundo;
- **o Painel de números:** as setas esticando o período; o rótulo do atendente
  virando o meu; a falta da função pela frase; a planilha com fórmula (4);
- **e a bancada de volta ao pacote.**

## A auditoria de 28/10 — o layout em todas as telas e a revisão inteira

Pedido: *"Pode auditar o zorvin-painel do mesmo jeito"* — o roteiro da
auditoria do Vantoro: ferramentas automáticas, o layout de todas as telas,
uma leitura de todos os arquivos, as dependências, e cada conserto com prova
e sabotagem.

**Como foi feito.**
- **Ferramentas:** build, `npm audit` e um ESLint com as regras de hooks do
  React, rodado de fora do repositório (a casa não tem lint, e não ganhou um).
- **Layout:** uma varredura na bancada abriu **432 estados** — cada botão da
  tela principal e da conversa, cada item do ⋮, cada aba das Configurações e
  de Departamentos — em 375, 768 e 1366px, claro e escuro, medindo rolagem de
  lado, o que sai da tela, texto cortado, alvo de toque, letra de campo no
  celular, contraste e erro de JavaScript.
- **Leitura:** cinco revisões em paralelo (o `Painel.jsx` em três pedaços, os
  componentes, os módulos com o SQL) deram **~60 achados**.
- **Consertos:** quatro frentes, cada uma na sua cópia da branch. Cada achado
  foi **reproduzido por uma prova que reprova antes do conserto**, e cada
  conserto foi sabotado. São **42 provas novas**.

### A junção com a auditoria de 27/10 (#290) — 29/10

Enquanto o CI desta PR rodava, o Rodrigo juntou ao main a **#290**: outra
auditoria, pedida em 27/10, feita em paralelo por outra sessão. Ela consertou
por outro caminho muitos dos mesmos defeitos — a ficha que espremia a
conversa, o que é de uma conversa ficar nela, as falhas caladas, a ficha, o
painel de números, a bancada fora do pacote. Oito arquivos em conflito.

**Como foi junta.** Nos oito arquivos, ficou a versão do main, que é a
aprovada. As 42 provas desta PR viraram o juiz do que faltava: rodadas contra
o main, **14 passaram** (a #290 já cobria, ou não tocava) e **28 reprovaram**.
Cada reprovação foi lida e virou uma de três coisas:
- **o defeito estava lá**: o conserto desta PR voltou, adaptado ao código da
  #290 e sabotado de novo;
- **a #290 escolheu outro desenho de propósito**: a prova passou a pedir o que
  os dois desenhos garantem (está dito no alto de cada uma);
- **a #290 cobria só parte**: voltou só o resto.

Nenhum conserto da #290 foi desfeito. As provas dela (`a-auditoria-de-27-10`,
205 conferências; `a-bolha-que-saiu-nao-fica-vermelha`, 100) passam junto
com as desta PR. A #292 (a prévia do PDF) entrou depois, sem conflito.

**As provas que mudaram de pedido, e por quê:**

| prova | a #290 escolheu | a prova pede agora |
|---|---|---|
| `a-ficha-nao-esmaga-a-conversa` | a ficha das larguras médias é uma gaveta por cima da conversa (`data-ficha-sobreposta`), e não troca de lugar com ela | a ficha sobreposta e a conversa com a mesma largura de antes de abri-la |
| `o-que-e-de-uma-conversa-fica-nela` | gravar em B com o áudio de A esperando PERGUNTA (`window.confirm`) | responde "não" e confere que nada se grava e que a pergunta diz por quê |
| `o-olho-da-senha-cabe-o-dedo` | mínimos de 40 no botão | a simulação do "antes" zera também os mínimos; a margem sai metade de cada lado (`-8px -7px`), e o ícone fica onde estava |
| `a-aba-que-falha-diz-que-falhou` | a aba que não carregou leva a marca `falhou-aba` | a marca dela nas abas; nas Arquivadas, que a #290 não cobria, a falha é medida pela lista filtrada |
| `o-filtro-de-atendentes-nao-some` | com a função falhando, o botão de quem atende some e a faixa âmbar diz a falha (cena 13b dela) | o caminho dela: a falha dita, e o "Tentar de novo" traz o botão e as pessoas |
| `os-filtros-nao-afirmam-ausencia` | a etiqueta vazia diz "com esta etiqueta", sem o nome | a frase dela; e o rodapé das Favoritas e das Não lidas passou a conferir o "+" do teto |

**O que a #290 já cobria, e ficou como ela fez:** a ficha nas larguras
médias (gaveta), a bancada fora do pacote (`bancada-desligada.js`), o
rascunho da ficha por pessoa, os telefones do pré-cadastro, as setas em dias
de calendário, o nome da pessoa no filtro do Painel de números, o Esc do "/"
e dos departamentos, a seleção e o áudio na troca de conversa, a ordem dos
anexos, os gestos que falham (`GESTOS_DA_FILA`), a aba que não carregou
(`falhou-aba`), as faixas de departamentos e telefones
(`lerDepartamentosETelefones`), a agenda na aba Contatos, a conferência do
número que falha, o alvo de 40 do "Mostrar senha" e os selos do celular em
ícone.

**O que esta PR acrescenta ao que a #290 fez:**

| o que acontecia (no main de 29/10) | agora |
|---|---|
| o "não enviado · reenviar" em #e53935: **1,9:1** sobre a bolha verde no escuro; as frases de erro das telas em #c0392b, 3,2:1 no escuro | tokens `erroTexto` e `ambarTexto` nas letras miúdas (4,7 e 5,1); o ícone e a borda continuam com a cor viva |
| os menus dos selos (responsável, etapa, tarefas) e o painel de emojis passavam da borda a 768 (o de tarefas ia até 933px) | `encaixarNaJanela` empurra para dentro ao aparecer |
| a mensagem que o tempo real trazia **durante a carga** da conversa sumia; o eco da própria mensagem também | `chegaramDuranteACarga`, ao lado do `provisoriasQueFicam` da #290 |
| com o relógio aberto, virar a caixa para nota e agendar mandava a **nota ao cliente** | a janela da hora só existe fora da nota e da edição |
| começar a editar apagava o que se escrevia e a citação; a correção recusada se perdia; o segundo Enter mandava duas vezes (era uma sugestão da #290) | a edição guarda e devolve o rascunho; só sai da caixa depois de gravar |
| pelo teclado, o "Enviar" da prévia de anexos de A mandava a B; dois anexos de mesmo nome caíam no mesmo endereço do depósito (com a subida junta da #290, sempre) | a troca fecha a prévia e a confirmação de apagar; `caminhoNoDeposito` |
| a busca na conversa, acima do teto, trazia as 500 mais antigas | as 500 mais recentes |
| "Salvar no Vantoro" apagava o que se digitou durante a gravação | só o que não mudou depois do clique vem do Vantoro |
| Fora do horário: com a configuração falhando, os feriados nem eram lidos; a falha deles virava "Nenhum feriado daqui para a frente" | os feriados valem por si, e a falha deles é dita na seção |
| Painel de números: o ano andava os dias corridos; quem administra e escolhe outra pessoa lia "os seus números"; os rótulos de data cortados no celular | ano civil; "a pessoa escolhida"; o passo dos rótulos acompanha a largura |
| Configurações › Contatos dizia "Nenhum contato ainda" enquanto a agenda vinha | "Lendo a agenda…"; as recargas levam o termo escrito |
| o histórico de atendimento com uma ponta faltando derrubava o painel; o assunto que não carregou aparecia como "removido" | só o par, a falha dita, "assunto não carregado" |
| a importação juntava mensagens iguais no mesmo minuto | a ordem da repetição entra na chave (a primeira mantém a antiga) |
| o pulso de "Estou atendendo" não gravava quem atende | renova a própria marca, toma a vazia ou a vencida — e não a da conversa deixada no meio do pulso (guarda `vivo`) |
| os filtros (minhas, grupos, tarefas, etiqueta, não lidas, favoritas, arquivadas) diziam "nenhuma" com a pergunta no ar ou depois de ela falhar — a faixa da #290 avisava, e a lista logo abaixo afirmava | três desfechos na lista (`perguntasDoFiltro`): procurando, falhou (com o código) e pronto; o teto é dito; tudo pelo `tentativaDosFiltros` da #290 |
| o Encaminhar só listava a aba aberta (sugestão da #290) | procura no banco (`encaminharNoBanco`) |
| a busca da lista se refazia ao abrir uma conversa achada (sugestão da #290) | a busca lê a lista por um espelho, e abrir não a refaz |
| a página pedida antes de uma releitura da página 0 apagava páginas da lista | contador de geração, e 20 linhas de sobra por página |
| entrar nas Arquivadas com a leitura falhando dizia "Nenhuma conversa arquivada." | a falha é dita |
| o ⌄ da linha, Mídias, Arquivadas, a agenda e o Vantoro na Nova conversa, a barra das fixadas, o som e a caixinha de seleção não eram alcançados pelo teclado | botões, e as teclas valem também nos filhos da linha |
| os selos da barra não diziam a falha; o "Tentar de novo" não relia as figurinhas; a conta das Arquivadas ficava presa ao telefone de antes | a falha dita e relida; presa ao telefone certo |
| as linhas de fora do filtro de atendentes piscavam ao abrir uma delas e sumiam quando a releitura falhava; o teto de 500 era calado | só se esvaziam quando a escolha muda; o teto é dito |
| o SQL `dispensar_aviso_de_falha.sql`, rodado hoje, faria todo "Cancelar" de agendada dar 23514 (e reabria a permissão para `anon`); o de 2026-09 desfazia a `zorvin_saude()` da ponte | acrescenta 'descartada' à lista existente, como o 014 da ponte; o outro só cria onde não existe |
| telefones de casos reais em provas e comentários (inclusive o do relato de 28/09) | números de exemplo com as mesmas propriedades |

**O que não foi feito, e por quê:**
- **número estrangeiro com "+"**: o painel e a ponte (`numeroLimpo`) põem o 55
  na frente; consertar um lado só faria os dois divergirem. A prova
  `o-numero-com-zero-na-frente` registra o defeito como está, e reprova se
  só um dos lados mudar;
- **a ponte ignora o `error`** das duas leituras de `/historico/contato` — é do
  outro repositório (a zorvin-bridge#211 não tratou disso);
- **o Vite 5** tem um alerta de segurança do `esbuild` só no servidor de
  desenvolvimento; sair dele é trocar de versão maior;
- **a bancada difere do Postgres** em dois pontos que esconderam casos aqui:
  aplica o `.eq` de uma gravação quando o pedido é montado, e não quando é
  executado; e no `lt` trata o nulo como menor que tudo;
- os telefones de casos reais **continuam no histórico do git**: tirá-los de
  lá é reescrever o histórico, decisão do Rodrigo.

**Quatro lições:**
- **Duas auditorias do mesmo código ao mesmo tempo** custam a segunda junção
  inteira. Antes de começar uma, olhar as PRs abertas e os ramos recentes. Se
  elas se cruzarem, a aprovada fica, e as provas da outra dizem o que falta —
  rodar as provas contra o main foi o que separou, em minutos, os 14 casos já
  cobertos dos 28 que não estavam.
- **O que o build leva não é o que o código usa.** Um `import` estático de
  módulo com efeito no nível de cima entra no pacote mesmo atrás de um
  ternário que nunca o escolhe. As duas auditorias chegaram nisso sozinhas.
- **Toda prova roda em 1360 ou em 390.** O defeito da ficha e o dos menus
  moravam entre as duas larguras, onde nenhuma prova olhava — e o iPad em pé
  mora ali.
- **SQL do painel que a tela manda rodar envelhece.** A ponte refaz as funções
  e as regras nos scripts automáticos dela; um script daqui que faz `create or
  replace` ou apaga regra desfaz o que veio depois. Os dois daqui agora só
  acrescentam ou só criam o que falta.

## Banco de dados (tabelas que o painel lê/escreve)

- `advogados` — lê (id, nome, numero, foto_url) onde `ativo = true`
- `conversas` — lê (com join em `contatos`), atualiza `nao_lidas = 0` ao abrir
- `mensagens` — lê
- `fila_envio` — insere (é assim que envia)

RLS está **ligado** com políticas para o papel `authenticated`. Se uma consulta voltar vazia sem erro, suspeite de RLS antes de qualquer outra coisa.

## Armadilhas já encontradas (não repetir)

1. **RLS**: o painel usa a chave anon e respeita RLS. Ao criar tabela nova, criar a política junto, ou o painel verá vazio sem mensagem de erro.
2. **Erro de leitura engolido** (04/09/2026): `if (error) return;` e `if (!error) setX(...)` faziam a tela desenhar **ausência** no lugar de **falha**. As etiquetas sumiram de todas as conversas do escritório, e as notas internas junto — sem uma palavra na tela. O diagnóstico custou três rodadas para descobrir o que a tela sabia desde o primeiro segundo. Hoje as leituras de etiquetas, notas, respostas rápidas e fila anunciam a falha numa faixa no alto (`data-falha-de-leitura`), com o código do banco. **Ao acrescentar uma leitura nova, trate o `error`** — a prova `a-tela-diz-o-que-nao-carregou` cobre esse contrato.
3. **Política RESTRITIVA que lê outra tabela** (a causa do item acima): existem no banco `zorvin_setor_conversa_tags` e `zorvin_setor_notas`, que conferem `advogados.setor` antes de liberar a linha. Restritiva soma por "e", então **sempre** é avaliada — e, sem permissão na coluna que ela lê, a leitura da tabela inteira morre com `permission denied`. Antes de mexer em permissão de coluna, rode a varredura da parte 3b de `sql/2026-09-a-chave-da-uazapi-fica-guardada.sql` (no repo da ponte).
4. **Duplicação de mensagens enviadas**: já corrigida **na ponte** (ignora eco com `wasSentByApi === true`). Se voltar a duplicar, o problema é lá, não aqui.
5. Chatwoot foi tentado antes e abandonado (estourava a memória do plano free do Render). Não sugerir voltar sem discutir custo.

## Os avisos de que algo parou

A ponte é cheia de proteções que **avisam no log** — e ninguém abre o log. Foi
assim com a linha do escritório que caiu em 19/08 e com o `IMPORT_TOKEN` que
nunca foi criado: a máquina vinha dizendo o que estava errado, para uma tela que
ninguém olhava.

Hoje o painel pergunta `zorvin_saude()` de minuto em minuto e mostra numa faixa
**vermelha** no alto (`data-aviso-de-saude`). A função devolve **contagens**, não
conteúdo: o painel não alcança `eventos_recebidos`, que guarda texto de cliente e
nasceu fechada, e não é por causa de um número que isso muda.

**Duas plateias.** Quem atende vê só o que muda o que ela deve fazer agora —
mensagem que não saiu, linha caída (com o nome do telefone), mensagem de cliente
que não entrou. Quem administra vê também o que se resolve sozinho (a caixa
atrasada). Alarme que não pede ação se aprende a ignorar, e aí o próximo passa
batido junto.

A faixa vermelha e a **âmbar** (`data-falha-de-leitura`) dizem coisas
diferentes: a âmbar é sobre ESTA tela estar incompleta, a vermelha é sobre o
SISTEMA ter parado. As duas moram numa coluna fixa comum — cada uma `fixed` por
si punha uma em cima da outra.

SQL: `sql/2026-09-o-painel-avisa-quando-algo-para.sql`. **Sem a função, tudo como
antes** (aviso no console e nada na tela). Prova:
`o-painel-avisa-quando-algo-para`.

### A linha que voltou não fica caída (29/09)

Relato com foto: a faixa vermelha dizia *"A linha de SAC está desconectada do
WhatsApp. Nada sai por ela até alguém reconectar o aparelho."* — **e o
aparelho já tinha sido reconectado e testado**.

**A frase era falsa, e é por isso que ela saiu; não por incomodar.** O sinal
`linhas_caidas` deduzia "está caída" olhando **só para o passado** — erros de
desconexão nos últimos 30 minutos — e não perguntava nada sobre o presente.
A única saída do aviso era o **relógio**: meia hora de faixa vermelha depois
de o problema ter acabado. O script original já previa isso e escolheu
conviver; a escolha estava errada.

Hoje a linha só conta como caída se **não deu sinal de vida** depois do último
erro — uma mensagem que saiu por ela, ou uma que chegou. A janela de 30
minutos fica como teto.

A conta inteira é do banco, em
`sql/automaticos/007-a-linha-que-voltou-nao-fica-caida.sql` (repo da ponte),
onde estão o raciocínio e as nove cenas conferidas num Postgres de verdade.

### E a faixa FICAVA POR CIMA da tela — que era o estrago maior

Segundo relato do mesmo dia: *"essa mensagem vermelha atrapalha o
funcionamento do sistema. **Não dá para ver o nome dos contatos e outras
funções.**"*

A coluna das duas faixas era `position: fixed` no topo, com `zIndex: 130`.
Ela flutuava **por cima** do painel e comia os primeiros pixels de tudo — a
marca, a linha do departamento, o alto da barra lateral. **Medido pela
sabotagem:** a faixa termina em **33px** e a marca do escritório começava em
**8** — debaixo dela.

**Um aviso que esconde a tela sobre a qual avisa é pior do que aviso nenhum:**
ele não some quando a pessoa precisa trabalhar, e não há gesto que o tire.

Hoje a tela inteira é uma **coluna**: as faixas em cima, e a fila de colunas
(barra, lista, conversa, ficha) ocupando o que sobra com `flex: 1`. O painel
**encolhe** em vez de ser coberto, e o quanto ele encolhe é a altura real das
faixas — sem ninguém medir o DOM nem adivinhar um recuo.

**`minHeight: 0` na fila não é enfeite:** sem ele um filho que rola (a lista
de conversas) empurra a altura do flex para além da tela, e quem some por
baixo é a caixa de escrever — trocaria um defeito por outro.

**A régua da prova é a SOBREPOSIÇÃO**, e não "a faixa apareceu": ela aparecia
antes e continua aparecendo; o que mudou é onde o painel começa. E há o
contraste — **sem faixa nenhuma, o painel começa no pixel zero** —, senão um
conserto que deixasse um recuo permanente no topo passaria igual, comendo tela
em todo dia sem problema nenhum.

Prova: `o-painel-avisa-quando-algo-para`, 28 conferências; a sabotagem que
devolve o `position: fixed` reprova duas delas.

### O tempo real que cai

O canal era assinado com `.subscribe()` **sem retorno de chamada**: o painel
nunca sabia se ele estava de pé. Caindo a conexão, as mensagens novas paravam de
aparecer — e a tela de uma conversa sem mensagem nova é **idêntica** à de uma
conversa em que o cliente não respondeu.

Hoje o estado do canal entra na mesma faixa vermelha, depois de **10 segundos**
de carência (`CARENCIA_TEMPO_REAL_MS`) — um soluço de reconexão não pode fazer a
faixa piscar.

**E a volta RELÊ.** O `postgres_changes` não repete o que passou: o que o banco
publicou durante a queda não chega nunca. Avisar sem reler deixaria a pessoa
informada e a tela errada. A releitura vai por um **espelho** (`reporRef`), e não
pelas dependências do efeito — pôr `carregarMensagens` ali derrubaria o canal a
cada conversa aberta, que é o defeito das "trinta janelas de silêncio" descrito
no próprio arquivo. Prova: `o-tempo-real-que-cai-e-volta`.

#### E por que ele caiu — a quinta roupa da mesma forma

O motivo da queda CHEGAVA e era jogado fora: `subscribe` chama de volta com
**dois** argumentos — `(status, err)` —, e o painel recebia só o primeiro, sem
nem um `console.error`. Três hipóteses minhas sobre a causa caíram, uma atrás
da outra, porque não havia uma única linha de evidência em lugar nenhum.

Hoje o motivo vai para o console, e ele separa defeitos que pedem coisas
opostas:

| o que aparece | o que é |
|---|---|
| `CHANNEL_ERROR: mismatch between server and client bindings…` | o canal **morreu**; só recarregar resolve (ver `ESPERAS_DE_VOLTA`) |
| `CHANNEL_ERROR` seco | quase sempre assinatura recusada — RLS, ou a tabela fora da publicação `supabase_realtime` |
| `TIMED_OUT` / `CLOSED` | é rede |

**Guarda-se o PRIMEIRO, não o último:** cada tentativa do vigia que não pega
gera outro `CHANNEL_ERROR`, e o último seria sempre o do vigia — a causa
soterrada pelas consequências. Prova: `o-tempo-real-diz-o-motivo`.

#### E a faixa vermelha saiu — porque deixou de ser verdade

Pedido do Rodrigo em 28/09, pela **terceira** vez: *"elimine essa mensagem
vermelha, não quero que fique aparecendo, isso já está acontecendo há muito
tempo, resolva logo"*.

**Ela não mentia.** Enquanto aparecia, mensagem nova não chegava sozinha, e
apagá-la teria escondido isso — a armadilha nº 2 outra vez, agora de propósito.
**Mas mantê-la também não resolvia nada:** não há gesto do atendente que
conserte o canal, e alarme que não pede ação se aprende a ignorar. Ficou
semanas de pé sendo lida como decoração vermelha.

**Então o conserto não foi a faixa: foi a CONSEQUÊNCIA.** Com o canal fora, o
painel passou a **reler sozinho de 20 em 20 segundos** (`CADENCIA_DA_PESCA_MS`,
pela mesma `reporRef` que a volta do canal já usava). As mensagens voltam a
chegar sem ninguém clicar — mais devagar, e chegam. Aí a frase *"as mensagens
novas não estão chegando sozinhas"* deixou de ser verdade, e **é por isso que
ela pôde sair: não foi escondida, foi resolvida.**

**Vinte segundos, e não cinco:** cada releitura são ~7 idas a `conversas`, e
oito atendentes a cada cinco segundos seriam onze consultas por segundo num
banco de plano gratuito — trocaríamos um defeito por outro. E ela só começa
**depois da carência**, aproveitando o relógio que já existia: um soluço de
três segundos não merece uma rodada de consultas.

**O que NÃO se perdeu:** o motivo continua indo para o console, e a releitura
que falhar continua acendendo a faixa **âmbar** (`data-falha-de-leitura`), que
é a que diz "esta tela está incompleta". Ninguém fica sem aviso quando há algo
a fazer; some o aviso de um problema que o painel passou a contornar.

**Saíram junto:** `tempoRealCaiu`, `tempoRealDesistiu`, o relógio da promessa e
o "recarregue a página" — não havia mais o que prometer. **O vigia ficou**, e
há uma cena só para isso: o conserto não podia ir embora junto com o alarme.

**As conferências das três provas do tempo real foram INVERTIDAS, e não
apagadas.** Escritas ao contrário, são o que impede a faixa de voltar por
engano numa limpeza futura.

**E a prova nova custou três medidas erradas minhas, todas do mesmo feitio —
medir a coisa próxima em vez da coisa certa:**

1. exigir *"no máximo 2 consultas"* no soluço curto — uma releitura sozinha
   custa ~7, e o número estava errado, não o painel;
2. contar **rodadas** separadas por 200ms — uma releitura se parte em duas com
   o atraso que a bancada simula;
3. contar rodadas separadas por 400ms — no soluço as duas releituras ficam a
   130ms uma da outra, e o agrupamento as via como **uma só**. A sabotagem que
   tirava a carência **passou**.

O que ficou: a prova **mede o custo de uma releitura na hora** e compara com
ele. A régua se ajusta sozinha no dia em que a releitura ficar mais cara.

**Ainda em aberto:** a causa da queda no escritório. Isto não conserta — faz a
próxima ocorrência não custar nada a quem atende, e deixar rastro no console
para quem for consertar.

Prova: `a-pesca-enquanto-o-canal-esta-fora`, 11 conferências, 4 sabotagens e
4 pegas.

**E a carência deixava relógios órfãos** — o `CLOSED` da saída do canal
chegava depois da limpeza e abria uma pesca que ninguém fechava, uma por
troca de aba. Ver "O tempo real que entupia" (20/10).

### A linha desativada não some

A ponte recusa enviar por um telefone desativado (ver o CLAUDE.md dela). Só que
o painel lia `advogados` com `ativo = true`, e a conta não fechava: as conversas
daquela linha ficavam **gravadas e invisíveis**. O cliente que não soube da
mudança continua escrevendo para o número antigo, a mensagem entra no banco, e
ninguém no escritório alcança.

**Duas metades, e as duas importam:**

- `filtrarPermitidos` corta a desativada **para todo mundo, admin incluído**.
  Dessa lista sai tudo o que a tela OFERECE — nova conversa, encaminhar,
  escolher departamento —, e a ponte recusaria o envio: oferecer o gesto seria
  deixar alguém escrever uma resposta inteira para virar bolha vermelha depois.
- `desativadosVisiveis` traz as conversas de volta, numa seção separada da barra,
  **só para quem administra** — foi ele que desativou, e é ele quem vai querer
  saber o que ainda chega ali. Um atendente não tem o que fazer com elas.

Com a conversa aberta, a caixa de escrever dá lugar à explicação
(`data-linha-desativada`), que diz **o que fazer**: responder por outro telefone,
ou reativar. Prova: `a-linha-desativada-nao-some`.

### Armadilha das provas de navegador: `addInitScript` acumula

Cada chamada acrescenta **mais um** script, e todos rodam a cada carregamento.
Uma bandeira ligada num cenário continua valendo nos seguintes, e a prova passa a
reprovar falando de outro assunto. Aconteceu duas vezes. A saída é o ajudante que
abre a página escrever **todas** as bandeiras, sempre — a última escrita vence.

### O anexo que não vem mais

A tela dizia **"indisponível"** para duas coisas opostas: o arquivo que chega em
dois minutos e o que não existe mais. Quem atende esperava, recarregava, esperava
mais — e no segundo caso esperava por nada, sem saber que precisava pedir ao
cliente que mandasse de novo.

`mensagens.midia_erro` é a resposta **definitiva** da Uazapi, gravada pela ponte
(ela só marca quando a resposta não muda com o tempo; falha passageira continua
sendo tentada e não marca nada). Com ela preenchida, a bolha diz **"não veio —
peça para reenviar"**; sem ela, segue "indisponível". O motivo técnico vai no
`title`, não na bolha.

**Imagem e vídeo sem arquivo não desenhavam NADA** — a condição era
`tipo === "imagem" && midia_url`, então a bolha saía vazia e o cliente mandava
uma foto sem a conversa mostrar que ele mandou. Foi consertado junto; a figurinha
já tinha passado por isso, e a imagem ficara de fora.

SQL: `sql/2026-09-o-anexo-que-nao-vem-mais.sql` (no repo da ponte). Prova:
`o-anexo-que-nao-vem-mais`.

### Abrir a conversa baixava arquivos sozinho (29/09)

Relato do Rodrigo, com foto: só de abrir a conversa do CRISTIANO RIBEIRO DE
JESUS o Chrome pedia *"fazer o download de vários arquivos"* e abria o
"Salvar como" com um arquivo chamado `AC89EEE7…`, tipo **planilha CSV** —
sem ninguém ter clicado em nada.

**Era a prévia do documento.** Ela é um `<iframe>` apontando para o anexo, e
**quem decide o que um iframe faz é o tipo que o SERVIDOR diz, e não o nome
do arquivo**. Medido no Chromium, um tipo por vez:

| o servidor diz | o iframe |
|---|---|
| `application/pdf`, `text/plain`, `application/json`, `text/xml` | desenha |
| **`text/csv`** | **baixa** |
| **`application/octet-stream`** | **baixa** |

Os dois que baixam eram justamente os que `comoPrever` aceitava por caminho
próprio: o CSV como "texto", e o PDF que o WhatsApp manda **sem tipo**,
reconhecido só pelo nome `.pdf`. O nome do arquivo salvo é o `messageid`,
porque é esse o endereço no depósito (`recebidos/{messageid}`).

**O conserto separa duas perguntas.** `comoPrever` continua dizendo o que o
arquivo **é**; `oQuadroDesenha` diz o que o iframe vai **fazer** com ele, e só
responde depois de perguntar o tipo ao servidor (`tipoServido`, um `HEAD` —
só o cabeçalho, nunca o arquivo). **Na dúvida, não mostra:** sem resposta, fica
o cartão de sempre, que continua dizendo "PDF" e abrindo com um clique.

**O texto saiu do iframe de vez.** Ele é **lido** (`comecoDoTexto`, só os
primeiros 4 KB, com `Range`) e escrito na bolha. Ler nunca baixa, e um CSV de
extrato com megas não vem inteiro para mostrar dez linhas.

**E a leitura só sai quando a bolha chega perto da tela** — como o
`loading="lazy"` que o iframe já tinha. Uma conversa de cliente antigo tem
dezenas de anexos lá em cima, e perguntar por todos ao abrir seria a conta de
banda de 21/08 com outra roupa.

**Uma terceira porta, que ninguém relatou:** no Chrome dá para escolher
*"baixar PDFs em vez de abrir"*. Aí até o PDF certo baixaria.
`navigator.pdfViewerEnabled` diz qual das duas a pessoa escolheu, e com o
leitor desligado a prévia não nasce.

**A prévia antes de MANDAR tinha uma segunda cópia do mesmo iframe** —
escolher um CSV para mandar a um cliente baixava o arquivo de volta para a
própria máquina. Hoje ela usa o mesmo componente da bolha, em tamanho grande
(`inteira`). Duas cópias foram exatamente o que deixou uma para trás.

**A bancada ganhou os dois anexos do defeito**, servidos em `data:` com o
tipo que o depósito diria: `extrato.csv` (`text/csv`) e `comprovante.pdf`
(`application/octet-stream`). E a prova **espiona os downloads** da página
inteira: ninguém clica em baixar nada, então a lista tem de terminar vazia.
Com o painel de antes, ela pega `download.csv` e o PDF sem tipo — o relato,
reproduzido.

**E a integração contínua me corrigiu na primeira rodada.** Escrevi a
conferência *"o PDF ganha prévia"* e ela passou aqui, num Chrome com leitor de
PDF. Lá ela reprovou: o Playwright usa o `headless_shell`, que **não tem
leitor** (`navigator.pdfViewerEnabled` é `false`) — e o painel, certo, não
montou o iframe. A prova supunha um mundo só. Hoje ela pergunta ao navegador
e confere o lado que valer, e ganhou uma cena que **força** o navegador sem
leitor, para esse mundo ser visto também numa máquina que tem leitor. Nele o
painel de antes baixava **até o PDF certo** (`download.pdf`), um terceiro caso
que o relato nem chegou a mostrar.

Prova: `documentos`, 42 conferências, **6 sabotagens e 6 pegas** (o painel de
antes inteiro, nos dois navegadores; o PDF sem perguntar o tipo; o texto de
volta no iframe; a prévia de mandar com o iframe próprio; o leitor ignorado).

**Mudou em 29/10, na bolha:** o PDF deixou de usar o iframe e ganhou a foto da
primeira página, desenhada pelo pdf.js — com ou sem o leitor do navegador, e
também o PDF servido sem tipo. O que esta seção conserta continua consertado
(nenhum iframe nasce numa bolha). O iframe ficou só na prévia antes de mandar
um anexo. Ver "A prévia do PDF, como a das imagens (29/10)"; as conferências
de `documentos` que pediam o iframe foram invertidas.

## As atualizações do banco — o que a ponte fez ao subir (08/10)

Pedido do Rodrigo: *"pode seguir com os scripts automáticos"* — parar de colar
SQL. Desde 08/10 a ponte aplica sozinha os scripts de `sql/automaticos/` ao
subir (ver "Ligar no escritório" no CLAUDE.md dela). Até ali, a resposta de
"deu certo?" era a última linha que o Rodrigo via no editor da Supabase; agora
ninguém vê o script rodar, e **o log da ponte é o lugar onde este projeto já
perdeu dois avisos**. Então quem administra lê aqui.

**Quem responde é a PONTE** (`GET /scripts/estado`, só para `admin` E `ativo`),
e não o banco: os defeitos mais prováveis — a senha do banco errada, o endereço
errado — acontecem antes de a ponte alcançar o banco, e o banco não conta o que
nunca chegou a ele. A pergunta e as frases moram em `scriptsDoBanco.js`.

**Dois lugares, e o segundo só quando há o que fazer:**

| onde | o quê |
|---|---|
| Departamentos e acessos → **Atualizações do banco** (`AtualizacoesDoBanco.jsx`) | a situação da última subida, a frase e o motivo técnico da ponte, o que entrou nesta subida, o que ficou esperando, e a **conferência de cada script** |
| a faixa vermelha (`data-frase-dos-scripts`), **só para quem administra** | falhou, parou (script editado depois de aplicado), falta a configuração, configuração errada, não falou com o banco, scripts esperando no modo conferir — e a conferência que não fechou **num script desta subida** |

**Uma aba própria, e não uma seção no fim de "Departamentos e telefones":** a
faixa manda a pessoa para cá, e "lá embaixo da terceira lista" não se acha com
pressa. **O botão da faixa abre a administração JÁ nessa aba** (`abaInicial`).
Com a quarta aba, a fileira quebra em linha no celular (`flexWrap`).

**"Em dia", "desligada", "conferindo" e "esperando a outra ponte" não acendem
nada** — alarme que não pede ação se aprende a ignorar. **E a conferência que
não fechou acende só pelo script que entrou nesta subida:** a de antes já foi
dita na subida dela, e acender de novo a cada abertura seria a faixa que nunca
apaga. Na aba ela continua marcada, com o valor pintado (`data-valor-preocupa`:
`false`, "NÃO…", "rode o script…" — a convenção do LEIA-ME da ponte).

**A pergunta que falha não vira "em dia" nem "desligada"** — a armadilha nº 2
com outra roupa. A aba diz que não conseguiu perguntar, e a faixa não acende por
isso (a ponte fora do ar tem os avisos dela). **A ponte de antes desta tela**
(404, ou uma resposta sem `situacao`) é dita como tal, e não como erro.

**Os vinte colados à mão ficam RECOLHIDOS numa linha** ("20 scripts colados à
mão… (001 a 020)"): abertos, empurrariam para fora da vista o script de hoje,
que é o que se veio olhar.

**"Perguntar de novo" atualiza a faixa** (`aoSaber`): sem isso, quem lê "em
dia" na aba continuaria vendo a faixa da pergunta de quinze minutos antes.

**Pergunta-se pouco:** três segundos depois de abrir, depois de quinze em
quinze minutos — e de um em um enquanto a ponte diz que está conferindo ou que
vai tentar de novo. A resposta só muda quando a ponte sobe.

Prova: `as-atualizacoes-do-banco`, 38 conferências, **13 sabotagens e 13
pegas**, todas limpas — rodadas em CÓPIAS do repositório, cada uma com o seu
servidor da bancada (`cacheDir` próprio, porque o `node_modules` ligado por
atalho faria as cópias escreverem no mesmo `.vite`), e o arquivo de verdade
nunca foi tocado. A ponte é fingida pela prova; a de verdade, com um Postgres de
verdade, é provada no repositório dela (seção 51).

### Qual ponte está no ar (15/10)

Em 14/10 três PRs da ponte (os scripts 025, 026 e 027) foram mesclados à tarde,
e a Render **não publicou nenhum**: o serviço não tem um único evento naquele
dia. Na manhã seguinte o Rodrigo viu a lista do "Já tratei" na ordem antiga, e
esta aba dizia **"Em dia"**. Ela estava certa para a ponte que estava no ar,
que não conhecia script nenhum depois do 024 — e nada na tela dizia qual ponte
era essa. **Já tinha acontecido em 20/08.** Resolveu com o Manual Deploy.

**A ponte diz qual versão é** (`versao`, em `GET /scripts/estado`: o commit
inteiro, o ramo, o repositório, o nome do serviço na Render e o último script
da pasta), e **o painel pergunta ao GitHub** quais são as versões mais novas do
ramo dela. Os dois repositórios são públicos. Quem pergunta é o navegador de
quem administra, e não a ponte: o GitHub limita as perguntas sem senha **por
endereço** (60 por hora), e a Render sai para a internet por endereços que
muitos serviços dividem. Do escritório são umas quatro por hora por pessoa que
administra.

**Uma pergunta só, e pequena** (`/repos/{repo}/commits?sha={ramo}&per_page=20`,
sem os arquivos). É nela que se acha a versão no ar, o que veio depois dela, e
quando. A conta mora em `scriptsDoBanco.js` (`conferirNoGitHub`).

**A que não está na lista pode ser a que acabou de publicar (31/12).** A ponte
sobe em menos de um minuto e o GitHub guarda a lista por um minuto: na Ropelimi
a faixa disse "a Render não publicou" da versão recém-publicada. Fora da lista,
o painel pergunta por aquele commit; se ele é mais novo que a lista, é "a mais
nova".

**No alto da aba, antes da situação dos scripts**, porque é ela que dá sentido
ao resto: "em dia", embaixo, quer dizer em dia com ESTA ponte. E com versão
nova esperando, a caixa do "Em dia" passa a dizê-lo com todas as letras
(`data-em-dia-com-esta-ponte`) — era a confusão de 15/10, e a foto da primeira
escrita a mostrava de novo: "desatualizada" e, logo abaixo, "Em dia".

| o que se sabe | a aba diz | a faixa |
|---|---|---|
| é a mais nova do ramo | a versão, a data, o título e o selo **a mais nova** | nada |
| há mais nova, mesclada há menos de 20 min | **publicando** — pergunte de novo daqui a pouco | nada |
| há mais nova há mais de 20 min | **desatualizada**, as que faltam e como publicar | acende, para quem administra |
| mais velha que as 20 olhadas | **desatualizada** | acende |
| o GitHub não respondeu | a versão no ar e "não consegui conferir", **sem selo** | nada |
| a ponte não diz a versão | "é de antes desta linha existir" | nada |
| a ponte fora da Render | até qual atualização ela conhece | nada |

**Os 20 minutos contam da PRIMEIRA versão que falta**, e não da mais nova. Com
duas entregas seguidas, a segunda recém-mesclada esconderia a primeira, que já
devia estar no ar. E antes dos 20 minutos, estar atrás do GitHub é o normal de
toda entrega: acender ali seria o alarme que se aprende a ignorar.

**A hora é a do merge** (`committer`), e não a de quem escreveu (`author`), que
pode ser dias antes.

**O GitHub que não responde não vira "a mais nova"** — a armadilha nº 2 com
outra roupa. E não apaga o que já se sabia (`manterOQueSeSabia`): a faixa que
acendeu por uma ponte desatualizada continua acesa se a pergunta seguinte ao
GitHub falhar, **desde que seja a mesma ponte**. Trocou o commit, publicou, e o
que se sabia era da outra.

**A frase de publicar diz o nome do serviço** (`RENDER_SERVICE_NAME`), e o link
de cada versão usa o repositório que a ponte disse: escrito aqui, um comprador
com o repositório dele cairia no do escritório.

**A função que desce para a aba é estável** (`saberDosScripts`, num
`useCallback`). A aba pergunta de novo sempre que ela muda; feita de novo a
cada desenho, cada resposta redesenharia o painel e puxaria a pergunta
seguinte — à ponte e ao GitHub, sem parar. A prova tem uma conferência para
isso, e ela conta **três** perguntas ao abrir, e não duas: no desenvolvimento o
React monta a aba duas vezes. **Medido na sabotagem que a desfaz: 131
perguntas à ponte e 131 ao GitHub em poucos segundos**, e subindo.

**E a prova envelheceu a própria cena, na primeira escrita.** As horas dos
commits de mentira saíam do relógio do começo da prova; a cena do "mesclada há
cinco minutos" roda minutos depois, e leu "há 7 minutos". Hoje cada commit de
mentira marca a hora no relógio de quando é criado.

**Fica de fora, e é decisão:** a versão do próprio PAINEL. Ela separaria "a
Render não publicou o painel" de "o navegador está com o painel velho
guardado" (o Ctrl+Shift+R), mas são dois diagnósticos diferentes, e o de 14/10
foi na ponte.

Prova: `as-atualizacoes-do-banco`, agora com 86 conferências — o GitHub também
é fingido pela prova. **23 sabotagens e 23 pegas**, todas limpas, rodadas em
cópias, cada uma lida, e não só contada. Entre elas: o GitHub que falha virando
"a mais nova"; a conta pela versão mais nova, e não pela primeira que falta; a
hora do autor; o painel perguntando sem a versão da ponte; o aviso guardado de
uma ponte que já foi trocada; a função que desce para a aba refeita a cada
desenho; e o "Em dia" sem dizer com quem. A ponte que diz a versão é provada no repositório dela (seção 20).

## Pendências / próximos passos

- ~~Mídias em alta resolução~~ e ~~enviar anexos pelo painel~~ — **as duas foram
  feitas**, e esta lista ficou meses dizendo o contrário. Isso tem custo: em
  11/09 uma sessão leu a lista em vez do código e recomendou refazer o que já
  estava pronto. **Ao terminar algo daqui, risque na mesma entrega.**
  - Enviar: `enviarArquivo` cobre imagem, vídeo, áudio, documento e figurinha,
    com prévia local; o microfone grava por `MediaRecorder` (ogg/opus, webm de
    reserva). Vai para `fila_envio` e a ponte envia por `/send/media`.
  - Receber: a ponte baixa pela Uazapi e guarda no Storage (`anexos`). **Em
    aberto, e é empírico**: neste servidor as três rotas de download
    responderam 405 ao POST (medido em 11/09); as tentativas por GET entraram
    depois e ainda não foram confirmadas com anexo de verdade.
- Ícones da barra lateral (telefone, engrenagem) ainda são decorativos.
- **E-mails (Gmail)**: fase futura, fora do escopo atual.

## Preferências de design já acordadas

- Visual o mais parecido possível com o **WhatsApp Web** (cores, bolhas, layout) — a equipe já conhece.
- Modo claro e escuro, alternável.
- Textos da interface em português.

## O CRM do Zorvin (30/12)

Pedido do Rodrigo, para a Ropelimi, que não usa sistema de CRM: os contatos
"com o mesmo nome que eu os salvei no meu iPhone", em "um CRM dentro do
Zorvin". **Só aparece onde a ponte diz `crm: true`** (`CRM_PROPRIO=ligado`, ver
`sql/crm/LEIA-ME.md` lá): nas outras instalações não há botão, ficha nem
consulta. Quem tem Vantoro ou o sistema de alunos fica com a ficha de lá.

- **`Contatos.jsx`**: a tela, no lugar da lista e da conversa. Só quem
  administra traz a agenda. **`TrazerContatos.jsx`** confere primeiro e só muda
  no "Trazer". **`FichaDoCrm.jsx`** é a mesma ficha na tela e ao lado da
  conversa. As contas estão em `crm.js` e `crm-do-arquivo.js`.
- **O nome da agenda mora em `contatos.nome`**, e por isso a lista, a busca e o
  alto da conversa o mostram sem saber do CRM. O nome escrito no Zorvin
  (`nome_zorvin`) continua na frente. Quem impede o perfil do WhatsApp de
  apagá-lo é o gatilho do banco.
- Quem vê o contato vê a ficha: uma permissão por usuário muda só `contatos`.

Prova: `testes/o-crm-do-zorvin.mjs` (`ZORVIN_RETRATOS=pasta` guarda as telas).

## As provas rodavam duas vezes, e a franquia acabou

**MEDIDO em 28/09**, com a página de cobrança do GitHub aberta: **2.000 de
2.000 minutos usados**. E o efeito não foi um aviso — foi as provas **pararem
de rodar nos dois repositórios desde 25/09**, com os trabalhos falhando em
5 segundos, **sem log e sem passo nenhum**. Cara de defeito de código, e eu
cheguei a procurar defeito no código.

A conta que estourou:

| | tempo |
|---|---|
| painel, na PR | ~29 min |
| painel, **de novo** depois do merge | ~29 min |
| ponte, na PR | ~7 min |
| ponte, **de novo** depois do merge | ~7 min |
| **por entrega** | **~72 min** → 28 entregas/mês |

**A rodada do `push: main` saiu.** Ela existia por uma razão verdadeira — duas
PRs verdes separadas podem se somar numa `main` vermelha —, mas testava de
novo, minutos depois, o mesmo código que a PR tinha acabado de aprovar. E uma
proteção que se desliga sozinha por falta de minutos protege menos do que uma
que roda. Agora são ~36 min por entrega, ou ~55 entregas.

**O risco que ela cobria não ficou descoberto.** Entrou uma **rodada semanal**
(segunda de manhã) mais o disparo à mão, e ela pega o que a rodada de PR nunca
pegaria: uma versão nova de dependência quebrando a `main` parada — o
`package-lock.json` está no `.gitignore`, então `npm install` traz o que
houver no dia. Custa ~36 min/mês contra os ~1.000 que o `push` custava.

**A lição maior é a de sempre nesta casa, com outra roupa:** o alarme ficou
três dias desligado e ninguém soube. Ao mexer em qualquer coisa que AVISA,
pergunte quanto ela custa para continuar de pé — e o que se vê no dia em que
ela parar.

### E no mesmo dia o teto de 30 minutos matou a suíte inteira

O `timeout-minutes` da rodada estava em 30, com o comentário *"folga com
sobra"*. **Medido em 28/09:** a última rodada verde levou **28min41s** — 79
segundos de folga, e não sobra nenhuma. A entrega seguinte (uma prova nova
mais duas que cresceram) foi cortada aos **29min43s**, no meio da
`selos-em-rajada` — que é a **última** da suíte, porque `rodar.mjs` agrupa
por servidor (dev, sem-vantoro, producao) e não pelo alfabeto puro. Ela foi
cortada a segundos do fim. **Eu li errado da primeira vez** e escrevi aqui que
faltavam cinco provas: ordenei os nomes no alfabeto sem olhar como o corredor
agrupa.

**E o corte é o pior desfecho que existe aqui:** a conta paga os 30 minutos
inteiros e não responde nada. Não é economia — é gastar sem comprar. Pior, o
X vermelho por relógio é igual ao X vermelho por defeito de código, que é
exatamente o sintoma de 25/09 outra vez.

O teto foi para **45** e a rodada seguinte fechou em ~30 min; o comentário
diz o número medido em vez de um adjetivo. **Em 07/10 subiu para 60**: a
rodada do relatório do funil levou ~43 min, a dois do teto, e a auditoria
trouxe mais uma prova. **O teto não muda o que a rodada consome** — ela custa o tempo que a
suíte leva; ele só decide quando uma prova TRAVADA é derrubada. **Ao
acrescentar prova, olhe quanto a suíte já leva.**

**Medido em 13/10:** a rodada verde da PR da distribuição levou **49min41s** no
passo das provas. A prova do aviso do responsável acrescenta ~1 min (68 s aqui,
com o servidor), e a folga cai para **~9 min**, menos do que os ~15 que o teto
vinha guardando. Subir de novo é decisão do Rodrigo, como foi a de 07/10.

**E ele decidiu no mesmo dia: o teto foi para 75.** A rodada da PR do aviso
fechou em **50min59s** no passo das provas, confirmando a conta. Numa PR
própria, e não junto com a da cópia que estava rodando: cada pedido vai numa
PR nova, e empurrar ali teria cancelado a rodada em andamento
(`cancel-in-progress`).

**Medido em 22/10: a folga voltou a encolher.** As rodadas verdes do #281, do
#283 e do #282 levaram **65, 66 e 67 minutos** do começo ao fim, contra 56 a
58 entre 15 e 19/10: a suíte cresceu uns 10 minutos numa semana. A prova da
sessão que acaba soma uns 2, e a folga para o teto de 75 cai para uns 6.
**Subir de novo é decisão do Rodrigo**, e ficou perguntado a ele.

**E ele decidiu no mesmo dia: o teto foi para 90.** A rodada do #284, já com
a prova da sessão, levou **68min11s**, confirmando a conta. Numa PR própria,
como em 13/10.

**E a franquia de minutos deixou de ser o risco.** Os dois repositórios são
públicos, e o GitHub não cobra os minutos de rodada em repositório público. O
que corta uma rodada agora é só o teto.

### E as provas passaram a rodar em três máquinas (23/10)

Pedido do Rodrigo, logo depois do teto de 90: *"Pode dividir as provas em três
computadores"*. Numa máquina só, a rodada do #285 levou **67min37s** no passo
das provas. Agora são três máquinas ao mesmo tempo, cada uma com uma parte, e a
espera é a da parte mais lenta: **uns 23 minutos pela conta** (22,5 de provas,
mais menos de um minuto para instalar tudo).

**Quem divide é `testes/rodar.mjs`**, com `PROVAS_PARTES` e `PROVAS_PARTE`.
Sem as duas variáveis, ele roda tudo, como sempre. `PROVAS_PARTES=3 node
testes/rodar.mjs --listar` mostra as partes sem rodar nada; com
`PROVAS_PARTE` junto, mostra o que aquela máquina rodaria.

**A divisão é pelo TEMPO de cada prova**, guardado em
`testes/tempos-das-provas.json`. A mais demorada vai primeiro, sempre para a
parte com menos tempo até ali. Com os tempos do #285:

| como dividir | as três partes | a espera |
|---|---|---|
| uma a uma, pelo alfabeto | 20,6 · 19,6 · 27,3 min | 27,3 |
| **pelo tempo** | 22,5 · 22,5 · 22,5 min | **22,5** |

**A tabela não é uma lista de provas**, e é isso que a deixa fora da armadilha
que o comentário do `rodar.mjs` conta (a prova esquecida numa lista escrita à
mão não rodava). Quem diz o que roda continua sendo a pasta:

- a prova nova, ainda sem tempo na tabela, roda com o tempo do meio (a
  mediana);
- a que saiu da pasta e ficou na tabela é ignorada;
- **tabela velha só desequilibra as partes**, e nunca deixa uma prova de fora.

**As máquinas não conversam.** Cada uma faz a conta inteira, sozinha, e roda a
sua parte. A conta só depende da pasta e da tabela, que são as mesmas no mesmo
commit, e todo empate é desfeito pelo nome. Antes de rodar, ela confere que
toda prova caiu numa parte só.

**O que não se entende, recusa** (código 2, com a frase): a parte sem o total,
um número fora da faixa, a variável que chega VAZIA, a parte junto com nome de
prova, a parte sem prova nenhuma, a tabela que não abre ou tem um tempo que não
é número. Uma parte mal configurada que rodasse tudo deixaria a rodada três
vezes mais lenta; uma que não rodasse nada ficaria verde.

**No GitHub (`provas.yml`):**

- **qual parte é cada máquina vem de `strategy.job-index`**, e não dos números
  da matriz. O `job-index` é sempre 0, 1, 2, sem pular nem repetir: uma matriz
  escrita `[1, 1, 3]` poria duas máquinas na parte 1 e nenhuma na 2. E a conta
  só é feita depois de conferir que o número veio: no shell, `$(( + 1))` vale
  1;
- **`fail-fast: false`**: uma parte que reprova não cancela as outras, e a
  rodada mostra todas as provas vermelhas de uma vez;
- **a verificação "Provas do painel" continua existindo, com o mesmo nome**,
  agora juntando as três partes. Uma regra do repositório que exija as provas
  procura por este nome (daqui não dá para ver se há uma: a leitura dá 403);
- **ela roda com `always()`, e não com `!cancelled()`**: para o GitHub, uma
  verificação PULADA conta como aprovada, e numa rodada cancelada a PR ficaria
  verde sem as provas terem terminado;
- **o teto de 90 é por máquina**, e ficou. Baixá-lo é decisão do Rodrigo.

**Refazer a tabela:** cada parte termina com a linha *"Tempos desta parte, em
segundos"*, seguida de um JSON. Os três JSONs de uma rodada, juntos, são a
tabela inteira. E eles se leem daqui: o `get_job_logs` devolve no máximo as
**últimas 5000 linhas**, e o log de uma parte tem um terço das ~6000 de antes.

**Foi esse corte que deixou dez provas sem tempo.** A rodada de uma máquina só
tinha 5965 linhas, e as 965 do começo não vieram. Essas dez foram medidas aqui
e escaladas para a soma que o log mostrava (7min18s, do começo do passo até a
11ª prova). A máquina da sessão tem quase a velocidade da do GitHub: 17,9 s
contra 17,3 na mesma prova.

**Medido em 02/11: a rodada passou a levar uns 38 minutos**, e não os ~23 da
conta de 23/10. Na da #304 as três partes levaram 35, 37 e 37 minutos no
passo das provas — equilibradas: quem cresceu foi a suíte, de ~68 para ~110
minutos somados em dez dias. As seis rodadas de 01 e 02/11 levaram de 37 a 40
minutos do começo ao fim, e cada parte continua longe do teto de 90.

**E em 27/11 passaram a ser cinco máquinas**, a pedido do Rodrigo (*"Pode
fazer, muda para 5 computadores"*). Com três, cada parte levava de 35 a 40
minutos. Com cinco, a conta dá uns 22 minutos de provas mais um de preparo
por máquina. Mudou só a matriz do `provas.yml` (`parte: [1, 2, 3, 4, 5]`):
`rodar.mjs` divide por quantas máquinas o GitHub disser (`job-total`), e
`as-provas-em-partes` lê o número da matriz e confere a divisão com ele (e
reprova se a matriz não tiver as cinco). A verificação "Provas do painel"
continua juntando todas, com o mesmo nome.

**E no mesmo dia, oito**, também a pedido do Rodrigo (*"Se realmente for
melhor para ganharmos tempo sem perder a qualidade, pode fazer"*). Pela
tabela de tempos, cada parte cai de ~33 para ~20,5 minutos de provas, mais o
preparo de cada máquina. As provas são as mesmas; a matriz é
`parte: [1, 2, 3, 4, 5, 6, 7, 8]`, e `as-provas-em-partes` confere as oito.
O GitHub roda até 20 máquinas ao mesmo tempo na conta: duas entregas do
painel juntas usam 16, e a da ponte, 1.

**A máquina ficou escrita: `ubuntu-24.04`, e não `ubuntu-latest` (11/11).**
Naquele dia o GitHub passou o `ubuntu-latest` para o Ubuntu 26.04. **Trocar de
máquina é uma decisão**, e não algo que o GitHub decide por nós no meio de uma
entrega; a ponte já fixava a 24.04, e é nela que todas as rodadas verdes
rodaram.

**E o navegador instala sem os pacotes do Ubuntu, quando eles não vêm
(11/11).** No mesmo dia as máquinas do GitHub deixaram de resolver os
servidores de pacotes do Ubuntu ("Temporary failure resolving
'azure.archive.ubuntu.com'"), e o `playwright install --with-deps` morria
baixando fontes. As três partes da PR #333 caíram ali três rodadas seguidas,
sem nenhuma prova rodar. **Eu culpei o Ubuntu 26.04 primeiro, e estava
errado**: com a 24.04 fixada, a rodada seguinte caiu igual. Hoje o passo tenta
com `--with-deps` e, falhando, baixa só o navegador, com um aviso na rodada.
As bibliotecas que o Chromium exige já vêm na máquina (o apt as lista como
"already the newest version"); o que faltava eram fontes de outras escritas
(japonês, chinês, tailandês, cirílico), que nenhuma prova usa. A Liberation
Sans, que desenha a Arial dos botões, e a de emoji também já vêm. **Antes de
culpar uma versão, confira se a mesma falha aparece sem ela.**

Prova: `as-provas-em-partes`, 40 conferências. Ela chama o próprio `rodar.mjs`,
**sempre com `--listar`**, e confere as partes, cada máquina, as recusas, a
tabela velha e as três linhas do GitHub. **15 sabotagens, 14 pegas e uma que
vaza com razão**, todas rodadas em cópias e lidas uma a uma:

- cada máquina rodando tudo;
- a parte errada (uma a mais);
- uma a uma pelo alfabeto;
- a variável vazia valendo como não ter vindo;
- sem conferir a parte que passa do total;
- a prova sem tempo ficando de fora;
- o empate decidido na sorte;
- a máquina rodando na ordem da conta;
- `--listar` com a parte rodando de verdade;
- o juntador com `!cancelled()`;
- sem `fail-fast: false`;
- a parte tirada da matriz;
- sem recusar a parte vazia;
- sem conferir os valores da tabela;
- **e a que vaza:** tirar a conferência de dentro do `rodar.mjs` (toda prova
  numa parte só). Com a divisão certa, ela não tem o que pegar. Ela é a
  segunda guarda, e a prova confere o resultado: tirada junto com a divisão
  certa (a sabotagem da prova sem tempo), a prova pega.

**A sabotagem do `--listar` que roda de verdade travou em vez de reprovar, e
ensinou duas coisas.** A prova ocupa a porta da bancada quando roda sozinha,
para uma chamada que passe do `--listar` parar ali ("Já tem alguma coisa
respondendo…") em vez de subir servidor. Mas ela chamava com `spawnSync`, que
para o próprio processo enquanto espera: a porta ocupada não respondia, e a
chamada ficou esperando até o fim do prazo. Hoje a chamada é assíncrona, e a
sabotagem é pega em segundos. E a chamada esperando deixou um processo de pé
depois de a cópia ser apagada. **Depois de uma rodada de sabotagens, confira
com `ps` que nada ficou rodando.**

## Marcar como lida também no WhatsApp (30/12)

Pedido do Rodrigo: *"Quando eu marcar uma mensagem como lida no Zorvin, dá para
fazer ela ser lida também no WhatsApp?"* O contato vê os tiques azuis.

- **Só no "Marcar como lida"**, nos três lugares dele (o cabeçalho, o ⋮ da
  conversa e o menu da lista): `marcarLidaPeloBotao` e `marcarNaoLida`. Abrir a
  conversa não marca nada. Ao RESPONDER, quem marca no WhatsApp é a própria
  resposta, na ponte: `marcarLida` não chama a rota.
- **O banco primeiro, o WhatsApp depois** (`src/lidaNoWhatsapp.js`). A falha de
  lá não desfaz a marca daqui, e a tela diz.
- **Ligado em todos desde 31/12** (a ponte desliga com
  `LIDA_NO_WHATSAPP=desligado`): o `/vantoro/status` diz `lida_no_whatsapp`, e sem isso a chamada nem sai.
- "Marcar como não lida" vai também (`marcarNoWhatsapp(id, false)`). O "não
  lida" marcado no celular chega pela ponte, que grava no banco: aqui é só o
  tempo real de sempre.
- A prova é `marcar-como-lida-no-whatsapp`.

## Selecionar várias conversas e marcar como lidas (02/01)

Pedido do Rodrigo: *"Precisa ter uma opção no Zorvin de selecionar mais de uma
conversa, várias ao mesmo tempo, para poder marcar como lida em massa"*.

- **Três entradas:** o ⋮ do topo ("Selecionar conversas"), o ⌄ da conversa
  ("Selecionar várias") e, no toque, segurar o dedo nela. A barra da seleção
  fica no lugar da busca e dos ícones. Trocar de telefone, aba ou filtro sai.
- **Não é o "Marcar todas como lidas" que saiu em 12/11:** aquele marcava o
  telefone inteiro num toque. O "Todas as não lidas" daqui só ESCOLHE, no
  máximo 50, e quem marca é o botão.
- **O banco em blocos de 10, o WhatsApp uma a uma** (`lidasEmMassa.js`), pela
  rota `/conversa/lida` de sempre: a ponte não mudou. Três recusas seguidas num
  telefone param o resto dele. O que falhou fica na tela com o nome.
- **Só avisa o WhatsApp da que ESTE gesto zerou** (`nao_lidas > 0` no recorte).
- A fila do WhatsApp mora na aba: ela segura a recarga sozinha, e fechar a aba
  no meio pergunta antes.
- A prova é `selecionar-varias-conversas` (`ZORVIN_RETRATOS=pasta` guarda fotos).

### E finalizar várias (02/01)

*"Aproveita e inclui a opção de finalizar em massa também"*. O botão "Finalizar"
fica ao lado, só onde a conversa o tem (script 028 e os assuntos).

- **Onde se pede assunto** (Canaverde e UNG), a janela de sempre, com `lote`: o
  assunto marcado vale para todas. **Onde não se pede** (Ropelimi), uma pergunta
  com a quantidade, na própria barra.
- **Cada uma é relida antes** (`finalizarNoBanco`): a que recebeu mensagem
  depois do clique não é finalizada, e a tela diz qual; a que o colega já
  finalizou não ganha outro registro.
- Nenhuma mensagem sai, e o selo de não lida não muda: são dois botões.
- A prova é `finalizar-varias-conversas`.

## No grupo, o nome que foi salvo (02/01)

Pedido do Rodrigo, na Ropelimi: *"dentro de grupo, percebi que o nome do contato
não está aparecendo o nome que foi salvo, mas sim o nome que está no perfil do
WhatsApp do contato"*. A mensagem de grupo só tinha o nome do perfil
(`enviado_por`), e o painel nunca perguntava por `contatos`.

- **O nome é buscado na hora de mostrar** (`src/nomesDoGrupo.js`), pelo número
  de quem escreveu (`mensagens.autor_numero`, script 105 da ponte). Nada do que
  está gravado muda: vale nas antigas, e a troca de nome também. Sem nome salvo,
  fica o do perfil. Sem o número, vale o perfil, se só um do grupo o tem.
- **Onde aparece:** acima da mensagem, na citação (que dizia o nome do grupo, ou
  "Você" na de um terceiro), na faixa "Respondendo", no "@" recebido, na prévia
  da lista e no menu do "@" (que acha também pelo perfil).
- **Com o CRM e com o Vantoro** (`nomesNoGrupo`, no Painel; *"Na Canaverde
  também"*). No CRM, o nome é o salvo no celular; com o Vantoro, o do cadastro
  ou o escrito no Zorvin (`nomeSalvo`): ali `contatos.nome` é só o do perfil.
  Nas outras instalações nada muda nem é lido.
- A tabela do grupo é relida a cada abertura dele.

Prova: `o-nome-salvo-no-grupo`.

## Fluxo de trabalho — PRs (REGRA IMPORTANTE do Rodrigo)

- **Cada entrega/pedido deve ir numa PR NOVA.** Nunca reutilizar nem estender uma PR já mesclada.
- **Mesclar não pede o OK dele** — dito em 01/11, depois de duas PRs verdes
  passarem horas esperando um OK: *"Não fica me pedindo ok, sempre que estiver
  tudo certo é só mesclar, não precisa de permissão para isso."* "Tudo certo"
  quer dizer: as provas verdes no último commit da PR, sem conflito com a
  `main`, e nenhum comentário ou revisão esperando resposta. Com PR nos dois
  repositórios, **a da ponte entra primeiro**. Mesclou, conta-se a ele o que
  entrou no ar, e a versão que o leva ("v3.15", no pé do menu ⋮: o número da
  PR em centenas). ~~E o Ctrl+Shift+R, quando faz diferença~~: desde 05/11 a
  aba se atualiza sozinha, num momento sem ninguém.
- **O que continua sendo dele é a decisão sobre o conteúdo**, e não o merge:
  o som que ele precisa ouvir antes (ver "A galinha — e a quinta tentativa de
  sintetizar bicho (01/10)"), e o script que reescreve dado de produção sem
  volta. O merge publica sozinho e o script roda na subida, então a pergunta
  vem ANTES (ver "As senhas voltam ao histórico (script 039, 29/10)", no
  CLAUDE.md da ponte). Com uma pergunta dessas em aberto, não está "tudo
  certo".
- Mesclada a PR, a rodada seguinte é **sempre uma PR nova** (não empilhar em cima da anterior).
- Fluxo por rodada: recomeçar a branch a partir da `main` mais recente
  (`git fetch origin main && git checkout -B <branch> origin/main`), aplicar a mudança,
  commit, push, **abrir uma PR nova**, esperar as provas ficarem verdes e mesclar.
- Passo a passo (SQL, o que conferir depois de publicar, etc.) vai **no chat**, não na descrição da PR — o Rodrigo não lê a descrição para instruções de setup.
- **O SQL pelo conector do Supabase roda sem pedir permissão a ele** — dito em
  26/10: *"Sempre que for para executar o SQL, não precisa me pedir permissão,
  pode sempre fazer."* **E de novo em 01/11, pedindo que ficasse guardado:**
  *"sempre que precisar rodar alguma consulta no banco de dados, não precisa
  ficar pedindo permissão. Só faz!"* Também não se avisa antes: roda-se, e
  conta-se depois o que foi feito, quando fizer diferença. O que isso não muda: **mudança de estrutura** (tabela,
  coluna, regra) continua indo por `sql/automaticos/`, no repo da ponte, que é
  o que mantém o banco e o código dizendo a mesma coisa; **correção de dados**
  se faz olhando antes o que vai mudar e contando a ele depois o que mudou; e
  a consulta é **pequena, uma pergunta de cada vez** — a pesada atrasa o
  webhook do escritório. Ver "Mandar SQL para o Rodrigo", no CLAUDE.md da
  ponte.
