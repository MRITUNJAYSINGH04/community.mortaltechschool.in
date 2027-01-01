/** Everything the site notes, in the words the Google Sheet and the dashboard use. */
export const EVENT_WORDS = {
  VISIT: "Opened the website", SIGNUP: "Made an account", LOGIN: "Signed in", PASSWORD_CHANGED: "Changed the password", COURSE_VIEW: "Looked at a product", LESSON_COMPLETE: "Finished a lesson", PRODUCT_DOWNLOAD: "Opened a file",
  CHECKOUT_INIT: "Pressed pay", PURCHASE_SUCCESS: "Paid", REFUND: "Payment refunded", FREE_ENROLL: "Enrolled free", CERTIFICATE_ISSUED: "Got a certificate",
  EMAIL_SENT: "Email sent", EMAIL_FAILED: "Email not sent", DM_SENT: "Auto DM sent", DM_FAILED: "Auto DM not sent", YT_REPLY: "YouTube reply sent", YT_FAILED: "YouTube reply not sent", POST_LIVE: "Post published", POST_FAILED: "Post not published",
  LINK_CLICK: "Opened a short link", COMMUNITY_JOIN: "Joined the community", LEAD: "Joined a list", REVIEW: "Wrote a review", ADMIN: "Change in admin",
} as const;
export type EventType = keyof typeof EVENT_WORDS;
