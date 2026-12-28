# 🎲 Dado do Sol Obscuro — bot de dados de RPG pro Discord

Bot de dados para Discord no visual **roxo / rosa / dourado**: resultado grande, **dado + bônus = total**, crítico natural **20** com **sol e asas de luz dourada** ☀️🪽 e falha natural **1** com uma **caveira surgindo** 💀, contador de evento **0/5** no rodapé de toda rolagem e um **GIF animado gerado na hora** em cada rolagem.

**O principal é texto simples digitado no chat**: a pessoa digita a mensagem inteira — `1d20`, `5d20`, `1d20+5`, `1d5` — e o bot lê a mensagem e responde com a rolagem (sequência exata na ordem — Dado 1, Dado 2, ... —, bônus/total por dado, ☀️🪽 no 20, 💀 no 1, contador de evento 0/5 e GIF animado). **A sequência padrão completa já vem na memória do dado: qualquer `1dX` de `1d2` até `1d1.000.000` funciona por padrão, sem players/mestre precisarem configurar nem criar antes** — `1d999999`, `5d12345+3`, tanto faz (é uma faixa/regra, não um cadastro de 999.999 itens). Dado criado com `/dado criar` é só **atalho salvo com nome** (apagar: 🗑 `/dado remover`), e os comandos slash (`/d20`, `/dado`, `/evento`, `/contador`, `/sugestao`) existem como **extra**, com a mesma resposta.

> ⚠️ Pra ler o texto do chat, o bot precisa da **Message Content Intent ativada** no Discord Developer Portal (intent privilegiada) — passo a passo no item 2 da instalação. Sem ela, o bot avisa no log e sobe só com o slash (extra); o texto simples fica desativado até ativar e reiniciar.

## 💬 Pedir melhoria / reportar problema

Quer que adicione alguma coisa ou arrume algo — no dado ou na ficha?
Digita no chat do servidor:

- `sugestao` — o bot responde com o link do formulário oficial
- `sugestao adicionar dado de destino` — já anota o pedido no bot e
  manda o formulário pré-preenchido pra enviar de verdade
- `problema o GIF não aparece` — igual, mas como problema pra arrumar
- Extra slash: `/sugestao` (tipo + texto)

O formulário é o de issues do repositório oficial
`sevblackjones/ficha-e-dados-rpg` (templates em pt-BR: pedir adição e
reportar problema). O bot também registra o pedido localmente em
`data/sugestoes.json` (texto limitado/sanitizado, fora do repositório)
— mas quem envia de verdade é a pessoa, no formulário. Na ficha é
igual: botão **💬 Pedir melhoria / reportar problema** no topo e no
rodapé do app.

## A regra do evento

- Cada crítico natural (20) **ou** falha natural (1) num d20 soma **+1** no contador do canal.
- **Evento só no 5º crítico.** Antes disso, nada acontece — o contador só sobe (●●○○○ 2/5).
- No 5º, o evento dispara e o contador **zera**: se o 5º foi **20 → evento positivo** ☀️🪽 (sol/asas de luz dourada); se foi **1 → evento negativo** 💀 (a caveira surge).
- A intensidade do evento é rolada internamente em **1d100** (Leve / Moderado / Forte / Épico / Lendário no 100) e o mestre narra o que acontece na cena. (E `1d100` também rola direto no chat, como qualquer `1dX` da sequência padrão — só não conta pro contador, porque crítico/falha são só do d20.)
- O contador é **separado por servidor/canal** e fica salvo em `data/counters.json` — reiniciar o bot não apaga.
- **Rolando vários 1d20 de uma vez** (digitando `5d20` no chat, ou `/d20 quantidade:5`), cada 20/1 conta **na ordem da sequência**: o evento pode disparar **no meio** (ex.: no Dado 3), o contador zera ali e os dados seguintes continuam contando — numa sequência longa de críticos pode até disparar dois eventos na mesma rolagem. A linha do dado que disparou vem marcada com ☀️🪽/💀 e o rodapé já mostra o contador atualizado.

## Texto simples no chat (principal) — e vários dados de uma vez

Digite a mensagem **inteira** num destes formatos e o bot responde na hora:

| Você digita | O bot rola |
|---|---|
| `1d20` | um d20 |
| `5d20` | cinco d20, sequência na ordem (pros 5 inimigos) |
| `1d20+5` / `1d20-2` | um d20 com bônus/penalidade |
| `5d20+3` | cinco d20, **+3 em cada dado** (bônus por dado) |
| `1d5`, `3d5+2` | qualquer dado, sem criar antes |
| `1d999999`, `5d12345+3`, `1d1000000` | dado gigante da sequência padrão `1d2`–`1d1.000.000` |
| `d20` | atalho pra `1d20` |

Regras do formato (parser estrito, anti-spam): a mensagem inteira tem que ser só a combinação — `rola 1d20`, `1d20 ataque` e `1d20!` são **ignorados em silêncio**, sem resposta nem reclamação; mensagem de outro bot também é ignorada. Espaços dentro da combinação são perdoados (`5 d20`, `1d20 + 5`, grupos separados por espaço/vírgula/`;`). Limites: **1–20 grupos, 1–100 dados no total**, **2–1.000.000 lados**, bônus **-100 a +100 por dado**. Fora disso (`101d20`, `1d1000001`, `1d20+101`), silêncio também. O `d` pode ser maiúsculo (`1D20`). Vale no chat do **servidor**; em DM, use o slash (extra). Editar uma mensagem pra virar dado não rola (só mensagem nova).

## Catálogo: TODAS as combinações já programadas (sem configurar nada)

Qualquer combinação abaixo já vem programada no bot — players/mestre não configuram nem criam nada antes:

| Combinação | Exemplo digitado | O que acontece |
|---|---|---|
| Um dado qualquer | `1d2`, `1d5`, `1d20`, `1d100`, `1d1000000`, `1d1.000.000` | Qualquer `1dX` de 2 a 1.000.000 lados |
| Vários iguais | `5d20`, `100d20` | Sequência exata na ordem (Dado 1..N) |
| Com bônus/penalidade por dado | `1d20+5`, `5d20+3`, `1d20-2`, `1d20 + 5` | Bônus -100..+100 em **cada** dado |
| Bônus empilhado | `1d20+5+3`, `1d20+5-2` | Soma os bônus (+8, +3) |
| Grupos mistos somados | `2d20+5 3d6`, `1d20+1d6`, `1d20, 3d6; 1d4` | Grupos na ordem digitada, subtotal por grupo + soma geral |
| Grupo subtraído | `1d20-1d6`, `2d20+5+3d6-2` | O grupo com `-` entra subtraindo |
| Atalhos de escrita | `d20`, `1D20`, `5 d20`, `5d 20` | Maiúscula e espaços são perdoados |
| Extremos | `50d20 50d6` (100 dados), 20 grupos de `1d6` | Teto documentado abaixo |

**Limites documentados:** 1–20 grupos por mensagem, **1–100 dados no total**, lados **2–1.000.000**, bônus final **-100..+100 por dado**. Fora disso (`101d20`, `60d20 60d6`, `1d1000001`) o bot ignora em silêncio, igual conversa (`rola 1d20`, `1d20 ataque`).

Na resposta, a sequência sai **por grupo e geral** (`Dado 1 (geral 3)`), com subtotal de cada grupo e soma geral da combinação; sequência longa (ex.: `100d20`) é fatiada em vários embeds pra caber no Discord, e o GIF pagina de 20 em 20 dados mantendo a ordem. Crítico ☀️🪽/falha 💀 e o contador de evento 0/5 só valem pra **d20** (20/1 natural), em qualquer grupo, contando na ordem geral — o evento pode disparar no meio de um grupo.

O mestre pede cinco 1d20 pros 5 inimigos? Digita `5d20+3` (ou, no extra, `/d20 quantidade:5 bonus:3 rotulo:Ataque dos inimigos`). O **bônus vale por dado** e o embed lista a sequência exata, na ordem rolada:

```
# 5d20
Dado 1: 14 +3 = 17
Dado 2: ☀️🪽 20 +3 = 23 — CRÍTICO NATURAL! Sol e asas de luz dourada!
Dado 3: 💀 1 +3 = 4 — FALHA NATURAL! A caveira surge!
Dado 4: 7 +3 = 10
Dado 5: 18 +3 = 21
Soma geral: 60 +15 = 75 (bônus +3 em cada dado)
```

A soma geral é só um extra no fim — quem manda é a sequência dado a dado (inimigo 1 = Dado 1, e assim por diante). A mesma sequência vale pra qualquer dado digitado (`3d5+2`, `5d12345+3`) e pro atalho salvo do mestre (abaixo), sempre com bônus por dado e GIF. Crítico/falha e o contador de evento só existem no **d20** (20/1 natural) — um `3d5` tirando 5, 1, 3 ou um `1d1000000` tirando 1.000.000 não contam nada. Número grande sai formatado em pt-BR no embed (`999.999`, `1.000.000`) e a fonte do GIF encolhe pra caber dentro do dado.

## Atalhos salvos com nome (`/dado`, extra)

Nenhum dado precisa ser criado antes: a sequência padrão `1d2`–`1d1.000.000` já funciona digitando no chat. O `/dado` é só pra **salvar um atalho com nome** neste servidor, pra reusar sem digitar a fórmula:

- `/dado criar nome:destino lados:5 quantidade:3 bonus:2` — salva **destino = 3d5 +2/dado** neste servidor (quantidade e bônus são opcionais; padrão 1 e 0; lados até 1.000.000). Criar de novo com o mesmo nome **substitui** a definição.
- `/dado usar nome:destino` — rola o atalho salvo: sequência na ordem, bônus por dado, GIF e contador (só se o atalho for d20). O embed identifica que é atalho salvo e lembra que o mesmo dado vai direto no chat (`3d5+2`). Dá pra sobrescrever na hora: `/dado usar nome:destino quantidade:5 bonus:0`.
- `/dado listar` — mostra os atalhos salvos do servidor. 🗑 `/dado remover nome:destino` — apaga o atalho salvo.

A lista é **por servidor** (em DM, por conversa), fica em `data/custom-dice.json` e sobrevive a reiniciar o bot. Limite de 25 dados salvos por servidor; nome com 1–24 caracteres (letras, números, espaço, `-`, `_`).

## Animação (GIF por rolagem)

Cada rolagem vem com um **GIF animado gerado localmente na hora** (JS puro, zero dependências — nada pra instalar além do que o bot já usa), anexado ao embed:

- **1 dado:** ele cai saltando e girando com `?`, pousa e revela o valor (com `+bônus=total` embaixo). **Crítico 20** = um **sol dourado com asas de luz** ☀️🪽 se abrindo atrás do dado (+ confete); **falha 1** = uma **caveira** 💀 de olhos rosa brilhando **surge subindo por cima do dado** (+ tremida, flash rosa e rachadura).
- **Vários dados:** aparecem **um a um, na ordem exata** da sequência, numerados (1, 2, 3...) — e o efeito surge **junto com o dado dele, na ordem**: cada **20** ganha seu sol/asas douradas atrás e cada **1** ganha sua caveira por cima, ficando até o frame final; o total de cada um vai embaixo do valor.
- **Evento disparado:** confete extra (positivo ☀️🪽) ou flash rosa nas bordas (negativo 💀); o embed do evento também vem com sol/asas de luz dourada ou caveira no título.

Pra ver sem ligar o bot, tem exemplos prontos (valores fixos, só ilustrativos) em `exemplos/`: `critico-1d20.gif`, `falha-1d20.gif` e `sequencia-5d20.gif` (este último = digitar `5d20` no chat, cinco 1d20 em sequência). Dado gigante (`1d999999`, `5d12345+3`): a fonte do valor e do `+bônus=total` **encolhe automaticamente pra caber dentro do dado**, sem vazar pro vizinho — no GIF o número vai sem separador de milhar (pra caber) e o oficial formatado (`999.999`) é o do embed.

Limites honestos: o Discord não anima embed de verdade — o que anima é a imagem GIF anexada, e ele **repete em loop** (com uma pausa de ~1,2 s no resultado final antes de recomeçar). É um desenho simples de paleta limitada (16 cores, visual retrô roxo/rosa/dourado), não um vídeo 3D. O GIF mostra os valores naturais e os totais por dado; bônus, soma geral e contador oficiais são os do texto do embed. Tamanho típico: **15–40 KB** por rolagem (100 dados paginados: ~110 KB). Pra desligar: `ANIMACAO=0` no `.env`. Se o bot não tiver permissão de anexar arquivo num canal, a rolagem sai sem GIF automaticamente — nunca quebra.

## Comandos

**Principal — texto simples no chat do servidor** (sem barra, sem deploy): digite `1d20`, `5d20`, `1d20+5`, `1d5`, `1d999999` ou `5d12345+3` como mensagem inteira. Qualquer `1dX` de `1d2` a `1d1.000.000` já funciona por padrão, sem criar/configurar antes.

**Extra — comandos slash** (mesma resposta; precisam do `npm run deploy` uma vez):

| Comando | O que faz | Exemplo |
|---|---|---|
| `/d20 [quantidade] [bonus] [rotulo]` | Extra: 1d20 + bônus (bônus por dado), com rótulo opcional. `quantidade:5` = cinco 1d20 na sequência. Cada 20/1 natural conta pro evento. | `/d20 quantidade:5 bonus:3 rotulo:Ataque dos inimigos` |
| `/dado criar nome lados [quantidade] [bonus]` | Salva um **atalho com nome** neste servidor (mesmo nome substitui). Não é pré-requisito: o dado já vai direto no chat. | `/dado criar nome:destino lados:5 quantidade:3 bonus:2` |
| `/dado usar nome [quantidade] [bonus] [rotulo]` | Rola o atalho salvo pelo mestre (sequência, bônus por dado e GIF). | `/dado usar nome:destino` |
| `/dado listar` | Lista os atalhos salvos do servidor. | `/dado listar` |
| 🗑 `/dado remover nome` | 🗑 Apaga um atalho salvo do servidor. | 🗑 `/dado remover nome:destino` |
| `/evento` | Mostra o contador de críticos do canal e explica a regra. | `/evento` |
| `/evento forcar:true [tipo]` | Força a tabela de evento na hora (ferramenta do mestre). **Não** mexe no contador. Sem `tipo`, sorteia positivo/negativo. | `/evento forcar:true tipo:Positivo` |
| `/contador` | Vê o contador do canal. | `/contador` |
| `/contador acao:Zerar contador` | Zera o contador do canal. | `/contador acao:Zerar contador` |

---

## Instalação passo a passo

### 1. Criar o app e o bot no Discord Developer Portal

1. Acesse <https://discord.com/developers/applications> e faça login com sua conta do Discord.
2. Clique em **New Application**, dê um nome (ex.: `Dado do Sol Obscuro`) e confirme.
3. Na página do app, copie o **Application ID** — ele é o `CLIENT_ID` que vai no `.env`.
4. No menu lateral, clique em **Bot** → **Add Bot** → confirme.
5. Na página do bot, clique em **Reset Token** e copie o token. **Guarde só pra você** (passo 3 abaixo). Se vazar, volte aqui e resete na hora — token vazado = qualquer um controla seu bot.

### 2. Permissões e intents

- **Message Content Intent: PRECISA estar ativada** (é o que permite o comando principal de texto simples — o bot lê a mensagem pra ver se é `1d20`, `5d20` etc.). Passo a passo:
  1. Acesse <https://discord.com/developers/applications>, faça login e abra o app do bot.
  2. No menu lateral, clique em **Bot**.
  3. Desça até a seção **Privileged Gateway Intents**.
  4. Ligue **Message Content Intent**.
  5. Clique em **Save Changes** (no fim da página) e **reinicie o bot** (`Ctrl+C` e `npm start` de novo).
  - *Presence Intent* e *Server Members Intent* continuam **desligadas** — o bot não usa.
  - **Sem ativar:** o Discord recusa o login com a intent; o bot **avisa no log** com este passo a passo e sobe degradado, só com os comandos slash (extra). Digitar `1d20` no chat não responde até ativar a intent e reiniciar. Não é erro de token nem de permissão do servidor.
- **Permissões do bot no servidor** (as únicas que ele precisa):
  - *View Channel* (ver o canal)
  - *Send Messages* (enviar mensagens)
  - *Embed Links* (enviar os cards coloridos)
  - *Attach Files* (anexar o GIF animado da rolagem; sem ela, rola sem GIF)
  - Isso soma a permissão `52224` no link de convite (a mesma de antes — ler o texto do chat é a *intent* acima, não permissão nova). Nada de administrador.
  - **Já convidou o bot antes, sem Attach Files?** Não precisa reconvidar: no servidor, Configurações → Cargos → cargo do bot → ative *Attach Files* (ou *Anexar arquivos*). Sem isso ele continua rolando, só sem o GIF.

### 3. Convidar o bot pro servidor

1. No Developer Portal, menu lateral **OAuth2 → URL Generator**.
2. Em **Scopes**, marque `bot` **e** `applications.commands` (sem o segundo, os comandos slash não aparecem).
3. Em **Bot Permissions**, marque *View Channel*, *Send Messages*, *Embed Links* e *Attach Files*.
4. Copie a URL gerada no fim da página, abra no navegador, escolha o servidor e autorize. (Você precisa ter permissão de *Gerenciar Servidor* nele.)

> Atalho: a URL tem este formato — troque `SEU_APPLICATION_ID` pelo seu:
> `https://discord.com/oauth2/authorize?client_id=SEU_APPLICATION_ID&permissions=52224&scope=bot%20applications.commands`

### 4. Configurar o token (só no `.env` local!)

> ⚠️ **O token nunca vai no chat, no código nem no GitHub.** Ele fica só no arquivo `.env` da sua máquina, que já está no `.gitignore`.

1. Instale o **Node.js LTS** (versão 18 ou maior): <https://nodejs.org>
2. Nesta pasta, copie o exemplo e preencha:
   - Windows (PowerShell): `copy .env.example .env`
   - Linux/macOS: `cp .env.example .env`
3. Abra o `.env` num editor de texto e preencha:
   - `DISCORD_TOKEN=` → o token do passo 1.5
   - `CLIENT_ID=` → o Application ID do passo 1.3
   - `GUILD_ID=` → **opcional, mas recomendado pra testar**: o ID do seu servidor (no Discord: Configurações → Avançado → ative o *Modo de desenvolvedor*, depois clique com o botão direito no servidor → *Copiar ID*). Com ele, os comandos aparecem **na hora** naquele servidor. Sem ele, o registro é global e pode levar até ~1h.

### 5. Instalar, registrar os comandos e rodar

Na pasta do projeto, no terminal:

```bash
npm install     # baixa o discord.js e o dotenv (uma vez só)
npm run deploy  # registra os comandos slash EXTRA (uma vez; o texto simples não precisa)
npm start       # liga o bot — deixe o terminal aberto enquanto ele estiver no ar
```

Se aparecer `🎲 Bot online como ...` e `⌨️ Texto simples ATIVO`, deu certo. Vá num canal do servidor e digite `1d20`, depois `5d20+3` (os 5 inimigos), `1d5` e `1d999999` — tudo sem criar nada antes. Se em vez disso aparecer o aviso de **Message Content Intent**, volte ao passo 2, ative, salve e reinicie o bot (enquanto isso, só o slash extra responde). Atalho salvo (opcional): `/dado criar nome:destino lados:5 quantidade:3`, depois `/dado usar nome:destino` (apagar: 🗑 `/dado remover nome:destino`). **Mudou comando slash?** Rode `npm run deploy` de novo pra atualizar a lista no Discord.

Pra desligar: `Ctrl+C` no terminal. O contador fica salvo em `data/counters.json` e continua de onde parou quando religar.

### 6. Testes (sem Discord, sem token)

```bash
npm test
```

Roda 49 testes locais (incl. `test/combinacoes.test.js`: catálogo de combinações, grupos mistos/subtraídos, extremos `1d2`/`1d1000000`/`100d20`, contador atravessando grupos, GIF/embed de combinação e de 100 dados): **principal é texto simples** (parser estrito `1d20`/`5d20`/`1d20+5`/`1d5`/`1d999999`/`5d12345+3`, sequência padrão `1d2`–`1d1.000.000` sem criar antes, lixo/conversa/bot/DM ignorados sem spam, integração simulada com mensagem falsa respondendo sequência na ordem + ☀️/💀 + evento no 5º + GIF, aviso sem Message Content Intent, slash como extra e 🗑 `/dado remover` no código/embeds/README), limites do dado, dado+bônus=total, **sequência exata na ordem com bônus/total por dado**, número grande formatado (`999.999`) e fonte do GIF encolhendo pra caber, crítico/falha naturais (só d20), faixas da intensidade interna 1d100 do evento, contador subindo só em 20/1 (inclusive vários numa sequência), **evento só no 5º — inclusive disparando no meio da sequência e seguindo a contagem** (positivo no 20, negativo no 1, até dois eventos na mesma rolagem), contador separado por canal, persistência no arquivo, o **GIF animado** (formato/loop/tamanho, dados aparecendo um a um na ordem, **caveira surgindo no 1 e sol/asas de luz douradas no 20 — inclusive dado a dado na sequência**, confete no crítico, tremida na falha) e os **atalhos salvos** (criar/substituir/listar/🗑 remover, isolamento por servidor, persistência, validações até 1.000.000 lados e limite).

---

## Onde hospedar (opções gratuitas, prós e contras honestos)

| Opção | Prós | Contras |
|---|---|---|
| **Seu PC** (recomendado pra começar) | Grátis de verdade, sem cartão, contador salvo no seu disco, você controla tudo. | Bot só fica online com o PC ligado e o terminal aberto. PC dormiu/desligou = bot fora do ar (o contador **não** se perde). |
| **Oracle Cloud (Always Free)** | VM gratuita 24/7 de verdade, disco persistente pro contador. | Pede cartão pra verificação de identidade, cadastro pode travar, e administrar uma VM Linux dá trabalho. |
| **Render / Railway / Fly.io** | Deploy fácil a partir do GitHub. | Planos gratuitos mudam toda hora e hoje costumam pedir cartão, dormir por inatividade ou ter disco **efêmero** — ou seja, o `counters.json` pode ser apagado a cada restart/deploy. Confira as condições atuais antes de confiar. |

Pra sessão de RPG marcada, rodar no seu PC durante o jogo resolve 100% e custa zero. Se um dia quiser 24/7, a Oracle é a opção gratuita mais séria — mas leia as condições da época, porque "grátis" em nuvem muda sem aviso.

> Dica: se for rodar no PC sempre, dá pra deixar o bot subindo sozinho com o Agendador de Tarefas do Windows ou com o `pm2` (`npm i -g pm2` → `pm2 start src/index.js --name dado`). Opcional — `npm start` já funciona.

---

## Estrutura dos arquivos

```
dado-discord/
├── package.json          # dependências (discord.js, dotenv) e scripts
├── .env.example          # modelo de configuração (sem token de verdade)
├── .gitignore            # garante que .env e counters.json nunca vão pro Git
├── README.md             # este arquivo
├── src/
│   ├── index.js          # bot: login + texto simples (principal) + slash (extra)
│   ├── comando-texto.js  # parser das combinações do chat (2d20+5 3d6, 1d20-1d6) + listener
│   ├── deploy-commands.js# registra os comandos slash extra (npm run deploy)
│   ├── commands.js       # definição dos 4 comandos slash (extra)
│   ├── dice.js           # lógica pura de rolagem/evento (reutilizável na ficha!)
│   ├── counter.js        # contador 0/5 persistente por servidor/canal
│   ├── embeds.js         # cards roxo/rosa/dourado (sequência dado a dado)
│   ├── animacao.js       # GIF animado por rolagem (JS puro, sem dependências)
│   └── custom-dice.js    # atalhos salvos com nome por servidor (/dado)
├── data/
│   ├── counters.json     # contador por canal (criado sozinho)
│   └── custom-dice.json  # atalhos salvos por servidor (criado sozinho)
└── test/
    ├── dice.test.js      # testes da lógica/sequência/contador/sequência padrão até 1.000.000
    ├── comando-texto.test.js # parser do chat + integração simulada (sem Discord)
    ├── combinacoes.test.js # catálogo de combinações/extremos/contador/GIF/embed
    ├── custom-dice.test.js # testes dos atalhos salvos (criar/🗑 remover)
    ├── principal-texto.test.js # regressão: principal texto simples, slash extra, intent
    └── animacao.test.js  # testes do GIF animado
```

A lógica em `src/dice.js`, `src/counter.js` e `src/comando-texto.js` não depende do Discord — é a mesma regra que pode ser reaproveitada no dado da ficha.

## Problemas comuns

- **Digito `1d20` no chat e o bot não responde:** quase sempre é a **Message Content Intent desligada** — veja o aviso no log do bot e siga o passo 2 da instalação (Developer Portal → Bot → Privileged Gateway Intents → ligar **Message Content Intent** → **Save Changes** → reiniciar o bot). Confira também: a mensagem é **só** a combinação (`1d20`, `2d20+5 3d6`, sem texto junto), num canal do **servidor** (em DM o texto simples não vale, use `/d20`), e o bot tem *View Channel* naquele canal.
- **Comandos slash (extra) não aparecem no servidor:** você rodou `npm run deploy`? O convite tinha o scope `applications.commands`? Sem `GUILD_ID`, o registro global pode levar até ~1h — pra testar, use `GUILD_ID`.
- **Bot aparece offline:** o `npm start` está rodando? O terminal precisa ficar aberto.
- **`Falta DISCORD_TOKEN`:** o arquivo se chama `.env` mesmo (não `.env.txt`)? Ele está na pasta do projeto, do lado do `package.json`?
- **Token inválido / erro de login:** token copiado incompleto ou resetado depois. Gere outro no Developer Portal (Bot → Reset Token) e atualize o `.env`.
- **Bot não responde num canal específico:** confira se o cargo do bot tem permissão de ver/enviar naquele canal (canais privados podem bloquear).
- **Rolagem sem o GIF animado:** falta a permissão *Attach Files* pro cargo do bot (ver passo 2) ou está `ANIMACAO=0` no `.env`. A rolagem em si funciona igual.
- **`/d20` sem a opção `quantidade`, ou descrição antiga de slash:** os comandos mudaram — rode `npm run deploy` de novo e reabra o Discord. O principal nem depende disso: digite `1d20`, `5d20+3`, `1d5` ou `1d999999` direto no chat (com a Message Content Intent ativada).
- **Contador zerou "do nada":** ou o 5º crítico disparou o evento (é a regra!), ou alguém rodou `/contador acao:Zerar contador`, ou o `data/counters.json` foi apagado.
