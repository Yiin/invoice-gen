import { InvoiceForm } from "@/components/InvoiceForm";

export default function Home() {
  return (
    <main className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-[1600px] mx-auto px-6 py-4">
          <h1 className="text-xl font-bold text-slate-900">Sąskaitų generatorius (LT)</h1>
          <p className="text-sm text-slate-500">
            Sąskaitos faktūros mažosioms bendrijoms — užpildoma iš rekvizitai.vz.lt, atsisiunčiama PDF.
          </p>
        </div>
      </header>
      <InvoiceForm />
    </main>
  );
}
