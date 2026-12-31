import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";

/** Runs the real Apps Script against a pretend Google Sheet, so the script itself is tested and not a copy of it. */
export function fakeSheet(secret) {
  const tabs = {};
  const state = { open: false, calls: 0 };
  // Sheets hides a leading apostrophe, and turns other text that looks like a number or a formula into one.
  const typed = (value) => {
    if (typeof value !== "string") return value;
    if (value.startsWith("'")) return value.slice(1);
    if (value.startsWith("=")) return "#FORMULA RAN#";
    return value !== "" && !Number.isNaN(Number(value)) ? Number(value) : value;
  };
  const sheet = (rows) => ({
    getLastRow: () => rows.length,
    getLastColumn: () => Math.max(0, ...rows.map((r) => r.length)),
    getRange: (row, column, height, width) => ({
      getValues: () => rows.slice(row - 1, row - 1 + height).map((r) => r.slice(column - 1, column - 1 + width)),
      setValues(values) {
        if (values.length !== height || values.some((v) => v.length !== width)) throw new Error("The number of rows or columns does not match");
        values.forEach((v, i) => { const line = (rows[row - 1 + i] ??= []); v.forEach((cell, j) => { line[column - 1 + j] = typed(cell); }); });
        return { setFontWeight() {} };
      },
    }),
    getDataRange: () => ({ getValues: () => rows }),
    deleteRow: (row) => rows.splice(row - 1, 1),
    setFrozenRows() {},
  });
  const book = { getSheetByName: (name) => (tabs[name] ? sheet(tabs[name]) : null), insertSheet: (name) => sheet((tabs[name] = [])), getUrl: () => "https://docs.google.com/spreadsheets/d/fake/edit" };
  const properties = { SHEET_ID: "fake", SECRET: secret };
  const context = vm.createContext({
    console, Date, JSON,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => properties[k] ?? null, setProperty: (k, v) => { properties[k] = v; } }) },
    SpreadsheetApp: { openById: () => book, flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    UrlFetchApp: { fetch: () => ({ getHeaders: () => ({ "Content-Type": state.open ? "text/csv" : "text/html; charset=utf-8" }), getResponseCode: () => 200 }) },
    Utilities: { Charset: { UTF_8: "utf8" }, getUuid: randomUUID, computeHmacSha256Signature: (m, k) => [...createHmac("sha256", k).update(m, "utf8").digest()].map((b) => (b > 127 ? b - 256 : b)) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (text) => ({ setMimeType: () => text }) },
  });
  vm.runInContext(readFileSync(new URL("../integrations/google-sheet/Code.gs", import.meta.url), "utf8"), context);
  vm.runInContext("setup", context);
  return {
    state, tabs,
    setup: () => context.setup(),
    post: (body) => { state.calls++; return context.doPost({ postData: { contents: body } }); },
    rows: (name) => { const [headers = [], ...rows] = tabs[name] ?? []; return rows.map((row) => Object.fromEntries(headers.map((h, i) => [h, row[i]]))); },
  };
}
