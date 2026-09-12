# AutoStore

Plataforma de automação comercial com self-checkout e controle de estoque em tempo real, desenvolvida como Trabalho de Graduação (Tecnólogo em Gestão de Tecnologia da Informação — Fatec Jundiaí).

## Estrutura do repositório

Cada parte do sistema fica em sua própria pasta, independente das demais:

| Pasta | O que é | Tecnologia |
|---|---|---|
| [`backend/`](backend) | API REST central (autenticação, produtos, vendas, caixa, estoque, relatórios) | Node.js + TypeScript + Express + Prisma + SQLite |
| [`app/`](app) | App mobile do cliente — self-checkout com leitura de código de barras | React Native + Expo |
| [`sistema/`](sistema) | Painel web unificado para administrador, operador de caixa e repositor, com acesso por cargo | HTML + JavaScript |
| [`admin-panel/`](admin-panel) | Versão inicial do painel administrativo (substituída por `sistema/`) | HTML + JavaScript |
| [`pdv/`](pdv) | Versão inicial do PDV de caixa (substituída por `sistema/`) | HTML + JavaScript |

## Como rodar

### 1. Backend (obrigatório para tudo funcionar)

```bash
cd backend
npm install
npx prisma migrate dev
npx tsx prisma/seed.ts   # cria usuários e produtos de teste
npm run dev              # roda em http://localhost:3333
```

### 2. Sistema web (administrador / operador / repositor)

Sirva a pasta raiz do projeto com qualquer servidor estático e abra `sistema/index.html`, por exemplo:

```bash
python -m http.server 5503
# depois abra http://localhost:5503/sistema/index.html
```

### 3. App do cliente (mobile)

```bash
cd app
npm install
npx expo start
```

Escaneie o QR code com o app **Expo Go** no celular, ou pressione `w` para abrir uma versão web (a leitura por câmera só funciona em dispositivo real).

## Usuários de teste

Senha para todos: `123456`

| Perfil | E-mail |
|---|---|
| Administrador | admin@autostore.com |
| Operador de caixa | operador@autostore.com |
| Cliente | cliente@autostore.com |
