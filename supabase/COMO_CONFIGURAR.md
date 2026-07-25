# Como conectar o HealthHub ao Supabase (banco de dados na nuvem, grátis)

## 1. Criar o projeto
1. Crie uma conta grátis em https://supabase.com e faça login.
2. Clique em **New Project**.
3. Dê um nome (ex: `health-hub`), crie uma senha de banco (guarde-a, mas ela
   não será usada pelo app) e escolha a região mais próxima (ex: South
   America - São Paulo, se disponível).
4. Aguarde uns 2 minutos até o projeto ficar pronto.

## 2. Criar as tabelas
1. No menu lateral, abra **SQL Editor**.
2. Clique em **New query**.
3. Abra o arquivo `supabase/schema.sql` (na raiz deste projeto), copie todo o
   conteúdo e cole no editor.
4. Clique em **Run**. Isso cria as tabelas `doctors` e `appointments`, já
   com os 4 médicos de exemplo e as regras de acesso.

## 3. Pegar as chaves da API
1. No menu lateral, vá em **Project Settings** (ícone de engrenagem) > **API**.
2. Copie o **Project URL** e a chave **anon public**.

## 4. Configurar o projeto localmente
1. Na raiz do projeto, copie o arquivo `.env.example` para um novo arquivo
   chamado `.env`.
2. Cole o Project URL em `VITE_SUPABASE_URL` e a chave anon em
   `VITE_SUPABASE_ANON_KEY`.
3. Rode `npm install` (para baixar o pacote `@supabase/supabase-js`) e depois
   `npm run dev` normalmente.

Pronto! Os agendamentos agora ficam salvos no Supabase, em vez de só no
navegador — e qualquer tela aberta (agendamento, painel médico, painel de TV)
se atualiza sozinha quando algo muda em outra tela ou dispositivo.

## 5. Cadastrar login para a equipe da clínica

O sistema agora exige login (e-mail/senha) pra acessar qualquer uma das três
telas. Não existe cadastro público — quem cria as contas é você mesmo, direto
no painel do Supabase:

1. No menu lateral, vá em **Authentication → Users**.
2. Clique em **Add user** (ou **Invite user**, se preferir que a pessoa
   defina a própria senha por e-mail).
3. Preencha o e-mail e a senha do profissional e salve.
4. Repita para cada pessoa da equipe que precisa acessar o sistema.

Cada profissional entra com o próprio e-mail e senha na tela de login do
HealthHub.

## Importante — segurança
Se você rodou o `schema.sql` de uma versão anterior deste projeto (antes de
existir tela de login), rode o `schema.sql` atualizado de novo no SQL
Editor — ele troca as políticas de acesso público por políticas que exigem
usuário autenticado, sem apagar os dados já existentes.
