// Mutacao dirigida do nucleo: cada mutante precisa ser morto pelos
// testes. Restaura o arquivo original sempre, mesmo em falha.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const caminho = new URL("../web/src/core.js", import.meta.url);
const original = readFileSync(caminho, "utf8");
const mutantes = [
  ["critico da crianca 25 vira 30", "atencao: 45, seco: 35, critico: 25, horasMinimas: 3", "atencao: 45, seco: 35, critico: 30, horasMinimas: 3"],
  ["critico respiratoria 30 vira 20", "atencao: 50, seco: 40, critico: 30", "atencao: 50, seco: 40, critico: 20"],
  ["critico estrito", "umidadePct <= limiares.critico && persistente", "umidadePct < limiares.critico && persistente"],
  ["persistencia deixa de ser exigida", "const persistente = horas >= limiares.horasMinimas;", "const persistente = true;"],
  ["sem leitura vira confortavel", 'estado: "sem-leitura"', 'estado: "confortavel"'],
  ["conferir quem dorme deixa de ser obrigatorio", 'if (!acoes.includes("conferiu-quem-dorme"))', "if (false)"],
  ["banda de falha some", 'if (limitado <= 300) return "falha";', 'if (limitado <= 30) return "falha";'],
  ["histerese some", "if (atual.umidadePct <= limiarDoAnterior + margemOk)", "if (false)"],
  ["umido vira confortavel", "umidadePct >= 70", "umidadePct >= 99"],
];

let mortos = 0;
try {
  for (const [nome, de, para] of mutantes) {
    if (!original.includes(de)) {
      console.error(`mutante nao aplicavel (trecho sumiu): ${nome}`);
      process.exitCode = 1;
      continue;
    }
    writeFileSync(caminho, original.replace(de, para));
    try {
      execFileSync(process.execPath, ["--test", "tests/core.test.mjs"], { stdio: "pipe" });
      console.error(`MUTANTE SOBREVIVEU: ${nome}`);
      process.exitCode = 1;
    } catch {
      mortos += 1;
      console.log(`mutante morto: ${nome}`);
    } finally {
      writeFileSync(caminho, original);
    }
  }
} finally {
  writeFileSync(caminho, original);
}
console.log(`mutacao: ${mortos}/${mutantes.length} mortos (break: 100%)`);
if (mortos !== mutantes.length) process.exit(1);
