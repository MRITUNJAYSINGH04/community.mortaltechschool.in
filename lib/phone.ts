/* Phone numbers as a way to sign in. */
/** People can join with a phone number instead of an email. Their account then uses an address at a name that can never receive mail, so the rest of the site works the same. */
const END = "@phone.invalid";
export const phoneEmail = (phone: string) => phone + END;
export const isPhoneEmail = (email: string) => email.endsWith(END);
/** What to show for an account: the phone number, or the email. */
export const contact = (email: string) => (isPhoneEmail(email) ? `+${email.slice(0, -END.length)}` : email);

/** "98765 43210" and "+91 98765-43210" are the same person. Ten digits without a country code are taken as Indian. Null if it isn't a phone number. */
export function parsePhone(text: string): string | null {
  if (!/^[+\d\s().-]+$/.test(text.trim())) return null;
  const digits = text.replace(/\D/g, "").replace(/^0+/, "");
  const full = digits.length === 10 && !text.trim().startsWith("+") ? `91${digits}` : digits;
  return full.length >= 10 && full.length <= 15 ? full : null;
}
