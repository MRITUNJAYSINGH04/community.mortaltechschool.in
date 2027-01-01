/* Says whether each social platform is ready to connect. */
import "server-only";
import type { Door } from "@/components/admin/connect-button";
import { appRow } from "./app-steps.ts";
import { PLATFORMS, type Platform } from "./social.ts";

export const doorTo = async (id: Platform, owner: boolean): Promise<Door> => { const setup = await appRow(id); return { id, name: id === "facebook" ? "Facebook Page" : PLATFORMS[id], ready: setup.set, setup: owner ? setup : null }; };
export const allDoors = (owner: boolean) => Promise.all((["instagram", "youtube", "facebook", "linkedin"] satisfies Platform[]).map((id) => doorTo(id, owner)));
