# Todas as funções — Ficha de RPG v3.0.0 + Dado do Sol Obscuro v1.3.0

## Abertura e modos
1. Ao abrir, pergunta **“Tu vai jogar como…?” — 🧑 Player ou 👑 Mestre**.
2. Modo lembrado nas próximas aberturas.
3. Botão flutuante no canto troca Mestre ⇄ Player quando quiser.
4. Layout igual ao da ficha/painel do Lelouch: fundo escuro arroxeado, dourado pra editar, avatar redondo tracejado, nome em destaque, chips, abas em pílula, itens expansíveis com selo de CD.

## Aba do Mestre 👑
5. Criar, listar, buscar, editar e apagar **Personagens / NPCs**.
6. Criar, listar, buscar, editar e apagar **Habilidades** (efeito, CD, custo…).
7. Criar, listar, buscar, editar e apagar **Eventos**.
8. Criar, listar, buscar, editar e apagar **Monstros**.
9. Contadores por seção e total de criações.
10. Busca no painel do mestre por nome, efeito ou CD.
11. **Clonar ficha**: duplica ficha existente com IDs novos e “(cópia)” no nome, original intacta, cópia registrada nos NPCs, com cartões HP/Mana da ficha.
12. Dados do mestre salvos separados das fichas, neste PC (`.storage`).

## Ficha do Player 🧑
13. Várias fichas/personagens no mesmo app, cada player com a sua cópia local, sem vínculo com a ficha de outro.
14. Avatar junto ao nome (imagem), nome/classe/textos editáveis.
15. **HP e Mana** em cartões com barra e botões **-5 / -1 / +1 / +5 / Encher**.
16. Abas: Status, Habilidades, Pets, Inventário Normal, NPCs, Profissão e Títulos, Locais, Documentos e Registros, Conflitos e Dúvidas, Mapas e imagens, Editar abas (e categorias novas que o player criar, inclusive dentro de outra). Sem Inventário Infinito de início — isso só ganha jogando. Sem aba Dados.
17. Adicionar, editar e excluir itens em qualquer aba; excluir aba só dentro de Editar abas.
18. Busca de habilidades/itens mostrando o **CD**; filtro de pendências.
19. Imagens em itens e aba de **Mapas e imagens** com legenda.
20. **Exportar** ficha/backup em JSON e **importar** JSON (formato do app e formato do painel, ex.: ficha exportada do Lelouch), substituindo sem duplicar quando é o mesmo personagem.
21. Tudo salvo localmente no PC do player (`.storage` ao lado do programa), sem conta e sem sincronização.

## Dado na ficha 🎲 (Dado do Sol Obscuro)
22. **d20 facetado** roxo/rosa que **salta na tela** com giro, quiques, sombra, anel de impacto e partículas.
23. **Bônus ao lado do dado** (- / número / +); resultado mostra `dado + bônus = total`.
24. **Padrão só 1d20** — nenhum outro botão fixo.
25. **+ cria dado/atalho salvo** (ex.: mestre quer 1d5, cria o botão dele), com nome opcional e ✎ editar.
26. **🗑 apaga** dado/atalho criado, sem apagar o histórico.
27. **☀️ sol de asas douradas no 20 natural** e **💀 caveira no 1 natural**, com confete/brilho e vibração onde o aparelho suporta.
28. **Múltiplos dados na sequência exata, na ordem** (Dado 1, Dado 2, …), cada um com bônus/total e efeito de crítico por dado.
29. **Qualquer dado de 1d2 até 1d1.000.000 por padrão**, sem configurar: rolagem rápida aceita lados ou rolagem inteira (`12345`, `5d12345`, `2d1.000.000`).
30. **Contador de evento 0/5**: cada crítico natural 20/1 soma 1; no 5º crítico o evento dispara (20 positivo / 1 negativo) e zera.
31. Histórico de rolagens salvo por ficha e incluído no backup.

## Bot do Discord — Dado do Sol Obscuro
32. **Comando simples digitado no chat**: `1d20`, `5d20`, `1d20+5`, `1d5`, `1d999999`.
33. **Todas as combinações já programadas**: `NdX±bônus`, bônus empilhado (`1d20+5-2`), grupos mistos (`2d20+5 3d6`, `1d20+1d6`), grupo subtraído (`1d20-1d6`), variações (`d20`, `1D20`, `5 d20`); 1–20 grupos, 1–100 dados, lados 2–1.000.000, bônus -100..+100 por dado.
34. Resposta com **sequência exata na ordem**, subtotal por grupo e soma geral.
35. **GIF animado** do dado saltando; ☀️ no 20, 💀 no 1; múltiplos um a um na ordem.
36. **Contador de evento 0/5** por servidor/canal, atravessando grupos.
37. Atalhos salvos de dado no Discord (criar/usar/listar/remover 🗑) via slash extra (`/d20`, `/dado`, `/evento`, `/contador`).
38. **Manual de instalação completo** em `dado-discord/README.md`: criar app/bot no Developer Portal, ativar Message Content Intent, token só no `.env` local (nunca no chat), convidar pro servidor, permissões e hospedagem gratuita.

## Pedidos, notificação e segurança
39. Botão **💬 Pedir melhoria / reportar problema** bem visível na ficha (topo, rodapé e Aba do Mestre), abrindo formulário oficial no GitHub — pedir adição ou reportar problema, sem enviar dado nenhum da ficha.
40. No Discord: `sugestao`, `sugestão <pedido>`, `melhoria <pedido>`, `problema <o que quebrou>` e `/sugestao`, anotando localmente e respondendo com o link do formulário.
41. Templates de issue em pt-BR no GitHub (pedir adição / reportar problema, com “Onde? Ficha / Dado / Os dois”).
42. **Notificação de nova versão**: ao abrir confere a última release no GitHub oficial e mostra **“Nova versão disponível”** com **Baixar / Depois**; “Depois” não repete a mesma versão, avisa se sair outra; offline não trava; botão manual “Verificar atualização”.
43. **Segurança boa**: atualização só do repositório oficial `sevblackjones/ficha-e-dados-rpg`, só HTTPS, versão estrita e URL validada; app nunca baixa/executa sozinho; SHA256 do ZIP publicado.
44. Importação validada campo a campo (só `.json` até 50 MB, limites de estrutura), imagens só `data:image/...` ou `https://`, escape de HTML e CSP restritiva.
45. Segredos fora do repositório (`.env`, chaves e tokens no `.gitignore`) e `SECURITY.md` completo.
46. **Manual/README** completos: instalação, uso, publicação e fluxo oficial — toda atualização vai pro GitHub e o pessoal atualiza pelo aviso no app.
