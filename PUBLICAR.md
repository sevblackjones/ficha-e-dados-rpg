# Como publicar no GitHub (fluxo de atualização)

Fluxo definido pelo Severus: **toda atualização vai pro GitHub e depois o
pessoal atualiza** pelo aviso dentro do app.

## Uma vez só (quando o GitHub estiver conectado)

1. Severus conecta o GitHub no Muse (link de conexão já enviado) e
   seleciona/cria o repositório. Repositório: `sevblackjones/ficha-e-dados-rpg` (https://github.com/sevblackjones/ficha-e-dados-rpg).
2. Com o owner/repo reais, trocar os placeholders em `update-config.js`
   (`owner: 'OWNER'`, `repo: 'REPO'`) e copiar o arquivo para
   `neu/resources/update-config.js`.
3. Reconstruir o pacote (abaixo) e fazer o primeiro push + release.

## A cada nova versão

1. Subir a versão em três lugares, sempre iguais:
   `package.json`, `neu/neutralino.config.json` e `update-config.js`
   (+ cópia em `neu/resources/`).
2. Anotar a mudança no `CHANGELOG.md`.
3. Sincronizar a interface: `cp app.js styles.css dice.js update-config.js update-check.js neu/resources/`
4. Reconstruir o pacote leve:
   `cd neu && npx @neutralinojs/neu build --release`
   e montar o ZIP final com `Ficha de RPG.exe` (renomear o
   `Ficha de RPG-win_x64.exe`), `resources.neu` e `LEIA-ME.txt`,
   salvando em `releases/Ficha-de-RPG-Windows-v<VERSÃO>.zip`
   (e atualizar a cópia em `~/workspace/your_files/ficha-rpg-app/`).
5. Commit + push do código.
6. Criar a **Release** no GitHub com tag `v<VERSÃO>` (ex.: `v2.2.0`),
   título `Ficha de RPG v<VERSÃO>`, notas do CHANGELOG e o ZIP anexado
   como asset. É essa release que o app consulta para avisar o pessoal.

## Via conector GitHub do Muse

Depois que Severus conectar a conta e selecionar o repositório, a Ophelia
executa os passos 5–6 pelo conector (push dos arquivos e criação da
release), sem pedir token nem senha no chat. Se o conector não cobrir
upload de asset binário da release, o ZIP vai anexado manualmente na
página da release — o resto fica automatizado.

## Alternativa manual (git + gh)

```bash
git init -b main
git add .
git commit -m "Ficha de RPG v2.2.0"
git remote add origin https://github.com/sevblackjones/ficha-e-dados-rpg.git
git push -u origin main
gh release create v2.2.0 releases/Ficha-de-RPG-Windows-v2.2.0.zip \
  --title "Ficha de RPG v2.2.0" --notes-file CHANGELOG.md
```
