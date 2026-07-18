import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  analyzeResume,
  compareWithJob,
  generateSummary,
  polishExperience,
  resumeToPlainText,
} from "../lib/resume-intelligence.mjs";

const blankResume = {
  personal: {
    name: "",
    title: "",
    email: "",
    phone: "",
    city: "",
    linkedin: "",
    portfolio: "",
    summary: "",
  },
  experiences: [],
  education: [],
  skills: [],
  languages: [],
  certifications: [],
};

const completeResume = {
  personal: {
    name: "Ana Souza",
    title: "Analista de Dados",
    email: "ana@example.com",
    phone: "(11) 99999-9999",
    city: "São Paulo, SP",
    linkedin: "linkedin.com/in/anasouza",
    portfolio: "",
    summary:
      "Analista de Dados com experiência em visualização, indicadores e automação de relatórios. Perfil analítico, colaborativo e orientado a decisões.",
  },
  experiences: [
    {
      role: "Analista de Dados",
      company: "Empresa Exemplo",
      start: "2021-01",
      end: "",
      current: true,
      description:
        "Construí painéis de indicadores e automatizei relatórios para apoiar decisões comerciais.",
    },
  ],
  education: [
    {
      course: "Sistemas de Informação",
      institution: "Universidade Exemplo",
      start: "2017",
      end: "2020",
    },
  ],
  skills: ["Power BI", "SQL", "Excel", "Python", "Comunicação"],
  languages: [{ name: "Inglês", level: "Avançado" }],
  certifications: ["Microsoft Power BI"],
};

test("ships the complete Vitae AI mobile product", async () => {
  const [client, layout, css, manifest, worker, hosting, launcher] = await Promise.all([
    readFile(new URL("../app/vitae-client.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"),
    readFile(new URL("../public/sw.js", import.meta.url), "utf8"),
    readFile(new URL("../.openai/hosting.json", import.meta.url), "utf8"),
    readFile(new URL("../ABRIR VITAE AI.bat", import.meta.url), "utf8"),
  ]);

  assert.match(client, /Gerar com IA local/);
  assert.match(client, /Compare palavras-chave/);
  assert.match(client, /Baixar PDF/);
  assert.match(client, /Salvar backup/);
  assert.match(client, /beforeinstallprompt/);
  assert.match(client, /serviceWorker\.register/);
  assert.match(layout, /lang="pt-BR"/);
  assert.match(layout, /Vitae AI/);
  assert.doesNotMatch(layout, /Starter Project|codex-preview/);
  assert.match(css, /@media \(max-width: 600px\)/);
  assert.match(css, /@media print/);
  assert.match(css, /\.bottom-navigation/);
  assert.equal(JSON.parse(manifest).display, "standalone");
  assert.match(worker, /vitae-ai-v1/);
  assert.equal(JSON.parse(hosting).d1, null);
  assert.match(launcher, /npm\.cmd run dev/);
  assert.match(launcher, /http:\/\/localhost:3000/);
});

test("local intelligence generates, improves and analyzes content", () => {
  const summary = generateSummary(completeResume, "Especialista em BI");
  assert.match(summary, /Analista de Dados/i);
  assert.match(summary, /Power BI/i);
  assert.match(summary, /Especialista em BI/i);

  const improved = polishExperience(
    "Era responsável por relatórios; ajudava a equipe comercial",
    "Analista",
  );
  assert.match(improved, /• Conduzi relatórios\./);
  assert.match(improved, /• Apoiei equipe comercial\./);

  const blankScore = analyzeResume(blankResume).score;
  const completeScore = analyzeResume(completeResume).score;
  assert.ok(completeScore > blankScore);
  assert.ok(completeScore >= 75);

  const comparison = compareWithJob(
    completeResume,
    "Buscamos pessoa com experiência em Power BI, SQL, indicadores, Python e comunicação.",
  );
  assert.ok(comparison.score >= 50);
  assert.ok(comparison.matched.includes("sql"));

  const text = resumeToPlainText(completeResume);
  assert.match(text, /ANA SOUZA/);
  assert.match(text, /EXPERIÊNCIA/);
  assert.match(text, /COMPETÊNCIAS/);
});
