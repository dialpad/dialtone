import type { CompletionItem, CompletionList, MarkupContent, NullableProviderResult } from "@volar/language-server/node";
import { CompletionItemKind, CompletionItemTag } from "@volar/language-server/node";
import { deprecationMarkdown, type TokenDeprecation, type TokenReplacement } from "../deprecated-tokens";

const tokensDocumentation: DialtoneTokensDoc = require('../../node_modules/@dialpad/dialtone-tokens/dist/doc.json');

export type DialtoneTokensDoc = {
    [theme: string]: {
        [variable: string]: {
            [platform: string]: {
                name: string;
                value: string;
                description?: string;
                keywords?: string[];
                isCompositionToken?: boolean;
                deprecated?: string;
                // Only tokens with a structured deprecation record carry these (css/variables entries).
                replacements?: TokenReplacement[];
                migration?: string | null;
            };
        };
    };
};

export type DialtoneCSSVariablesDoc = {
    name: string;
    value: string;
    description?: string;
    theme: string;
    keywords?: string[];
};

function getItemKind(itemName: string): CompletionItemKind {
    if (itemName.toLowerCase().includes('color')) {
        return CompletionItemKind.Color;
    } else {
        return CompletionItemKind.Text;
    }
}

function processDocumentation(docs: DialtoneTokensDoc) {
    const themeNames = Object.keys(docs).filter(themeName => ['dp-light', 'base-light', 'dp-dark', 'base-dark'].includes(themeName));
    const variableNames = new Set(themeNames.map(themeName => Object.keys(docs[themeName])).flat())
    const variablesDocumentation: CompletionItem[] = [];
    const deprecations = new Map<string, TokenDeprecation>();

    for (const variableName of variableNames) {
        const variable: CompletionItem = {
            label: `--dt-${variableName.split('/').join('-')}`,
            kind: getItemKind(variableName),
        };
        let documentation = '**Theme values**\n\n';

        themeNames.forEach(themeName => {
            const cssVariable = docs[themeName][variableName]?.['css/variables'];
            if (!cssVariable) return;

            // Only structured deprecations are flagged; a bare $deprecated (typography) is not.
            if (cssVariable.replacements && !deprecations.has(variable.label)) {
                deprecations.set(variable.label, {
                    deprecated: cssVariable.deprecated ?? '',
                    migration: cssVariable.migration ?? null,
                    replacements: cssVariable.replacements,
                });
            }

            variable.detail = cssVariable.description || variable.detail;

            // Small text to the right of the variable label
            if (!variable.labelDetails) {
                variable.labelDetails = { description: cssVariable.value };
            }

            documentation += `- **${themeName}**: ${cssVariable.value}\n`;

        });

        const deprecation = deprecations.get(variable.label);
        if (deprecation) variable.tags = [CompletionItemTag.Deprecated];

        variable.documentation = {
            kind: 'markdown',
            value: `${deprecation ? deprecationMarkdown(deprecation) : ''}${documentation}`,
        } as MarkupContent;

        variablesDocumentation.push(variable)
    }

    return { variablesDocumentation, deprecations };
}

// @TODO: Process the tokens on build, as it is a static file that will not change on runtime.
const processed = processDocumentation(tokensDocumentation);
export const cssVariablesDocumentation: CompletionItem[] = processed.variablesDocumentation;
/** Each deprecated token's record, keyed by CSS name. */
export const tokenDeprecations: Map<string, TokenDeprecation> = processed.deprecations;

export function resolveCSSVariables(currentWord: string): NullableProviderResult<CompletionList> {
    console.error('Resolving CSS Variables', currentWord);
    // @TODO: Filter the tokens to send less info to the client at once.
    return { isIncomplete: false, items: cssVariablesDocumentation };
}
