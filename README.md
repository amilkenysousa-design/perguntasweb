# 📚 Question Bank API

REST API completa para banco de perguntas com autenticação JWT, múltiplos tipos de questões e correção automática.

## Stack
- **Runtime**: [Bun](https://bun.sh)
- **Framework**: [Elysia](https://elysiajs.com)
- **ORM**: [Drizzle ORM](https://orm.drizzle.team)
- **Banco**: PostgreSQL
- **Auth**: JWT via `@elysiajs/jwt`
- **Docs**: Swagger em `/docs`

---

## Estrutura do Projeto

```
question-bank/
├── src/
│   ├── index.ts                  # Entry point, app principal
│   ├── db/
│   │   ├── index.ts              # Conexão com banco
│   │   ├── migrate.ts            # Runner de migrations
│   │   ├── seed.ts               # Dados iniciais
│   │   ├── migrations/           # Migrations geradas pelo drizzle-kit
│   │   └── schema/
│   │       ├── index.ts          # Exports + Relations
│   │       ├── users.ts          # Tabela users
│   │       ├── categories.ts     # Tabela categories
│   │       ├── questions.ts      # Tabela questions
│   │       ├── options.ts        # Tabela options (alternativas)
│   │       ├── quizzes.ts        # Tabela quizzes
│   │       └── attempts.ts       # Tabelas quiz_questions, attempts, attempt_answers
│   ├── middleware/
│   │   └── auth.ts               # Plugin JWT + helpers requireAuth/requireRole
│   ├── modules/
│   │   ├── auth/routes.ts        # /api/auth/*
│   │   ├── users/routes.ts       # /api/users/*
│   │   ├── categories/routes.ts  # /api/categories/*
│   │   ├── questions/routes.ts   # /api/questions/*
│   │   ├── quizzes/routes.ts     # /api/quizzes/*
│   │   └── attempts/routes.ts    # /api/attempts/*
│   └── types/
│       └── index.ts              # Tipos compartilhados, helpers
├── drizzle.config.ts
├── package.json
└── .env.example
```

---

## Diagrama de Relacionamentos

```
users
 ├── categories (criou)
 ├── questions  (criou)
 ├── quizzes    (criou)
 └── attempts   (realizou)

categories
 └── questions (pertence à)

questions
 ├── options        (alternativas, cascade delete)
 ├── quiz_questions (junction)
 └── attempt_answers

quizzes
 ├── quiz_questions (junction com questions)
 └── attempts

attempts
 └── attempt_answers (respostas do aluno)
      ├── → question
      └── → option (selecionada)
```

---

## Configuração

### 1. Pré-requisitos
- [Bun](https://bun.sh) instalado
- PostgreSQL rodando

### 2. Instalar dependências
```bash
bun install
```

### 3. Configurar variáveis de ambiente
```bash
cp .env.example .env
# Edite .env com suas configurações
```

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/question_bank
JWT_SECRET=seu-segredo-super-secreto
PORT=3000
```

### 4. Criar banco e rodar migrations
```bash
bun run db:generate   # gerar migrations
bun run db:migrate    # aplicar migrations
bun run db:seed       # popular com dados de exemplo
```

### 5. Iniciar servidor
```bash
bun run dev    # desenvolvimento (hot reload)
bun run start  # produção
```

Acesse a documentação Swagger em: **http://localhost:3000/docs**

---

## Rotas da API

### 🔐 Auth
| Método | Rota              | Acesso | Descrição                |
|--------|-------------------|--------|--------------------------|
| POST   | /api/auth/register | Público | Criar conta              |
| POST   | /api/auth/login    | Público | Login → retorna JWT      |
| GET    | /api/auth/me       | Auth    | Ver perfil atual         |

### 👥 Users
| Método | Rota            | Acesso  | Descrição         |
|--------|-----------------|---------|-------------------|
| GET    | /api/users      | Admin   | Listar usuários   |
| GET    | /api/users/:id  | Auth    | Ver usuário       |
| PATCH  | /api/users/:id  | Auth    | Atualizar usuário |
| DELETE | /api/users/:id  | Admin   | Deletar usuário   |

### 📂 Categories
| Método | Rota                  | Acesso          | Descrição       |
|--------|-----------------------|-----------------|-----------------|
| GET    | /api/categories       | Público         | Listar          |
| GET    | /api/categories/:id   | Público         | Ver + perguntas |
| POST   | /api/categories       | Admin/Teacher   | Criar           |
| PUT    | /api/categories/:id   | Admin/Teacher   | Atualizar       |
| DELETE | /api/categories/:id   | Admin           | Deletar         |

### ❓ Questions
| Método | Rota                              | Acesso        | Descrição                        |
|--------|-----------------------------------|---------------|----------------------------------|
| GET    | /api/questions                    | Auth          | Listar (filtros: category, type, difficulty, search) |
| GET    | /api/questions/:id                | Auth          | Ver questão (isCorrect oculto para student) |
| POST   | /api/questions                    | Admin/Teacher | Criar questão + alternativas     |
| PUT    | /api/questions/:id                | Admin/Teacher | Atualizar questão                |
| DELETE | /api/questions/:id                | Admin/Teacher | Deletar                          |
| POST   | /api/questions/:id/check-answer   | Auth          | **Verificar resposta avulsa**    |

### 🧩 Quizzes
| Método | Rota              | Acesso        | Descrição              |
|--------|-------------------|---------------|------------------------|
| GET    | /api/quizzes      | Auth          | Listar (student só vê publicados) |
| GET    | /api/quizzes/:id  | Auth          | Ver quiz com questões  |
| POST   | /api/quizzes      | Admin/Teacher | Criar quiz             |
| PUT    | /api/quizzes/:id  | Admin/Teacher | Atualizar              |
| DELETE | /api/quizzes/:id  | Admin         | Deletar                |

### 🎯 Attempts (Tentativas)
| Método | Rota                        | Acesso | Descrição                          |
|--------|-----------------------------|--------|------------------------------------|
| POST   | /api/attempts/start         | Auth   | Iniciar tentativa de quiz          |
| POST   | /api/attempts/:id/answer    | Auth   | Submeter resposta (auto-corrigida) |
| POST   | /api/attempts/:id/finish    | Auth   | Finalizar e ver score              |
| GET    | /api/attempts               | Auth   | Minhas tentativas                  |
| GET    | /api/attempts/:id           | Auth   | Detalhes da tentativa              |

---

## Tipos de Questão

| Tipo              | Correção automática | Descrição                          |
|-------------------|--------------------|------------------------------------|
| `multiple_choice` | ✅ Sim             | Uma alternativa correta            |
| `true_false`      | ✅ Sim             | Verdadeiro ou Falso                |
| `open_ended`      | ❌ Manual          | Resposta livre, corrigida pelo professor |

---

## Exemplo de Uso

### 1. Registrar e fazer login
```bash
# Registrar
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"João","email":"joao@test.com","password":"123456","role":"student"}'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"joao@test.com","password":"123456"}'
# → retorna { token: "eyJ..." }
```

### 2. Usar o token
```bash
TOKEN="eyJ..."

# Ver perfil
curl http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer $TOKEN"
```

### 3. Criar questão (teacher/admin)
```bash
curl -X POST http://localhost:3000/api/questions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Qual é a capital do Brasil?",
    "type": "multiple_choice",
    "difficulty": "easy",
    "points": 1,
    "explanation": "Brasília é a capital federal do Brasil desde 1960.",
    "options": [
      { "text": "São Paulo", "isCorrect": false },
      { "text": "Rio de Janeiro", "isCorrect": false },
      { "text": "Brasília", "isCorrect": true },
      { "text": "Salvador", "isCorrect": false }
    ]
  }'
```

### 4. Verificar resposta avulsa
```bash
curl -X POST http://localhost:3000/api/questions/{questionId}/check-answer \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"optionId": "{optionId}"}'
# → { isCorrect: true, pointsEarned: 1, correctAnswer: [...], explanation: "..." }
```

### 5. Fazer um quiz completo
```bash
# Iniciar tentativa
curl -X POST http://localhost:3000/api/attempts/start \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"quizId": "{quizId}"}'
# → { attemptId: "...", questions: [...] }

# Responder cada questão
curl -X POST http://localhost:3000/api/attempts/{attemptId}/answer \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"questionId": "{questionId}", "optionId": "{optionId}"}'
# → { isCorrect: true, pointsEarned: 1, explanation: "..." }

# Finalizar
curl -X POST http://localhost:3000/api/attempts/{attemptId}/finish \
  -H "Authorization: Bearer $TOKEN"
# → { score: 85.5, passed: true, earnedPoints: 8, totalPoints: 9 }
```

---

## Contas de seed

| Role    | Email                        | Senha       |
|---------|------------------------------|-------------|
| Admin   | admin@questionbank.com       | password123 |
| Teacher | teacher@questionbank.com     | password123 |
| Student | student@questionbank.com     | password123 |
