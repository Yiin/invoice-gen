import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { invoiceSchema } from "@/lib/types";
import { InvoicePdf } from "@/lib/pdf-document";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = invoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const invoice = parsed.data;

  // @react-pdf renderer typings here are inconsistent across versions; cast to any.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const buf = await renderToBuffer((<InvoicePdf invoice={invoice} />) as any);
  const filename = `Saskaita_${invoice.series}-${invoice.number
    .toString()
    .padStart(4, "0")}.pdf`;

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
