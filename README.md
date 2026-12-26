# Ficha de RPG

App de PC (Windows) de ficha de personagem de RPG de mesa: várias fichas
editáveis, HP/mana, abas/categorias criáveis, itens com imagem e CD, busca,
mapas e imagens — igual ao painel web, mas rodando no computador de cada
player, **sem vínculo com a ficha de ninguém e sem sincronizar com servidor
nenhum**. Cada player baixa, usa do seu jeito e os dados ficam salvos
localmente no PC dele.

## Download

Baixe o ZIP da versão mais nova na página de **Releases** deste repositório:
https://github.com/sevblackjones/README/releases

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

## Importar uma ficha

Use **Importar backup** dentro do app. Aceita:

- backup exportado pelo próprio app (**Exportar backup**);
- JSON de ficha exportado do painel web (personagem, HP/mana, categorias e
  itens completos).

Se já existir uma ficha com o mesmo nome, ela é substituída sem duplicar;
as outras fichas são preservadas.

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
- Atualização: `update-config.js` (versão e repositório) e
  `update-check.js` (consulta a última release do GitHub).
- Empacotamento Windows leve: Neutralino em `neu/` (usa o WebView2 do
  Windows; o pacote final fica abaixo de 1 MB).
- Publicação de nova versão: ver `PUBLICAR.md`.
- Histórico de versões: ver `CHANGELOG.md`.

## Licença

MIT — ver `LICENSE`.
