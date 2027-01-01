/* Turns a table into a CSV file to download. */
/* A cell that starts like a formula would run when the file is opened in Excel. */
const cell = (text: string) => `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
/** Saves rows as a file that Excel and Google Sheets open. */
export function saveCsv(name: string, head: string[], rows: string[][]) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff", [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  link.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
