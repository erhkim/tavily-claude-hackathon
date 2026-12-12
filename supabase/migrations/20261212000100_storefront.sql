create table public.properties (
 id text primary key,
 address text unique not null,
 listing jsonb not null
);
create table public.tenants (
 property_id text references public.properties(id) on delete cascade,
 name text not null,
 record jsonb not null,
 primary key (property_id,name)
);
create table public.investigations (
 property_id text primary key references public.properties(id) on delete cascade,
 status text not null check(status in ('starting','pending','synthesizing','completed','failed')),
 request_id text unique,
 updated_at timestamptz not null default now(),
 report jsonb
);
alter table public.properties enable row level security;
alter table public.tenants enable row level security;
alter table public.investigations enable row level security;
revoke all on public.properties, public.tenants, public.investigations from anon, authenticated;
grant select,insert,update,delete on public.properties, public.tenants, public.investigations to service_role;
