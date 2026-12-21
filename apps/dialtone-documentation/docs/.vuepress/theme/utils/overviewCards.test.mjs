import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getDialtoneOverviewCards, overviewFileName } from './overviewCards.js';

describe('overviewFileName', () => {
  it('turns a nav label into its thumbnail file name', () => {
    assert.equal(overviewFileName('CSS utilities'), 'css-utilities');
    assert.equal(overviewFileName('Design & tokens'), 'design-and-tokens');
    assert.equal(overviewFileName('What’s new'), 'whats-new');
  });
});

describe('getDialtoneOverviewCards', () => {
  const sidebar = { nav: [
    { text: 'Overview', link: '/dialtone/', children: [{ text: 'Intro', link: '/dialtone/' }] },
    { text: 'UI kits', link: '/ui-kits/', status: 'new', description: 'Kits of parts.', children: [] },
    { text: 'Design tokens', link: '/tokens/', description: 'Named values.' },
  ] };

  it('drops the Overview item and keeps the rest in nav order', () => {
    assert.deepEqual(getDialtoneOverviewCards(sidebar).map(card => card.link), ['/ui-kits/', '/tokens/']);
  });

  it('skips a top-level group that has no link of its own', () => {
    const grouped = { nav: [
      { text: 'Tokens', link: '/tokens/' },
      { text: 'Resources', children: [{ text: 'Links', link: '/resources/links/' }] },
      { text: 'Downloads', link: '/downloads/' },
    ] };

    assert.deepEqual(getDialtoneOverviewCards(grouped).map(card => card.link), ['/tokens/', '/downloads/']);
  });

  it('maps a nav item onto the card shape Overview takes', () => {
    assert.deepEqual(getDialtoneOverviewCards(sidebar)[0], {
      title: 'UI kits',
      shortTitle: 'UI kits',
      description: 'Kits of parts.',
      status: 'new',
      thumb: true,
      fileName: 'ui-kits',
      link: '/ui-kits/',
    });
  });

  it('returns no cards when the sidebar is missing', () => {
    assert.deepEqual(getDialtoneOverviewCards(undefined), []);
  });
});
