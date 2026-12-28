# Segurança — Ficha de RPG

Este documento descreve as proteções do app e como baixar atualizações
com segurança. Versão atual: **2.10.0**.

## Atualização segura

- O app só consulta **um** lugar para saber se há versão nova: a API do
  GitHub (`https://api.github.com`), repositório oficial
  **`sevblackjones/ficha-e-dados-rpg`**, sempre via **HTTPS**.
- Se a configuração de atualização for adulterada para apontar para
  outro repositório, o verificador **ignora** — só o repositório oficial
  conta como configurado.
- A versão da release precisa estar no formato estrito `X.Y.Z`
  (ex.: `2.9.0`); qualquer outro formato é rejeitado.
- O botão **Baixar** da notificação só abre URL **HTTPS no
  `github.com`, dentro do repositório oficial**, sem usuário/senha
  embutidos. Link de download fora disso é descartado e o app abre a
  página oficial de releases.
- O app **nunca** baixa nem executa atualização sozinho: ele só avisa
  (“Nova versão disponível”) e quem baixa e extrai é a pessoa.
- **Confere a integridade do ZIP** antes de usar: cada release publica
  o **SHA256** do arquivo (também em `releases/SHA256SUMS.txt` neste
  repositório). No Windows, no PowerShell:

  ```powershell
  Get-FileHash .\Ficha-de-RPG-Windows-v2.10.0.zip -Algorithm SHA256
  ```

  O resultado precisa ser idêntico ao publicado. Se não bater, apaga o
  arquivo e baixa de novo da página oficial de releases:
  https://github.com/sevblackjones/ficha-e-dados-rpg/releases
- Sem internet, o app funciona normal — a verificação só fica em
  silêncio. Tocar em **Depois** lembra aquela versão e não repete o
  aviso; se sair outra versão, avisa de novo.

## Arquivo importado é dado, nunca código

- Importação de backup/ficha só aceita **`.json`** de até **50 MB**,
  com JSON válido e objeto na raiz; tipo e tamanho são conferidos
  antes de interpretar qualquer coisa.
- O conteúdo importado é **reconstruído campo a campo** com limites de
  tamanho e quantidade (personagens, categorias, itens, textos) —
  objeto cru de arquivo nunca entra direto no estado do app.
- Chaves perigosas de protótipo (`__proto__`, `constructor`,
  `prototype`) são removidas.
- Imagens (avatar, itens, mapas) só são aceitas como
  `data:image/...` ou `https://`. Esquemas como `javascript:`,
  `data:text/html`, `http:`, `file:` e `vbscript:` são bloqueados.
- Todo texto vindo de ficha/importação é exibido com escape de HTML —
  nada vira marcação executável na tela.
- A página do app roda com **Content Security Policy** restritiva:
  scripts só do próprio app, objetos e formulários bloqueados, conexão
  externa só com a API do GitHub para a verificação de atualização.

## Dados e segredos

- As fichas ficam **no computador de cada player** (pasta `.storage`
  ao lado do programa / armazenamento local). Não há conta, nuvem nem
  sincronização — ninguém recebe teus dados.
- O repositório nunca contém segredos: `.gitignore` bloqueia `.env`,
  chaves (`*.pem`, `*.key`, `*.p12`), tokens e credenciais. Token de
  qualquer serviço **nunca** vai no chat nem no código — só em arquivo
  local (`.env`) de quem roda o serviço.
- Backup é responsabilidade de cada player: exporta de tempos em
  tempos e guarda o `.json`. Importar um backup de outra pessoa só
  depois de confiar na origem — mesmo com as validações acima.

## Pedir melhoria / reportar problema

O botão **💬 Pedir melhoria / reportar problema** (no topo e no rodapé
do app) abre o formulário oficial de issue do repositório
`sevblackjones/ficha-e-dados-rpg`, com título/corpo pré-preenchidos só
com a versão do app. **Nenhum dado da ficha é coletado ou enviado** —
só vai o que a pessoa escrever no formulário do GitHub. A URL é
montada e validada em `feedback.js` (só HTTPS, só repo oficial).
No Discord vale igual: digitar `sugestao <pedido>` ou `/sugestao`.

## Como reportar um problema de segurança

Achou uma falha? Não publica os detalhes abertamente de cara: avisa o
Severus (dono do repositório) em particular, com a versão do app, o que
acontece e, se der, um arquivo de exemplo. Correção sai como nova
versão no GitHub, e quem tem o app instalado recebe a notificação de
atualização ao abrir.
