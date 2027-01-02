/* What each platform accepts in a post. */
import type { Platform, PostMedia } from "./social.ts";

/** What each platform accepts, so a mistake shows while writing and not after posting. Used in the browser and again on the server. */
type Draft = { title: string; caption: string; media: Pick<PostMedia, "type" | "size" | "width" | "height" | "seconds">[] };
/** Instagram's own limit, the same for every app. */
export const INSTAGRAM_MOST = 300 * 1024 * 1024;
export const TOO_BIG = "Instagram takes videos up to 300 MB.";
const isVideo = (m: { type: string }) => m.type.startsWith("video/");

export function problemsFor(platform: Platform, { title, caption, media }: Draft): string[] {
  const out: string[] = [], videos = media.filter(isVideo), pictures = media.length - videos.length;
  if (platform === "instagram") {
    if (!media.length) out.push("Instagram needs a picture or a video.");
    if (media.length > 10) out.push("Instagram takes up to 10 files in one post.");
    if (caption.length > 2200) out.push("Instagram captions can be up to 2,200 characters.");
    if ((caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > 30) out.push("Instagram allows up to 30 hashtags.");
    if (media.some((m) => m.type.startsWith("image/") && m.type !== "image/jpeg")) out.push("Instagram only takes JPEG pictures.");
    if (media.some((m) => !isVideo(m) && m.width && m.height && (m.width / m.height < 0.795 || m.width / m.height > 1.92))) out.push("Instagram pictures have to be between 4:5 (tall) and 1.91:1 (wide). Crop it first.");
    if (videos.some((v) => v.size > INSTAGRAM_MOST)) out.push(TOO_BIG);
    if (videos.some((v) => v.seconds && (v.seconds < 3 || v.seconds > 900))) out.push("Instagram reels have to be between 3 seconds and 15 minutes.");
  }
  if (platform === "facebook") {
    if (!media.length && !caption.trim()) out.push("Write something for Facebook.");
    if (videos.length && media.length > 1) out.push("Facebook takes one video, or several pictures, but not both.");
  }
  if (platform === "youtube") {
    if (videos.length !== 1 || pictures) out.push("YouTube takes one video and nothing else.");
    if (!title.trim()) out.push("YouTube needs a title.");
    if (title.length > 100) out.push("YouTube titles can be up to 100 characters.");
  }
  if (platform === "linkedin") {
    if (!caption.trim()) out.push("Write something for LinkedIn.");
    if (caption.length > 3000) out.push("LinkedIn posts can be up to 3,000 characters.");
    if (videos.length && media.length > 1) out.push("LinkedIn takes one video, or several pictures, but not both.");
    if (pictures > 20) out.push("LinkedIn takes up to 20 pictures.");
  }
  return out;
}
