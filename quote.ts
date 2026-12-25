export interface Stock {
  code: string;
  name: string;
}

export interface Quote {
  price: string;
  percent: string;
  time: string;
}

// Codes are case-sensitive upstream, and go into the request URL as they are.
const codePattern = /^(sh|sz|bj|hk|us)[A-Za-z0-9.]+$/;

export function quoteURL(codes: string[]): string {
  return "https://qt.gtimg.cn/utf8/q=" + codes.map((c) => (c.startsWith("hk") ? "r_" + c : c)).join(",");
}

export function searchURL(q: string): string {
  return "https://proxy.finance.qq.com/ifzqgtimg/appstock/smartbox/search/get?q=" + encodeURIComponent(q);
}

export function parseQuotes(body: string): Record<string, Quote> {
  const quotes: Record<string, Quote> = {};
  for (const [, variable, value] of body.matchAll(/v_([^=\s]+)="([^"]*)"/g)) {
    const f = value.split("~");
    if (f.length <= 32) continue;
    quotes[variable.replace(/^r_/, "")] = {
      price: Number(f[3]) > 0 ? f[3] : "--",
      percent: f[32],
      time: f[30],
    };
  }
  return quotes;
}

export function parseSearch(json: any): Stock[] {
  const rows = json?.data?.stock;
  if (!Array.isArray(rows)) return [];
  const stocks: Stock[] = [];
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const [market, symbol, name] = row.map(String);
    // US symbols end in their exchange (AAPL.OQ), which the quote API rejects.
    const code = market + (market === "us" ? symbol.replace(/\.[^.]+$/, "") : symbol);
    if (codePattern.test(code)) stocks.push({ code, name });
  }
  return stocks;
}

export function formatQuote(q: Quote | undefined): string {
  if (!q || q.price === "--") return "--";
  const n = Number(q.percent);
  if (q.percent === "" || !Number.isFinite(n)) return q.price;
  const arrow = n > 0 ? "▲" : n < 0 ? "▼" : "";
  return `${q.price} ${arrow}${q.percent.replace(/^[+-]/, "")}%`;
}

export function savedStocks(value: unknown): Stock[] {
  const valid = (s: any) => typeof s?.code === "string" && codePattern.test(s.code) && typeof s.name === "string";
  return Array.isArray(value) && value.every(valid) ? value : [];
}

export function intervalSeconds(value: unknown): number {
  // A timer longer than 2^31-1 ms fires at once.
  return Math.min(86400, Math.max(3, Number(value) || 5));
}

export function statusCount(value: unknown): number {
  const n = value === null || value === "" ? NaN : Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 1;
}
