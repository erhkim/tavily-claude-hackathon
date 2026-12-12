-- One shared report per listing or equivalent area search. Preserve the last
-- successful result if a refresh fails or the server stops mid-request.
create table public.analyses (
  cache_key text primary key,
  scope jsonb not null,
  report jsonb,
  generated_at timestamptz,
  locked_until timestamptz,
  constraint report_timestamp check ((report is null) = (generated_at is null))
);
alter table public.analyses enable row level security;
revoke all on public.analyses from public, anon, authenticated;
grant select, insert, update on public.analyses to service_role;
