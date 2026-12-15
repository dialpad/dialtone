import { mount } from '@vue/test-utils';
import allDocs from '@workspaceRoot/packages/dialtone-vue/dist/component-documentation.json';
import MarkdownRender from './MarkdownRender.vue';

const tagsOf = (html) => (html.match(/<\/?[a-z][\w-]*/gi) ?? []).map(tag => tag.toLowerCase());
const VOID_TAG = /<(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)\b/i;

// The API tables render each description with MarkdownRender, which allows raw HTML. A bare tag such as
// <a> or <dialog> in a JSDoc comment becomes a real element, and the browser's parser then rewrites the
// server-rendered markup, so hydration drops the text. A bare <input> isn't rewritten, but it renders a
// live control inside the table. Backtick tags in JSDoc to show them literally.
it('renders every prop, slot and event description without raw tags that break or add elements', () => {
  const broken = [];

  for (const doc of allDocs) {
    for (const kind of ['props', 'slots', 'events']) {
      for (const item of doc[kind] ?? []) {
        if (!item.description) continue;

        // The HTML string the server writes into the page. The mounted DOM can't be used here, because
        // assigning it through innerHTML already runs it through the parser.
        const html = mount(MarkdownRender, { props: { markdown: item.description } }).vm.markdownToHtml;
        const reparsed = document.createElement('div');
        reparsed.innerHTML = html;

        // Compare tags, not strings: the parser also decodes entities and drops duplicate attributes,
        // which is harmless. Closing, moving or adding a tag is the rewrite that breaks hydration.
        if (tagsOf(reparsed.innerHTML).join() !== tagsOf(html).join() || VOID_TAG.test(html)) {
          broken.push(`${doc.displayName} ${kind} ${item.name}`);
        }
      }
    }
  }

  expect(broken).toEqual([]);
});
