/** The Sheet's own ID out of the link somebody copied. Null if it isn't a Google Sheets link. */
export const sheetIdOf = (link: string) => link.trim().match(/^https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})/)?.[1] ?? null;
