"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatMVR, formatMaldivesDate, round2 } from "@/lib/utils";
import type { BusinessSettings, Customer } from "@/types/database";
import { ArrowLeft, Printer, MessageCircle } from "lucide-react";

export interface StatementLine {
  date: string;
  ref: string;
  description: string;
  charge: number;
  credit: number;
  balance: number;
}

export interface StatementBill {
  id: string;
  date: string;
  ref: string;
  description: string;
  total: number;
  refunded: number;
  net: number;
  paid: number;
  due: number;
  status: "paid" | "partial" | "unpaid";
}

function whatsappNumber(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 7) return "960" + digits; // Maldives local number
  return digits.length >= 8 ? digits : null;
}

export function StatementClient({
  customer,
  business,
  lines,
  bills,
  generatedAt,
}: {
  customer: Customer;
  business: BusinessSettings;
  lines: StatementLine[];
  bills: StatementBill[];
  generatedAt: string;
}) {
  const [mode, setMode] = useState<"history" | "selected">("history");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(bills.filter((b) => b.status !== "paid").map((b) => b.id)));
  const selectedBills = useMemo(() => bills.filter((b) => selected.has(b.id)), [bills, selected]);
  const selectedDue = round2(selectedBills.reduce((s, b) => s + b.due, 0));
  const unpaidCount = bills.filter((b) => b.status !== "paid").length;
  const allTicked = bills.length > 0 && bills.every((b) => selected.has(b.id));

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const totalCharged = round2(lines.reduce((s, l) => s + l.charge, 0));
  const totalCredited = round2(lines.reduce((s, l) => s + l.credit, 0));
  const fullBalance = round2(totalCharged - totalCredited);
  const showSelected = mode === "selected";
  const balance = showSelected ? selectedDue : fullBalance;

  const wa = whatsappNumber(customer.phone);
  const message =
    `Hello ${customer.full_name}, this is ${business.business_name}. ` +
    (balance > 0
      ? `Your outstanding credit balance is ${formatMVR(balance)} as of ${formatMaldivesDate(generatedAt)}. Please arrange payment at your earliest convenience. Thank you!`
      : `Your credit account is fully settled as of ${formatMaldivesDate(generatedAt)}. Thank you!`);
  const waHref = `https://wa.me/${wa ?? ""}?text=${encodeURIComponent(message)}`;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" className="gap-1.5">
          <Link href="/customers">
            <ArrowLeft className="h-4 w-4" /> Customers
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" className="gap-1.5">
            <a href={waHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4" /> {wa ? "Send reminder on WhatsApp" : "WhatsApp (choose contact)"}
            </a>
          </Button>
          <Button className="gap-1.5" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print / Save as PDF
          </Button>
        </div>
      </div>

      <div className="no-print mx-auto max-w-3xl space-y-3 rounded-xl border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Choose what to bill</p>
            <p className="text-xs text-muted-foreground">
              Payments are applied to the oldest bills first. {unpaidCount} of {bills.length} bills still have an amount due.
            </p>
          </div>
          <div className="flex gap-1 rounded-lg border p-0.5">
            <Button size="sm" variant={mode === "selected" ? "default" : "ghost"} onClick={() => setMode("selected")}>
              Selected bills
            </Button>
            <Button size="sm" variant={mode === "history" ? "default" : "ghost"} onClick={() => setMode("history")}>
              Whole history
            </Button>
          </div>
        </div>
        {bills.length === 0 ? (
          <p className="text-sm text-muted-foreground">This customer has no credit bills.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setSelected(new Set(bills.filter((b) => b.status !== "paid").map((b) => b.id)))}>
                Tick unpaid only
              </Button>
              <Button size="sm" variant="outline" onClick={() => setSelected(allTicked ? new Set() : new Set(bills.map((b) => b.id)))}>
                {allTicked ? "Untick all" : "Tick all"}
              </Button>
            </div>
            <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border text-sm">
              {[...bills].reverse().map((b) => (
                <li key={b.id}>
                  <label className="flex cursor-pointer items-start gap-3 px-3 py-2 hover:bg-muted/50">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4"
                      checked={selected.has(b.id)}
                      onChange={() => {
                        toggle(b.id);
                        setMode("selected");
                      }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{b.ref}</span>
                        <span className="text-xs text-muted-foreground">{formatMaldivesDate(b.date)}</span>
                        <Badge variant={b.status === "paid" ? "success" : b.status === "partial" ? "warning" : "destructive"} className="capitalize">
                          {b.status}
                        </Badge>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">{b.description}</span>
                    </span>
                    <span className="text-right tabular-nums">
                      <span className="block font-medium">{formatMVR(b.due)}</span>
                      <span className="block text-xs text-muted-foreground">of {formatMVR(b.net)}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {showSelected && (
              <p className="text-sm">
                {selectedBills.length} bill{selectedBills.length === 1 ? "" : "s"} ticked · amount due <span className="font-semibold">{formatMVR(selectedDue)}</span>
              </p>
            )}
          </>
        )}
      </div>

      <div id="statement-print-area" className="mx-auto max-w-3xl rounded-xl border bg-white p-8 text-neutral-900 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <div className="flex items-start justify-between gap-4 border-b pb-5">
          <div>
            <h1 className="text-xl font-bold">{business.business_name}</h1>
            {business.address && <p className="text-sm text-neutral-600">{business.address}</p>}
            <p className="text-sm text-neutral-600">{[business.phone, business.email].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold uppercase tracking-wide">{showSelected ? "Credit bill — selected bills" : "Credit bill"}</p>
            <p className="text-sm text-neutral-600">Statement date: {formatMaldivesDate(generatedAt)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 py-5 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wide text-neutral-500">Billed to</p>
            <p className="text-base font-semibold">{customer.full_name}</p>
            {customer.phone && <p>{customer.phone}</p>}
            {customer.address && <p>{customer.address}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-neutral-500">Amount due</p>
            <p className="text-3xl font-bold">{formatMVR(balance)}</p>
          </div>
        </div>

        {showSelected ? (
          selectedBills.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-500">No bills ticked. Tick the bills you want to include.</p>
          ) : (
            <>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-y bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-600">
                    <th className="px-2 py-2">Date</th>
                    <th className="px-2 py-2">Bill</th>
                    <th className="px-2 py-2">Details</th>
                    <th className="px-2 py-2 text-right">Bill amount</th>
                    <th className="px-2 py-2 text-right">Paid / refunded</th>
                    <th className="px-2 py-2 text-right">Due</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedBills.map((b) => (
                    <tr key={b.id} className="border-b align-top">
                      <td className="whitespace-nowrap px-2 py-2">{formatMaldivesDate(b.date)}</td>
                      <td className="whitespace-nowrap px-2 py-2 font-medium">{b.ref}</td>
                      <td className="px-2 py-2 text-neutral-600">{b.description}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{formatMVR(b.total)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{b.total - b.due ? formatMVR(round2(b.total - b.due)) : ""}</td>
                      <td className="px-2 py-2 text-right font-medium tabular-nums">{formatMVR(b.due)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-5 ml-auto w-full max-w-xs space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-neutral-600">Bills included</span><span className="tabular-nums">{selectedBills.length}</span></div>
                <div className="flex justify-between border-t pt-1.5 text-base font-bold"><span>Balance due</span><span className="tabular-nums">{formatMVR(selectedDue)}</span></div>
              </div>
            </>
          )
        ) : lines.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500">No credit activity for this customer.</p>
        ) : (
          <>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-y bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-600">
                  <th className="px-2 py-2">Date</th>
                  <th className="px-2 py-2">Reference</th>
                  <th className="px-2 py-2">Details</th>
                  <th className="px-2 py-2 text-right">Charged</th>
                  <th className="px-2 py-2 text-right">Paid / refunded</th>
                  <th className="px-2 py-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i} className="border-b align-top">
                    <td className="whitespace-nowrap px-2 py-2">{formatMaldivesDate(l.date)}</td>
                    <td className="whitespace-nowrap px-2 py-2 font-medium">{l.ref}</td>
                    <td className="px-2 py-2 text-neutral-600">{l.description}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{l.charge ? formatMVR(l.charge) : ""}</td>
                    <td className="px-2 py-2 text-right tabular-nums">{l.credit ? formatMVR(l.credit) : ""}</td>
                    <td className="px-2 py-2 text-right font-medium tabular-nums">{formatMVR(l.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-5 ml-auto w-full max-w-xs space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-neutral-600">Total charged on credit</span><span className="tabular-nums">{formatMVR(totalCharged)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-600">Total paid / refunded</span><span className="tabular-nums">{formatMVR(totalCredited)}</span></div>
              <div className="flex justify-between border-t pt-1.5 text-base font-bold"><span>Balance due</span><span className="tabular-nums">{formatMVR(fullBalance)}</span></div>
            </div>
          </>
        )}

        <p className="mt-8 border-t pt-4 text-center text-xs text-neutral-500">
          {business.receipt_footer || "Thank you for your business."}
        </p>
      </div>
    </div>
  );
}
