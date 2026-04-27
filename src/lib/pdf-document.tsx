import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";
import type { Invoice } from "./types";
import { totals, lineNet, lineVat, lineGross, formatMoney } from "./totals";
import { amountToWordsLt } from "./amount-words";

// Roboto Latin Extended (covers Lithuanian diacritics ąčęėįšųūž)
Font.register({
  family: "Roboto",
  fonts: [
    {
      src: "https://cdn.jsdelivr.net/fontsource/fonts/roboto@latest/latin-ext-400-normal.ttf",
      fontWeight: 400,
    },
    {
      src: "https://cdn.jsdelivr.net/fontsource/fonts/roboto@latest/latin-ext-700-normal.ttf",
      fontWeight: 700,
    },
  ],
});

const styles = StyleSheet.create({
  page: {
    padding: 36,
    fontFamily: "Roboto",
    fontSize: 9.5,
    color: "#111",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  sellerName: {
    fontSize: 16,
    fontWeight: 700,
  },
  sellerSub: {
    fontSize: 9,
    color: "#444",
    marginTop: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: 700,
    textAlign: "right",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    fontSize: 9,
    marginTop: 2,
  },
  metaLabel: { color: "#555", marginRight: 6 },
  metaValue: { fontWeight: 700 },
  parties: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  partyBox: {
    flex: 1,
    border: "1pt solid #ddd",
    borderRadius: 3,
    padding: 8,
  },
  partyHeading: {
    fontSize: 9,
    fontWeight: 700,
    textTransform: "uppercase",
    color: "#555",
    marginBottom: 4,
  },
  partyName: {
    fontSize: 11,
    fontWeight: 700,
    marginBottom: 2,
  },
  small: {
    fontSize: 9,
    color: "#222",
    lineHeight: 1.35,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f3f4f6",
    borderTop: "1pt solid #d1d5db",
    borderBottom: "1pt solid #d1d5db",
    paddingVertical: 4,
    paddingHorizontal: 4,
    fontWeight: 700,
    fontSize: 9,
  },
  row: {
    flexDirection: "row",
    borderBottom: "0.5pt solid #e5e7eb",
    paddingVertical: 4,
    paddingHorizontal: 4,
    fontSize: 9,
  },
  cellNo: { width: 22 },
  cellDesc: { flex: 1, paddingRight: 4 },
  cellNum: { width: 50, textAlign: "right" },
  cellUnit: { width: 38, textAlign: "center" },
  cellPrice: { width: 60, textAlign: "right" },
  cellVat: { width: 40, textAlign: "right" },
  cellTotal: { width: 64, textAlign: "right" },
  totals: {
    marginTop: 8,
    alignItems: "flex-end",
  },
  totalsRow: {
    flexDirection: "row",
    width: 240,
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  totalLabel: { color: "#555" },
  totalValue: { fontWeight: 700 },
  grandTotal: {
    flexDirection: "row",
    width: 240,
    justifyContent: "space-between",
    paddingVertical: 4,
    borderTop: "1pt solid #111",
    marginTop: 2,
    fontSize: 11,
    fontWeight: 700,
  },
  amountWords: {
    marginTop: 12,
    fontSize: 9.5,
  },
  notes: {
    marginTop: 12,
    fontSize: 9,
    color: "#222",
  },
  payment: {
    marginTop: 12,
    fontSize: 10,
    fontWeight: 700,
  },
  signature: {
    marginTop: 30,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  signLine: {
    width: 200,
    borderTop: "0.5pt solid #444",
    paddingTop: 3,
    fontSize: 9,
    color: "#222",
  },
});

function formatNumber(series: string, num: number): string {
  return `${series}-${num.toString().padStart(4, "0")}`;
}

export function InvoicePdf({ invoice }: { invoice: Invoice }) {
  const t = totals(invoice);
  const docTitle = invoice.vatPayer ? "PVM SĄSKAITA FAKTŪRA" : "SĄSKAITA FAKTŪRA";
  const fullNum = formatNumber(invoice.series, invoice.number);
  const showOpDate =
    invoice.operationDate && invoice.operationDate !== invoice.issueDate;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sellerName}>
              {[invoice.seller.name, invoice.seller.legalForm].filter(Boolean).join(", ")}
            </Text>
            {invoice.seller.code ? (
              <Text style={styles.sellerSub}>Įmonės kodas: {invoice.seller.code}</Text>
            ) : null}
            {invoice.vatPayer && invoice.seller.vatCode ? (
              <Text style={styles.sellerSub}>PVM kodas: {invoice.seller.vatCode}</Text>
            ) : null}
            {invoice.seller.address ? (
              <Text style={styles.sellerSub}>{invoice.seller.address}</Text>
            ) : null}
          </View>
          <View style={{ width: 230 }}>
            <Text style={styles.title}>{docTitle}</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Serija {invoice.series} Nr.</Text>
              <Text style={styles.metaValue}>{fullNum}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Išrašymo data:</Text>
              <Text style={styles.metaValue}>{invoice.issueDate}</Text>
            </View>
            {showOpDate ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Ūkinės operacijos data:</Text>
                <Text style={styles.metaValue}>{invoice.operationDate}</Text>
              </View>
            ) : null}
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Apmokėti iki:</Text>
              <Text style={styles.metaValue}>{invoice.dueDate}</Text>
            </View>
          </View>
        </View>

        {/* Parties */}
        <View style={styles.parties}>
          <View style={styles.partyBox}>
            <Text style={styles.partyHeading}>Tiekėjas</Text>
            <Text style={styles.partyName}>
              {[invoice.seller.name, invoice.seller.legalForm].filter(Boolean).join(", ")}
            </Text>
            {invoice.seller.code ? <Text style={styles.small}>Įmonės kodas: {invoice.seller.code}</Text> : null}
            {invoice.vatPayer && invoice.seller.vatCode ? (
              <Text style={styles.small}>PVM mok. kodas: {invoice.seller.vatCode}</Text>
            ) : null}
            {invoice.seller.address ? <Text style={styles.small}>{invoice.seller.address}</Text> : null}
            {invoice.seller.phone ? <Text style={styles.small}>Tel.: {invoice.seller.phone}</Text> : null}
            {invoice.seller.email ? <Text style={styles.small}>El. p.: {invoice.seller.email}</Text> : null}
            {invoice.bank.bankName ? <Text style={styles.small}>Bankas: {invoice.bank.bankName}</Text> : null}
            {invoice.bank.iban ? <Text style={styles.small}>IBAN: {invoice.bank.iban}</Text> : null}
            {invoice.bank.swift ? <Text style={styles.small}>SWIFT: {invoice.bank.swift}</Text> : null}
          </View>
          <View style={styles.partyBox}>
            <Text style={styles.partyHeading}>Pirkėjas</Text>
            <Text style={styles.partyName}>
              {[invoice.buyer.name, invoice.buyer.legalForm].filter(Boolean).join(", ")}
            </Text>
            {invoice.buyer.code ? <Text style={styles.small}>Įmonės kodas: {invoice.buyer.code}</Text> : null}
            {invoice.vatPayer && invoice.buyer.vatCode ? (
              <Text style={styles.small}>PVM mok. kodas: {invoice.buyer.vatCode}</Text>
            ) : null}
            {invoice.buyer.address ? <Text style={styles.small}>{invoice.buyer.address}</Text> : null}
            {invoice.buyer.phone ? <Text style={styles.small}>Tel.: {invoice.buyer.phone}</Text> : null}
            {invoice.buyer.email ? <Text style={styles.small}>El. p.: {invoice.buyer.email}</Text> : null}
          </View>
        </View>

        {/* Items table */}
        <View style={styles.tableHeader}>
          <Text style={styles.cellNo}>Nr.</Text>
          <Text style={styles.cellDesc}>Pavadinimas</Text>
          <Text style={styles.cellNum}>Kiekis</Text>
          <Text style={styles.cellUnit}>Mato vnt.</Text>
          <Text style={styles.cellPrice}>Kaina</Text>
          {invoice.vatPayer ? <Text style={styles.cellVat}>PVM %</Text> : null}
          {invoice.vatPayer ? <Text style={styles.cellTotal}>PVM suma</Text> : null}
          <Text style={styles.cellTotal}>Suma</Text>
        </View>
        {invoice.items.map((item, idx) => (
          <View key={idx} style={styles.row}>
            <Text style={styles.cellNo}>{idx + 1}</Text>
            <Text style={styles.cellDesc}>{item.description}</Text>
            <Text style={styles.cellNum}>{formatMoney(item.quantity)}</Text>
            <Text style={styles.cellUnit}>{item.unit}</Text>
            <Text style={styles.cellPrice}>{formatMoney(item.unitPrice)}</Text>
            {invoice.vatPayer ? (
              <Text style={styles.cellVat}>{item.vatRate}%</Text>
            ) : null}
            {invoice.vatPayer ? (
              <Text style={styles.cellTotal}>{formatMoney(lineVat(item))}</Text>
            ) : null}
            <Text style={styles.cellTotal}>
              {formatMoney(invoice.vatPayer ? lineGross(item) : lineNet(item))}
            </Text>
          </View>
        ))}

        {/* Totals */}
        <View style={styles.totals}>
          {invoice.vatPayer ? (
            <>
              <View style={styles.totalsRow}>
                <Text style={styles.totalLabel}>Suma be PVM:</Text>
                <Text style={styles.totalValue}>{formatMoney(t.net)} EUR</Text>
              </View>
              {Array.from(t.byRate.entries()).map(([rate, v]) => (
                <View key={rate} style={styles.totalsRow}>
                  <Text style={styles.totalLabel}>PVM ({rate}%):</Text>
                  <Text style={styles.totalValue}>{formatMoney(v.vat)} EUR</Text>
                </View>
              ))}
              <View style={styles.grandTotal}>
                <Text>Iš viso su PVM:</Text>
                <Text>{formatMoney(t.gross)} EUR</Text>
              </View>
            </>
          ) : (
            <View style={styles.grandTotal}>
              <Text>Iš viso:</Text>
              <Text>{formatMoney(t.gross)} EUR</Text>
            </View>
          )}
        </View>

        <Text style={styles.amountWords}>
          Suma žodžiais: {amountToWordsLt(t.gross)}
        </Text>

        <Text style={styles.payment}>Apmokėti iki: {invoice.dueDate}</Text>

        {invoice.notes ? (
          <Text style={styles.notes}>Pastabos: {invoice.notes}</Text>
        ) : null}

        <View style={styles.signature}>
          <Text style={styles.signLine}>
            Sąskaitą išrašė: {invoice.issuedBy || invoice.seller.director || ""}
          </Text>
          <Text style={styles.signLine}>Parašas</Text>
        </View>
      </Page>
    </Document>
  );
}
