/** The parts of the admin panel that someone can be given. Settings and the team itself always stay with the owner. */
export const SECTIONS = { courses: "Courses and products", sales: "Orders, reports and prices", people: "Learners, communities and sheets", inbox: "Inbox", social: "Social media and auto DMs", site: "Site appearance" } as const;
export type Section = keyof typeof SECTIONS;
export const isSection = (value: unknown): value is Section => typeof value === "string" && Object.hasOwn(SECTIONS, value);
export type Admin = { email: string; name: string; owner: boolean; sections: Section[] };
export const allows = (admin: Admin, section: Section | "any" | "owner") => admin.owner || section === "any" || (section !== "owner" && admin.sections.includes(section));
