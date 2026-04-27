"use client";

import type { Invoice } from "@/lib/types";
import { totals, lineNet, lineVat, lineGross, formatMoney } from "@/lib/totals";
import { amountToWordsLt } from "@/lib/amount-words";

function formatNumber(series: string, num: number): string {
  return `${series}-${(Number.isFinite(num) ? num : 0).toString().padStart(4, "0")}`;
}

export function InvoicePreview({ invoice }: { invoice: Invoice }) {
  const t = totals(invoice);
  const docTitle = invoice.vatPayer ? "PVM SĄSKAITA FAKTŪRA" : "SĄSKAITA FAKTŪRA";
  const fullNum = formatNumber(invoice.series, invoice.number);
  const showOpDate = invoice.operationDate && invoice.operationDate !== invoice.issueDate;

  return (
    <div className="bg-white shadow-lg border border-slate-200 rounded-sm w-full aspect-[1/1.414] max-w-[820px] mx-auto p-10 text-[12px] text-slate-900 leading-relaxed">
      <div className="flex justify-between items-start mb-6">
        <div className="flex-1">
          <div className="text-xl font-bold">
            {[invoice.seller.name, invoice.seller.legalForm].filter(Boolean).join(", ") || "Tiekėjas"}
          </div>
          {invoice.seller.code ? (
            <div className="text-[11px] text-slate-600">Įmonės kodas: {invoice.seller.code}</div>
          ) : null}
          {invoice.vatPayer && invoice.seller.vatCode ? (
            <div className="text-[11px] text-slate-600">PVM kodas: {invoice.seller.vatCode}</div>
          ) : null}
          {invoice.seller.address ? (
            <div className="text-[11px] text-slate-600">{invoice.seller.address}</div>
          ) : null}
        </div>
        <div className="text-right w-[260px]">
          <div className="text-base font-bold">{docTitle}</div>
          <div className="text-[11px] mt-1">
            <span className="text-slate-600">Serija {invoice.series} Nr. </span>
            <span className="font-semibold">{fullNum}</span>
          </div>
          <div className="text-[11px]">
            <span className="text-slate-600">Išrašymo data: </span>
            <span className="font-semibold">{invoice.issueDate}</span>
          </div>
          {showOpDate ? (
            <div className="text-[11px]">
              <span className="text-slate-600">Ūkinės operacijos data: </span>
              <span className="font-semibold">{invoice.operationDate}</span>
            </div>
          ) : null}
          <div className="text-[11px]">
            <span className="text-slate-600">Apmokėti iki: </span>
            <span className="font-semibold">{invoice.dueDate}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="border border-slate-200 rounded-sm p-3">
          <div className="text-[10px] uppercase tracking-wide font-bold text-slate-500 mb-1">Tiekėjas</div>
          <div className="font-bold">{[invoice.seller.name, invoice.seller.legalForm].filter(Boolean).join(", ") || "—"}</div>
          {invoice.seller.code ? <div className="text-[11px]">Įmonės kodas: {invoice.seller.code}</div> : null}
          {invoice.vatPayer && invoice.seller.vatCode ? <div className="text-[11px]">PVM mok. kodas: {invoice.seller.vatCode}</div> : null}
          {invoice.seller.address ? <div className="text-[11px]">{invoice.seller.address}</div> : null}
          {invoice.seller.phone ? <div className="text-[11px]">Tel.: {invoice.seller.phone}</div> : null}
          {invoice.seller.email ? <div className="text-[11px]">El. p.: {invoice.seller.email}</div> : null}
          {invoice.bank.bankName ? <div className="text-[11px]">Bankas: {invoice.bank.bankName}</div> : null}
          {invoice.bank.iban ? <div className="text-[11px]">IBAN: {invoice.bank.iban}</div> : null}
          {invoice.bank.swift ? <div className="text-[11px]">SWIFT: {invoice.bank.swift}</div> : null}
        </div>
        <div className="border border-slate-200 rounded-sm p-3">
          <div className="text-[10px] uppercase tracking-wide font-bold text-slate-500 mb-1">Pirkėjas</div>
          <div className="font-bold">{[invoice.buyer.name, invoice.buyer.legalForm].filter(Boolean).join(", ") || "—"}</div>
          {invoice.buyer.code ? <div className="text-[11px]">Įmonės kodas: {invoice.buyer.code}</div> : null}
          {invoice.vatPayer && invoice.buyer.vatCode ? <div className="text-[11px]">PVM mok. kodas: {invoice.buyer.vatCode}</div> : null}
          {invoice.buyer.address ? <div className="text-[11px]">{invoice.buyer.address}</div> : null}
          {invoice.buyer.phone ? <div className="text-[11px]">Tel.: {invoice.buyer.phone}</div> : null}
          {invoice.buyer.email ? <div className="text-[11px]">El. p.: {invoice.buyer.email}</div> : null}
        </div>
      </div>

      <table className="w-full text-[11px] border-collapse">
        <thead>
          <tr className="bg-slate-100 border-y border-slate-300 text-left">
            <th className="px-2 py-1 w-8">Nr.</th>
            <th className="px-2 py-1">Pavadinimas</th>
            <th className="px-2 py-1 w-16 text-right">Kiekis</th>
            <th className="px-2 py-1 w-14 text-center">Mato vnt.</th>
            <th className="px-2 py-1 w-20 text-right">Kaina</th>
            {invoice.vatPayer ? <th className="px-2 py-1 w-14 text-right">PVM %</th> : null}
            {invoice.vatPayer ? <th className="px-2 py-1 w-20 text-right">PVM suma</th> : null}
            <th className="px-2 py-1 w-24 text-right">Suma</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, idx) => (
            <tr key={idx} className="border-b border-slate-100">
              <td className="px-2 py-1">{idx + 1}</td>
              <td className="px-2 py-1">{item.description || "—"}</td>
              <td className="px-2 py-1 text-right">{formatMoney(item.quantity)}</td>
              <td className="px-2 py-1 text-center">{item.unit}</td>
              <td className="px-2 py-1 text-right">{formatMoney(item.unitPrice)}</td>
              {invoice.vatPayer ? <td className="px-2 py-1 text-right">{item.vatRate}%</td> : null}
              {invoice.vatPayer ? <td className="px-2 py-1 text-right">{formatMoney(lineVat(item))}</td> : null}
              <td className="px-2 py-1 text-right">{formatMoney(invoice.vatPayer ? lineGross(item) : lineNet(item))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end mt-3">
        <div className="w-[260px] text-[11px]">
          {invoice.vatPayer ? (
            <>
              <div className="flex justify-between py-0.5">
                <span className="text-slate-600">Suma be PVM:</span>
                <span className="font-semibold">{formatMoney(t.net)} EUR</span>
              </div>
              {Array.from(t.byRate.entries()).map(([rate, v]) => (
                <div key={rate} className="flex justify-between py-0.5">
                  <span className="text-slate-600">PVM ({rate}%):</span>
                  <span className="font-semibold">{formatMoney(v.vat)} EUR</span>
                </div>
              ))}
              <div className="flex justify-between py-1 border-t border-slate-900 mt-1 text-sm font-bold">
                <span>Iš viso su PVM:</span>
                <span>{formatMoney(t.gross)} EUR</span>
              </div>
            </>
          ) : (
            <div className="flex justify-between py-1 border-t border-slate-900 mt-1 text-sm font-bold">
              <span>Iš viso:</span>
              <span data-testid="grand-total">{formatMoney(t.gross)} EUR</span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 text-[11px]">Suma žodžiais: {amountToWordsLt(t.gross)}</div>
      <div className="mt-3 text-[12px] font-semibold">Apmokėti iki: {invoice.dueDate}</div>

      {invoice.notes ? <div className="mt-3 text-[11px] text-slate-700">Pastabos: {invoice.notes}</div> : null}

      <div className="mt-10 flex justify-between text-[11px] text-slate-700">
        <div className="border-t border-slate-400 pt-1 w-[45%]">
          Sąskaitą išrašė: {invoice.issuedBy || invoice.seller.director || ""}
        </div>
        <div className="border-t border-slate-400 pt-1 w-[35%]">Parašas</div>
      </div>
    </div>
  );
}
