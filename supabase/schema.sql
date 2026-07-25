-- HealthHub — schema do banco de dados (Supabase / Postgres)
-- Como usar: Supabase Dashboard > SQL Editor > cole este arquivo inteiro > Run.

-- ────────────────────────────────
-- Tabela de médicos
-- ────────────────────────────────
create table if not exists doctors (
  id text primary key,
  name text not null,
  specialty text not null,
  room text not null
);

insert into doctors (id, name, specialty, room) values
  ('doc-1', 'Dr. Carlos Eduardo', 'Cardiologia', 'Consultório 1'),
  ('doc-2', 'Dra. Mariana Costa', 'Dermatologia', 'Consultório 2'),
  ('doc-3', 'Dr. Roberto Alves', 'Ortopedia', 'Consultório 3'),
  ('doc-4', 'Dra. Ana Beatris', 'Cirurgia Geral', 'Consultório 4')
on conflict (id) do nothing;

-- ────────────────────────────────
-- Tabela de agendamentos
-- O paciente inteiro (endereço, filiação, convênio etc.) fica em uma coluna
-- jsonb — evita normalizar várias tabelas pra um app deste porte, mas
-- mantém data/status/médico como colunas de verdade pra poder filtrar e
-- indexar.
-- ────────────────────────────────
create table if not exists appointments (
  id text primary key,
  doctor_id text not null references doctors(id),
  date date not null,
  time_slot text not null,
  status text not null check (status in ('AGUARDANDO','EM_ATENDIMENTO','CONCLUIDO','CANCELADO')),
  notes text,
  created_at timestamptz not null default now(),
  patient jsonb not null,
  ticket_number text not null
);

create index if not exists appointments_doctor_date_idx on appointments (doctor_id, date);

-- ────────────────────────────────
-- Tempo real: permite que o painel de TV e o painel médico se atualizem
-- sozinhos quando qualquer aparelho criar ou mudar um agendamento.
-- (Verifica antes de adicionar porque rodar "alter publication ... add
-- table" duas vezes para a mesma tabela dá erro — isso deixa seguro
-- rodar este script de novo, ex: pra atualizar as políticas de RLS.)
-- ────────────────────────────────
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'appointments'
  ) then
    alter publication supabase_realtime add table appointments;
  end if;
end $$;

-- ────────────────────────────────
-- Segurança (RLS)
-- Como o app agora exige login (Supabase Auth), o acesso é restrito a
-- qualquer usuário autenticado da clínica — não basta mais ter a chave
-- pública "anon" do .env, é preciso estar logado com um e-mail/senha
-- cadastrado no projeto (Authentication > Users, no painel do Supabase).
--
-- Os "drop policy" abaixo são só para quem já tinha rodado a versão
-- anterior deste script (com acesso público); em um projeto novo eles
-- simplesmente não encontram nada pra remover e não dão erro.
-- ────────────────────────────────
alter table appointments enable row level security;
alter table doctors enable row level security;

drop policy if exists "Leitura pública de agendamentos" on appointments;
drop policy if exists "Criação pública de agendamentos" on appointments;
drop policy if exists "Atualização pública de agendamentos" on appointments;
drop policy if exists "Leitura pública de médicos" on doctors;

drop policy if exists "Leitura para usuários autenticados" on appointments;
drop policy if exists "Criação para usuários autenticados" on appointments;
drop policy if exists "Atualização para usuários autenticados" on appointments;
drop policy if exists "Leitura de médicos para usuários autenticados" on doctors;

create policy "Leitura para usuários autenticados" on appointments for select using (auth.role() = 'authenticated');
create policy "Criação para usuários autenticados" on appointments for insert with check (auth.role() = 'authenticated');
create policy "Atualização para usuários autenticados" on appointments for update using (auth.role() = 'authenticated');

create policy "Leitura de médicos para usuários autenticados" on doctors for select using (auth.role() = 'authenticated');
