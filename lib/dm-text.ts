/** Used by the auto DM screens and by the sender, so the preview shows what really goes out. */
export const TRIGGERS = {
  comment: { title: "Comments on your post or reel", when: "When someone comments", say: "comment" },
  dm: { title: "Sends you a DM", when: "When someone sends a DM", say: "message" },
  story: { title: "Replies to your story", when: "When someone replies to a story", say: "reply" },
  live: { title: "Comments on your live", when: "When someone comments on a live", say: "comment" },
  share: { title: "DMs you a post or reel", when: "When someone sends you a post or reel", say: "message" },
} as const;
export type Trigger = keyof typeof TRIGGERS;
export type Scope = "all" | "chosen" | "next";

/** What we say before the real message, when a follow or an email is asked for. The admin can change each one. */
export const ASKS = {
  open: { text: "Hi {name}! Tap the button and I'll send it to you.", button: "Send it to me" },
  follow: { text: "Almost there! Follow {account} first, then tap the button.", button: "I'm following" },
  email: { text: "Which email should I send updates to? Write it here and you'll get the link right away.", button: "" },
} as const;
export type Ask = keyof typeof ASKS;
/** Messages that go out by themselves after the main one. `wait` is in minutes, counted from the message before. */
export type FollowUp = { wait: number; message: string; buttons: { label: string; url: string }[] };
export const MOST_FOLLOWUPS = 5;
/** Instagram lets us write for 24 hours after the person's last message. All the waits together stay a little below that, so the last one still arrives in time. */
export const LONGEST_WAIT = 23 * 60 + 30;
export const span = (minutes: number) => [minutes >= 60 && `${Math.floor(minutes / 60)} h`, (minutes % 60 || !minutes) && `${minutes % 60} min`].filter(Boolean).join(" ");
export type Texts = Partial<Record<Ask, string>>;
export const EMAIL_AGAIN = "That doesn't look like an email address. Please write it like name@gmail.com.";

/** Finds an email address in a message like "here: Asha@gmail.com, thanks". */
export const emailIn = (text: string) => text.match(/[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}/i)?.[0].toLowerCase() ?? "";

const plain = (text: string) => text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
/** "link" matches "Link please!" but not "linking", so short words don't fire by accident. Emoji are compared as typed. */
export const matches = (words: string[], text: string) => words.length === 0 || words.some((word) => { const w = plain(word); return w ? ` ${plain(text)} `.includes(` ${w} `) : text.includes(word.trim()); });
