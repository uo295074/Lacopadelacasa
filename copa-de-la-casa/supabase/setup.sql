begin;
create table if not exists public.copa_rooms (
    code text primary key check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
    revision integer not null default 0 check (revision >= 0),
    state jsonb not null check (jsonb_typeof(state) = 'object'),
    expires_at timestamptz not null default (now() + interval '48 hours')
);

create index if not exists copa_rooms_expires_at on public.copa_rooms (expires_at);
alter table public.copa_rooms enable row level security;
revoke all on table public.copa_rooms from public, anon, authenticated;
grant select, insert, update, delete on table public.copa_rooms to service_role;
commit;
