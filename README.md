# Família Moraes

App para o casal organizar a vida: finanças (contas, lançamentos, orçamento, metas), agenda e recados, lista de compras com "acabou", lugares para sair, tarefas da casa e viagens com rateio dos gastos. Login com e-mail e senha; a segunda pessoa entra com o código de convite da família.

- Frontend: React + Vite (PWA, instalável no iPhone pelo Safari > Compartilhar > Adicionar à Tela de Início)
- Backend: Node.js + Express, login com cookie httpOnly (JWT), senhas com bcrypt
- Banco: MySQL em produção (variáveis DB_*), SQLite automático em desenvolvimento

## Rodar no computador
    npm install
    npm run build && npm start      # http://localhost:3000
    # ou, para desenvolver: npm run dev (http://localhost:5173)

## Publicar na Hostinger (Node.js Web App)
1. Crie um banco MySQL no hPanel e anote nome, usuário e senha.
2. Envie o projeto (sem node_modules). Comando de build: `npm install && npm run build`. Comando de início: `npm start`.
3. Defina as variáveis de ambiente de `.env.example` (DB_HOST=127.0.0.1). As tabelas são criadas sozinhas na primeira vez.

## Como está publicado hoje (VPS Hostinger)
- A cada push na `main`, o GitHub Actions roda os testes (`npm test`) e publica a imagem `ghcr.io/luizmoraesguilherme/gestao-familiar` (tags `latest` e o commit).
- Projeto Docker `familia` no VPS (`deploy/docker-compose.yml`) usa essa imagem. Para atualizar, basta recriar o projeto (ele baixa a `latest`). Dados (SQLite + backups diários) no volume `familia-data`.
- HTTPS pelo projeto `proxy` (`deploy/proxy.compose.yml`), um Caddy separado na rede `edge` que atende também o Bling MCP, o n8n e a loja. Endereço: https://familia.179-197-74-252.sslip.io

## Card "Fisio da Gabi"
- O servidor do app conversa com o painel do site da Gabi (projeto `gabi-fisio`, porta 3100 do VPS). O navegador nunca recebe a senha nem o cookie do painel.
- Para ligar, alguém da família digita a senha do painel em Mais → Fisio da Gabi. O servidor confere entrando no painel e guarda a senha cifrada no banco (chave derivada do segredo do servidor). Se a senha do painel mudar, o app pede a nova.
- Só passam as rotas de agenda, clientes, pacotes, folgas e preços (leitura); loja, produtos e fotos continuam só no painel do site.
- O botão no topo da tela define quem vê: toda a família ou só algumas pessoas (ex.: só a Gabi). O card fica preso à primeira família que ligar; as outras nem enxergam que ele existe.

## Viagens e link para os amigos
- Cada viagem tem os gastos, quem pagou, entre quem divide e o acerto final (contas em centavos, em `client/pages/viagem-util.js`).
- `/viagem/<token>` abre sem login e mostra só aquela viagem (`server/viagem.js`). O link vale até 60 dias depois da volta (180 dias depois de criado, se não houver data) e pode ser desligado no app. Cada celular só muda o que ele mesmo lançou.
