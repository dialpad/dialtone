// Splits a document into the embedded documents the services work on. Dependency-free,
// so tests can run it without the language server.

export interface EmbeddedMapping {
  sourceOffsets: number[];
  lengths: number[];
  generatedOffsets: number[];
  data: { completion: boolean; semantic: boolean; verification?: boolean };
}

export interface EmbeddedCode {
  id: string;
  languageId: string;
  content: string;
  mappings: EmbeddedMapping[];
}

// verification lets diagnostics map back to the source document.
function styleCode(index: number, languageId: string, content: string, sourceOffset: number): EmbeddedCode {
  return {
    id: `style_${index}`,
    languageId,
    content,
    mappings: [{
      sourceOffsets: [sourceOffset],
      lengths: [content.length],
      generatedOffsets: [0],
      data: { completion: true, semantic: true, verification: true },
    }],
  };
}

function templateCode(content: string): EmbeddedCode | undefined {
  const open = /<template>/.exec(content);
  if (!open) return;
  const start = open.index + open[0].length;
  const template = content.substring(start, content.lastIndexOf('</template>'));
  return {
    id: 'template',
    languageId: 'html',
    content: template,
    mappings: [{
      sourceOffsets: [start],
      lengths: [template.length],
      generatedOffsets: [0],
      data: { completion: true, semantic: true },
    }],
  };
}

/**
 * The embedded documents for a file: a stylesheet is one `style_0` document; a Vue file
 * has its template and one `style_<n>` document per top-level `<style>` block, in source order.
 * @param content the whole file
 * @param fileName its path, which decides whether it is a stylesheet
 */
export function buildEmbeddedCodes(content: string, fileName: string): EmbeddedCode[] {
  const sheet = /\.(css|less)$/i.exec(fileName);
  if (sheet) return [styleCode(0, sheet[1].toLowerCase(), content, 0)];

  const codes: EmbeddedCode[] = [];
  const template = templateCode(content);
  if (template) codes.push(template);

  // A `<style>` inside the template, a script block or an HTML comment isn't a top-level block.
  const nested: [number, number][] = [...content.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>|<!--[\s\S]*?-->/g)]
    .map(found => [found.index!, found.index! + found[0].length]);
  if (template) {
    const start = template.mappings[0].sourceOffsets[0];
    nested.push([start, start + template.content.length]);
  }
  const insideNested = (offset: number) => nested.some(([start, end]) => offset >= start && offset < end);

  const opener = /<style\b([^>]*)>/g;
  let match: RegExpExecArray | null;
  while ((match = opener.exec(content))) {
    if (insideNested(match.index)) continue;
    const start = match.index + match[0].length;
    const end = content.indexOf('</style>', start);
    const block = content.substring(start, end === -1 ? content.length : end);
    const lang = /\blang=["']?(\w+)/.exec(match[1])?.[1] ?? 'css';
    codes.push(styleCode(codes.length - (template ? 1 : 0), lang, block, start));
    opener.lastIndex = end === -1 ? content.length : end;
  }
  return codes;
}

/** Whether an embedded document id is one of the stylesheet documents above. */
export const isStyleCode = (id: string | undefined): boolean => id?.startsWith('style') ?? false;
