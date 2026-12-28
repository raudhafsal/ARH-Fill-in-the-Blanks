import type { SupabaseClient } from "@supabase/supabase-js";

export const PO_INVOICE_BUCKET = "po-invoices";
export const PO_INVOICE_MAX_BYTES = 10 * 1024 * 1024;
export const PO_INVOICE_ACCEPT = "application/pdf,image/*";

/** Uploads a supplier invoice file for a PO and records it on the purchase. Replaces any earlier file. */
export async function uploadPoInvoice(
  supabase: SupabaseClient,
  purchaseId: string,
  file: File,
  previousPath?: string | null
): Promise<{ path: string; name: string }> {
  if (file.size > PO_INVOICE_MAX_BYTES) throw new Error("File is larger than 10 MB.");
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
  const path = `${purchaseId}/${Date.now()}.${ext}`;
  const { error: upError } = await supabase.storage.from(PO_INVOICE_BUCKET).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (upError) throw upError;
  const { error: dbError } = await supabase
    .from("purchases")
    .update({ invoice_file_path: path, invoice_file_name: file.name })
    .eq("id", purchaseId);
  if (dbError) {
    await supabase.storage.from(PO_INVOICE_BUCKET).remove([path]);
    throw dbError;
  }
  if (previousPath && previousPath !== path) await supabase.storage.from(PO_INVOICE_BUCKET).remove([previousPath]);
  return { path, name: file.name };
}

export async function removePoInvoice(supabase: SupabaseClient, purchaseId: string, path: string) {
  const { error } = await supabase.from("purchases").update({ invoice_file_path: null, invoice_file_name: null }).eq("id", purchaseId);
  if (error) throw error;
  await supabase.storage.from(PO_INVOICE_BUCKET).remove([path]);
}

/** Opens the invoice in a new tab through a short-lived signed link. */
export async function openPoInvoice(supabase: SupabaseClient, path: string) {
  // Open the tab first so mobile browsers don't block it, then point it at the signed URL.
  const win = window.open("", "_blank");
  const { data, error } = await supabase.storage.from(PO_INVOICE_BUCKET).createSignedUrl(path, 120);
  if (error || !data?.signedUrl) {
    win?.close();
    throw error ?? new Error("Couldn't open the file.");
  }
  if (win) win.location.href = data.signedUrl;
  else window.location.href = data.signedUrl;
}
