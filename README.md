# Leek Fund for Mayoi

A stock watchlist in [Mayoi](https://github.com/sorrycc/Mayoi)'s sidebar and status bar: A-shares, Hong Kong and US stocks.

[简体中文](README.zh-CN.md)

```sh
mayoi plugin install forsakesoul/mayoi-leek-fund
```

After installing or updating while Mayoi is running, open the view or run **Watchlist: Refresh** once to bring the status bar back.

## Commands

| Command                 | What it does                                 |
| ----------------------- | -------------------------------------------- |
| Watchlist: Add          | Search by name, code or pinyin, then add one |
| Watchlist: Remove       | Choose one to remove                         |
| Watchlist: Refresh      | Update now                                   |
| Watchlist: Show or Hide | Hide every quote at once, or bring them back |

In the sidebar, each row can be moved to the top or removed. Hiding stops the updates and lasts across restarts.

## Settings

| Setting                          | Default | Meaning                                                |
| -------------------------------- | ------- | ------------------------------------------------------ |
| `plugins.leek-fund.interval`     | 5       | Seconds between updates, at least 3                    |
| `plugins.leek-fund.statusBarCount` | 1     | How many from the top the status bar shows, 0 for none |

## Data

Quotes and search come from Tencent's public endpoints. They can be delayed, wrong or unavailable. Nothing here is investment advice.

## License

MIT
