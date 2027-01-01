/* The developer apps behind the social connections. Secrets are sealed in the `settings` table. */
import "server-only";
import { readSecret, readSetting } from "./settings.ts";

/** The developer app behind each service. The admin makes each one once and pastes its ID and secret under Settings, then Connections. */
export const APPS = {
  instagram: { name: "Instagram", where: "https://developers.facebook.com/apps" },
  facebook: { name: "Facebook Pages", where: "https://developers.facebook.com/apps" },
  youtube: { name: "YouTube", where: "https://console.cloud.google.com/apis/credentials" },
  linkedin: { name: "LinkedIn", where: "https://www.linkedin.com/developers/apps" },
  outlook: { name: "Outlook mail", where: "https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade" },
} as const;
export type AppId = keyof typeof APPS;
export const isApp = (id: string): id is AppId => Object.hasOwn(APPS, id);

/** `config` is the saved set of permissions that Instagram's login asks for. */
export type AppKeys = { id: string; secret: string; config?: string };
export async function appKeys(app: AppId): Promise<AppKeys | null> {
  const [value, secret] = await Promise.all([readSetting<{ id?: string; config?: string }>(`app_${app}`), readSecret(`app_${app}`)]);
  return value?.id && secret && (app !== "instagram" || value.config) ? { ...value, id: value.id, secret } : null;
}

/** Meta's dashboard gives a ready-made login address, with the app's ID and the configuration's ID in it. Returns null if it isn't that. */
export function readLoginUrl(text: string): { id: string; config: string; back: string } | null {
  if (!URL.canParse(text)) return null;
  const url = new URL(text), id = url.searchParams.get("client_id") ?? "", config = url.searchParams.get("config_id") ?? "";
  return /(^|\.)facebook\.com$/.test(url.hostname) && /^\d+$/.test(id) && /^\d+$/.test(config) ? { id, config, back: url.searchParams.get("redirect_uri") ?? "" } : null;
}
