---
name: video-aula-animada
description: Monta uma vídeo-aula curta e animada (1 a 3 minutos, 16:9) a partir de um roteiro em JSON, com imagens, rótulos que aparecem na hora certa, contas linha a linha, gráfico de barras, cartões de conceitos, legenda e narração automática gratuita (voz do próprio computador) ou gravada pelo aluno. Usa o Remotion, gratuito para estudantes. Use quando o aluno pedir para fazer um vídeo explicativo de um conceito (fisiologia, farmacologia, bioquímica, saúde coletiva), transformar um resumo em vídeo, ou adaptar o exemplo do débito cardíaco.
---

# Vídeo-aula animada

O modelo em `modelo/` já vem com um exemplo pronto: o débito cardíaco. O aluno troca o roteiro e as imagens, e o
vídeo sai com o mesmo padrão visual.

## Preparar o computador (uma vez)

O aluno não precisa abrir terminal: você (o agente) roda os comandos e pede permissão quando o app exigir.

1. Conferir se o Node.js LTS está instalado (`node --version`); se não estiver, oriente o aluno a instalar pelo
   site nodejs.org.
2. Copiar a pasta `modelo/` para um lugar de trabalho do aluno e rodar `npm install` dentro dela.
3. Para o aluno ver e ajustar ao vivo: `npm run estudio` (abre o Remotion Studio no navegador com o exemplo).
4. Para gerar o arquivo: `npm run narracao` e depois `npm run video`. O vídeo sai em `saida/aula.mp4`, com som.

## Como montar uma aula nova

Trabalhe com o aluno nesta ordem, sem pular etapas:

1. **Conceito e fonte.** Peça o conceito e o livro ou artigo de referência. Todo número do vídeo vem dessa fonte,
   e não da memória do modelo de IA. Refaça as contas antes de colocar no roteiro.
2. **Roteiro falado.** Escreva o texto de cada cena como será dito em voz alta, em frases curtas. Cinco a nove
   cenas dão de 1 a 2 minutos. Um conceito por cena.
3. **Imagens.** Coloque em `public/`. Use desenho próprio, imagem com licença aberta (citar o autor) ou imagem
   gerada por IA (declarar no fecho, por exemplo "Ilustração gerada por IA"). Imagem de IA erra anatomia com
   frequência: confira contra o livro antes de usar e descarte a que estiver errada.
4. **Preencher `public/roteiro.json`** com os tipos de cena abaixo.
5. **Conferir no Studio** (`npm run estudio`) se cada rótulo aponta para a estrutura certa e se nada fica
   escondido atrás da legenda.
6. **Narrar** (`npm run narracao`), a não ser que o aluno tenha gravado a própria voz (ver Narração).
7. **Gerar o vídeo** (`npm run video`). No fim, o próprio comando confere se o vídeo tem trilha de áudio
   (`confere-audio.mjs`, sem precisar de FFmpeg) e para com erro se estiver mudo. Vídeo sem áudio só a pedido do
   aluno, com `npm run video-mudo`.

## Tipos de cena

Cada cena tem `tipo`, `duracao` (em segundos) e `legenda` (o texto falado). Os elementos entram no segundo
indicado em `em`, contado do início da cena.

| tipo | serve para | campos |
|---|---|---|
| `imagem` | mostrar a estrutura real | `imagem`, `titulo`, `subtitulo`, `pulso` (batimentos por minuto, faz a imagem pulsar), `rotulos` [`em`, `texto`, `x`, `y`], `destaque` [`em`, `texto`, `subtexto`] |
| `conta` | fórmula e cálculo passo a passo | `titulo`, `linhas` [`em`, `texto`, `resultado`: true pinta de âmbar] |
| `barras` | comparar valores | `titulo`, `unidade`, `barras` [`em`, `rotulo`, `valor`] |
| `cartoes` | dois a quatro conceitos lado a lado | `titulo`, `itens` [`em`, `nome`, `descricao`] |
| `fecho` | créditos e referência | `linhas` [`em`, `texto`] |

**Rótulos:** `x` e `y` são frações da imagem original (0 a 1, a partir do canto superior esquerdo). Para achar o
ponto, abra a imagem, meça a posição em pixels e divida pela largura e pela altura dela. O modelo recalcula o
ponto para a tela, então a imagem pode ter qualquer proporção. Imagem larga preenche a tela e perde um pouco das
bordas; imagem vertical ou quadrada aparece inteira, com fundo escuro dos lados. Confira no Studio. O texto
do rótulo aparece à esquerda, então deixe o lado esquerdo da imagem livre.

**Barras:** pelo menos uma barra com valor maior que zero. Sem isso, o modelo para com uma mensagem de erro.

**Cores:** uma cor para cada função, a mesma no vídeo todo (âmbar para resultado, verde-azulado para rótulo,
vermelho para a barra). Para trocar, acrescente `"cores": {"resultado": "#..."}` no roteiro.

## Narração

- **Automática e gratuita (padrão):** `npm run narracao` lê a `legenda` de cada cena com a primeira voz pt-BR do
  próprio computador, sem internet e sem chave. Foi testada no Windows (voz Microsoft Maria); no Mac o caminho
  existe, com o comando `say`, mas ainda não foi testado: se der erro no Mac, grave a própria voz. Grava
  `public/narracao/cena-NN.wav`, põe o campo `audio` em cada cena e ajusta `duracao` ao tamanho da fala, sem
  deixar a cena terminar antes do último elemento que entra nela nem abaixo de `duracao_minima`, se a cena tiver
  esse campo. Cena sem legenda precisa de `duracao`. Tudo é gerado num rascunho e só trocado quando todas as
  cenas dão certo. Antes de narrar de novo um projeto que já tem narração, diga ao aluno que o roteiro e os
  áudios atuais vão para `narracoes-anteriores/` (uma pasta por execução, com data), de onde voltam copiando
  `roteiro.json` e a pasta `narracao` para `public/`; a pasta `public/narracao/` é trocada inteira (não guarde
  outros arquivos nela). Depois de mudar o texto de uma cena, rode de novo: uma cena com `audio` antigo e
  legenda nova tem a fala cortada ou desencontrada. Se faltar voz pt-BR, o script diz onde instalar.
- **Sem narração** (só se o aluno pedir): a legenda conduz o vídeo. Com só o campo `legenda`, o texto é dividido
  em trechos iguais ao longo da cena. Ajuste `duracao` para dar tempo de ler (cerca de 3 palavras por segundo).
- **Com a própria voz:** grave a leitura do roteiro inteiro no celular, salve como `public/narracao.mp3` e
  acrescente `"narracao": "narracao.mp3"` no roteiro (com esse campo, os áudios automáticos das cenas não tocam,
  para não sobrepor). Meça no áudio quanto dura cada cena e copie para `duracao`.
  A divisão automática da legenda não acompanha pausas nem mudanças de ritmo. Para a legenda andar junto com a
  voz, troque `legenda` por `legenda_trechos`: `[{"em": 0, "texto": "O coração bate"}, {"em": 1.8, "texto":
  "cerca de setenta vezes por minuto"}]`, com o segundo em que cada trecho começa a ser falado. Faça o mesmo com
  os `em` dos rótulos e das linhas.
- Voz sintética ou clonada, só a própria e com o serviço escolhido pelo aluno. Nunca a voz de outra pessoa.

## Regras que não mudam

- **Nenhum dado nem imagem de paciente.** Isso vale também para foto de exame, prontuário ou caso real, mesmo sem
  nome.
- **Todo número tem fonte, no estilo Vancouver** (o da área da saúde). A cena onde o número aparece pela
  primeira vez traz a chamada numérica entre parênteses, por exemplo no título: `"titulo": "Volume sistólico
  (1)"`. O fecho lista as referências na ordem das chamadas, por exemplo: `1. Hall JE, Hall ME. Guyton e Hall:
  tratado de fisiologia médica. 14a ed. Rio de Janeiro: GEN Guanabara Koogan; 2021.` A mesma fonte, citada de
  novo, repete o mesmo número.
- **Imagem gerada por IA vem declarada** no fecho.
- **O texto descreve o conceito,** sem frase de efeito e sem exagero.
- **Licença:** o Remotion tem licença própria, gratuita em alguns casos e paga em outros. Para o trabalho de
  aula do aluno, como pessoa física, é gratuito. Uso por empresa, instituição ou órgão público depende das
  condições publicadas em remotion.dev/license: confira lá antes de usar fora da aula.
- **Rede:** as fontes Rubik e Public Sans são baixadas do Google Fonts na hora de gerar o vídeo, então gere com
  internet.

## Se der erro

- `npm` não encontrado: o Node.js não foi instalado ou o terminal foi aberto antes da instalação. Feche e abra
  de novo.
- A tela fica preta numa cena: o nome da imagem no roteiro está diferente do arquivo em `public/`.
- JSON inválido: falta vírgula entre as cenas, ou há vírgula sobrando depois da última. O Studio mostra a linha.
