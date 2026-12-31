/** The choices on the community form. The words on the left are what the original form sent, so old and new rows match. */
export const PROFESSIONS = { student: "Student", working_professional: "Working professional or business" } as const;
export const FIELDS = { tech_it: "IT, tech or cybersecurity", sales_marketing: "Sales or marketing", founder_business: "Business, founder or freelancer", other: "Something else" } as const;
export type Profession = keyof typeof PROFESSIONS;
export type Field = keyof typeof FIELDS;
