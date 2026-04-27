"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useFieldArray, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { invoiceSchema, type Invoice, type Party } from "@/lib/types";
import { InvoicePreview } from "./InvoicePreview";

type InvoiceInput = z.input<typeof invoiceSchema>;
type InvoiceOutput = z.output<typeof invoiceSchema>;

const STORAGE_SELLER = "invoice-gen.seller";
const STORAGE_BANK = "invoice-gen.bank";
const STORAGE_COUNTERS = "invoice-gen.counters";
const STORAGE_VAT = "invoice-gen.vatPayer";
const STORAGE_ISSUED_BY = "invoice-gen.issuedBy";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
function plusDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function readJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, val: unknown) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(val));
}

const emptyParty: Party = {
  name: "",
  legalForm: null,
  code: null,
  vatCode: null,
  address: null,
  director: null,
  phone: null,
  email: null,
  website: null,
};

function nextNumberFor(series: string): number {
  const counters = readJson<Record<string, number>>(STORAGE_COUNTERS) ?? {};
  const last = counters[series] ?? 0;
  return last + 1;
}

function defaultValues(): InvoiceInput {
  const series = String(new Date().getFullYear());
  return {
    series,
    number: 1,
    issueDate: todayIso(),
    operationDate: null,
    dueDate: plusDaysIso(14),
    currency: "EUR",
    vatPayer: false,
    seller: { ...emptyParty },
    buyer: { ...emptyParty },
    bank: { bankName: "", iban: "", swift: "" },
    items: [
      { description: "", quantity: 1, unit: "vnt.", unitPrice: 0, vatRate: 0 },
    ],
    notes: "",
    issuedBy: "",
  };
}

export function InvoiceForm() {
  const [hydrated, setHydrated] = useState(false);
  const [sellerUrl, setSellerUrl] = useState("");
  const [buyerUrl, setBuyerUrl] = useState("");
  const [sellerLoading, setSellerLoading] = useState(false);
  const [buyerLoading, setBuyerLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const form = useForm<InvoiceInput, unknown, InvoiceOutput>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: defaultValues(),
    mode: "onChange",
  });

  const { control, register, handleSubmit, setValue, watch, getValues, formState } = form;
  const itemsField = useFieldArray({ control, name: "items" });

  // Hydrate from localStorage
  useEffect(() => {
    const seller = readJson<Party>(STORAGE_SELLER);
    const bank = readJson<{ bankName: string; iban: string; swift: string }>(STORAGE_BANK);
    const vat = readJson<boolean>(STORAGE_VAT);
    const issuedBy = readJson<string>(STORAGE_ISSUED_BY);
    const series = getValues("series");
    const next = nextNumberFor(series);

    if (seller) setValue("seller", { ...emptyParty, ...seller });
    if (bank) setValue("bank", bank);
    if (typeof vat === "boolean") setValue("vatPayer", vat);
    if (issuedBy) setValue("issuedBy", issuedBy);
    setValue("number", next);
    setHydrated(true);
  }, [setValue, getValues]);

  // Live values
  const live = watch();
  const previewInvoice: Invoice = useMemo(() => {
    return {
      ...live,
      number: Number(live.number) || 1,
      items: live.items.map((i) => ({
        ...i,
        quantity: Number(i.quantity) || 0,
        unitPrice: Number(i.unitPrice) || 0,
        vatRate: Number(i.vatRate) || 0,
      })),
    };
  }, [live]);

  // When series changes, suggest next number
  useEffect(() => {
    if (!hydrated) return;
    const next = nextNumberFor(live.series);
    setValue("number", next, { shouldValidate: false });
  }, [live.series, hydrated, setValue]);

  async function loadFromUrl(which: "seller" | "buyer", url: string) {
    setLoadError(null);
    if (!url) {
      setLoadError("Įveskite rekvizitai.vz.lt nuorodą");
      return;
    }
    if (which === "seller") setSellerLoading(true);
    else setBuyerLoading(true);
    try {
      const r = await fetch("/api/rekvizitai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const j = await r.json();
      if (!r.ok) {
        setLoadError(j?.error ?? "Nepavyko įkelti");
        return;
      }
      const party = j as Party;
      setValue(which, { ...emptyParty, ...party }, { shouldValidate: true });
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Klaida");
    } finally {
      if (which === "seller") setSellerLoading(false);
      else setBuyerLoading(false);
    }
  }

  function saveSellerDefaults() {
    writeJson(STORAGE_SELLER, getValues("seller"));
    writeJson(STORAGE_BANK, getValues("bank"));
    writeJson(STORAGE_ISSUED_BY, getValues("issuedBy"));
    writeJson(STORAGE_VAT, getValues("vatPayer"));
  }

  async function onSubmit(data: InvoiceOutput) {
    setPdfError(null);
    try {
      const res = await fetch("/api/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        setPdfError(j?.error ?? `PDF klaida (${res.status})`);
        return;
      }
      const blob = await res.blob();
      const dl = document.createElement("a");
      const url = URL.createObjectURL(blob);
      dl.href = url;
      dl.download = `Saskaita_${data.series}-${String(data.number).padStart(4, "0")}.pdf`;
      document.body.appendChild(dl);
      dl.click();
      dl.remove();
      URL.revokeObjectURL(url);

      // Bump counter for this series
      const counters = readJson<Record<string, number>>(STORAGE_COUNTERS) ?? {};
      const cur = counters[data.series] ?? 0;
      if (data.number > cur) counters[data.series] = data.number;
      writeJson(STORAGE_COUNTERS, counters);
    } catch (e) {
      setPdfError(e instanceof Error ? e.message : "Klaida");
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-6 max-w-[1600px] mx-auto">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Seller */}
        <Card title="Tiekėjas (jūsų MB)">
          <div className="flex gap-2">
            <input
              type="url"
              placeholder="https://rekvizitai.vz.lt/imone/..."
              value={sellerUrl}
              onChange={(e) => setSellerUrl(e.target.value)}
              className={inputCls}
              data-testid="seller-url"
            />
            <button
              type="button"
              onClick={() => loadFromUrl("seller", sellerUrl)}
              disabled={sellerLoading}
              className={btnSecondary}
              data-testid="seller-load"
            >
              {sellerLoading ? "Kraunama..." : "Įkelti"}
            </button>
          </div>
          <PartyFields prefix="seller" register={register} />
          <button
            type="button"
            onClick={saveSellerDefaults}
            className="text-sm text-blue-600 hover:underline mt-2"
          >
            Išsaugoti kaip numatytą tiekėją
          </button>
        </Card>

        {/* Buyer */}
        <Card title="Pirkėjas">
          <div className="flex gap-2">
            <input
              type="url"
              placeholder="https://rekvizitai.vz.lt/imone/..."
              value={buyerUrl}
              onChange={(e) => setBuyerUrl(e.target.value)}
              className={inputCls}
              data-testid="buyer-url"
            />
            <button
              type="button"
              onClick={() => loadFromUrl("buyer", buyerUrl)}
              disabled={buyerLoading}
              className={btnSecondary}
              data-testid="buyer-load"
            >
              {buyerLoading ? "Kraunama..." : "Įkelti"}
            </button>
          </div>
          <PartyFields prefix="buyer" register={register} />
        </Card>

        {/* Bank */}
        <Card title="Banko rekvizitai">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Bankas">
              <input className={inputCls} {...register("bank.bankName")} />
            </Field>
            <Field label="IBAN">
              <input className={inputCls} {...register("bank.iban")} />
            </Field>
            <Field label="SWIFT">
              <input className={inputCls} {...register("bank.swift")} />
            </Field>
          </div>
        </Card>

        {/* Meta */}
        <Card title="Sąskaitos duomenys">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Field label="Serija">
              <input className={inputCls} {...register("series")} />
            </Field>
            <Field label="Numeris">
              <input type="number" min={1} className={inputCls} {...register("number")} />
            </Field>
            <Field label="Išrašymo data">
              <input type="date" className={inputCls} {...register("issueDate")} />
            </Field>
            <Field label="Apmokėti iki">
              <input type="date" className={inputCls} {...register("dueDate")} />
            </Field>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Controller
              control={control}
              name="vatPayer"
              render={({ field }) => (
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                  />
                  Esu PVM mokėtojas
                </label>
              )}
            />
          </div>
          <div className="mt-3">
            <Field label="Sąskaitą išrašė (pasirašo)">
              <input className={inputCls} {...register("issuedBy")} />
            </Field>
          </div>
        </Card>

        {/* Items */}
        <Card title="Eilutės">
          <div className="space-y-2">
            {itemsField.fields.map((row, idx) => (
              <div
                key={row.id}
                className="grid grid-cols-12 gap-2 items-end border border-slate-200 rounded p-2"
                data-testid={`item-row-${idx}`}
              >
                <div className="col-span-12 md:col-span-5">
                  <Field label="Pavadinimas">
                    <input className={inputCls} {...register(`items.${idx}.description`)} />
                  </Field>
                </div>
                <div className="col-span-3 md:col-span-1">
                  <Field label="Kiekis">
                    <input type="number" step="0.001" className={inputCls} {...register(`items.${idx}.quantity`)} />
                  </Field>
                </div>
                <div className="col-span-3 md:col-span-1">
                  <Field label="Vnt.">
                    <input className={inputCls} {...register(`items.${idx}.unit`)} />
                  </Field>
                </div>
                <div className="col-span-3 md:col-span-2">
                  <Field label="Kaina">
                    <input type="number" step="0.01" className={inputCls} {...register(`items.${idx}.unitPrice`)} />
                  </Field>
                </div>
                {live.vatPayer ? (
                  <div className="col-span-3 md:col-span-2">
                    <Field label="PVM %">
                      <select className={inputCls} {...register(`items.${idx}.vatRate`)}>
                        <option value={0}>0%</option>
                        <option value={5}>5%</option>
                        <option value={9}>9%</option>
                        <option value={21}>21%</option>
                      </select>
                    </Field>
                  </div>
                ) : null}
                <div className="col-span-12 md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => itemsField.remove(idx)}
                    className="text-sm text-red-600 hover:underline"
                    disabled={itemsField.fields.length <= 1}
                  >
                    Šalinti
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                itemsField.append({
                  description: "",
                  quantity: 1,
                  unit: "vnt.",
                  unitPrice: 0,
                  vatRate: 0,
                })
              }
              className={btnSecondary}
              data-testid="add-item"
            >
              + Pridėti eilutę
            </button>
          </div>
        </Card>

        <Card title="Pastabos / komentaras">
          <textarea rows={3} className={inputCls} {...register("notes")} />
        </Card>

        {loadError ? <div className="text-red-600 text-sm">{loadError}</div> : null}
        {pdfError ? <div className="text-red-600 text-sm">{pdfError}</div> : null}
        {!formState.isValid && formState.submitCount > 0 ? (
          <div className="text-amber-700 text-sm">Užpildykite privalomus laukus.</div>
        ) : null}

        <button
          type="submit"
          className="w-full bg-slate-900 hover:bg-slate-800 text-white rounded px-4 py-2 font-semibold"
          data-testid="download-pdf"
        >
          Atsisiųsti PDF
        </button>
      </form>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <div className="text-xs uppercase tracking-wide font-bold text-slate-500 mb-2">Peržiūra</div>
        <InvoicePreview invoice={previewInvoice} />
      </div>
    </div>
  );
}

const inputCls =
  "w-full border border-slate-300 rounded px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500";
const btnSecondary =
  "px-3 py-1.5 text-sm rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-slate-200 rounded-md p-4 shadow-sm">
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700 mb-3">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs text-slate-600 mb-0.5">{label}</span>
      {children}
    </label>
  );
}

function PartyFields({
  prefix,
  register,
}: {
  prefix: "seller" | "buyer";
  register: ReturnType<typeof useForm<InvoiceInput, unknown, InvoiceOutput>>["register"];
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
      <Field label="Pavadinimas">
        <input className={inputCls} {...register(`${prefix}.name`)} data-testid={`${prefix}-name`} />
      </Field>
      <Field label="Teisinė forma">
        <input className={inputCls} {...register(`${prefix}.legalForm`)} />
      </Field>
      <Field label="Įmonės kodas">
        <input className={inputCls} {...register(`${prefix}.code`)} />
      </Field>
      <Field label="PVM kodas">
        <input className={inputCls} {...register(`${prefix}.vatCode`)} />
      </Field>
      <Field label="Adresas">
        <input className={inputCls} {...register(`${prefix}.address`)} />
      </Field>
      <Field label="Vadovas">
        <input className={inputCls} {...register(`${prefix}.director`)} />
      </Field>
      <Field label="Telefonas">
        <input className={inputCls} {...register(`${prefix}.phone`)} />
      </Field>
      <Field label="El. paštas">
        <input className={inputCls} {...register(`${prefix}.email`)} />
      </Field>
    </div>
  );
}
