import { execSync } from "child_process";
import { readFileSync } from "fs";
import { viteSingleFile } from "vite-plugin-singlefile";

let count = "0";
let commit = "";
try {
  count = execSync("git rev-list --count HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  commit = execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
} catch {}
const base = JSON.parse(readFileSync("./package.json", "utf8")).version.split(".").slice(0, 2).join(".");
const appVersion = count !== "0" ? `${base}.${count}` : base;

export default {
  plugins: [viteSingleFile()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_COMMIT__: JSON.stringify(commit),
  },
};
