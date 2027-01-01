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

export type AppKeys = { id: string; secret: string };
export async function appKeys(app: AppId): Promise<AppKeys | null> {
  const [value, secret] = await Promise.all([readSetting<{ id?: string }>(`app_${app}`), readSecret(`app_${app}`)]);
  return value?.id && secret ? { id: value.id, secret } : null;
}
