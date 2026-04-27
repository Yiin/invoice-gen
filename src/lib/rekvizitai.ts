import * as cheerio from "cheerio";
import type { Party } from "./types";

const cache = new Map<string, { ts: number; data: Party }>();
const TTL_MS = 10 * 60 * 1000;

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

export class RekvizitaiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function isValidUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.hostname === "rekvizitai.vz.lt" || u.hostname.endsWith(".rekvizitai.vz.lt");
  } catch {
    return false;
  }
}

function clean(s: string | undefined | null): string {
  if (!s) return "";
  return s.replace(/\s+/g, " ").trim();
}

export async function fetchRekvizitai(url: string): Promise<Party> {
  if (!isValidUrl(url)) {
    throw new RekvizitaiError("URL must be on rekvizitai.vz.lt");
  }
  const hit = cache.get(url);
  if (hit && Date.now() - hit.ts < TTL_MS) {
    return hit.data;
  }

  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "lt-LT,lt;q=0.9,en;q=0.8",
    },
  });
  if (!res.ok) {
    throw new RekvizitaiError(`Failed to fetch (${res.status})`, 502);
  }
  const html = await res.text();
  const $ = cheerio.load(html);

  // Title: "Yiin, MB" or "MB Foo"
  const titleRaw = clean($("h1.title").first().text());
  let name = titleRaw;
  let legalForm: string | null = null;
  if (titleRaw.includes(",")) {
    const [a, b] = titleRaw.split(",", 2);
    name = clean(a);
    legalForm = clean(b);
  } else {
    // try "MB Yiin" etc.
    const m = titleRaw.match(/^(MB|UAB|VšĮ|IĮ|AB|MAB)\s+(.+)$/i);
    if (m) {
      legalForm = m[1];
      name = clean(m[2]);
    }
  }

  // Walk all label/value pairs in the page
  const pairs = new Map<string, cheerio.Cheerio<unknown>>();
  $("tr").each((_, tr) => {
    const $tr = $(tr);
    const labelEl = $tr.find("td.name").first();
    const valueEl = $tr.find("td.value").first();
    if (labelEl.length && valueEl.length) {
      const label = clean(labelEl.text()).replace(/:$/, "");
      if (label && !pairs.has(label)) {
        pairs.set(label, valueEl as unknown as cheerio.Cheerio<unknown>);
      }
    }
  });

  const valueText = (label: string): string => {
    const v = pairs.get(label);
    if (!v) return "";
    return clean((v as cheerio.Cheerio<never>).text());
  };

  // Company code: prefer #ccode, fallback to label "Įmonės kodas"
  let code = clean($("#ccode").first().text());
  if (!code) code = valueText("Įmonės kodas");

  // VAT code
  let vatCode: string | null = null;
  for (const [label, val] of pairs.entries()) {
    if (/PVM\s*mok/i.test(label)) {
      const t = clean((val as cheerio.Cheerio<never>).text());
      if (t && t !== "-" && t.toLowerCase() !== "nėra") vatCode = t;
      break;
    }
  }

  // Director (Vadovas)
  let director: string | null = null;
  const vad = pairs.get("Vadovas");
  if (vad) {
    // text before any anchor "Plačiau"
    const v = vad as cheerio.Cheerio<never>;
    // Get only direct text nodes / first part before <a>
    const html = ($ as unknown as cheerio.CheerioAPI)(v).html() ?? "";
    const beforeLink = html.split(/<a\b/i)[0];
    director = clean(cheerio.load(`<div>${beforeLink}</div>`)("div").text()) || null;
    if (!director) director = clean(v.text());
  }

  // Address: tr[itemprop="address"] or label "Adresas"
  let address: string | null = null;
  const addrTr = $('tr[itemprop="address"]').first();
  if (addrTr.length) {
    const v = addrTr.find("td.value").first();
    // Strip "žemėlapis" link
    v.find("a").each((_, a) => {
      if (/žemėlapis/i.test($(a).text())) $(a).remove();
    });
    address = clean(v.text());
  } else {
    address = valueText("Adresas") || null;
    if (address) address = address.replace(/žemėlapis/gi, "").trim();
  }

  // Phone
  let phone: string | null = null;
  for (const [label, val] of pairs.entries()) {
    if (/telefonas/i.test(label)) {
      const v = val as cheerio.Cheerio<never>;
      const tel = ($ as unknown as cheerio.CheerioAPI)(v).find('a[href^="tel:"]').first();
      const t = clean(tel.text() || tel.attr("href")?.replace(/^tel:/, "") || "");
      if (t) {
        phone = t;
        break;
      }
    }
  }

  // Email - only if plain mailto
  let email: string | null = null;
  const emailVal = pairs.get("El. pašto adresas");
  if (emailVal) {
    const v = emailVal as cheerio.Cheerio<never>;
    const a = ($ as unknown as cheerio.CheerioAPI)(v).find('a[href^="mailto:"]').first();
    if (a.length) {
      email = clean(a.attr("href")?.replace(/^mailto:/, "") || a.text());
    }
  }

  // Website
  let website: string | null = null;
  const webVal = pairs.get("Tinklalapis") ?? pairs.get("Internetinis adresas");
  if (webVal) {
    const v = webVal as cheerio.Cheerio<never>;
    const a = ($ as unknown as cheerio.CheerioAPI)(v).find("a[href]").filter((_, el) => {
      const href = ($ as unknown as cheerio.CheerioAPI)(el).attr("href") ?? "";
      return /^https?:\/\//.test(href);
    }).first();
    if (a.length) {
      website = clean(a.attr("href") ?? a.text());
    }
  }

  if (!name) {
    throw new RekvizitaiError("Could not parse company name from page", 422);
  }

  const data: Party = {
    name,
    legalForm: legalForm || null,
    code: code || null,
    vatCode,
    address: address || null,
    director: director || null,
    phone,
    email,
    website,
  };
  cache.set(url, { ts: Date.now(), data });
  return data;
}
