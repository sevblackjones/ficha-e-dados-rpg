# Changelog — Ficha de RPG

## 3.0.0 — 2026-12-27 (versão final completa)

- **Escolha Mestre ou Player ao abrir** (“Tu vai jogar como…?”), modo
  lembrado e botão flutuante pra trocar quando quiser.
- **Aba do Mestre** no mesmo layout da ficha do Lelouch: criar, buscar,
  editar e apagar Personagens/NPCs, Habilidades, Eventos e Monstros,
  com contadores, e **clonar ficha** (cópia independente, original
  intacta, registrada nos NPCs).
- Versão final completa sem esquecer nenhuma função: ficha do player,
  dado saltando com bônus/+/🗑/☀️20/💀1/múltiplos na ordem/
  1d2–1d1.000.000/contador 0/5, bot do Discord com todas as
  combinações e GIF, 💬 pedir melhoria/reportar, notificação de nova
  versão, segurança reforçada e manuais. Lista completa em
  `FUNCOES.md` (46 funções). Bot: Dado do Sol Obscuro v1.3.0.

## 2.10.0 — 2026-12-27

- **💬 Pedir melhoria / reportar problema**, bem visível no topo e no
  rodapé do app: abre o formulário oficial no GitHub
  (pedir adição ou reportar problema), título/corpo pré-preenchidos
  com a versão. Nenhum dado da ficha é enviado — só o que a pessoa
  escrever lá. Vale igual no dado/Discord: digitar `sugestao <pedido>`
  ou `/sugestao` no chat do servidor.

## 2.9.0 — 2026-12-27

- **Notificação de nova versão**: ao abrir, a ficha confere a última
  release no GitHub oficial e, se houver versão nova, mostra o aviso
  **“Nova versão disponível”** com botões **Baixar** e **Depois**.
  “Depois” lembra aquela versão e não repete o aviso a cada abertura;
  se sair outra versão, avisa de novo. Sem internet, silêncio — o app
  funciona normal. O botão manual de verificar atualização continua.
- **Segurança reforçada** (detalhes em `SECURITY.md`): atualização só
  do repositório oficial `sevblackjones/ficha-e-dados-rpg`, só via
  HTTPS, versão em formato estrito e URL de download validada antes de
  abrir; o app nunca baixa/executa atualização sozinho e o SHA256 do
  ZIP é publicado para conferência. Importação só aceita `.json` até
  50 MB, reconstruída campo a campo com limites; imagens só
  `data:image/...` ou `https://` (bloqueia `javascript:`,
  `data:text/html`, `http:`, `file:` etc.); texto importado exibido
  com escape de HTML e página com Content Security Policy restritiva.
  Segredos (`.env`, chaves, tokens) fora do repositório.

## 2.8.0 — 2026-12-27

- **Qualquer dado por padrão, de 1d2 até 1d1.000.000**: a sequência
  inteira já está na memória da ficha, sem player/mestre precisar
  configurar nada. Embaixo do **Rolar Nd20** tem a **rolagem rápida**:
  digita só os lados (ex.: `12345`, usa a Quantidade acima) ou a
  rolagem inteira (ex.: `5d12345`, o N vale só nesta rolagem) e rola
  na hora, **sem salvar** botão nenhum. Aceita ponto de milhar
  (`1.000.000`, `2d1.000.000`) e Enter rola também, com prévia do que
  vai rolar enquanto digita. Lados fora de 2–1.000.000 ou quantidade
  fora de 1–20 mostra erro e não rola.
- O **+ Adicionar dado** vira só **atalho salvo** dos dados que tu usa
  sempre — agora também até **1.000.000 de lados** (ex.: atalho
  1d1000000), com nome opcional, ✎ pra editar e 🗑 pra apagar sem
  apagar o histórico. Apagar o atalho não tira o dado: ele continua
  rolando na rolagem rápida.
- Rolagem rápida e atalho valem igual ao padrão: mesmo bônus por dado,
  sequência exata na ordem, animação de salto um dado por vez e
  histórico completo. Crítico/falha/evento (sol ☀️/caveira 💀) continuam
  só no **d20 natural** — máximo/mínimo em qualquer outro dado, mesmo
  1d1000000, não mexe no contador 0/5. Resultado grande encolhe a
  fonte pra caber no dado. Backup antigo continua importando, com
  atalhos e histórico intactos.

## 2.7.0 — 2026-12-27

- Efeito especial nos críticos do d20: no **20 natural** abre um
  **sol ☀️ de asas douradas** sobre o dado — asas de luz abrindo dos
  dois lados, raios dourados girando, brilho, confete e vibração. No
  **1 natural** surge uma **caveira 💀** grande com brilho vermelho,
  tremida, fumaça subindo e vibração longa.
- Na rolagem múltipla o efeito é **por dado, na ordem**: cada dado que
  pousa em 20 ou 1 ganha o seu sol/caveira antes do próximo saltar
  (ex.: 20 depois 1 = sol, depois caveira), com pausa maior no crítico
  pra curtir o efeito — mais dados, pausa um pouco mais curta, sem
  pular nenhum. Dado customizado continua sem efeito especial
  (crítico/falha só no d20 natural).
- Respeita o "reduzir movimento" do sistema (sem animação/efeito, o
  resultado sai direto) e o resultado continua salvo antes da animação
  acabar. Fichas, histórico, contador e backup não mudam.

## 2.6.0 — 2026-12-27

- Padrão só 1d20: os botões de dado mostram só **Rolar Nd20**
  (conforme a quantidade) e, embaixo, o botão **+ Adicionar dado**.
  Saíram os botões fixos Rolar Nd4/Nd6/Nd100.
- Outro dado só pelo **+**: dá pra criar customizado qualquer um de
  2–1000 lados — agora inclusive 1d4, 1d6 e 1d100 (ex.: mestre pediu
  1d4, toca no +, lados 4, nasce o botão **Rolar Nd4**). Só o d20 não
  vira customizado, porque já é o padrão. Editar continua no ✎ e
  apagar agora é no **🗑** (saiu o ✕), sem apagar o histórico.
- Fichas existentes não perdem nada: dados customizados já salvos
  permanecem, e o histórico de rolagens (inclusive dos antigos
  d4/d6/d100 fixos) fica intacto. Backup antigo continua importando.

## 2.5.0 — 2026-12-27

- Dados customizados: embaixo dos botões fixos (Rolar Nd20/Nd4/Nd6/
  Nd100) tem o botão **+ Adicionar dado** — o mestre pediu 1d5, toca no
  +, informa os lados (2–1000) e um nome opcional, e nasce o botão
  **Rolar Nd5** (conforme a quantidade), salvo na ficha e no backup.
  Dá pra criar vários (ex.: 1d5, 1d7 "Sorte", 1d1000), editar com ✎ e
  remover com ✕ sem apagar o histórico de rolagens.
- Rolagem customizada igual à dos fixos: quantidade 1–20, mesmo bônus
  por dado, sequência exata na ordem, histórico completo e animação de
  salto 3D um dado por vez. Crítico/falha/evento continuam só no d20
  natural (20 ou 1): tirar o máximo/mínimo num dado customizado não
  mexe no contador 0/5. Backup antigo (sem dados customizados) continua
  importando normalmente.

## 2.4.0 — 2026-12-27

- Múltiplos dados: seletor de quantidade (1–20) ao lado do bônus; os
  botões viram Rolar Nd20/Nd4/Nd6/Nd100 (ex.: 5 inimigos = 5d20). O
  mesmo bônus vale pra cada dado, com total por dado, e o resultado
  mostra a sequência exata na ordem rolada (Dado 1, Dado 2, ...), com
  crítico natural 20 dourado e falha natural 1 vermelha destacados.
- Contador de evento na sequência: cada crítico natural nos d20 conta
  na ordem — o evento pode disparar no meio da sequência (positivo se
  o 5º foi 20, negativo se foi 1, intensidade em 1d100) e a contagem
  continua nos dados restantes. Histórico registra a sequência
  completa, na ordem. Quantidade, bônus, contador e histórico salvam
  por ficha e vão no backup (backup antigo continua importando).
- Animação do dado: salto 3D com rotação X/Y/Z e quiques múltiplos,
  sombra que encolhe, anel de impacto no chão e rastro de partículas.
  Crítico 20: brilho dourado, confete e vibração. Falha 1: brilho
  vermelho, tremida longa e vibração longa. Na rolagem múltipla os
  dados saltam um por vez, na ordem, revelando a sequência item a
  item (mais dados = salto mais rápido). Respeita "reduzir movimento"
  do sistema e o resultado já fica salvo antes da animação acabar.

## 2.3.0 — 2026-12-27

- Dado na ficha (roxo/rosa/dourado, em hexágono): botões Rolar 1d20,
  1d4, 1d6 e 1d100, contador de bônus com −/+ e campo editável, resultado
  mostrando dado + bônus = total, crítico natural 20 dourado em destaque
  e falha natural 1 vermelha.
- Contador único de críticos/evento 0/5 por ficha: cada crítico natural
  (20 ou 1 no 1d20) soma +1; no 5º dispara evento — positivo se foi 20,
  negativo se foi 1 — com intensidade rolada em 1d100, e o contador zera.
- Histórico das últimas rolagens salvo localmente por ficha (bônus,
  contador e histórico vão junto no backup e sobrevivem à reimportação
  da mesma ficha). É ferramenta de rolagem, não aba de coleta de dados.

## 2.2.0 — 2026-12-26

- Verificação de atualização pelo GitHub: ao abrir e no botão
  "Verificar atualização", o app consulta a última release do repositório,
  compara com a versão atual, avisa se houver nova e mostra o link de
  download do ZIP. Offline, segue normal sem travar.
- Versão atual visível no rodapé do app.
- Repositório preparado para publicar no GitHub (README, licença,
  instruções de publicação e pasta de releases). Fluxo definido:
  toda atualização vai pro GitHub e depois o pessoal atualiza.

## 2.1.0 — 2026-12-26

- Pacote leve com Neutralino (de 152 MB para menos de 1 MB), usando o
  WebView2 do Windows.
- Importar backup aceita também o JSON de ficha exportado do painel web
  (201 itens/14 categorias testados), além do backup do próprio app.
- Dados sincronizam para a pasta `.storage` ao lado do programa.

## 2.0.0 — 2026-12-26

- App reconstruído igual aos modelos do painel web: mesmo visual, avatar,
  HP/mana em cartões, busca com CD, abas, itens expansíveis com imagem,
  editar clicando no item, excluir só dentro do editar.
- Ficha zerada, sem dados de ninguém, sem Inventário Infinito de início e
  sem aba de Dados. Independente por player, dados locais.
