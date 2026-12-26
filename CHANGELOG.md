# Changelog — Ficha de RPG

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
