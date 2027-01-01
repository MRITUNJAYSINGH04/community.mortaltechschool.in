/* The steps shown while connecting Instagram, YouTube, LinkedIn or Outlook for the first time. */
import "server-only";
import type { AppRow, SetupStep } from "@/components/admin/setup";
import { appKeys, APPS, type AppId } from "./apps.ts";
import { backTo } from "./connect.ts";
import { keyedHash } from "./session.ts";
import { SITE } from "./site-url.ts";

/** Goes through the login, because Meta shows "page not found" for its list of apps to anyone who is signed out. */
const META = { label: "Open Meta for Developers", url: "https://business.facebook.com/business/loginpage/?next=https%3A%2F%2Fdevelopers.facebook.com%2Fapps%2F" };
const back = (app: AppId) => ({ label: "Address to paste", value: backTo(app) });
const name = { label: "App name", value: "Mortal Tech School" };

/** One thing to do at a time, in the words the other site uses. The last step, pasting the two values, is the same for all and isn't listed. */
const STEPS: Record<AppId, () => Pick<AppRow, "idName" | "secretName" | "steps"> & { paste?: string }> = {
  instagram: () => ({
    idName: "Login URL", secretName: "App secret", paste: "The Login URL is the one you just copied. The app secret is under “App settings”, then “Basic”: press “Show”.",
    steps: [
      { title: "Make a free Meta app", text: "Sign in with your Facebook account and press “Create app”. Choose the use case “Manage messaging & content on Instagram”. When it asks for a business portfolio, choose yours or make one. Meta needs one for this login.", open: META, copy: [name] },
      { title: "Add your Instagram accounts to it", text: "In the app, open “App roles”, then “Roles”, press “Add people” and choose “Instagram Tester”. Type each Instagram username. Then open the second link signed in to that Instagram account, and accept under “Tester invites”. Every account has to be a Business or Creator account.", open: META, also: { label: "Accept the invite on Instagram", url: "https://www.instagram.com/accounts/manage_access/" } },
      { title: "Make the login", text: "In the app, open “Use cases”, press “Customise” next to Instagram, and open “API setup with Unified login”. If it asks for a business portfolio, add it there. Press “Create new configuration”, then “Use this configuration”. Paste this address under “Redirect URL” and press “Save”. Then copy the “Login URL” it shows.", open: META, copy: [back("instagram")] },
    ],
  }),
  facebook: () => ({
    idName: "App ID", secretName: "App secret", paste: "Both are under “App settings”, then “Basic”.",
    steps: [
      { title: "Make a free Meta app", text: "You can use the one you made for Instagram. Add the use case “Manage everything on your Page”.", open: META, copy: [name] },
      { title: "Tell Meta where to send you back", text: "Add “Facebook Login for Business”. In its settings, paste this address under “Valid OAuth Redirect URIs” and save.", open: META, copy: [back("facebook")] },
    ],
  }),
  youtube: () => ({
    idName: "Client ID", secretName: "Client secret", paste: "Google shows both right after you press “Create”.",
    steps: [
      { title: "Turn on YouTube in Google Cloud", text: "Sign in with the Google account that owns the project, and press “Enable”. If you have no project yet, Google asks you to make one. It's free.", open: { label: "Open YouTube Data API v3", url: "https://console.cloud.google.com/apis/library/youtube.googleapis.com" } },
      { title: "Name the app and publish it", text: "Under “Audience”, choose “External” and press “Publish app”. If it stays in testing, Google ends the connection every 7 days. Google may warn that it hasn't checked the app. It is your own, so press “Advanced” and go on.", open: { label: "Open Google's app page", url: "https://console.cloud.google.com/auth/audience" }, copy: [name] },
      { title: "Make the login", text: "Choose the type “Web application”. Paste this address under “Authorised redirect URIs” and press “Create”.", open: { label: "Open “Create client”", url: "https://console.cloud.google.com/auth/clients/create" }, copy: [back("youtube")] },
    ],
  }),
  linkedin: () => ({
    idName: "Client ID", secretName: "Primary client secret", paste: "Both are under “Auth”.",
    steps: [
      { title: "Make a LinkedIn app", text: "It asks for a company page. Under “Products”, add “Share on LinkedIn” and “Sign In with LinkedIn using OpenID Connect”.", open: { label: "Open LinkedIn for Developers", url: "https://www.linkedin.com/developers/apps" }, copy: [name] },
      { title: "Tell LinkedIn where to send you back", text: "Under “Auth”, add this address as a redirect URL. LinkedIn ends each connection after 60 days, so you log in again then. It posts to personal profiles, not company pages.", copy: [back("linkedin")] },
    ],
  }),
  outlook: () => ({
    idName: "Application (client) ID", secretName: "Client secret value", paste: "Make the secret under “Certificates and secrets”, and copy its value, not its ID.",
    steps: [
      { title: "Register an app with Microsoft", text: "Only needed for Outlook and Hotmail. Gmail and others connect under Inbox with an app password. Choose “Accounts in any organizational directory and personal Microsoft accounts”.", open: { label: "Open Microsoft Entra", url: APPS.outlook.where }, copy: [name] },
      { title: "Tell Microsoft where to send you back", text: "Add this redirect address, of the type “Web”.", copy: [back("outlook")] },
    ],
  }),
};

export const appRow = async (id: AppId): Promise<AppRow> => { const { paste = "", ...steps } = STEPS[id](); return { id, name: APPS[id].name, set: (await appKeys(id)) !== null, paste, ...steps }; };
export const appRows = () => Promise.all((Object.keys(APPS) as AppId[]).map(appRow));

/** For the owner only, because it has the word that proves the address is ours. */
export const webhookStep = (): SetupStep => ({
  title: "Answer within seconds", text: "Without this, new comments and messages are noticed within about two minutes. To make it instant, open “API setup with Unified login” in your Meta app, then “Configure webhooks”. Paste both values and turn on messages and messaging_postbacks. Your app has to be published. Turn on comments and live_comments too if Meta has approved them.",
  open: META, copy: [{ label: "Callback URL", value: `${SITE}/api/social/webhook` }, { label: "Verify token", value: keyedHash("meta-webhook").slice(0, 32) }],
});
