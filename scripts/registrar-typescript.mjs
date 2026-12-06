import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import ts from "typescript";
const raiz = resolve(import.meta.dirname, "..");
registerHooks({
  resolve(especificador, contexto, proximo) {
    if (contexto.parentURL?.includes("/node_modules/")) return proximo(especificador, contexto);
    let destino = especificador.startsWith("@/") ? pathToFileURL(resolve(raiz, "src", especificador.slice(2))).href : especificador;
    if (destino === "next/headers") destino = "next/headers.js";
    if ((destino.startsWith(".") || destino.startsWith("file:")) && contexto.parentURL) {
      const url = new URL(destino, contexto.parentURL);
      if (url.protocol === "file:" && !existsSync(fileURLToPath(url))) {
        for (const extensao of [".ts", ".tsx", ".js"]) if (existsSync(fileURLToPath(url) + extensao)) { destino = url.href + extensao; break; }
      }
    }
    return proximo(destino, contexto);
  },
  load(url, contexto, proximo) {
    if (url.startsWith("file:") && /\.tsx?$/.test(url) && !url.includes("/node_modules/")) {
      const codigo = readFileSync(fileURLToPath(url), "utf8");
      return { format: "module", source: ts.transpileModule(codigo, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText, shortCircuit: true };
    }
    return proximo(url, contexto);
  }
});
