const STOP_WORDS = new Set([
  "a", "ao", "aos", "as", "com", "como", "da", "das", "de", "do", "dos", "e",
  "em", "entre", "essa", "esse", "esta", "este", "eu", "mais", "na", "nas", "no",
  "nos", "o", "os", "ou", "para", "pela", "pelo", "por", "que", "se", "sem", "ser",
  "sua", "suas", "seu", "seus", "um", "uma", "você", "vaga", "empresa", "profissional",
  "busca", "buscamos", "experiência", "experiencia",
]);

const ACTION_REPLACEMENTS = [
  [/^(respons[aá]vel por|era respons[aá]vel por)\s+/i, "Conduzi "],
  [/^(ajudava a|ajudei a)\s+/i, "Apoiei "],
  [/^(fazia|faço|fiz)\s+/i, "Executei "],
  [/^(trabalhava com|trabalho com|trabalhei com)\s+/i, "Atuei com "],
  [/^(participava de|participei de)\s+/i, "Colaborei em "],
  [/^(cuidava de|cuidei de)\s+/i, "Gerenciei "],
];

function clean(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

function normalized(value) {
  return clean(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9+#.]+/g, " ");
}

function words(value) {
  return normalized(value)
    .split(/\s+/)
    .map((word) => word.replace(/^\.+|\.+$/g, ""))
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function sentenceCase(value) {
  const text = clean(value);
  return text ? text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1) : "";
}

function calculateYears(experiences = []) {
  const years = experiences
    .map((experience) => Number(String(experience.start ?? "").slice(0, 4)))
    .filter((year) => Number.isFinite(year) && year > 1970 && year <= new Date().getFullYear());
  if (!years.length) return 0;
  return Math.max(0, new Date().getFullYear() - Math.min(...years));
}

export function generateSummary(resume, target = "") {
  const title = clean(resume?.personal?.title) || "profissional";
  const city = clean(resume?.personal?.city);
  const skills = unique(resume?.skills ?? []).slice(0, 4);
  const years = calculateYears(resume?.experiences);
  const targetText = clean(target);
  const experienceText = years
    ? `com ${years} ${years === 1 ? "ano" : "anos"} de experiência`
    : "em desenvolvimento de carreira";
  const skillText = skills.length
    ? `, com domínio de ${skills.slice(0, -1).join(", ")}${skills.length > 1 ? ` e ${skills.at(-1)}` : skills[0]}`
    : "";
  const locationText = city ? `, baseado(a) em ${city}` : "";
  const objectiveText = targetText
    ? ` Busca contribuir como ${targetText}, unindo execução consistente, colaboração e foco em resultados.`
    : " Perfil orientado a resultados, aprendizado contínuo e colaboração.";

  return `${sentenceCase(title)} ${experienceText}${skillText}${locationText}.${objectiveText}`;
}

export function polishExperience(description, role = "") {
  const rawItems = String(description ?? "")
    .split(/\n|[•;]+/)
    .map((item) => item.replace(/^[-–—]\s*/, "").trim())
    .filter(Boolean);

  const fallback = clean(role)
    ? `Atuação estratégica como ${clean(role)}, com foco em qualidade, colaboração e cumprimento de objetivos.`
    : "Atuação com foco em qualidade, colaboração e cumprimento de objetivos.";

  const items = rawItems.length ? rawItems : [fallback];
  return items
    .slice(0, 5)
    .map((item) => {
      let improved = sentenceCase(item);
      for (const [pattern, replacement] of ACTION_REPLACEMENTS) {
        if (pattern.test(improved)) {
          improved = improved.replace(pattern, replacement);
          break;
        }
      }
      if (!/[.!?]$/.test(improved)) improved += ".";
      return `• ${improved}`;
    })
    .join("\n");
}

function resumeText(resume) {
  return [
    resume?.personal?.name,
    resume?.personal?.title,
    resume?.personal?.summary,
    ...(resume?.skills ?? []),
    ...(resume?.experiences ?? []).flatMap((item) => [
      item.role,
      item.company,
      item.description,
    ]),
    ...(resume?.education ?? []).flatMap((item) => [item.course, item.institution]),
    ...(resume?.languages ?? []).flatMap((item) => [item.name, item.level]),
    ...(resume?.certifications ?? []),
  ]
    .filter(Boolean)
    .join(" ");
}

export function compareWithJob(resume, jobDescription = "") {
  const jobWords = words(jobDescription);
  if (jobWords.length < 4) {
    return { score: 0, matched: [], missing: [], total: 0 };
  }

  const frequency = jobWords.reduce((map, word) => {
    map.set(word, (map.get(word) ?? 0) + 1);
    return map;
  }, new Map());
  const important = [...frequency.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 18)
    .map(([word]) => word);
  const candidateWords = new Set(words(resumeText(resume)));
  const matched = important.filter((word) => candidateWords.has(word));
  const missing = important.filter((word) => !candidateWords.has(word));
  const score = important.length ? Math.round((matched.length / important.length) * 100) : 0;

  return { score, matched, missing, total: important.length };
}

export function analyzeResume(resume, jobDescription = "") {
  const suggestions = [];
  let score = 18;
  const personal = resume?.personal ?? {};
  const experiences = resume?.experiences ?? [];
  const education = resume?.education ?? [];
  const skills = unique(resume?.skills ?? []);
  const summary = clean(personal.summary);

  if (clean(personal.name)) score += 8;
  else suggestions.push({ id: "name", tone: "critical", title: "Adicione seu nome", text: "O recrutador precisa identificar você imediatamente." });

  if (clean(personal.title)) score += 8;
  else suggestions.push({ id: "title", tone: "critical", title: "Defina seu cargo-alvo", text: "Use um título direto, como Analista Financeiro ou Desenvolvedor Front-end." });

  if (clean(personal.email) && clean(personal.phone)) score += 8;
  else suggestions.push({ id: "contact", tone: "attention", title: "Complete seus contatos", text: "Inclua e-mail e telefone profissionais." });

  if (summary.length >= 100 && summary.length <= 520) score += 14;
  else suggestions.push({ id: "summary", tone: summary ? "attention" : "critical", title: "Fortaleça o resumo profissional", text: "Um bom resumo tem de 3 a 5 linhas e conecta experiência, competências e objetivo." });

  if (experiences.length) {
    score += 12;
    const detailed = experiences.filter((item) => clean(item.description).length >= 55).length;
    score += Math.min(10, detailed * 5);
    if (detailed < experiences.length) {
      suggestions.push({ id: "experience", tone: "attention", title: "Mostre impacto nas experiências", text: "Descreva ações, contexto e resultados. Use números apenas quando forem verdadeiros." });
    }
  } else {
    suggestions.push({ id: "experience", tone: "attention", title: "Inclua uma experiência relevante", text: "Projetos, trabalhos autônomos e voluntariado também contam." });
  }

  if (education.length) score += 8;
  else suggestions.push({ id: "education", tone: "attention", title: "Adicione sua formação", text: "Inclua graduação, curso técnico ou formação mais relevante." });

  if (skills.length >= 5) score += 10;
  else suggestions.push({ id: "skills", tone: "attention", title: "Liste pelo menos 5 competências", text: "Combine habilidades técnicas e comportamentais relacionadas à vaga." });

  if (clean(personal.linkedin) || clean(personal.portfolio)) score += 4;
  else suggestions.push({ id: "links", tone: "positive", title: "Destaque sua presença profissional", text: "LinkedIn ou portfólio aumentam a credibilidade quando estão atualizados." });

  const comparison = compareWithJob(resume, jobDescription);
  if (comparison.total) {
    score = Math.round(score * 0.8 + comparison.score * 0.2);
    if (comparison.missing.length) {
      suggestions.push({
        id: "keywords",
        tone: "attention",
        title: "Aproxime o currículo da vaga",
        text: `Se forem verdadeiras para seu perfil, considere mencionar: ${comparison.missing.slice(0, 5).join(", ")}.`,
      });
    }
  }

  if (!suggestions.length) {
    suggestions.push({ id: "ready", tone: "positive", title: "Currículo pronto para revisão final", text: "Confira datas, ortografia e exporte o PDF antes de enviar." });
  }

  return {
    score: Math.min(100, Math.max(0, score)),
    suggestions: suggestions.slice(0, 6),
    comparison,
  };
}

export function resumeToPlainText(resume) {
  const personal = resume?.personal ?? {};
  const blocks = [
    clean(personal.name).toLocaleUpperCase("pt-BR"),
    clean(personal.title),
    [personal.email, personal.phone, personal.city].filter(Boolean).join(" • "),
    [personal.linkedin, personal.portfolio].filter(Boolean).join(" • "),
    personal.summary ? `\nRESUMO PROFISSIONAL\n${clean(personal.summary)}` : "",
    resume?.experiences?.length
      ? `\nEXPERIÊNCIA\n${resume.experiences.map((item) => `${clean(item.role)} — ${clean(item.company)}\n${clean(item.start)} a ${item.current ? "Atual" : clean(item.end)}\n${clean(item.description)}`).join("\n\n")}`
      : "",
    resume?.education?.length
      ? `\nFORMAÇÃO\n${resume.education.map((item) => `${clean(item.course)} — ${clean(item.institution)} (${clean(item.end)})`).join("\n")}`
      : "",
    resume?.skills?.length ? `\nCOMPETÊNCIAS\n${resume.skills.join(" • ")}` : "",
    resume?.languages?.length
      ? `\nIDIOMAS\n${resume.languages.map((item) => `${clean(item.name)} — ${clean(item.level)}`).join("\n")}`
      : "",
    resume?.certifications?.length ? `\nCERTIFICAÇÕES\n${resume.certifications.join("\n")}` : "",
  ];

  return blocks.filter(Boolean).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
