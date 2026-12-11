# Família Moraes

App para o casal organizar a vida: finanças (contas, lançamentos, orçamento, metas), agenda e recados, lista de compras com "acabou", lugares para sair e tarefas da casa. Login com e-mail e senha; a segunda pessoa entra com o código de convite da família.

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
- Projeto Docker `familia` no VPS (`deploy/docker-compose.yml`): baixa este repositório no commit indicado em `COMMIT`, instala, gera o build e sobe na porta 3300. Dados (SQLite) no volume `familia-data`.
- HTTPS pelo Caddy do projeto `mio-bling-mcp` (variável `FAMILIA_HOST`), em https://familia.179-197-74-252.sslip.io
- Para atualizar: trocar `COMMIT` no compose e recriar o projeto `familia`.
