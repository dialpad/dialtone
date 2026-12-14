// Splits a document into the embedded documents the services work on. Free of Volar's
// runtime, so tests can run it on its own.

import type { CodeMapping } from "@volar/language-core";
import { getLanguageService, TextDocument } from "vscode-html-languageservice";

export interface EmbeddedCode {
  id: string;
  languageId: string;
  content: string;
  mappings: CodeMapping[];
}

const html = getLanguageService();

function code(id: string, languageId: string, content: string, sourceOffset: number, verification: boolean): EmbeddedCode {
  return {
    id,
    languageId,
    content,
    mappings: [{
      sourceOffsets: [sourceOffset],
      lengths: [content.length],
      generatedOffsets: [0],
      // verification lets diagnostics map back to the source document.
      data: { completion: true, semantic: true, ...(verification && { verification: true }) },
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
  if (sheet) return [code('style_0', sheet[1].toLowerCase(), content, 0, true)];

  // The SFC's top-level blocks, so a <style> in the template, a script or a comment isn't one.
  const codes: EmbeddedCode[] = [];
  let styles = 0;
  let hasTemplate = false;
  for (const node of html.parseHTMLDocument(TextDocument.create('', 'html', 0, content)).roots) {
    if (node.startTagEnd === undefined) continue;
    const block = content.substring(node.startTagEnd, node.endTagStart ?? node.end);
    if (node.tag === 'template' && !hasTemplate) {
      hasTemplate = true;
      codes.push(code('template', 'html', block, node.startTagEnd, false));
    } else if (node.tag === 'style') {
      const lang = node.attributes?.lang?.replace(/^["']|["']$/g, '') || 'css';
      codes.push(code(`style_${styles++}`, lang, block, node.startTagEnd, true));
    }
  }
  return codes;
}

/** Whether an embedded document id is one of the stylesheet documents above. */
export const isStyleCode = (id: string | undefined): boolean => id?.startsWith('style') ?? false;
