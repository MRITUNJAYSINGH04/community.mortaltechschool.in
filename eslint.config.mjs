/* The rules `npm run lint` checks the code against. */
import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

// Certificates live at /name/course, so this rule now takes every link to a file or an API address for a page.
const links = { rules: { "@next/next/no-html-link-for-pages": "off" } };
const config = [...next, ...typescript, links, { ignores: [".next/", ".data/", "next-env.d.ts", "integrations/"] }];
export default config;
