---
type: standard
category: standards
keywords: [geo, generative-engine-optimization, seo, citations, schema-markup, e-e-a-t, external-documentation, dialtone-documentation, llms-txt, content-freshness]
ai_summary: GEO principles for optimizing Dialtone's public documentation to be cited by external AI search engines like ChatGPT and Perplexity.
last_updated: 2026-12-19
last_verified: 2026-12-14
---

# External GEO (Generative Engine Optimization)

> **Principles for optimizing public-facing Dialtone documentation for external AI search engines**

**GEO** (Generative Engine Optimization) is the practice of optimizing content for external AI-powered search engines (ChatGPT, Perplexity, Google AI Overviews) to cite your content in generated responses.

**Key difference from internal AI standards:**

- **Internal AI Standards** (`standard-ai-documentation.md`): For AI assistants working in this repository
- **External GEO** (this file): For public-facing documentation meant to be discovered by external AI search

> **Platforms differ.** ChatGPT and Perplexity share only ~11% of cited domains — they pick sources via different signals. ChatGPT draws on training data supplemented by search, and leans on Wikipedia (~48% of its top cites). Perplexity searches the web in real time for every query, and leans on Reddit (~47% of its top cites) and pages that front-load the answer. The principles in this standard are general; platform-specific tactics change too fast to embed here. See the [Averi B2B SaaS Citation Benchmarks Report 2026](https://www.averi.ai/how-to/chatgpt-vs.-perplexity-vs.-google-ai-mode-the-b2b-saas-citation-benchmarks-report-(2026)) for current per-platform data.

---

## When to Apply

Apply GEO principles to:

- Public-facing documentation site (dialtone.dialpad.com)
- Component documentation pages
- Design guidelines and best practices
- Technical content meant to be cited by ChatGPT, Perplexity, etc.
- Blog posts, tutorials, and educational content

**Do NOT apply to:**

- Internal contributor and agent docs in `packages/dialtone-docs/src/content/` (use `standard-ai-documentation.md`)
- Private repository documentation
- Internal technical specs
- Planning and process documents

---

## Core GEO Principles

### 1. Citations & Authority

**What:** Link to credible sources (.edu, .gov, peer-reviewed research, established industry publications)

**Why:** AI engines prioritize content that demonstrates research rigor and factual grounding. Content with citations gets cited more frequently.

**Example:**

```markdown
According to [web.dev's Web Vitals guide](https://web.dev/articles/vitals),
Core Web Vitals measure user experience through LCP, INP, and CLS metrics.

Based on [WCAG 2.2 Success Criterion 2.5.8, Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html),
pointer targets must be at least 24 by 24 CSS pixels, with exceptions for spacing, inline targets and a few other cases.
```

**How to apply:**

- Link to W3C standards for web technologies
- Reference WCAG guidelines for accessibility
- Cite official Vue.js, CSS, and JavaScript documentation
- Link to peer-reviewed research for design claims
- Reference MDN Web Docs for web platform features

---

### 2. E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness)

**What:** Demonstrate expertise through author bios, consistent updates, and transparent sourcing

**Why:** AI engines evaluate content quality using E-E-A-T signals from SEO

**Example:**

```markdown
**Author:** Dialtone Team, Dialpad Design Systems (5+ years maintaining design system)
**Last Updated:** January 2026
**Version:** 9.157.0
**Sources:** Based on [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
and [Material Design accessibility guidance](https://m3.material.io/foundations/designing/overview)
```

**How to apply:**

- Include "Dialtone Team" as collective author
- Add "Last Updated" dates to all public docs
- Link version numbers to changelog
- Cite authoritative sources (W3C, WCAG, official framework docs)
- Show consistent maintenance (regular updates)

---

### 3. Fact Density

**What:** Include statistics, data points, and specific facts every 150-200 words

**Why:** Fact-dense content is perceived as more authoritative and informative

**How to apply:**

- Include component, utility class and design token counts only when you count them from source at the version you're documenting, and say what you counted (components: the entries in `common/components_list.js`). Don't copy a count from another page.
- Show adoption metrics when available
- Include version numbers and release cadence
- Reference test coverage percentages

---

### 4. Direct Answers

**What:** Provide clear, concise answers in the first 40-60 words

**Why:** AI engines extract direct answers to include in generated responses

**How to apply:**

- Lead with direct definition (first 40-60 words)
- Follow with technical details
- Include code examples after the answer
- Use question headings (## What is...? ## How do I...?)

---

### 5. Schema Markup

**What:** Implement structured data using JSON-LD or Schema.org vocabulary

**Why:** Helps AI engines parse and understand content structure

**Example for VuePress component pages:**

```html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "TechArticle",
  "headline": "Button Component - Dialtone Design System",
  "description": "Vue 3 button component with accessibility built-in",
  "author": {
    "@type": "Organization",
    "name": "Dialtone Team",
    "url": "https://dialtone.dialpad.com"
  },
  "datePublished": "2024-01-15",
  "dateModified": "2026-01-15",
  "publisher": {
    "@type": "Organization",
    "name": "Dialpad",
    "url": "https://dialpad.com"
  },
  "about": {
    "@type": "SoftwareSourceCode",
    "name": "@dialpad/dialtone-vue",
    "programmingLanguage": "Vue"
  }
}
</script>
```

Bump `dateModified` only on substantive content updates — not on formatting, typo fixes, or `last_verified` bumps that don't change reader-facing content. Google's Search Quality Rater Guidelines rate pages with fake dates that make old content look new as Low or Lowest ([Search Engine Journal](https://www.searchenginejournal.com/googles-rater-guidelines-add-guidance-on-old-pages-fake-dates/601118/)).

---

### 6. Semantic Coverage

**What:** Comprehensively cover topics with related concepts, FAQs, and examples

**Why:** AI engines favor complete, authoritative content over shallow material

When documenting a component, include:

- Component overview and purpose
- Installation instructions
- Props/API reference (auto-generated from vue-docgen-api)
- Usage examples (multiple variants)
- Accessibility guidelines
- Common patterns and recipes
- Related components
- Migration guides (if replacing older component)
- Troubleshooting and FAQ sections

---

### 7. llms.txt and llms-full.txt

**What:** Publish a machine-readable site index at `/llms.txt` (table of contents) and `/llms-full.txt` (full content dump) at the site root.

**Why:** Coding assistants and agent tooling are the clearest users of these files. Tools like Cursor and GitHub Copilot can be pointed at a site's docs and pull in `llms-full.txt` for complete context. Agent tooling (including MCP servers) uses `llms.txt` for orientation and `llms-full.txt` for deeper retrieval. General-purpose chatbots (Claude, ChatGPT) use them when a user or tool provides them, but don't usually discover and fetch them on their own ([llms-txt.io](https://llms-txt.io/blog/llms-txt-and-llms-full-txt)). The docs build calls `scripts/lib/generate-llms.mjs` from `generate-raw-markdown.mjs` to generate both files from the same Markdown pages. VuePress copies them from `public/` to `dist/`.

**llms.txt vs llms-full.txt:**

| File | Size | Who uses it | Content |
| ---- | ---- | ----------- | ------- |
| `/llms.txt` | Small | Agent tooling and MCP servers, for orientation | Table of contents — project title, description, and one line per raw Markdown page with URL |
| `/llms-full.txt` | Large | Coding assistants and agent tooling needing full context | Full content of the same pages, token-friendly |

**How to apply:**

- When adding a section, update `SECTIONS` in `generate-raw-markdown.mjs` and `SECTION_META` in `generate-llms.mjs` so both files include its raw Markdown pages.
- `llms.txt` complements `sitemap.xml` — sitemap tells crawlers everything exists; `llms.txt` gives AI tools a grouped index of the pages written for them.
- Reference: [llmstxt.org](https://llmstxt.org/)

---

### 8. Content Freshness

**What:** Keep documentation verifiably current — not just edited, but re-read and confirmed.

**Why:** Quattr reports that content updated within three months gets cited about twice as often as outdated content ([Quattr, content freshness](https://www.quattr.com/blog/content-freshness)). Stale docs lose citation share regardless of their original quality.

**The `last_verified` field:** Each standards document carries a `last_verified` date in its frontmatter (distinct from `last_updated`):

- `last_updated` = "the file was edited" (can be a typo fix)
- `last_verified` = "a human re-read this and confirmed it is still accurate"

Bump `last_verified` only after substantive review. Never bump it as housekeeping. "Changing the date without doing anything else is just noise & useless." (John Mueller, February 2022, quoted by [OnlineMarketing.de](https://onlinemarketing.de/seo/google-tipp-wann-artikeldatum-aendern))

**Cadence:** Re-verify standards every 90 days, the same three-month window as above, so no standard goes more than a quarter without a re-read.

**Automation:** A GitHub Actions workflow (`standards-freshness.yml`) posts a PR comment listing any standard with `last_verified` missing or older than 90 days when a PR touches the `packages/dialtone-docs/src/content/standards/` directory. Non-blocking — it surfaces drift without gatekeeping merges.

---

## GEO Resources

### 2025 foundations

- [Walker Sands: What is Generative Engine Optimization (GEO)?](https://www.walkersands.com/about/blog/generative-engine-optimization-geo-what-to-know-in-2025/)
- [Profound: 10-Step Framework for Generative Engine Optimization](https://www.tryprofound.com/guides/generative-engine-optimization-geo-guide-2025)
- [Strapi: Generative Engine Optimization Complete Guide 2025](https://strapi.io/blog/generative-engine-optimization-geo-guide)

### 2026 updates

- [Frase.io: What is Generative Engine Optimization (GEO)? 2026 Guide](https://www.frase.io/blog/what-is-generative-engine-optimization-geo)
- [What Is llms.txt? (And Do You Need llms-full.txt Too?) — llms-txt.io](https://llms-txt.io/blog/llms-txt-and-llms-full-txt)
- [GEO 2026 best practices — GenOptima](https://www.gen-optima.com/geo/generative-engine-optimization-best-practices-2026/)
- [GEO: Definitive Guide 2026 — Geoptie](https://geoptie.com/blog/generative-engine-optimization)
- [Content freshness and AI citations — Quattr](https://www.quattr.com/blog/content-freshness)
- [AI platform citation patterns — Profound](https://www.tryprofound.com/blog/ai-platform-citation-patterns)
- [ChatGPT vs Perplexity vs Google AI Mode: B2B SaaS citation benchmarks 2026 — Averi](https://www.averi.ai/how-to/chatgpt-vs.-perplexity-vs.-google-ai-mode-the-b2b-saas-citation-benchmarks-report-(2026))
