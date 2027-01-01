/* Draws the certificate. The website, the picture and the PDF all use this one drawing. */
import type { CSSProperties } from "react";
import { renderSVG } from "uqr";
import { INSTRUCTOR, LOGO } from "@/lib/site";

export type CertificateFacts = { name: string; title: string; id: string; date: string; /** Without https://, for example mortaltechschool.in/asha-rao/cybersecurity-ai-defense */ address: string; /** Where the code leads, without https://. */ scan?: string; sample?: boolean };
type Fonts = { display: string; text: string; mono: string; script: string };

/** A4 on its side. The page, the PNG and the PDF are all drawn from this one design, measured in these units. */
export const SHEET = { width: 1123, height: 794 };
const GOLD = "#d9b45b", PALE = "#f3dfa6", MINT = "#50ffab", INK = "#f4f6f5", SOFT = "#a9b0ad", LOW = "#7f8784";

/** `u` turns design units into whatever the output needs: pixels for the image, a share of the width on the page. Every box is a flex box, which the image maker requires. */
export function CertificateArt({ name, title, id, date, address, scan = address, sample, u, fonts }: CertificateFacts & { u: (n: number) => string; fonts: Fonts }) {
  const box = (style: CSSProperties): CSSProperties => ({ display: "flex", ...style });
  const corner = (side: CSSProperties, x: 1 | -1, y: 1 | -1) => (
    <svg viewBox="0 0 60 60" style={{ position: "absolute", width: u(60), height: u(60), transform: `scale(${x}, ${y})`, ...side }}><path d="M1 60V1H60M12 60V12H60" fill="none" stroke={GOLD} strokeWidth="2" /><path d="M20 20h10v2h-8v8h-2z" fill={MINT} /></svg>
  );
  const size = name.length > 34 ? 40 : name.length > 22 ? 52 : 66;
  const code = `data:image/svg+xml,${encodeURIComponent(renderSVG(`https://${scan}`, { border: 1, blackColor: "#050507", whiteColor: "#f3dfa6" }))}`;
  return (
    <div style={box({ position: "relative", width: u(SHEET.width), height: u(SHEET.height), flexDirection: "column", alignItems: "center", background: "#060709", color: INK, fontFamily: fonts.text, overflow: "hidden", padding: `${u(66)} ${u(96)} ${u(58)}` })}>
      <div style={box({ position: "absolute", left: u(26), top: u(26), right: u(26), bottom: u(26), border: `${u(1.2)} solid rgba(217,180,91,0.55)` })} />
      <div style={box({ position: "absolute", left: u(35), top: u(35), right: u(35), bottom: u(35), border: `${u(1)} solid rgba(255,255,255,0.09)` })} />
      {corner({ left: u(26), top: u(26) }, 1, 1)}{corner({ right: u(26), top: u(26) }, -1, 1)}{corner({ left: u(26), bottom: u(26) }, 1, -1)}{corner({ right: u(26), bottom: u(26) }, -1, -1)}

      <div style={box({ alignItems: "center" })}>
        <svg viewBox="0 0 100 100" style={{ width: u(42), height: u(42), marginRight: u(13) }}><circle cx="50" cy="50" r="50" fill={LOGO.ring} /><circle cx="50" cy="50" r={LOGO.radius} fill={LOGO.disc} /><path d={LOGO.blocks} fill="#fff" /></svg>
        <div style={box({ fontFamily: fonts.display, fontWeight: 600, fontSize: u(23), letterSpacing: u(-0.3) })}>Mortal Tech School</div>
      </div>
      <div style={box({ marginTop: u(54), fontFamily: fonts.display, fontWeight: 600, fontSize: u(46), lineHeight: 1.1, letterSpacing: u(-1), color: PALE })}>Certificate of Completion</div>
      <div style={box({ marginTop: u(12), width: u(92), height: u(2), background: GOLD })} />
      <div style={box({ marginTop: u(44), fontSize: u(18), color: SOFT })}>This is to certify that</div>
      <div style={box({ marginTop: u(12), justifyContent: "center", textAlign: "center", fontFamily: fonts.display, fontWeight: 600, fontSize: u(size), lineHeight: 1.15, letterSpacing: u(-1.2), maxWidth: u(900) })}>{name}</div>
      <div style={box({ marginTop: u(16), fontSize: u(18), color: SOFT })}>has met the completion requirements of the course</div>
      <div style={box({ marginTop: u(12), justifyContent: "center", textAlign: "center", fontFamily: fonts.display, fontWeight: 600, fontSize: u(title.length > 48 ? 26 : 31), lineHeight: 1.25, color: MINT, maxWidth: u(760) })}>{title}</div>

      <div style={box({ position: "absolute", left: u(96), right: u(96), bottom: u(72), justifyContent: "space-between", alignItems: "flex-end" })}>
        <div style={box({ flexDirection: "column", width: u(310) })}>
          <div style={box({ fontFamily: fonts.script, fontSize: u(58), lineHeight: 1, color: PALE, paddingLeft: u(8) })}>{INSTRUCTOR.name}</div>
          <div style={box({ width: u(310), height: u(1), background: "rgba(217,180,91,0.6)", marginTop: u(4), marginBottom: u(10) })} />
          <div style={box({ fontWeight: 700, fontSize: u(16) })}>{INSTRUCTOR.name}</div>
          <div style={box({ fontSize: u(13), color: SOFT, marginTop: u(3) })}>{INSTRUCTOR.role}</div>
        </div>
        <div style={box({ flexDirection: "column", alignItems: "center", paddingBottom: u(1) })}>
          <div style={box({ fontSize: u(13), color: LOW })}>Issued on</div>
          <div style={box({ fontWeight: 700, fontSize: u(16), marginTop: u(3) })}>{date}</div>
        </div>
        <div style={box({ width: u(310), justifyContent: "flex-end", alignItems: "flex-end" })}>
          <div style={box({ flexDirection: "column", alignItems: "flex-end", marginRight: u(14) })}>
            <div style={box({ fontSize: u(13), color: LOW })}>Certificate number</div>
            <div style={box({ fontFamily: fonts.mono, fontSize: u(14.5), marginTop: u(3), whiteSpace: "nowrap" })}>{id}</div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- a QR code drawn here, not a file */}
          <img src={code} alt="" style={{ width: u(96), height: u(96) }} />
        </div>
      </div>
      <div style={box({ position: "absolute", left: u(60), right: u(60), bottom: u(46), justifyContent: "center", fontFamily: fonts.mono, fontSize: u(address.length > 80 ? 10 : 12), color: SOFT, whiteSpace: "nowrap" })}>{address}</div>
      {sample && <div style={box({ position: "absolute", right: u(84), top: u(76), fontSize: u(14), color: LOW })}>Sample</div>}
    </div>
  );
}

const ON_PAGE: Fonts = { display: "var(--font-funnel)", text: "var(--font-inter)", mono: "var(--font-jetbrains)", script: "var(--font-signature)" };

export const Certificate = (facts: CertificateFacts) => (
  <figure role="img" aria-label={`Certificate of completion for ${facts.name}: ${facts.title}. Number ${facts.id}.`} className="@container w-full overflow-hidden rounded-[3px] shadow-[0_24px_70px_-20px_rgb(217_180_91/0.22)]">
    <CertificateArt {...facts} u={(n) => `${(n / SHEET.width) * 100}cqw`} fonts={ON_PAGE} />
  </figure>
);
