# HealthHub

## 🔗 Acesso ao Sistema
Acesse a versão de demonstração aqui: **[HealthHub Live Demo](https://health-hub-olive.vercel.app/)**

> **Conta de Teste:**
> - **Email:** `recrutador@demo.com`
> - **Senha:** `(123456)`


---

## 📸 Visão Geral

Aqui estão as principais interfaces do HealthHub:

### 🔐 Autenticação
![Tela de Login](./src/assets/tela%20de%20login.png)

### 📅 Agendamento
![Tela Agendamento](./src/assets/Tela%20Agendamento.png)

### 🩺 Painel Médico
![Painel Médico](./src/assets/Tela%20Médico.png)

### 📺 Painel de Fila (TV)
![Tela Chamada](./src/assets/Tela%20Chamada.png)

---

Sistema web de gestão de consultas para clínicas, com três painéis integrados em tempo real: **agendamento** (recepção/paciente), **painel médico** (atendimento) e **painel de TV** (fila de chamada com voz).

Construído com **React + TypeScript + Vite + Tailwind CSS**, com persistência em **Supabase (Postgres)** e sincronização em tempo real entre todas as telas abertas, em qualquer dispositivo.

---

## Índice

- [Funcionalidades](#funcionalidades)
- [Stack técnica](#stack-técnica)
- [Arquitetura e estrutura de pastas](#arquitetura-e-estrutura-de-pastas)
- [Modelo de dados](#modelo-de-dados)
- [Como rodar localmente](#como-rodar-localmente)
- [Configurando o banco de dados (Supabase)](#configurando-o-banco-de-dados-supabase)
- [Scripts disponíveis](#scripts-disponíveis)
- [Segurança e LGPD](#segurança-e-lgpd)
- [Roadmap / próximos passos](#roadmap--próximos-passos)

---

## Funcionalidades

### 🔐 Login (acesso à equipe)
- Todas as três telas (agendamento, painel médico e painel de TV) ficam bloqueadas atrás de uma tela de login.
- Autenticação por e-mail e senha via **Supabase Auth**, com uma conta individual por profissional.
- Sem cadastro público: as contas da equipe são criadas manualmente no painel do Supabase (veja [`supabase/COMO_CONFIGURAR.md`](./supabase/COMO_CONFIGURAR.md)).
- Sessão mantida entre recarregamentos de página, com botão de sair (mostrando o e-mail do profissional logado).

### 📅 Agendamento (`/agendamento`)
- Formulário de marcação de consulta com seleção de médico, data e horário.
- Horários disponíveis calculados dinamicamente a partir dos agendamentos já existentes (evita conflito de horário para o mesmo médico).
- Cadastro completo do paciente: nome, CPF (com máscara e validação), e-mail (com validação de domínio), telefone, endereço (com CEP), filiação e tipo de pagamento (particular ou convênio, com número da carteirinha).
- Marcação de paciente prioritário (idosos, gestantes, PCD etc.), o que gera uma senha no formato `P-XXX`.
- Geração automática de número de senha (ticket) sequencial por dia.
- Confirmação de agendamento com opção de impressão do comprovante.

### 🩺 Painel médico (`/painel`)
- Visualização da agenda do dia por médico, com filtro por data.
- Busca inteligente por nome, CPF ou número da senha.
- Fluxo de status do atendimento: `AGUARDANDO → EM_ATENDIMENTO → CONCLUIDO`, com opção de `CANCELADO`.
- Chamada do paciente (dispara o anúncio por voz e o painel de TV).
- Edição de observações (notas) do atendimento.
- CPF mascarado por padrão, com opção de revelar (proteção de dado sensível na tela).
- Confirmação antes de cancelar uma consulta.

### 📺 Painel de fila / TV (`/fila`)
- Exibição em tela cheia (pensada para TV de sala de espera) do paciente sendo chamado no momento.
- Anúncio por voz (Web Speech API) e som de notificação ao chamar um novo paciente, incluindo aviso de senha prioritária.
- Histórico dos últimos atendimentos concluídos.
- Continua ativo (e continua anunciando) mesmo se a equipe estiver navegando em outra aba do app, pois o componente fica sempre montado.

### Geral
- **Tempo real**: qualquer alteração feita em uma tela (nova marcação, mudança de status) aparece automaticamente nas outras telas/dispositivos, via Supabase Realtime — sem precisar recarregar a página.
- **Tema claro/escuro**, com preferência salva no navegador.
- Aviso visível na interface caso a conexão com o banco de dados falhe.

---

## Stack técnica

| Camada          | Tecnologia |
|-----------------|------------|
| Build/dev       | Vite |
| UI              | React 19 + TypeScript |
| Estilo          | Tailwind CSS |
| Roteamento      | React Router DOM |
| Formulários     | React Hook Form + Zod (validação de schema) |
| Ícones          | lucide-react |
| Banco de dados  | Supabase (Postgres + Realtime) |
| Data/hora       | date-fns |

---

## Arquitetura e estrutura de pastas

O projeto segue uma organização por **features** (funcionalidades), separando cada tela em seu próprio módulo:

```
src/
├── @types/                 # Tipos TypeScript compartilhados (Appointment, Patient, Doctor...)
├── assets/                 # Imagens e ícones estáticos
├── features/
│   ├── auth/                # Tela de login
│   │   └── components/LoginForm.tsx
│   ├── booking/              # Tela de agendamento
│   │   └── components/BookingForm.tsx
│   ├── dashboard/             # Painel médico
│   │   └── components/DoctorDashboard.tsx
│   └── queue/                 # Painel de TV / fila
│       └── components/QueueDisplay.tsx
├── services/
│   ├── supabaseClient.ts    # Inicialização do cliente Supabase
│   ├── authService.ts       # Login, logout e escuta de mudanças de sessão
│   ├── appointmentsService.ts # CRUD e subscription em tempo real dos agendamentos
│   └── doctorsService.ts    # Busca da lista de médicos
├── utils/
│   └── timeSlots.ts         # Geração de horários, formatação de data e senha
├── App.tsx                  # Sessão, layout, navegação e roteamento principal
└── main.tsx                 # Ponto de entrada da aplicação

supabase/
├── schema.sql               # Script de criação das tabelas, índices e políticas RLS
└── COMO_CONFIGURAR.md       # Passo a passo de configuração do Supabase
```

O estado dos agendamentos vive no componente `App`, que busca os dados do Supabase ao carregar e se inscreve em mudanças em tempo real (`subscribeToAppointments`), repassando os dados para as três telas via props.

---

## Modelo de dados

### `doctors`
| Coluna | Tipo | Descrição |
|---|---|---|
| id | text (PK) | Identificador do médico |
| name | text | Nome |
| specialty | text | Especialidade |
| room | text | Consultório |

### `appointments`
| Coluna | Tipo | Descrição |
|---|---|---|
| id | text (PK) | Identificador do agendamento |
| doctor_id | text (FK → doctors) | Médico responsável |
| date | date | Data da consulta |
| time_slot | text | Horário (ex: `09:00`) |
| status | text | `AGUARDANDO` \| `EM_ATENDIMENTO` \| `CONCLUIDO` \| `CANCELADO` |
| notes | text | Observações do atendimento |
| created_at | timestamptz | Data/hora de criação (usada para ordenar a fila) |
| patient | jsonb | Dados completos do paciente (nome, CPF, contato, endereço, convênio etc.) |
| ticket_number | text | Número da senha (ex: `007` ou `P-003`) |

> Os dados do paciente ficam em uma coluna `jsonb` única, em vez de normalizados em várias tabelas — uma escolha simples e adequada ao tamanho atual do projeto. Pode ser migrado para tabelas relacionais se o sistema crescer (ex: histórico de pacientes entre clínicas).

O arquivo [`supabase/schema.sql`](./supabase/schema.sql) contém o script completo de criação das tabelas, índices, ativação do Realtime e políticas de acesso (RLS).

---

## Como rodar localmente

Pré-requisitos: [Node.js](https://nodejs.org/) 18+ e uma conta gratuita no [Supabase](https://supabase.com).

```bash
# 1. Clonar o repositório
git clone https://github.com/<seu-usuario>/health-hub.git
cd health-hub

# 2. Instalar as dependências
npm install

# 3. Configurar as variáveis de ambiente (veja a seção abaixo)
cp .env.example .env

# 4. Rodar em modo desenvolvimento
npm run dev
```

A aplicação sobe por padrão em `http://localhost:5173`.

---

## Configurando o banco de dados (Supabase)

O passo a passo completo está em [`supabase/COMO_CONFIGURAR.md`](./supabase/COMO_CONFIGURAR.md). Resumo:

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. No **SQL Editor** do projeto, cole e execute o conteúdo de [`supabase/schema.sql`](./supabase/schema.sql). Isso cria as tabelas `doctors` e `appointments`, os médicos de exemplo e as políticas de acesso.
3. Em **Project Settings → API**, copie o **Project URL** e a chave **anon public**.
4. Copie `.env.example` para `.env` e preencha:

```bash
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anon-aqui
```

5. Rode `npm install` e `npm run dev`.

Com isso, os agendamentos passam a ser salvos no banco (em vez de só no navegador) e todas as telas abertas se sincronizam automaticamente.

---

## Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia o servidor de desenvolvimento (Vite) |
| `npm run build` | Gera a build de produção (`tsc -b && vite build`) |
| `npm run preview` | Serve localmente a build de produção |
| `npm run lint` | Roda o ESLint no projeto |

---

## Segurança e LGPD

Pontos importantes sobre o estado atual do projeto:

- **Autenticação por conta individual**: cada profissional acessa com seu próprio e-mail/senha (Supabase Auth). As políticas de RLS do banco exigem usuário autenticado para ler ou escrever em `appointments` e `doctors`.
- **Sem cadastro público**: novas contas só podem ser criadas por quem tem acesso ao painel do Supabase — não existe tela de "criar conta" no próprio app, o que evita que qualquer pessoa se cadastre sozinha.
- **Dados sensíveis**: CPF é mascarado por padrão no painel médico, exigindo uma ação explícita para revelar.
- **`.env` não deve ser commitado** — ele contém as credenciais do projeto Supabase. Este repositório já inclui um [`.gitignore`](./.gitignore) que ignora o `.env`; use o `.env.example` como referência de quais variáveis preencher.
- A chave `anon` do Supabase é uma chave pública por design (protegida pelas políticas de RLS, não por sigilo), mas mesmo assim não deve ser versionada — o controle de acesso real vem das políticas do banco + da exigência de login, não do segredo da chave.

---

## Roadmap / próximos passos

- [ ] Histórico de pacientes entre atendimentos (normalizar cadastro de paciente).
- [ ] Relatórios/estatísticas de atendimento (tempo médio de espera, atendimentos por médico etc.).
- [ ] Testes automatizados.
- [ ] Recuperação de senha e troca de senha pelo próprio profissional.

---

## Licença

Projeto pessoal — defina a licença conforme a finalidade de uso (ex: MIT, ou privado/proprietário se for para uso real de uma clínica).
