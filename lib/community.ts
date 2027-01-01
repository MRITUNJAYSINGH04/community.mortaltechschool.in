/** The choices on the community form. The words on the left are what the original form sent, so old and new rows match. */
export const PROFESSIONS = { student: "Student", working_professional: "Working professional or business" } as const;
export const FIELDS = { tech_it: "IT, tech or cybersecurity", sales_marketing: "Sales or marketing", founder_business: "Business, founder or freelancer", other: "Something else" } as const;
/** Where a student is studying. */
export const STAGES = { school: "School, up to class 10", higher: "Higher secondary, class 11 or 12", graduation: "College or graduation" } as const;
/** What can go with each answer to "What do you do?" when someone makes an account. */
export const DETAILS: Record<Profession, Record<string, string>> = { student: STAGES, working_professional: FIELDS };
/** In words, for the admin panel. Empty until they have answered. */
export const aboutWords = (profession: string | null, detail: string | null): [what: string, detail: string] =>
  profession && Object.hasOwn(DETAILS, profession) ? [profession === "student" ? "Student" : "Working", DETAILS[profession as Profession][detail ?? ""] ?? ""] : ["", ""];
export type Profession = keyof typeof PROFESSIONS;
export type Field = keyof typeof FIELDS;
