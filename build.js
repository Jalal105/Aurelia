import { build } from "esbuild";
import fs from "node:fs";
const { outputFiles } = await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  minify: true,
  write: false,
});
fs.writeFileSync(
  "Aurelia.html",
  fs
    .readFileSync("shell.html", "utf8")
    .replace(
      "/*GAME*/",
      () =>
        outputFiles[0].text +
        "\n/*\n" +
        fs.readFileSync("node_modules/three/LICENSE", "utf8") +
        "*/",
    ),
);
