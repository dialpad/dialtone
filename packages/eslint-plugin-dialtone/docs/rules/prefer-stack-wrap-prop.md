# prefer-stack-wrap-prop

Recommends the `wrap` prop instead of the `d-fw-wrap` utility class on `<dt-stack>`.

## Rule Details

DtStack has a `wrap` prop that lets its items flow onto more lines. It replaces the `d-fw-wrap` utility class, so layout stays in props and styling in classes.

The rule reports `d-fw-wrap` in a static `class` on `<dt-stack>` or `<DtStack>`, and inside a quoted string in a `:class` binding on them. It skips a template string with expressions, such as `` `layout ${wide ? 'd-fw-wrap' : ''}` ``, which it can't read; check those by hand. It does not fix code. The `stack-wrap` migration lists the uses in `.vue` and `.html` files with what to do; it changes no files and skips Markdown:

```bash
npx dialtone-migrate --only stack-wrap --cwd ./src
```

For a `:class` binding, check the Stack for competing values yourself, then bind `:wrap` to the same condition. If `npx dialtone-migrate --help` doesn't list `stack-wrap`, update `@dialpad/dialtone`, or `@dialpad/dialtone-css` if you install it on its own, first.

`d-fw-wrap` is `!important` and the `wrap` prop is not. When a `d-ff-*` flex-flow class, a responsive flex-wrap class, a style or a `:style` binding on the Stack could set `flex-wrap`, reconcile those values before you swap the class for the prop; for a static class, the migration lists those uses with the reason. It can't see your stylesheets, so check your own CSS for `flex-wrap` and `flex-flow` rules on the Stack as well.

The `wrap` prop is in `@dialpad/dialtone` 10.6.0 and `@dialpad/dialtone-vue` 4.4.0 and later. Enable this rule only once your project's DtStack has it: an older DtStack ignores `wrap`.

### Examples of incorrect code

```vue
<dt-stack direction="row" class="d-fw-wrap">...</dt-stack>

<DtStack class="d-p-100 d-fw-wrap">...</DtStack>

<dt-stack :class="{ 'd-fw-wrap': isNarrow }">...</dt-stack>
```

### Examples of correct code

```vue
<dt-stack direction="row" wrap>...</dt-stack>

<DtStack class="d-p-100" wrap>...</DtStack>

<dt-stack :wrap="isNarrow">...</dt-stack>

<!-- No prop equivalent: keep these as classes -->
<dt-stack class="d-fw-wrap-reverse">...</dt-stack>
<dt-stack class="d-fw-nowrap">...</dt-stack>
<dt-stack class="md:d-fw-wrap">...</dt-stack>

<!-- Not a DtStack: see prefer-stack-over-flex -->
<div class="d-d-flex d-fw-wrap">...</div>
```

## Options

This rule has no options. It is not in a recommended set; enable it in your ESLint config for Vue files:

```js
import dialtone from '@dialpad/eslint-plugin-dialtone';
import vueParser from 'vue-eslint-parser';

export default [
  {
    files: ['**/*.vue'],
    languageOptions: {
      parser: vueParser,
    },
    plugins: {
      '@dialpad/dialtone': dialtone,
    },
    rules: {
      '@dialpad/dialtone/prefer-stack-wrap-prop': 'warn',
    },
  },
];
```

## When Not To Use

Leave it off while your project is on a DtStack without the `wrap` prop.

## Further Reading

- [Stack Wrap Documentation](https://dialtone.dialpad.com/components/stack.html#wrap)
- [Flex to DtStack migration guide](https://dialtone.dialpad.com/guides/migration/flex-to-stack/)
