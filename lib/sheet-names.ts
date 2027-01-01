/* Writes countries, fields and contacts in plain words for the Sheet. */
import { FIELDS, PROFESSIONS, type Field, type Profession } from "./community.ts";
import { contact } from "./phone.ts";

const place = new Intl.DisplayNames("en", { type: "region" });
export const sheetNames = {
  field: (category: string | null, profession: string): string => (category ? FIELDS[category as Field] : PROFESSIONS[profession as Profession]) ?? "Other",
  contact, country: (code: string | null) => (code && /^[A-Z]{2}$/.test(code) ? place.of(code) ?? code : ""),
};
