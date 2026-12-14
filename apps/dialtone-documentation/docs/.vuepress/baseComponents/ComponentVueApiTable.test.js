import { mount } from '@vue/test-utils';
import { DtBadge, DtStack, DtText } from '@dialpad/dialtone-vue';
import ComponentVueApiTable from './ComponentVueApiTable.vue';

// The browser parses the server-rendered page before hydration. Markup the parser rewrites,
// such as a <p> inside a <p>, no longer matches the client render, and hydration drops the description.
it('renders descriptions as markup the HTML parser keeps unchanged', () => {
  const wrapper = mount(ComponentVueApiTable, {
    props: {
      categoryName: 'Slots',
      tableData: [{ name: 'default', description: 'Slot for badge content' }],
    },
    global: {
      components: { DtBadge, DtStack, DtText },
      stubs: { ClampedTableWrapper: { template: '<div><slot /></div>' } },
    },
  });
  const cell = wrapper.find('td.vue-api-table').element;
  const reparsed = document.createElement('td');
  reparsed.innerHTML = cell.innerHTML;

  expect(cell.textContent).toContain('Slot for badge content');
  expect(reparsed.innerHTML).toBe(cell.innerHTML);
  wrapper.unmount();
});
