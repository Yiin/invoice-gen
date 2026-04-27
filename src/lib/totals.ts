import type { Invoice, LineItem } from "./types";

export function lineNet(item: LineItem): number {
  return round2(item.quantity * item.unitPrice);
}

export function lineVat(item: LineItem): number {
  return round2(lineNet(item) * (item.vatRate / 100));
}

export function lineGross(item: LineItem): number {
  return round2(lineNet(item) + lineVat(item));
}

export function totals(invoice: Pick<Invoice, "items" | "vatPayer">) {
  const net = round2(invoice.items.reduce((s, i) => s + lineNet(i), 0));
  const vat = invoice.vatPayer
    ? round2(invoice.items.reduce((s, i) => s + lineVat(i), 0))
    : 0;
  const gross = round2(net + vat);

  // group VAT by rate for breakdown
  const byRate = new Map<number, { base: number; vat: number }>();
  if (invoice.vatPayer) {
    for (const i of invoice.items) {
      const cur = byRate.get(i.vatRate) ?? { base: 0, vat: 0 };
      cur.base = round2(cur.base + lineNet(i));
      cur.vat = round2(cur.vat + lineVat(i));
      byRate.set(i.vatRate, cur);
    }
  }

  return { net, vat, gross, byRate };
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatMoney(n: number): string {
  return n.toLocaleString("lt-LT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
