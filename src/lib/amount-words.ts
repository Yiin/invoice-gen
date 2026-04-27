// Convert EUR amount (0–999_999.99) to Lithuanian words.
// Output format: "du tūkstančiai keturi šimtai penkiasdešimt eurų 00 ct"

const ones = [
  "", "vienas", "du", "trys", "keturi", "penki",
  "šeši", "septyni", "aštuoni", "devyni",
];
const teens = [
  "dešimt", "vienuolika", "dvylika", "trylika", "keturiolika",
  "penkiolika", "šešiolika", "septyniolika", "aštuoniolika", "devyniolika",
];
const tens = [
  "", "", "dvidešimt", "trisdešimt", "keturiasdešimt", "penkiasdešimt",
  "šešiasdešimt", "septyniasdešimt", "aštuoniasdešimt", "devyniasdešimt",
];

// Lithuanian noun forms: 1 -> singular, 2-9 -> plural, 0/10-19/n%100 in 10..19 -> "many" (genitive)
type Forms = [singular: string, plural: string, many: string];

function pickForm(n: number, forms: Forms): string {
  const last2 = n % 100;
  const last = n % 10;
  if (last2 >= 10 && last2 <= 19) return forms[2];
  if (last === 0) return forms[2];
  if (last === 1) return forms[0];
  return forms[1];
}

function under1000(n: number): string {
  if (n === 0) return "";
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h > 0) {
    const word = h === 1 ? "šimtas" : "šimtai";
    parts.push(`${ones[h]} ${word}`);
  }
  if (rest >= 10 && rest <= 19) {
    parts.push(teens[rest - 10]);
  } else {
    const t = Math.floor(rest / 10);
    const o = rest % 10;
    if (t > 0) parts.push(tens[t]);
    if (o > 0) parts.push(ones[o]);
  }
  return parts.join(" ").trim();
}

function thousandsWord(n: number): string {
  // tūkstantis / tūkstančiai / tūkstančių
  return pickForm(n, ["tūkstantis", "tūkstančiai", "tūkstančių"]);
}

function eurWord(n: number): string {
  return pickForm(n, ["euras", "eurai", "eurų"]);
}

export function amountToWordsLt(amount: number): string {
  if (amount < 0) amount = 0;
  if (amount > 999999.99) amount = 999999.99;

  const intPart = Math.floor(amount);
  const cents = Math.round((amount - intPart) * 100);

  let intWords: string;
  if (intPart === 0) {
    intWords = "nulis";
  } else {
    const thousands = Math.floor(intPart / 1000);
    const remainder = intPart % 1000;
    const segments: string[] = [];
    if (thousands > 0) {
      // "vienas tūkstantis" -> Lithuanian usage tends to drop "vienas" but keep it for clarity
      const tWords = thousands === 1 ? "vienas" : under1000(thousands);
      segments.push(`${tWords} ${thousandsWord(thousands)}`);
    }
    if (remainder > 0) {
      segments.push(under1000(remainder));
    }
    intWords = segments.join(" ");
  }

  const centsStr = cents.toString().padStart(2, "0");
  return `${intWords} ${eurWord(intPart)} ${centsStr} ct`;
}
