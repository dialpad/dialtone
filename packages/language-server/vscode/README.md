# Dialtone VSCode Extension

Enhances the Dialtone development experience by providing Visual Studio Code users with autocomplete features.

## Features

### Autocomplete

> **TIP**: If no completion is provided automatically (depends on your VSCode config), press `Ctrl + Space` or `Cmd + I` to trigger the completions.

#### Intelligent completion suggestion for [Dialtone components](https://dialtone.dialpad.com/components/)

- type: `<dt-|` to get a list of components.
![Dialtone components completion example](https://github.com/dialpad/dialtone/blob/staging/packages/language-server/vscode/media/completion/components.png?raw=true)

- type: `<dt-button |` to get a list of component props, (the list will show up at the bottom of the list) so click the arrow up, to quickly go to the dialtone component props.
![Dialtone component properties completion example](https://github.com/dialpad/dialtone/blob/staging/packages/language-server/vscode/media/completion/properties.png?raw=true)

- type: `<dt-button size="|"` to get a list of prop values.
![Dialtone component property values completion example](https://github.com/dialpad/dialtone/blob/staging/packages/language-server/vscode/media/completion/values.png?raw=true)

#### Intelligent completion suggestion for [Design tokens](https://dialtone.dialpad.com/tokens/)

- type: `var(--dt-|)` to get a list of CSS variables.
![Dialtone tokens completion example](https://github.com/dialpad/dialtone/blob/staging/packages/language-server/vscode/media/completion/tokens.png?raw=true)

#### Intelligent completion suggestion for [CSS utility classes](https://dialtone.dialpad.com/utilities/)

- type: `class="|"` to get a list of CSS variables.
![CSS utility classes completion example](https://github.com/dialpad/dialtone/blob/staging/packages/language-server/vscode/media/completion/class.gif?raw=true)

### Hover Preview

Hover over a dialtone component, prop, utility class or token to see documentation.

#### Component

![Dialtone component hover example](https://github.com/dialpad/dialtone/blob/staging/packages/language-server/vscode/media/hover/components.gif?raw=true)

#### Prop

![Dialtone property hover example](https://github.com/dialpad/dialtone/blob/staging/packages/language-server/vscode/media/hover/properties.gif?raw=true)

#### Utility class

![Dialtone utility class hover example](https://github.com/dialpad/dialtone/blob/staging/packages/language-server/vscode/media/hover/class.gif?raw=true)

#### Token

![Dialtone token hover example](https://github.com/dialpad/dialtone/blob/staging/packages/language-server/vscode/media/hover/tokens.gif?raw=true)

### Deprecated tokens

Tokens deprecated in Dialtone 10, such as numeric size tokens (`--dt-size-300`), space tokens (`--dt-space-400`) and success color tokens, are flagged in every Vue `<style>` block and in `.css` and `.less` files:

- completions show them struck through;
- hover starts with "Deprecated in Dialtone 10" and the replacement for each context (spacing, layout, border, radius), or says when there is none;
- each reference gets a warning, which clears once the token is replaced.

Hints follow the Dialtone version the extension bundles, so projects still on Dialtone 9 may see them for tokens that are current there.

## Extension Commands

### Dialtone: Show Output

Reveal the language server log panel. This command is only available when there is an active language server instance.

## Troubleshooting

If you’re having issues getting the Dialtone Extension features to activate:

- Take a look at the language server output by running the `Dialtone: Show Output` command from the command palette.
This may show errors that are preventing the extension from activating.
