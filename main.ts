import { commands, settings, statusItem, storage, views, window, type ViewNode } from "mayoi";
import {
  formatQuote,
  intervalSeconds,
  parseQuotes,
  parseSearch,
  quoteURL,
  savedStocks,
  searchURL,
  statusCount,
  type Quote,
  type Stock,
} from "./quote.ts";

const view = "leek-fund.stocks";
const status = statusItem("leek-fund.status");
const zh = new Intl.DateTimeFormat().resolvedOptions().locale.startsWith("zh");

let hidden = storage.get("hidden") === true;
let stocks = savedStocks(storage.get("stocks"));
const quotes: Record<string, Quote> = {};
let failedAt = "";

// Host calls can finish out of order, so all drawing is chained, and reads the state
// only as it runs: an answer that arrives after hiding cannot bring the quotes back.
let painted: Promise<unknown> = Promise.resolve();

function paint() {
  painted = painted.then(draw).catch((e) => console.error(e));
}

async function draw() {
  if (hidden) {
    await status.hide();
    await views.render(view, { type: "stack", children: [] });
    return;
  }
  const top = stocks.slice(0, statusCount(settings.get("statusBarCount")));
  if (top.length === 0) {
    await status.hide();
  } else {
    await status.set({
      text: top.map((s) => `${s.name} ${formatQuote(quotes[s.code])}`).join("  "),
      tooltip: top.map((s) => `${s.name} (${s.code}) ${quotes[s.code]?.time ?? ""}`).join("\n"),
      command: "leek-fund.refresh",
    });
  }
  await views.render(view, tree());
}

function tree(): ViewNode {
  const addButton: ViewNode = { type: "button", label: zh ? "添加" : "Add", onClick: add };
  if (stocks.length === 0) {
    return { type: "stack", children: [{ type: "empty", icon: "list", text: zh ? "还没有内容" : "Nothing here yet." }, addButton] };
  }
  const children: ViewNode[] = [
    { type: "row", children: [addButton, { type: "button", label: zh ? "刷新" : "Refresh", onClick: poll }] },
  ];
  if (failedAt) children.push({ type: "text", text: zh ? `更新失败 ${failedAt}` : `Update failed at ${failedAt}`, muted: true });
  children.push({
    type: "list",
    items: stocks.map((s) => ({
      key: s.code,
      label: `${s.name}  ${formatQuote(quotes[s.code])}`,
      description: s.code,
      actions: [
        { icon: "star", tooltip: zh ? "置顶" : "Move to top", onClick: () => pin(s.code) },
        { icon: "trash", tooltip: zh ? "删除" : "Remove", onClick: () => remove(s.code) },
      ],
    })),
  });
  return { type: "stack", children };
}

// One chain of polling: one timer, one request, and at most one more asked for meanwhile.
let timer: unknown;
let busy = false;
let again = false;

function schedule() {
  clearTimeout(timer);
  if (!busy && !hidden && stocks.length > 0) {
    timer = setTimeout(poll, intervalSeconds(settings.get("interval")) * 1000);
  }
}

// Returns nothing, so that a command or a click does not wait for the network.
function poll(): void {
  if (busy) {
    again = true;
    return;
  }
  clearTimeout(timer);
  if (hidden || stocks.length === 0) return;
  busy = true;
  update()
    .catch((e) => {
      console.warn(e);
      failedAt = new Date().toTimeString().slice(0, 8);
    })
    .then(() => {
      busy = false;
      paint();
      if (again) {
        again = false;
        poll();
      } else {
        schedule();
      }
    });
}

async function get(url: string): Promise<Response> {
  const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
}

async function update() {
  const r = await get(quoteURL(stocks.map((s) => s.code)));
  const got = parseQuotes(await r.text());
  if (Object.keys(got).length === 0) throw new Error("no quotes in the response");
  Object.assign(quotes, got);
  failedAt = "";
}

function save(next: Stock[]) {
  storage.set("stocks", next);
  stocks = next;
  paint();
}

function pin(code: string) {
  save([...stocks.filter((s) => s.code === code), ...stocks.filter((s) => s.code !== code)]);
}

function remove(code: string) {
  save(stocks.filter((s) => s.code !== code));
  schedule();
}

async function add() {
  const q = (await window.prompt({
    title: zh ? "添加" : "Add",
    placeholder: zh ? "名称、代码或拼音" : "Name, code or pinyin",
  }))?.trim();
  if (!q) return;
  let found: Stock[];
  try {
    found = parseSearch(await (await get(searchURL(q))).json());
  } catch (e) {
    console.warn(e);
    await window.fail(zh ? "搜索失败，请检查网络后重试" : "Search failed. Check the network and try again.");
    return;
  }
  if (found.length === 0) {
    await window.notify(zh ? `没有找到“${q}”` : `No match for "${q}"`);
    return;
  }
  const chosen = await window.pick(found.map((s) => ({ label: s.name, description: s.code, stock: s })));
  if (!chosen || stocks.some((s) => s.code === chosen.stock.code)) return;
  save([...stocks, chosen.stock]);
  poll();
}

commands.register("leek-fund.add", add);
commands.register("leek-fund.refresh", poll);
commands.register("leek-fund.remove", async () => {
  if (hidden) return;
  const chosen = await window.pick(stocks.map((s) => ({ label: s.name, description: s.code })));
  if (chosen) remove(chosen.description);
});
commands.register("leek-fund.toggle", () => {
  // Saved last: a failed write must not keep the quotes on screen.
  hidden = !hidden;
  paint();
  if (hidden) schedule();
  else poll();
  storage.set("hidden", hidden);
});
views.onShow(view, paint);
settings.onChange(() => {
  paint();
  schedule();
});

paint();
poll();
