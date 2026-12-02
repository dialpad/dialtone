import type { Diagnostic, LanguageServicePlugin, LanguageServicePluginInstance, MarkupContent } from "@volar/language-server/node";
import { DiagnosticSeverity, DiagnosticTag } from "@volar/language-server/node";
import { resolveCSSVariables, cssVariablesDocumentation, tokenDeprecations } from "../resolvers/css-variables";
import { getContent, getCurrentWord, getEmbeddedLanguage } from "../utils";
import { isStyleCode } from "../embedded-codes";
import { deprecationMessage, findDeprecatedTokenRanges, tokenAt } from "../deprecated-tokens";

export type DialtoneTokenDoc = {
    [theme: string]: {
        [variable: string]: {
            name: string;
            value: string;
            description?: string;
            keywords?: string[];
        }
    }
};

export function create(): LanguageServicePlugin {
    return {
        name: "dialtone-tokens",
        capabilities: {
            completionProvider: {
                triggerCharacters: ['(', '-'],
            },
            hoverProvider: true,
            diagnosticProvider: {
                interFileDependencies: false,
                workspaceDiagnostics: false,
            },
        },
        create(context): LanguageServicePluginInstance {
            console.error('Created Dialtone Tokens service');
            return {
                provideCompletionItems(document, position) {
                    if (!isStyleCode(getEmbeddedLanguage(document, context))) return;

                    const content = getContent(document, context);
                    if (!content) return;

                    const currentLine: string = content.split('\n')[position.line];

                    if (!currentLine.includes('var(--dt-'))
                        return;

                    const currentWord = getCurrentWord(currentLine, position.character);

                    console.error(`Token completion context (current-word: ${currentWord})`);

                    return resolveCSSVariables(currentWord);

                },
                async provideHover(document, position) {
                    if (!isStyleCode(getEmbeddedLanguage(document, context))) return;

                    const content = getContent(document, context);
                    if (!content) return;

                    const currentLine: string = content.split('\n')[position.line];

                    if (!currentLine.includes('--dt-')) return;

                    // Any token on the line, not only the first.
                    const token = tokenAt(currentLine, position.character);
                    if (!token) return;

                    console.error(`Token hover context (current-word: ${token.name}, start: ${token.start}, end: ${token.end})`);

                    const cssVariable = cssVariablesDocumentation.find(item => item.label === token.name);
                    if (!cssVariable) return;

                    return {
                        contents: cssVariable.documentation as MarkupContent,
                        range: {
                            start: { line: position.line, character: token.start },
                            end: { line: position.line, character: token.end },
                        }
                    };
                },
                provideDiagnostics(document) {
                    if (!isStyleCode(getEmbeddedLanguage(document, context))) return;

                    const ranges = findDeprecatedTokenRanges(document.getText(), name => tokenDeprecations.has(name), { less: document.languageId === 'less' });
                    return ranges.map(({ name, start, end }): Diagnostic => ({
                        range: { start: document.positionAt(start), end: document.positionAt(end) },
                        severity: DiagnosticSeverity.Warning,
                        tags: [DiagnosticTag.Deprecated],
                        source: 'dialtone',
                        message: deprecationMessage(name, tokenDeprecations.get(name)!),
                    }));
                },
            };
        },
    }
}
