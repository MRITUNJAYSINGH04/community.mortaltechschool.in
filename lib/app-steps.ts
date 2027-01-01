import "server-only";
import type { AppRow } from "@/components/admin/connections";
import { appKeys, APPS, type AppId } from "./apps.ts";
import { backTo } from "./connect.ts";
import { keyedHash } from "./session.ts";
import { SITE } from "./site-url.ts";

const META = ["Make an app at Meta for Developers and add the use case below."];
const STEPS: Record<AppId, Pick<AppRow, "idName" | "secretName" | "steps">> = {
  instagram: { idName: "Instagram app ID", secretName: "Instagram app secret", steps: [...META, "Choose “Manage messaging and content on Instagram”, then “API setup with Instagram login”.", "Add every Instagram account you own there, under “Generate access tokens”. Each has to be a Business or Creator account.", "Put the redirect address below under “Set up Instagram business login”.", "Copy the Instagram app ID and the Instagram app secret from that page. They are not the same as the Meta app ID."] },
  facebook: { idName: "App ID", secretName: "App secret", steps: [...META, "Choose “Manage everything on your Page”, and add Facebook Login for Business.", "Put the redirect address below under its settings, in “Valid OAuth Redirect URIs”.", "Copy the app ID and secret from App settings, then Basic."] },
  youtube: { idName: "Client ID", secretName: "Client secret", steps: ["In Google Cloud, turn on “YouTube Data API v3”.", "Under Credentials, make an OAuth client ID of the type “Web application”.", "Put the redirect address below under “Authorised redirect URIs”.", "Under Audience, publish the app. While it is in testing, Google ends the connection every 7 days."] },
  linkedin: { idName: "Client ID", secretName: "Primary client secret", steps: ["Make an app at LinkedIn for Developers. It asks for a company page.", "Under Products, add “Share on LinkedIn” and “Sign In with LinkedIn using OpenID Connect”.", "Under Auth, put in the redirect address below and copy the two values.", "LinkedIn ends each connection after 60 days, so you connect again then. It posts to personal profiles, not company pages."] },
  outlook: { idName: "Application (client) ID", secretName: "Client secret value", steps: ["Only needed for Outlook and Hotmail. Gmail and others connect under Inbox with an app password.", "In Microsoft Entra, register an app for “Accounts in any organizational directory and personal Microsoft accounts”.", "Add the redirect address below, of the type “Web”.", "Under Certificates and secrets, make a client secret and copy its value, not its ID."] },
};
export const appRows = (): Promise<AppRow[]> =>
  Promise.all((Object.keys(APPS) as AppId[]).map(async (id) => ({
    id, ...APPS[id], ...STEPS[id], back: backTo(id), set: (await appKeys(id)) !== null,
    ...(id === "instagram" && { also: [{ label: "Webhook address (optional, answers comments faster)", value: `${SITE}/api/social/webhook` }, { label: "Webhook verify token", value: keyedHash("meta-webhook").slice(0, 32) }] }),
  })));
