"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Paperclip, Upload, Trash2, Loader2, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PO_INVOICE_ACCEPT, openPoInvoice, removePoInvoice, uploadPoInvoice } from "@/lib/po-invoice";

export function PoInvoiceAttachment({
  purchaseId,
  filePath,
  fileName,
}: {
  purchaseId: string;
  filePath: string | null;
  fileName: string | null;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      await uploadPoInvoice(supabase, purchaseId, file, filePath);
      toast.success("Invoice attached.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error && err.message.includes("10 MB") ? err.message : "Couldn't upload the invoice. Use a PDF or photo under 10 MB.");
    } finally {
      setBusy(false);
    }
  }

  async function onView() {
    if (!filePath) return;
    try {
      await openPoInvoice(supabase, filePath);
    } catch {
      toast.error("Couldn't open the invoice.");
    }
  }

  async function onRemove() {
    if (!filePath) return;
    setBusy(true);
    try {
      await removePoInvoice(supabase, purchaseId, filePath);
      toast.success("Invoice removed.");
      router.refresh();
    } catch {
      toast.error("Couldn't remove the invoice.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="no-print">
      <CardHeader>
        <CardTitle className="text-base">Supplier invoice file</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2 text-sm">
        <input ref={inputRef} type="file" accept={PO_INVOICE_ACCEPT} className="hidden" onChange={onPick} />
        {filePath ? (
          <>
            <Paperclip className="h-4 w-4 text-muted-foreground" />
            <span className="max-w-xs truncate font-medium">{fileName ?? "Invoice"}</span>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={onView} disabled={busy}>
              <ExternalLink className="h-3.5 w-3.5" /> View
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => inputRef.current?.click()} disabled={busy}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Replace
            </Button>
            <Button variant="ghost" size="sm" className="gap-1.5 text-destructive" onClick={onRemove} disabled={busy}>
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </Button>
          </>
        ) : (
          <>
            <span className="text-muted-foreground">No invoice attached to this PO yet.</span>
            <Button size="sm" className="gap-1.5" onClick={() => inputRef.current?.click()} disabled={busy}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Attach invoice
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
