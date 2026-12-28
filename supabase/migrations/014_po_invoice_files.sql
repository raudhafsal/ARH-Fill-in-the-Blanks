-- Attach the supplier's invoice (photo or PDF) to each purchase order.
alter table public.purchases
  add column if not exists invoice_file_path text,
  add column if not exists invoice_file_name text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('po-invoices', 'po-invoices', false, 10485760,
        array['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;


create policy "po_invoices_select" on storage.objects for select to authenticated
  using (bucket_id = 'po-invoices' and public.is_manager_or_admin());
create policy "po_invoices_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'po-invoices' and public.is_manager_or_admin());
create policy "po_invoices_update" on storage.objects for update to authenticated
  using (bucket_id = 'po-invoices' and public.is_manager_or_admin());
create policy "po_invoices_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'po-invoices' and public.is_manager_or_admin());
