# Ficha de RPG

App de PC (Windows) de ficha de personagem de RPG de mesa: várias fichas
editáveis, HP/mana, abas/categorias criáveis, itens com imagem e CD, busca,
mapas e imagens — igual ao painel web, mas rodando no computador de cada
player, **sem vínculo com a ficha de ninguém e sem sincronizar com servidor
nenhum**. Cada player baixa, usa do seu jeito e os dados ficam salvos
localmente no PC dele.

## Download

Baixe o ZIP da versão mais nova na página de **Releases** deste repositório:
https://github.com/sevblackjones/ficha-e-dados-rpg/releases

Arquivo: `Ficha-de-RPG-Windows.zip` (menos de 1 MB).

## Como abrir

1. Extraia o ZIP inteiro para uma pasta (ex.: `Documentos\Ficha de RPG`).
   Não abra o programa de dentro do ZIP.
2. Dê dois cliques em **Ficha de RPG.exe**.
3. Se o Windows mostrar o aviso azul do SmartScreen, clique em
   "Mais informações" → "Executar assim mesmo" (o app não tem assinatura
   digital paga; é normal em apps independentes).
4. Requer o WebView2 Runtime, que já vem no Windows 11 e na maioria dos
   Windows 10 atualizados.
5. Mantenha `Ficha de RPG.exe`, `resources.neu` e a pasta `.storage`
   (criada ao usar) sempre juntos; para mover, mova a pasta inteira.

## Dado

Logo abaixo de HP/mana tem o dado da ficha: o botão padrão é só o
**Rolar 1d20**, com contador de **bônus** (−/+ e campo editável) e o
resultado mostrando dado + bônus = total. Crítico natural 20 sai
dourado em destaque e falha natural 1 sai vermelha.

Precisa rolar vários de uma vez (ex.: o mestre pediu 5d20 pra 5
inimigos)? Sobe a **quantidade** (1–20) ao lado do bônus: o botão vira
**Rolar 5d20**, o mesmo bônus vale pra cada dado e o resultado mostra
a **sequência exata na ordem** — Dado 1, Dado 2, ... — cada um com
valor + bônus = total.

**Qualquer outro dado já existe por padrão, de 1d2 até 1d1.000.000** —
não precisa criar nem configurar nada. Embaixo do Rolar Nd20 tem a
**rolagem rápida**: digita só os lados (ex.: `12345`, usa a quantidade
acima) ou a rolagem inteira (ex.: `5d12345`, o N vale só nesta
rolagem) e rola na hora, sem salvar botão nenhum. Aceita ponto de
milhar (`2d1.000.000`) e Enter rola também.

O **+ Adicionar dado** é só pra salvar **atalho** dos dados que tu usa
sempre (ex.: 1d4, 1d6, 1d100, 1d5 ou até 1d1000000): informa os lados
(2–1.000.000) e um nome opcional e nasce o botão **Rolar Nd4/Nd5/...**
(conforme a quantidade), salvo na ficha e no backup. Dá pra criar
vários, editar com ✎ e apagar com 🗑 sem apagar o histórico — e
apagar o atalho não tira o dado, que continua na rolagem rápida.
Quantidade, bônus, sequência e animação valem igual pra padrão,
rápida e atalho; crítico/falha/evento continuam só no d20 natural —
tirar o máximo/mínimo em qualquer outro dado não mexe no contador.
Fichas de versões anteriores mantêm os atalhos salvos e todo o
histórico.

O dado salta na tela com rotação 3D, quiques, sombra, anel de impacto
e rastro de partículas. No **20 natural** abre um **sol ☀️ de asas
douradas** sobre o dado (asas de luz abrindo, raios girando, confete e
vibração); no **1 natural** surge uma **caveira 💀** com brilho
vermelho, tremida, fumaça e vibração longa. Na rolagem múltipla os
dados saltam um por vez, na ordem, e cada crítico ganha o seu efeito
quando pousa. Com "reduzir movimento" ligado no sistema, o resultado
sai direto, sem animação.

O **contador de evento (0/5)** soma +1 a cada crítico natural no d20
(20 ou 1, contador único) — inclusive no meio de uma sequência, com a
contagem continuando nos dados restantes. No 5º crítico dispara o
evento — positivo se foi 20, negativo se foi 1 — com intensidade
rolada em 1d100, e o contador zera. Quantidade, bônus, contador,
atalhos de dado e histórico das últimas rolagens (com a sequência
completa, inclusive das rolagens rápidas) ficam salvos localmente,
por ficha, e vão junto no backup.

## Importar uma ficha

Use **Importar backup** dentro do app. Aceita:

- backup exportado pelo próprio app (**Exportar backup**);
- JSON de ficha exportado do painel web (personagem, HP/mana, categorias e
  itens completos).

Se já existir uma ficha com o mesmo nome, ela é substituída sem duplicar;
as outras fichas são preservadas.

## Pedir melhoria / reportar problema

Quer que adicione alguma coisa ou arrume algo — na ficha ou no dado?
Usa o botão **💬 Pedir melhoria / reportar problema** (topo e rodapé do
app): abre o formulário oficial aqui no GitHub, já preenchido com a
versão. Nenhum dado da tua ficha vai junto. No Discord é igual: digita
`sugestao <teu pedido>` ou `problema <o que quebrou>` no chat, ou usa
`/sugestao`.

## Atualizar

Toda atualização sai aqui no GitHub, como uma nova **Release** com o ZIP.
O app verifica sozinho ao abrir (e no botão **Verificar atualização**):
se houver versão nova, ele avisa e mostra o link de download. Aí é só
baixar o ZIP novo, extrair por cima da pasta do app e abrir de novo —
os dados salvos continuam lá. Sem internet, o app funciona normal e só
não verifica.

A versão atual aparece no rodapé do app, ao lado dos botões de backup.

## Para quem desenvolve

- Interface: `app.js` + `styles.css` + `index.html` (sem framework).
- Dado: lógica pura em `dice.js` (testes em `test-dice.js`, rodar com
  `node test-dice.js`).
- Pedidos/problemas: `feedback.js` (botão no app, formulário oficial).
- Atualização: `update-config.js` (versão e repositório) e
  `update-check.js` (consulta a última release do GitHub).
- Empacotamento Windows leve: Neutralino em `neu/` (usa o WebView2 do
  Windows; o pacote final fica abaixo de 1 MB).
- Publicação de nova versão: ver `PUBLICAR.md`.
- Histórico de versões: ver `CHANGELOG.md`.

## Licença

MIT — ver `LICENSE`.

## 🎲 Dado do Sol Obscuro (bot do Discord)

O bot de dados do Discord fica na pasta [`dado-discord/`](dado-discord/README.md) deste repositório (**ficha-e-dados-rpg**): digite `1d20`, `5d20`, `2d20+5 3d6` ou `1d20-1d6` no chat — todas as combinações já vêm programadas (1–100 dados, lados 2–1.000.000), com sequência na ordem, ☀️ no 20, 💀 no 1, contador de evento 0/5 e GIF animado.

## Versão final v3.0.0

Ao abrir, o app pergunta **Mestre ou Player** (modo lembrado, botão pra trocar). A **Aba do Mestre** cria NPCs, habilidades, eventos e monstros e clona fichas, no mesmo layout da ficha do Lelouch. Lista completa de todas as funções em [`FUNCOES.md`](FUNCOES.md).
