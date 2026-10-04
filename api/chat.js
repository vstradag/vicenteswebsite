import Groq from "groq-sdk";
import { vicenteKnowledge } from "../src/data/vicenteKnowledge.js";
import { publications, findRelevantPublications } from "../src/data/publications.js";

const DEFAULT_MODEL = "openai/gpt-oss-120b";
const FALLBACK_MODEL = "openai/gpt-oss-20b";
const UNAVAILABLE_MESSAGE = "The AI assistant is temporarily unavailable. Please try again in a moment.";

function providerErrorCode(err) {
  return err?.error?.error?.code || err?.error?.code || err?.code;
}

// A retired model should not take the whole chat offline. Only retry model
// availability errors; authentication, permissions and quota errors need attention.
async function createCompletion(groq, options) {
  const model = process.env.GROQ_MODEL?.trim() || DEFAULT_MODEL;
  const fallback = process.env.GROQ_FALLBACK_MODEL?.trim() || FALLBACK_MODEL;
  try {
    return await groq.chat.completions.create({ ...options, model });
  } catch (err) {
    const code = providerErrorCode(err);
    if (
      model === fallback ||
      !["model_not_found", "model_decommissioned"].includes(code)
    ) {
      throw err;
    }
    console.warn("Chat model unavailable; using fallback", { model, fallback, code });
    return groq.chat.completions.create({ ...options, model: fallback });
  }
}

/** Convert knowledge object to LLM-ready text. Extend when adding new modules. */
function formatKnowledgeForPrompt(knowledge) {
  const lines = [];

  if (knowledge.summary) lines.push(`SUMMARY\n${knowledge.summary}\n`);

  if (knowledge.researchAreas?.length)
    lines.push(
      `RESEARCH AREAS\n${knowledge.researchAreas.join("; ")}\n`
    );

  if (knowledge.methods?.length)
    lines.push(`METHODS & TOOLS\n${knowledge.methods.join("; ")}\n`);

  if (knowledge.roles?.length) {
    const roleEntries = knowledge.roles.map(
      (r) =>
        `- ${r.title}, ${r.institution} (${r.period}, ${r.location}): ${r.description}`
    );
    lines.push(`RESEARCH EXPERIENCE\n${roleEntries.join("\n")}\n`);
  }

  if (knowledge.teaching?.length) {
    const teachEntries = knowledge.teaching.map(
      (t) => `- ${t.role}, ${t.institution} (${t.period}): ${t.description}`
    );
    lines.push(`TEACHING\n${teachEntries.join("\n")}\n`);
  }

  if (knowledge.education?.length) {
    const eduEntries = knowledge.education.map(
      (e) =>
        `- ${e.degree}, ${e.institution} (${e.period}). Supervisor: ${e.supervisor}. Thesis: ${e.thesis}`
    );
    lines.push(`EDUCATION\n${eduEntries.join("\n")}\n`);
  }

  if (knowledge.grants?.length) {
    const grantEntries = knowledge.grants.map((g) => {
      let s = `- ${g.role}: ${g.name} (${g.period})`;
      if (g.amount) s += `, ${g.amount}`;
      if (g.description) s += `. ${g.description}`;
      return s;
    });
    lines.push(`GRANTS & AWARDS\n${grantEntries.join("\n")}\n`);
  }

  if (knowledge.supervision?.length)
    lines.push(`SUPERVISION & MENTORSHIP\n${knowledge.supervision.join("\n")}\n`);

  if (knowledge.languages?.length)
    lines.push(`LANGUAGES\n${knowledge.languages.join("; ")}\n`);

  if (knowledge.collaboration)
    lines.push(`COLLABORATION\n${knowledge.collaboration}`);

  if (knowledge.contact) {
    const c = knowledge.contact;
    lines.push(
      `CONTACT (always include when discussing collaboration, supervision, or how to reach Vicente)\n` +
        `Email: ${c.email}\n` +
        `Send proposal (click to open email): ${c.mailtoProposal}\n` +
        `LinkedIn: ${c.linkedin}\n` +
        `Portfolio: ${c.portfolio}`
    );
  }

  return lines.join("\n").trim();
}

/** Broader triggers: research, work, projects, interests, etc. */
function shouldInjectPublicationContext(userMessage) {
  const q = userMessage.toLowerCase();
  const triggers = [
    "paper", "papers", "publication", "publications", "publish", "published",
    "journal", "doi", "article", "articles", "thesis", "chapter",
    "study", "studies", "work on", "wrote about",
    "research", "researches", "researcher", "focus", "focuses",
    "interest", "interests", "project", "projects",
    "key publication", "key publications", "eye-tracking", "collaboration",
  ];
  return triggers.some((term) => q.includes(term));
}

function formatPublicationContext(userMessage) {
  // I retrieve only the most relevant publications for the current question.
  const relevant = findRelevantPublications(userMessage, 5);

  // I fall back to a small featured subset if the question is about publications
  // but my lightweight matcher finds nothing useful.
  const fallback = publications.slice(0, 5);

  const selected = relevant.length > 0 ? relevant : fallback;

  return selected
    .map((pub, index) => {
      const doiLine = pub.doiUrl ? `DOI URL: ${pub.doiUrl}` : "DOI URL: not available";

      return `${index + 1}. ${pub.title}
Authors: ${(pub.authors || []).join(", ")}
Year: ${pub.year}
Journal: ${pub.journal}
Summary: ${pub.summary}
Topics: ${(pub.topics || []).join(", ")}
Recommended for: ${pub.recommendedFor || "General visitors"}
${doiLine}`;
    })
    .join("\n\n");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      console.error("Chat configuration error: GROQ_API_KEY is not set");
      return res.status(503).json({ error: UNAVAILABLE_MESSAGE });
    }

    const { messages } = req.body ?? {};

    if (
      !Array.isArray(messages) ||
      messages.length === 0 ||
      messages.some((message) =>
        !message ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" ||
        !message.content.trim()
      ) ||
      messages[messages.length - 1].role !== "user"
    ) {
      return res
        .status(400)
        .json({ error: "Please send a valid chat message." });
    }

    // I extract the latest user message because I use it to decide
    // whether publication context should be injected.
    const lastUserMessage =
      [...messages].reverse().find((m) => m?.role === "user")?.content?.trim() || "";

    const publicationContext = shouldInjectPublicationContext(lastUserMessage)
      ? formatPublicationContext(lastUserMessage)
      : "";

    const systemPrompt = `You are Vicente's Research Assistant.

Base knowledge about Vicente:
${formatKnowledgeForPrompt(vicenteKnowledge)}

${
  publicationContext
    ? `Relevant publications for this question:
${publicationContext}`
    : ""
}

Rules:
- Be concise, clear, and helpful. Keep replies under 150 words unless the visitor explicitly asks for more detail.
- This widget displays plain text and automatically links URLs. Use short paragraphs or simple bullet points. Do not use Markdown tables, headings, bold markers, HTML, or Markdown-style links. Put each URL or mailto link on its own line without surrounding punctuation.
- Answer only from the provided knowledge and publication context. If a detail is missing, briefly say it is not confirmed and invite the visitor to contact Vicente or check https://scholar.google.com/citations?user=0YSmKi4AAAAJ for more.
- For current-project questions, distinguish dated roles and grants from general research interests or past publications. Never invent project names, current progress, study locations, completion dates, future timelines, or links between separate projects. Do not claim an older grant or published study is an ongoing project without explicit support in the provided knowledge.
- When discussing a publication, use only the exact DOI URL provided in the publication context. If "DOI URL: not available" is shown, do not invent or guess a link; simply mention the title and suggest checking Google Scholar for the latest.
- When discussing collaboration opportunities, ALWAYS include: (1) Vicente's email vicente.estrada.go@gmail.com, (2) the mailto link mailto:vicente.estrada.go@gmail.com?subject=Collaboration%20Proposal so visitors can click to open their email client with a proposal subject, and (3) LinkedIn https://www.linkedin.com/in/vicentesg/. Invite them to send a proposal.
- Do not invent papers, DOIs, journals, affiliations, dates, or results.`;

    const groq = new Groq({ apiKey, timeout: 20_000, maxRetries: 0 });

    const completion = await createCompletion(groq, {
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        ...messages.map(({ role, content }) => ({ role, content })),
      ],
      temperature: 0.3,
    });

    const content = completion.choices?.[0]?.message?.content;
    const reply = typeof content === "string" ? content.trim() : "";
    if (!reply) {
      console.error("Chat provider returned an empty response");
      return res.status(502).json({ error: UNAVAILABLE_MESSAGE });
    }

    return res.status(200).json({ reply });
  } catch (err) {
    // Keep diagnostics server-side without logging API keys or conversation text.
    console.error("Chat request failed", { status: err?.status, code: providerErrorCode(err), name: err?.name });
    const rateLimited = err?.status === 429;
    return res.status(rateLimited ? 429 : 503).json({
      error: rateLimited
        ? "The AI assistant is busy. Please wait a moment and try again."
        : UNAVAILABLE_MESSAGE,
    });
  }
}
