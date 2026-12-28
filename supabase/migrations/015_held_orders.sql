-- Held (pre-payment) POS orders are now kept in the database so they survive closing the POS
-- and are visible on every device. Entries older than 7 days are ignored and cleaned up by the POS.
create table public.held_orders (
  id uuid primary key default gen_random_uuid(),
  cashier_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cashier_name text,
  name text,
  cart jsonb not null,
  order_type text not null,
  order_notes text not null default '',
  customer_id uuid,
  customer_name text,
  order_discount jsonb not null,
  held_at timestamptz not null default now()
);
create index held_orders_held_at_idx on public.held_orders (held_at desc);
alter table public.held_orders enable row level security;
create policy "held_orders_select" on public.held_orders for select to authenticated using (true);
create policy "held_orders_insert" on public.held_orders for insert to authenticated with check (cashier_id = auth.uid());
create policy "held_orders_delete" on public.held_orders for delete to authenticated using (true);
