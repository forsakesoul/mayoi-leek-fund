import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatQuote,
  intervalSeconds,
  parseQuotes,
  parseSearch,
  quoteURL,
  savedStocks,
  searchURL,
  statusCount,
} from "./quote.ts";

function line(variable: string, price: string, percent: string) {
  const f = Array(40).fill("0");
  f[3] = price;
  f[30] = "20261224150000";
  f[32] = percent;
  return `v_${variable}="${f.join("~")}";`;
}

test("parses A, HK and US quotes, keyed by the requested code", () => {
  const got = parseQuotes(
    [line("sh600519", "1500.00", "1.20"), line("r_hk00700", "400.200", "-0.50"), line("usBRK.B", "450.10", "0.00")].join("\n")
  );
  assert.deepEqual(Object.keys(got), ["sh600519", "hk00700", "usBRK.B"]);
  assert.deepEqual(got.hk00700, { price: "400.200", percent: "-0.50", time: "20261224150000" });
});

test("skips none_match and leaves a missing code out", () => {
  assert.deepEqual(parseQuotes('v_pv_none_match="1";'), {});
  assert.equal(parseQuotes(line("sh600519", "1", "0")).sz000001, undefined);
});

test("prefixes only HK codes in the request", () => {
  assert.equal(quoteURL(["sh600519", "hk00700", "usAAPL"]), "https://qt.gtimg.cn/utf8/q=sh600519,r_hk00700,usAAPL");
  assert.ok(searchURL("茅台 &").endsWith("?q=%E8%8C%85%E5%8F%B0%20%26"));
});

test("converts search results and filters markets", () => {
  const rows = [
    ["sh", "600519", "贵州茅台"],
    ["sz", "000001", "平安银行"],
    ["bj", "430047", "诺思兰德"],
    ["hk", "00700", "腾讯控股"],
    ["us", "AAPL.OQ", "苹果"],
    ["us", "BRK.B.N", "伯克希尔"],
    ["us", "IXIC", "纳斯达克"],
    ["jj", "000001", "基金"],
    ["uk", "HSBA", "汇丰"],
  ];
  assert.deepEqual(
    parseSearch({ data: { stock: rows } }).map((s) => s.code),
    ["sh600519", "sz000001", "bj430047", "hk00700", "usAAPL", "usBRK.B", "usIXIC"]
  );
  assert.deepEqual(parseSearch({ data: {} }), []);
});

test("formats up, down, flat and no price", () => {
  const q = (price: string, percent: string) => ({ time: "", price, percent });
  assert.equal(formatQuote(q("10.500", "1.20")), "10.500 ▲1.20%");
  assert.equal(formatQuote(q("10.00", "-0.50")), "10.00 ▼0.50%");
  assert.equal(formatQuote(q("10.00", "0.00")), "10.00 0.00%");
  assert.equal(formatQuote(q("--", "0.00")), "--");
  assert.equal(formatQuote(undefined), "--");
  assert.equal(parseQuotes(line("sh1", "0.00", "0")).sh1.price, "--");
});

test("treats bad saved data as an empty list", () => {
  const good = [{ code: "usBRK.B", name: "b" }];
  assert.deepEqual(savedStocks(good), good);
  for (const bad of [undefined, {}, [null], [{ code: "a,b", name: "x" }], [{ code: "sh1" }]]) {
    assert.deepEqual(savedStocks(bad), []);
  }
});

test("clamps the settings", () => {
  assert.deepEqual([undefined, 0, "x", 1, 10, 1e10, Infinity].map(intervalSeconds), [5, 5, 5, 3, 10, 86400, 86400]);
  assert.deepEqual([undefined, null, "", "x", 0, -2, 3].map(statusCount), [1, 1, 1, 1, 0, 0, 3]);
});
