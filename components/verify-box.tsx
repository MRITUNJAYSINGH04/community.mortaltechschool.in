/* The box for a certificate number. */
/** Works without any script: it opens /verify?id=…, which leads to the certificate. */
export const VerifyBox = ({ id = "verify-number", compact }: { id?: string; compact?: boolean }) => (
  <form action="/verify" className={compact ? "flex w-full max-w-md gap-2" : ""}>
    <label htmlFor={id} className={compact ? "sr-only" : "label"}>Certificate number</label>
    <span className={compact ? "contents" : "flex flex-col gap-3 sm:flex-row"}><input id={id} name="id" required maxLength={40} autoComplete="off" spellCheck={false} placeholder="#482913" className="field min-w-0 font-mono" /><button className={`btn shrink-0 ${compact ? "" : "btn-main"}`}>Verify</button></span>
  </form>
);
