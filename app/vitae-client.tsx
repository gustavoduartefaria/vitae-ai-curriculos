"use client";

import {
  ChangeEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  analyzeResume,
  generateSummary,
  polishExperience,
  resumeToPlainText,
} from "../lib/resume-intelligence.mjs";

type Personal = {
  name: string;
  title: string;
  email: string;
  phone: string;
  city: string;
  linkedin: string;
  portfolio: string;
  summary: string;
};

type Experience = {
  id: string;
  role: string;
  company: string;
  start: string;
  end: string;
  current: boolean;
  description: string;
};

type Education = {
  id: string;
  course: string;
  institution: string;
  start: string;
  end: string;
};

type Language = {
  id: string;
  name: string;
  level: string;
};

type Resume = {
  personal: Personal;
  experiences: Experience[];
  education: Education[];
  skills: string[];
  languages: Language[];
  certifications: string[];
};

type Theme = "aurora" | "executive" | "minimal";
type ActiveView = "editor" | "ai" | "preview";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const STORAGE_KEY = "vitae-ai-resume-v1";
const SETTINGS_KEY = "vitae-ai-settings-v1";

const emptyResume: Resume = {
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

const sampleResume: Resume = {
  personal: {
    name: "Marina Oliveira",
    title: "Analista de Marketing e Growth",
    email: "marina.oliveira@email.com",
    phone: "(11) 99999-0000",
    city: "São Paulo, SP",
    linkedin: "linkedin.com/in/marinaoliveira",
    portfolio: "marinaoliveira.com.br",
    summary:
      "Analista de Marketing com 4 anos de experiência em campanhas digitais, conteúdo e análise de performance. Domínio de mídia paga, Google Analytics e planejamento de conteúdo. Perfil analítico, colaborativo e orientado ao crescimento sustentável.",
  },
  experiences: [
    {
      id: "sample-exp-1",
      role: "Analista de Marketing",
      company: "Orbe Tecnologia",
      start: "2023-02",
      end: "",
      current: true,
      description:
        "• Planejei campanhas de aquisição em mídia paga e conteúdo.\n• Estruturei relatórios de performance para apoiar decisões comerciais.\n• Colaborei com vendas e produto em lançamentos e testes de posicionamento.",
    },
    {
      id: "sample-exp-2",
      role: "Assistente de Marketing",
      company: "Estúdio Norte",
      start: "2021-03",
      end: "2023-01",
      current: false,
      description:
        "• Produzi conteúdo para redes sociais e e-mail marketing.\n• Apoiei a organização do calendário editorial e de eventos.\n• Monitorei indicadores de alcance, engajamento e conversão.",
    },
  ],
  education: [
    {
      id: "sample-edu-1",
      course: "Publicidade e Propaganda",
      institution: "Universidade Metodista",
      start: "2018",
      end: "2021",
    },
  ],
  skills: [
    "Google Analytics",
    "Mídia paga",
    "Marketing de conteúdo",
    "Excel",
    "SEO",
    "Comunicação",
  ],
  languages: [
    { id: "sample-lang-1", name: "Inglês", level: "Intermediário" },
  ],
  certifications: ["Google Analytics Certification", "Fundamentos de Growth"],
};

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function monthLabel(value: string) {
  if (!value) return "";
  const [year, month] = value.split("-").map(Number);
  if (!month) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    year: "numeric",
  })
    .format(new Date(year, month - 1, 1))
    .replace(".", "");
}

function splitDescription(value: string) {
  return value
    .split(/\n+/)
    .map((item) => item.replace(/^•\s*/, "").trim())
    .filter(Boolean);
}

function sectionProgress(resume: Resume) {
  const checks = [
    Boolean(resume.personal.name),
    Boolean(resume.personal.title),
    Boolean(resume.personal.email && resume.personal.phone),
    resume.personal.summary.length >= 80,
    resume.experiences.length > 0,
    resume.education.length > 0,
    resume.skills.length >= 5,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export default function VitaeClient() {
  const [resume, setResume] = useState<Resume>(emptyResume);
  const [theme, setTheme] = useState<Theme>("aurora");
  const [activeView, setActiveView] = useState<ActiveView>("editor");
  const [openSection, setOpenSection] = useState("personal");
  const [jobDescription, setJobDescription] = useState("");
  const [careerTarget, setCareerTarget] = useState("");
  const [toast, setToast] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const hydrationTimer = window.setTimeout(() => {
      try {
        const savedResume = window.localStorage.getItem(STORAGE_KEY);
        const savedSettings = window.localStorage.getItem(SETTINGS_KEY);
        if (savedResume) setResume(JSON.parse(savedResume) as Resume);
        if (savedSettings) {
          const settings = JSON.parse(savedSettings) as {
            theme?: Theme;
            jobDescription?: string;
            careerTarget?: string;
          };
          if (settings.theme) setTheme(settings.theme);
          if (settings.jobDescription) setJobDescription(settings.jobDescription);
          if (settings.careerTarget) setCareerTarget(settings.careerTarget);
        }
      } catch {
        setToast("Não foi possível recuperar o último rascunho.");
      } finally {
        setHydrated(true);
      }
    }, 0);

    const handleInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handleInstall);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    return () => {
      window.clearTimeout(hydrationTimer);
      window.removeEventListener("beforeinstallprompt", handleInstall);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(resume));
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ theme, jobDescription, careerTarget }),
    );
  }, [resume, theme, jobDescription, careerTarget, hydrated]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const analysis = useMemo(
    () => analyzeResume(resume, jobDescription),
    [resume, jobDescription],
  );
  const progress = sectionProgress(resume);

  function updatePersonal(field: keyof Personal, value: string) {
    setResume((current) => ({
      ...current,
      personal: { ...current.personal, [field]: value },
    }));
  }

  function addExperience() {
    setResume((current) => ({
      ...current,
      experiences: [
        ...current.experiences,
        {
          id: createId("exp"),
          role: "",
          company: "",
          start: "",
          end: "",
          current: false,
          description: "",
        },
      ],
    }));
    setOpenSection("experience");
  }

  function updateExperience(
    id: string,
    field: keyof Experience,
    value: string | boolean,
  ) {
    setResume((current) => ({
      ...current,
      experiences: current.experiences.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeExperience(id: string) {
    setResume((current) => ({
      ...current,
      experiences: current.experiences.filter((item) => item.id !== id),
    }));
    setToast("Experiência removida.");
  }

  function addEducation() {
    setResume((current) => ({
      ...current,
      education: [
        ...current.education,
        {
          id: createId("edu"),
          course: "",
          institution: "",
          start: "",
          end: "",
        },
      ],
    }));
    setOpenSection("education");
  }

  function updateEducation(
    id: string,
    field: keyof Education,
    value: string,
  ) {
    setResume((current) => ({
      ...current,
      education: current.education.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeEducation(id: string) {
    setResume((current) => ({
      ...current,
      education: current.education.filter((item) => item.id !== id),
    }));
    setToast("Formação removida.");
  }

  function addLanguage() {
    setResume((current) => ({
      ...current,
      languages: [
        ...current.languages,
        { id: createId("lang"), name: "", level: "Intermediário" },
      ],
    }));
  }

  function updateLanguage(id: string, field: keyof Language, value: string) {
    setResume((current) => ({
      ...current,
      languages: current.languages.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeLanguage(id: string) {
    setResume((current) => ({
      ...current,
      languages: current.languages.filter((item) => item.id !== id),
    }));
  }

  function generateProfessionalSummary() {
    updatePersonal("summary", generateSummary(resume, careerTarget));
    setToast("Resumo criado pelo assistente inteligente.");
  }

  function improveExperience(experience: Experience) {
    updateExperience(
      experience.id,
      "description",
      polishExperience(experience.description, experience.role),
    );
    setToast("Texto aprimorado sem inventar resultados.");
  }

  function loadSample() {
    setResume(sampleResume);
    setCareerTarget("Especialista em Marketing Digital");
    setJobDescription("");
    setTheme("aurora");
    setActiveView("editor");
    setToast("Exemplo profissional carregado.");
  }

  function resetResume() {
    setResume(emptyResume);
    setJobDescription("");
    setCareerTarget("");
    setTheme("aurora");
    setShowReset(false);
    setActiveView("editor");
    setToast("Novo currículo iniciado.");
  }

  async function copyResume() {
    const text = resumeToPlainText(resume);
    if (!text) {
      setToast("Preencha o currículo antes de copiar.");
      return;
    }
    await navigator.clipboard.writeText(text);
    setToast("Currículo copiado como texto.");
  }

  async function shareResume() {
    const text = resumeToPlainText(resume);
    if (!text) {
      setToast("Preencha o currículo antes de compartilhar.");
      return;
    }
    if (navigator.share) {
      await navigator.share({
        title: `${resume.personal.name || "Meu currículo"} — Vitae AI`,
        text,
      });
      return;
    }
    await navigator.clipboard.writeText(text);
    setToast("Texto copiado para você compartilhar.");
  }

  function exportPdf() {
    setActiveView("preview");
    window.setTimeout(() => window.print(), 120);
  }

  function downloadBackup() {
    const content = JSON.stringify(resume, null, 2);
    const blob = new Blob([content], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName =
      resume.personal.name
        .toLocaleLowerCase("pt-BR")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "curriculo";
    link.href = url;
    link.download = `${safeName}-vitae-ai.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast("Backup baixado.");
  }

  function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Resume;
        if (!parsed.personal || !Array.isArray(parsed.experiences)) {
          throw new Error("Formato inválido");
        }
        setResume(parsed);
        setToast("Backup restaurado.");
      } catch {
        setToast("Esse arquivo não é um backup válido do Vitae AI.");
      } finally {
        event.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  async function installApp() {
    if (!installPrompt) {
      setToast("No celular, use o menu do navegador e escolha “Adicionar à tela inicial”.");
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setToast("Vitae AI instalado.");
    setInstallPrompt(null);
  }

  function applySuggestion(id: string) {
    if (id === "summary") {
      generateProfessionalSummary();
      return;
    }
    if (id === "experience" && resume.experiences.length) {
      improveExperience(resume.experiences[0]);
      return;
    }
    const targetSection =
      id === "education"
        ? "education"
        : id === "skills"
          ? "skills"
          : "personal";
    setOpenSection(targetSection);
    setActiveView("editor");
    setToast("Seção aberta para completar.");
  }

  return (
    <main className="app-shell">
      <aside className="desktop-sidebar">
        <div className="brand-lockup">
          <span className="brand-symbol">V</span>
          <span>
            <strong>Vitae</strong>
            <small>AI CURRICULUM STUDIO</small>
          </span>
        </div>
        <nav aria-label="Áreas do aplicativo">
          <button
            className={activeView === "editor" ? "active" : ""}
            onClick={() => setActiveView("editor")}
          >
            <span>01</span>
            Criar currículo
          </button>
          <button
            className={activeView === "ai" ? "active" : ""}
            onClick={() => setActiveView("ai")}
          >
            <span>02</span>
            Revisão inteligente
          </button>
          <button
            className={activeView === "preview" ? "active" : ""}
            onClick={() => setActiveView("preview")}
          >
            <span>03</span>
            Visualizar
          </button>
        </nav>
        <div className="privacy-card">
          <span className="privacy-icon">◎</span>
          <strong>Privado por padrão</strong>
          <p>Seus dados ficam salvos apenas neste aparelho.</p>
        </div>
        <button className="install-sidebar" onClick={installApp}>
          <span>↓</span> Instalar aplicativo
        </button>
      </aside>

      <section className="app-content">
        <header className="mobile-header">
          <div className="brand-lockup">
            <span className="brand-symbol">V</span>
            <span>
              <strong>Vitae</strong>
              <small>AI STUDIO</small>
            </span>
          </div>
          <button className="round-button" onClick={installApp} aria-label="Instalar aplicativo">
            ↓
          </button>
        </header>

        <header className="topbar">
          <div>
            <span className="status-dot" />
            <span>Salvamento automático ativo</span>
          </div>
          <div className="topbar-actions">
            <button className="ghost-button" onClick={loadSample}>Ver exemplo</button>
            <button className="ghost-button" onClick={() => setShowReset(true)}>Novo</button>
            <button className="primary-button" onClick={exportPdf}>Baixar PDF</button>
          </div>
        </header>

        <div className="progress-strip">
          <div>
            <span>CURRÍCULO EM CONSTRUÇÃO</span>
            <strong>{progress}% completo</strong>
          </div>
          <div className="progress-track" aria-label={`${progress}% do currículo preenchido`}>
            <i style={{ width: `${progress}%` }} />
          </div>
        </div>

        <div className={`workspace active-${activeView}`}>
          <section className="editor-view" aria-label="Editor de currículo">
            <div className="view-heading">
              <div>
                <p className="eyebrow">CONSTRUTOR INTELIGENTE</p>
                <h1>Conte sua trajetória.<br /><span>O resto ganha forma.</span></h1>
              </div>
              <span className="step-chip">ETAPA {openSection === "personal" ? "1" : openSection === "summary" ? "2" : openSection === "experience" ? "3" : openSection === "education" ? "4" : "5"} DE 5</span>
            </div>

            <div className="editor-sections">
              <article className={`editor-section ${openSection === "personal" ? "open" : ""}`}>
                <button className="section-toggle" onClick={() => setOpenSection("personal")} aria-expanded={openSection === "personal"}>
                  <span className="section-number">01</span>
                  <span><strong>Identidade profissional</strong><small>Nome, cargo e contatos</small></span>
                  <b>{openSection === "personal" ? "−" : "+"}</b>
                </button>
                {openSection === "personal" && (
                  <div className="section-content">
                    <div className="field-grid">
                      <label className="wide">Nome completo<input value={resume.personal.name} onChange={(event) => updatePersonal("name", event.target.value)} placeholder="Ex.: Mariana Alves" autoComplete="name" /></label>
                      <label className="wide">Título profissional<input value={resume.personal.title} onChange={(event) => updatePersonal("title", event.target.value)} placeholder="Ex.: Analista Financeiro" /></label>
                      <label>E-mail<input type="email" value={resume.personal.email} onChange={(event) => updatePersonal("email", event.target.value)} placeholder="voce@email.com" autoComplete="email" /></label>
                      <label>Telefone<input value={resume.personal.phone} onChange={(event) => updatePersonal("phone", event.target.value)} placeholder="(11) 99999-0000" inputMode="tel" autoComplete="tel" /></label>
                      <label>Cidade<input value={resume.personal.city} onChange={(event) => updatePersonal("city", event.target.value)} placeholder="Cidade, UF" /></label>
                      <label>LinkedIn<input value={resume.personal.linkedin} onChange={(event) => updatePersonal("linkedin", event.target.value)} placeholder="linkedin.com/in/voce" /></label>
                      <label className="wide">Portfólio ou site<input value={resume.personal.portfolio} onChange={(event) => updatePersonal("portfolio", event.target.value)} placeholder="seusite.com.br" /></label>
                    </div>
                    <button className="next-button" onClick={() => setOpenSection("summary")}>Continuar para o resumo <span>→</span></button>
                  </div>
                )}
              </article>

              <article className={`editor-section ${openSection === "summary" ? "open" : ""}`}>
                <button className="section-toggle" onClick={() => setOpenSection("summary")} aria-expanded={openSection === "summary"}>
                  <span className="section-number">02</span>
                  <span><strong>Resumo profissional</strong><small>Seu valor em poucas linhas</small></span>
                  <b>{openSection === "summary" ? "−" : "+"}</b>
                </button>
                {openSection === "summary" && (
                  <div className="section-content">
                    <label>Objetivo de carreira<input value={careerTarget} onChange={(event) => setCareerTarget(event.target.value)} placeholder="Ex.: Coordenação Administrativa" /></label>
                    <label>Resumo<textarea value={resume.personal.summary} onChange={(event) => updatePersonal("summary", event.target.value)} rows={6} maxLength={620} placeholder="Conte sua experiência, competências e objetivo profissional." /></label>
                    <div className="field-foot">
                      <span>{resume.personal.summary.length}/620 caracteres</span>
                      <button className="ai-button" onClick={generateProfessionalSummary}>✦ Gerar com IA local</button>
                    </div>
                  </div>
                )}
              </article>

              <article className={`editor-section ${openSection === "experience" ? "open" : ""}`}>
                <button className="section-toggle" onClick={() => setOpenSection("experience")} aria-expanded={openSection === "experience"}>
                  <span className="section-number">03</span>
                  <span><strong>Experiência</strong><small>Cargos, projetos e resultados</small></span>
                  <b>{openSection === "experience" ? "−" : "+"}</b>
                </button>
                {openSection === "experience" && (
                  <div className="section-content">
                    {resume.experiences.map((experience, index) => (
                      <div className="repeat-card" key={experience.id}>
                        <div className="repeat-heading">
                          <strong>Experiência {index + 1}</strong>
                          <button onClick={() => removeExperience(experience.id)} aria-label={`Remover experiência ${index + 1}`}>×</button>
                        </div>
                        <div className="field-grid">
                          <label>Cargo<input value={experience.role} onChange={(event) => updateExperience(experience.id, "role", event.target.value)} placeholder="Seu cargo" /></label>
                          <label>Empresa<input value={experience.company} onChange={(event) => updateExperience(experience.id, "company", event.target.value)} placeholder="Nome da empresa" /></label>
                          <label>Início<input type="month" value={experience.start} onChange={(event) => updateExperience(experience.id, "start", event.target.value)} /></label>
                          <label>Fim<input type="month" value={experience.end} onChange={(event) => updateExperience(experience.id, "end", event.target.value)} disabled={experience.current} /></label>
                          <label className="checkbox-label wide"><input type="checkbox" checked={experience.current} onChange={(event) => updateExperience(experience.id, "current", event.target.checked)} /> Trabalho aqui atualmente</label>
                          <label className="wide">Principais atividades e resultados<textarea value={experience.description} onChange={(event) => updateExperience(experience.id, "description", event.target.value)} rows={5} placeholder="Ex.: Planejei campanhas, organizei processos e apoiei decisões..." /></label>
                        </div>
                        <button className="inline-ai" onClick={() => improveExperience(experience)}>✦ Melhorar descrição com IA</button>
                      </div>
                    ))}
                    <button className="add-button" onClick={addExperience}>＋ Adicionar experiência</button>
                  </div>
                )}
              </article>

              <article className={`editor-section ${openSection === "education" ? "open" : ""}`}>
                <button className="section-toggle" onClick={() => setOpenSection("education")} aria-expanded={openSection === "education"}>
                  <span className="section-number">04</span>
                  <span><strong>Formação</strong><small>Estudos e especializações</small></span>
                  <b>{openSection === "education" ? "−" : "+"}</b>
                </button>
                {openSection === "education" && (
                  <div className="section-content">
                    {resume.education.map((education, index) => (
                      <div className="repeat-card" key={education.id}>
                        <div className="repeat-heading">
                          <strong>Formação {index + 1}</strong>
                          <button onClick={() => removeEducation(education.id)} aria-label={`Remover formação ${index + 1}`}>×</button>
                        </div>
                        <div className="field-grid">
                          <label className="wide">Curso<input value={education.course} onChange={(event) => updateEducation(education.id, "course", event.target.value)} placeholder="Ex.: Administração" /></label>
                          <label className="wide">Instituição<input value={education.institution} onChange={(event) => updateEducation(education.id, "institution", event.target.value)} placeholder="Nome da instituição" /></label>
                          <label>Início<input value={education.start} onChange={(event) => updateEducation(education.id, "start", event.target.value)} placeholder="2020" inputMode="numeric" /></label>
                          <label>Conclusão<input value={education.end} onChange={(event) => updateEducation(education.id, "end", event.target.value)} placeholder="2024" inputMode="numeric" /></label>
                        </div>
                      </div>
                    ))}
                    <button className="add-button" onClick={addEducation}>＋ Adicionar formação</button>
                  </div>
                )}
              </article>

              <article className={`editor-section ${openSection === "skills" ? "open" : ""}`}>
                <button className="section-toggle" onClick={() => setOpenSection("skills")} aria-expanded={openSection === "skills"}>
                  <span className="section-number">05</span>
                  <span><strong>Competências e extras</strong><small>Habilidades, idiomas e cursos</small></span>
                  <b>{openSection === "skills" ? "−" : "+"}</b>
                </button>
                {openSection === "skills" && (
                  <div className="section-content">
                    <label>Competências <small className="label-hint">Separe por vírgulas</small><textarea value={resume.skills.join(", ")} onChange={(event) => setResume((current) => ({ ...current, skills: event.target.value.split(",").map((item) => item.trim()).filter(Boolean) }))} rows={3} placeholder="Excel, Liderança, Atendimento, Power BI..." /></label>
                    <label>Certificações <small className="label-hint">Separe por vírgulas</small><textarea value={resume.certifications.join(", ")} onChange={(event) => setResume((current) => ({ ...current, certifications: event.target.value.split(",").map((item) => item.trim()).filter(Boolean) }))} rows={3} placeholder="Curso de Excel Avançado, Certificação Scrum..." /></label>
                    <div className="language-list">
                      <div className="list-title"><strong>Idiomas</strong><button onClick={addLanguage}>＋ Adicionar</button></div>
                      {resume.languages.map((language) => (
                        <div className="language-row" key={language.id}>
                          <input aria-label="Idioma" value={language.name} onChange={(event) => updateLanguage(language.id, "name", event.target.value)} placeholder="Idioma" />
                          <select aria-label="Nível do idioma" value={language.level} onChange={(event) => updateLanguage(language.id, "level", event.target.value)}>
                            <option>Básico</option><option>Intermediário</option><option>Avançado</option><option>Fluente</option><option>Nativo</option>
                          </select>
                          <button onClick={() => removeLanguage(language.id)} aria-label={`Remover idioma ${language.name || ""}`}>×</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            </div>
          </section>

          <section className="ai-view" aria-label="Revisão inteligente">
            <div className="view-heading ai-heading">
              <div>
                <p className="eyebrow">VITAE INTELLIGENCE</p>
                <h1>Clareza para contar<br /><span>o que você faz de melhor.</span></h1>
              </div>
            </div>

            <div className="score-card">
              <div className="score-ring" style={{ "--score": `${analysis.score * 3.6}deg` } as React.CSSProperties}>
                <span><strong>{analysis.score}</strong><small>/100</small></span>
              </div>
              <div>
                <p className="eyebrow">FORÇA DO CURRÍCULO</p>
                <h2>{analysis.score >= 85 ? "Excelente base" : analysis.score >= 65 ? "Bom caminho" : "Vamos fortalecer"}</h2>
                <p>A nota considera clareza, completude, relevância e leitura por recrutadores.</p>
              </div>
            </div>

            <div className="ai-tool-card">
              <div className="ai-tool-heading">
                <span>✦</span>
                <div><strong>Resumo profissional</strong><small>Gere uma primeira versão sem inventar informações.</small></div>
              </div>
              <label>Qual vaga ou cargo você busca?<input value={careerTarget} onChange={(event) => setCareerTarget(event.target.value)} placeholder="Ex.: Supervisor de Logística" /></label>
              <button className="primary-button full-button" onClick={generateProfessionalSummary}>Criar resumo inteligente</button>
            </div>

            <div className="suggestions-block">
              <div className="block-heading"><div><p className="eyebrow">REVISÃO GUIADA</p><h2>Próximos ajustes</h2></div><span>{analysis.suggestions.length} sinais</span></div>
              <div className="suggestion-list">
                {analysis.suggestions.map((suggestion) => (
                  <article className={`suggestion-card ${suggestion.tone}`} key={suggestion.id}>
                    <i />
                    <div><strong>{suggestion.title}</strong><p>{suggestion.text}</p></div>
                    {suggestion.id !== "ready" && <button onClick={() => applySuggestion(suggestion.id)}>Ajustar</button>}
                  </article>
                ))}
              </div>
            </div>

            <div className="job-card">
              <div className="block-heading">
                <div><p className="eyebrow">ADERÊNCIA À VAGA</p><h2>Compare palavras-chave</h2></div>
                {analysis.comparison.total > 0 && <strong className="match-score">{analysis.comparison.score}%</strong>}
              </div>
              <p>Cole a descrição de uma vaga. A análise acontece somente neste aparelho.</p>
              <textarea value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} rows={7} placeholder="Cole aqui os requisitos e responsabilidades da vaga..." />
              {analysis.comparison.total > 0 && (
                <div className="keyword-result">
                  <div><span>Encontradas</span><p>{analysis.comparison.matched.length ? analysis.comparison.matched.slice(0, 8).map((word) => <b className="matched" key={word}>{word}</b>) : <small>Nenhuma palavra relevante encontrada ainda.</small>}</p></div>
                  <div><span>Considere incluir, se for verdadeiro</span><p>{analysis.comparison.missing.slice(0, 8).map((word) => <b className="missing" key={word}>{word}</b>)}</p></div>
                </div>
              )}
            </div>
          </section>

          <section className="preview-view" aria-label="Pré-visualização do currículo">
            <div className="preview-toolbar">
              <div>
                <p className="eyebrow">PRÉ-VISUALIZAÇÃO</p>
                <h2>Escolha sua apresentação</h2>
              </div>
              <div className="template-selector" aria-label="Modelos de currículo">
                <button className={theme === "aurora" ? "selected" : ""} onClick={() => setTheme("aurora")}><i className="swatch aurora" />Aurora</button>
                <button className={theme === "executive" ? "selected" : ""} onClick={() => setTheme("executive")}><i className="swatch executive" />Executivo</button>
                <button className={theme === "minimal" ? "selected" : ""} onClick={() => setTheme("minimal")}><i className="swatch minimal" />Minimal</button>
              </div>
            </div>

            <div className="resume-stage">
              <article className={`resume-document theme-${theme}`} id="resume-preview">
                <header className="resume-header">
                  <div className="resume-monogram">{resume.personal.name ? resume.personal.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toLocaleUpperCase("pt-BR") : "CV"}</div>
                  <div>
                    <h1>{resume.personal.name || "Seu nome completo"}</h1>
                    <p>{resume.personal.title || "Seu título profissional"}</p>
                  </div>
                </header>
                <div className="resume-contact">
                  {[resume.personal.email || "seuemail@exemplo.com", resume.personal.phone || "(00) 00000-0000", resume.personal.city || "Cidade, UF"].map((item) => <span key={item}>{item}</span>)}
                  {resume.personal.linkedin && <span>{resume.personal.linkedin}</span>}
                  {resume.personal.portfolio && <span>{resume.personal.portfolio}</span>}
                </div>
                <div className="resume-body">
                  <div className="resume-main">
                    <section>
                      <h2>Perfil profissional</h2>
                      <p>{resume.personal.summary || "Escreva ou gere um resumo profissional para apresentar sua experiência, competências e objetivo de carreira."}</p>
                    </section>
                    <section>
                      <h2>Experiência</h2>
                      {resume.experiences.length ? resume.experiences.map((experience) => (
                        <article className="resume-item" key={experience.id}>
                          <div className="resume-item-heading">
                            <div><h3>{experience.role || "Cargo"}</h3><strong>{experience.company || "Empresa"}</strong></div>
                            <span>{monthLabel(experience.start)}{experience.start && " — "}{experience.current ? "atual" : monthLabel(experience.end)}</span>
                          </div>
                          <ul>{splitDescription(experience.description).map((item) => <li key={item}>{item}</li>)}</ul>
                        </article>
                      )) : <p className="resume-placeholder">Adicione experiências profissionais, projetos ou trabalhos voluntários.</p>}
                    </section>
                  </div>
                  <aside className="resume-side">
                    <section>
                      <h2>Competências</h2>
                      {resume.skills.length ? <div className="resume-skills">{resume.skills.map((skill) => <span key={skill}>{skill}</span>)}</div> : <p className="resume-placeholder">Adicione suas principais competências.</p>}
                    </section>
                    <section>
                      <h2>Formação</h2>
                      {resume.education.length ? resume.education.map((item) => (
                        <article className="resume-side-item" key={item.id}><h3>{item.course || "Curso"}</h3><p>{item.institution || "Instituição"}</p><span>{item.start}{item.start && item.end && " — "}{item.end}</span></article>
                      )) : <p className="resume-placeholder">Sua formação aparecerá aqui.</p>}
                    </section>
                    {resume.languages.length > 0 && <section><h2>Idiomas</h2>{resume.languages.map((item) => <article className="resume-side-item compact" key={item.id}><h3>{item.name || "Idioma"}</h3><p>{item.level}</p></article>)}</section>}
                    {resume.certifications.length > 0 && <section><h2>Certificações</h2>{resume.certifications.map((item) => <p className="resume-certificate" key={item}>{item}</p>)}</section>}
                  </aside>
                </div>
              </article>
            </div>

            <div className="preview-actions">
              <button className="ghost-button" onClick={copyResume}>Copiar texto</button>
              <button className="ghost-button" onClick={shareResume}>Compartilhar</button>
              <button className="ghost-button" onClick={downloadBackup}>Salvar backup</button>
              <button className="ghost-button" onClick={() => fileInputRef.current?.click()}>Importar backup</button>
              <button className="primary-button" onClick={exportPdf}>Baixar PDF</button>
              <input ref={fileInputRef} className="hidden-input" type="file" accept="application/json,.json" onChange={importBackup} />
            </div>
          </section>
        </div>
      </section>

      <nav className="bottom-navigation" aria-label="Navegação mobile">
        <button className={activeView === "editor" ? "active" : ""} onClick={() => setActiveView("editor")}><span>▤</span>Criar</button>
        <button className={activeView === "ai" ? "active" : ""} onClick={() => setActiveView("ai")}><span>✦</span>Revisar IA</button>
        <button className={activeView === "preview" ? "active" : ""} onClick={() => setActiveView("preview")}><span>◫</span>Currículo</button>
      </nav>

      {showReset && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowReset(false)}>
          <section className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="reset-title">
            <span className="modal-symbol">↺</span>
            <p className="eyebrow">NOVO CURRÍCULO</p>
            <h2 id="reset-title">Começar do zero?</h2>
            <p>O currículo atual será substituído. Baixe um backup antes se quiser recuperá-lo depois.</p>
            <div><button className="ghost-button" onClick={() => setShowReset(false)}>Cancelar</button><button className="danger-button" onClick={resetResume}>Sim, começar novo</button></div>
          </section>
        </div>
      )}

      {toast && <div className="toast" role="status" aria-live="polite"><span>✓</span>{toast}</div>}
    </main>
  );
}
