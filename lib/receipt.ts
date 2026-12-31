import "server-only";
import { sendMail, SUPPORT } from "./mail.ts";
import { SITE } from "./site.ts";
import type { PaidOrder } from "./store.ts";

export const sendReceipt = (order: PaidOrder, paymentId: string) =>
  sendMail(
    order.email,
    `You're enrolled: ${order.title}`,
    `Your payment went through and ${order.title} is open.

Start here: ${SITE}/login
Sign in with this email address (${order.email}) and we'll send you a code.

Order ${order.id}
Payment ${paymentId}

Something wrong? Reply to this email or write to ${SUPPORT}.

Mortal Tech School`,
  );
