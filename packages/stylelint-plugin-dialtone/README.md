# stylelint-plugin-dialtone

Dialtone StyleLint plugin containing rules to help developers maintain dialtone recommended practices for CSS.

## Installation

You'll first need to install [stylelint](https://stylelint.io/) into your project:

```sh
npm install -D stylelint
```

Next, install `@dialpad/stylelint-plugin-dialtone`:

```sh
npm install -D @dialpad/stylelint-plugin-dialtone
```

## Usage

Add `@dialpad/stylelint-plugin-dialtone` to the plugins array in your stylelint.config file.

```json
{
  "plugins": ["@dialpad/stylelint-plugin-dialtone"],
}
```

Then configure the rules you want to use under the rules section.

```json
{
  "rules": {
    "@dialpad/stylelint-plugin-dialtone/no-mixins": true
  }
}
```

### Recommended preset

To report deprecated Dialtone tokens with one warning per occurrence, extend the opt-in preset instead of enabling the deprecation rules one by one:

```json
{
  "extends": ["@dialpad/stylelint-plugin-dialtone/recommended"]
}
```

It enables `no-deprecated-size-tokens` (with `includeSpaceTokens: false`), `no-deprecated-space-tokens` and `no-deprecated-success-tokens`, each at `warning`.

Adding a rule to `recommended`, or raising a rule's severity there, is a breaking change for anyone who extends it, so it only happens in a major release.
