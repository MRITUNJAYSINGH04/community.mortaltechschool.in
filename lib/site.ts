/* Facts about the school: the instructor, contact details and the logo. */
/** Shown on course cards, course pages and certificates. Put your photo in /public and its path here, for example "/instructor.jpg". */
export const INSTRUCTOR = {
  name: "Mritunjay Singh",
  brand: "MortalByte",
  role: "Instructor & Founder, Mortal Tech School",
  bio: "Teaches cybersecurity, OSINT and ethical hacking to more than 380,000 followers on Instagram, and builds Mortal Tech School.",
  photo: "",
  instagram: "https://www.instagram.com/myself_immortal/",
};

export const EMAIL = "mortaltechschool@gmail.com";

/** Every place people can reach the school. */
export const CHANNELS = {
  youtube: { name: "YouTube", handle: "@mortaltechschool", href: "https://www.youtube.com/@mortaltechschool" },
  instagram: { name: "Instagram", handle: "@mortaltechschool", href: "https://www.instagram.com/mortaltechschool/" },
  founder: { name: "Instagram, Mritunjay Singh", handle: "@myself_immortal", href: "https://www.instagram.com/myself_immortal/" },
  telegram: { name: "Telegram", handle: "Myself_Immortal", href: "https://t.me/Myself_Immortal" },
  students: { name: "WhatsApp channel for students", handle: "Students", href: "https://whatsapp.com/channel/0029VbBycAY2Jl8CQep3Xp3y" },
  professionals: { name: "WhatsApp channel for professionals", handle: "Professionals", href: "https://whatsapp.com/channel/0029VbCgXeX3mFXzodw2KM2M" },
} as const;

/** The first was read from the public page on 1 January 2027. The others count the masterclass, so change them here or under Appearance when it changes. */
export const PROOF = [
  { figure: "388K", label: "follow Mritunjay on Instagram", href: CHANNELS.founder.href },
  { figure: "144", label: "video lessons", href: "" },
  { figure: "15", label: "modules, step by step", href: "" },
];

/** The logo from the YouTube channel, measured on a 100 by 100 square: a white ring, a black disc and four stepping blocks. */
export const LOGO = { ring: "#fcfcfa", disc: "#000", radius: 47.4, blocks: "M33.7 33.7h15.9v15.9H33.7zM41.7 49.6h15.9v16H41.7zM33.7 65.6h15.9v15.9H33.7zM41.7 81.5h15.9V97H41.7z" };
