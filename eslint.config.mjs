import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [...next, ...typescript, { ignores: [".next/", ".data/", "next-env.d.ts", "integrations/"] }];
export default config;
