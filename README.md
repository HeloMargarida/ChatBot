# PDF Chatbot

Sistema de chatbot inteligente para fazer perguntas sobre documentos PDF usando IA.

## 📋 Funcionalidades

- Upload de arquivos PDF
- Extração automática de texto dos PDFs
- Chat inteligente com IA sobre o conteúdo dos documentos
- Suporte a múltiplos PDFs
- Histórico de conversas
- Autenticação de usuários via OAuth Manus
- Interface moderna e responsiva

## 🛠️ Tecnologias

### Backend
- **Node.js** com TypeScript
- **Express** - Framework web
- **tRPC** - API type-safe
- **Drizzle ORM** - ORM para MySQL
- **MySQL** - Banco de dados
- **pdf-parse** - Extração de texto de PDFs
- **OpenAI API** - Processamento de linguagem natural

### Frontend
- **React 19** com TypeScript
- **Vite** - Build tool
- **TailwindCSS** - Estilização
- **Wouter** - Roteamento
- **TanStack Query** - Gerenciamento de estado
- **shadcn/ui** - Componentes UI

## 📦 Instalação

### Pré-requisitos

- Node.js 18+ instalado
- MySQL 8+ instalado e rodando
- Conta na plataforma Manus (para OAuth e Storage)
- Chave de API da OpenAI (ou compatível)

### Passo 1: Clonar o projeto

```bash
cd pdf_chatbot
```

### Passo 2: Instalar dependências

```bash
pnpm install
```

Se não tiver o pnpm instalado:
```bash
npm install -g pnpm
```

### Passo 3: Configurar variáveis de ambiente

Copie o arquivo `.env.example` para `.env`:

```bash
cp .env.example .env
```

Edite o arquivo `.env` e preencha as variáveis:

```env
# Porta do servidor
PORT=3000

# Ambiente
NODE_ENV=development

# Autenticação Manus
VITE_APP_ID=seu_app_id_aqui
JWT_SECRET=sua_chave_secreta_jwt_aleatoria
OAUTH_SERVER_URL=https://oauth.manus.im
OWNER_OPEN_ID=seu_openid_de_admin

# Banco de dados MySQL
DATABASE_URL=mysql://usuario:senha@localhost:3306/pdf_chatbot

# Storage Manus Forge
BUILT_IN_FORGE_API_URL=https://forge-api.manus.im
BUILT_IN_FORGE_API_KEY=sua_chave_forge_api
```

### Passo 4: Configurar banco de dados

Crie o banco de dados MySQL:

```sql
CREATE DATABASE pdf_chatbot CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Execute as migrações:

```bash
pnpm db:push
```

### Passo 5: Configurar OpenAI API

O projeto usa a variável de ambiente `OPENAI_API_KEY` que já está configurada no ambiente Manus. Se estiver rodando localmente, adicione ao `.env`:

```env
OPENAI_API_KEY=sua_chave_openai
```

## 🚀 Executando o projeto

### Modo desenvolvimento

```bash
pnpm dev
```

O servidor iniciará em `http://localhost:3000`

### Modo produção

```bash
# Build
pnpm build

# Iniciar
pnpm start
```

## 📁 Estrutura do projeto

```
pdf_chatbot/
├── client/                 # Frontend React
│   ├── public/            # Arquivos estáticos
│   └── src/
│       ├── components/    # Componentes React
│       ├── pages/         # Páginas da aplicação
│       ├── hooks/         # Custom hooks
│       ├── contexts/      # Contextos React
│       └── lib/           # Utilitários
├── server/                # Backend Node.js
│   ├── _core/            # Configurações core
│   ├── db.ts             # Funções de banco de dados
│   ├── routers.ts        # Rotas tRPC
│   ├── pdf-processor.ts  # Processamento de PDFs
│   └── storage.ts        # Gerenciamento de storage
├── drizzle/              # Schema e migrações do banco
├── shared/               # Código compartilhado
├── .env                  # Variáveis de ambiente (não versionado)
├── .env.example          # Template de variáveis
├── package.json          # Dependências
├── tsconfig.json         # Configuração TypeScript
└── vite.config.ts        # Configuração Vite
```

## 🔧 Scripts disponíveis

- `pnpm dev` - Inicia servidor de desenvolvimento
- `pnpm build` - Compila para produção
- `pnpm start` - Inicia servidor de produção
- `pnpm check` - Verifica tipos TypeScript
- `pnpm format` - Formata código com Prettier
- `pnpm test` - Executa testes
- `pnpm db:push` - Aplica migrações no banco de dados

## 🔐 Autenticação

O projeto usa OAuth da plataforma Manus. Para configurar:

1. Acesse o painel Manus
2. Crie uma nova aplicação
3. Copie o `VITE_APP_ID` para o `.env`
4. Configure as URLs de callback permitidas

## 💾 Storage de PDFs

Os PDFs são armazenados usando a API Forge da Manus:

1. Configure `BUILT_IN_FORGE_API_URL` e `BUILT_IN_FORGE_API_KEY`
2. Os arquivos são enviados automaticamente no upload
3. URLs públicas são geradas para acesso

## 🤖 Processamento de IA

O chatbot usa a API da OpenAI (ou compatível) para:

- Analisar o conteúdo dos PDFs
- Responder perguntas baseadas no contexto
- Identificar a fonte da informação

## 🐛 Troubleshooting

### Erro de conexão com banco de dados

Verifique se:
- MySQL está rodando
- Credenciais no `.env` estão corretas
- Banco de dados foi criado
- Migrações foram executadas

### Erro ao fazer upload de PDF

Verifique se:
- `BUILT_IN_FORGE_API_KEY` está configurado
- Usuário está autenticado
- Arquivo é um PDF válido

### Erro ao processar perguntas

Verifique se:
- `OPENAI_API_KEY` está configurado
- Há créditos disponíveis na conta OpenAI
- PDF contém texto extraível (não é apenas imagem)

## 📝 Licença

MIT

## 👥 Suporte

Para dúvidas e suporte, acesse: https://help.manus.im
