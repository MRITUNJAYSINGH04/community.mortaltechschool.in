/** A short video about a product, in the plain player of wherever it is kept. Lessons use our own player instead. */
export function PromoVideo({ video, title, className = "" }: { video: string; title: string; className?: string }) {
  const look = `block aspect-video w-full bg-black ${className}`, [kind, ...rest] = video.split(":"), id = rest.join(":");
  if (kind === "mp4") return <video src={id} controls preload="metadata" aria-label={title} className={look} />;
  const src = kind === "vimeo" ? `https://player.vimeo.com/video/${rest[0]}?dnt=1${rest[1] ? `&h=${rest[1]}` : ""}` : kind === "drive" ? `https://drive.google.com/file/d/${id}/preview` : `https://www.youtube-nocookie.com/embed/${video}?rel=0`;
  return <iframe src={src} title={title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" loading="lazy" className={look} />;
}
