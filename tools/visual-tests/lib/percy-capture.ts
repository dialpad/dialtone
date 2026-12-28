import type { Page } from '@playwright/test';

/** Freeze loaded GIFs without recording assets or changing source/cache files. */
export async function freezePercyGifs(page: Page) {
  return page.evaluate(async () => {
    const results = [];
    const hash = async (bytes: ArrayBuffer) =>
      [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
        .map((value) => value.toString(16).padStart(2, '0'))
        .join('');
    for (const image of document.images) {
      const source = image.currentSrc || image.src;
      if (
        !source ||
        !new URL(source, location.href).pathname.toLowerCase().endsWith('.gif')
      )
        continue;
      // A visible lazy image will load naturally. Do not start offscreen lazy loads.
      if (!image.complete || !image.naturalWidth) {
        const rect = image.getBoundingClientRect();
        if (
          image.loading === 'lazy' &&
          (rect.top >= innerHeight ||
            rect.bottom <= 0 ||
            rect.left >= innerWidth ||
            rect.right <= 0)
        )
          continue;
        await image.decode();
      }
      const originalURL = image.currentSrc;
      if (new URL(originalURL).origin !== location.origin)
        throw new Error(
          'First-frame capture requires a same-origin GIF: ' + originalURL,
        );
      if (image.parentElement?.tagName === 'PICTURE')
        throw new Error(
          'Picture GIF sources require an explicit capture policy: ' +
            originalURL,
        );
      const Decoder = (globalThis as any).ImageDecoder;
      if (!Decoder)
        throw new Error('This browser does not support GIF ImageDecoder');
      // Browser fetch still goes through the existing asset/request guards.
      const response = await fetch(originalURL);
      if (!response.ok)
        throw new Error(
          `GIF fetch failed (${response.status}): ${originalURL}`,
        );
      const bytes = await response.arrayBuffer();
      const magic = new TextDecoder().decode(bytes.slice(0, 6));
      if (!['GIF87a', 'GIF89a'].includes(magic))
        throw new Error('Invalid GIF response: ' + originalURL);
      const originalSha256 = await hash(bytes);
      const decoder = new Decoder({ data: bytes, type: 'image/gif' });
      let frame;
      try {
        ({ image: frame } = await decoder.decode({
          frameIndex: 0,
          completeFramesOnly: true,
        }));
        if (image.currentSrc !== originalURL)
          throw new Error('GIF changed during preparation: ' + originalURL);
        const canvas = document.createElement('canvas');
        canvas.width = frame.displayWidth;
        canvas.height = frame.displayHeight;
        if (
          canvas.width !== image.naturalWidth ||
          canvas.height !== image.naturalHeight
        )
          throw new Error('GIF first-frame dimensions changed: ' + originalURL);
        const context = canvas.getContext('2d');
        if (!context)
          throw new Error('Could not create GIF first-frame canvas');
        context.drawImage(frame, 0, 0);
        const frozen = canvas.toDataURL('image/png');
        if (!frozen.startsWith('data:image/png;base64,'))
          throw new Error('GIF PNG encoding failed: ' + originalURL);
        image.removeAttribute('srcset');
        image.src = frozen;
        await image.decode();
        if (image.currentSrc !== frozen)
          throw new Error('GIF first frame was not selected: ' + originalURL);
        results.push({
          originalURL,
          originalSha256,
          frameIndex: 0,
          width: canvas.width,
          height: canvas.height,
        });
      } finally {
        frame?.close();
        decoder.close();
      }
    }
    return results;
  });
}

/** Await finite story/portal animations and stable geometry; do not pause timers. */
export async function settlePercyCapture(page: Page, timeoutMs = 10_000) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0)
    throw new Error('Invalid settling timeout');
  return page.evaluate(async (timeout) => {
    const started = performance.now();
    let previous = '',
      stable = 0,
      frames = 0,
      finiteObserved = 0;
    const observed = new Set<Animation>();
    while (performance.now() - started < timeout) {
      const roots = [
        ...document.querySelectorAll(
          '#storybook-root, dialog, [role="dialog"], [data-qa="dt-tooltip"], [data-qa="dt-popover"], .tippy-box',
        ),
      ];
      const finite = document.getAnimations().filter((animation) => {
        const effect = animation.effect as KeyframeEffect | null;
        const target = effect?.target;
        return (
          target &&
          roots.some((root) => root.contains(target)) &&
          (animation.playState === 'running' || animation.pending) &&
          Number.isFinite(effect?.getComputedTiming().endTime)
        );
      });
      for (const animation of finite) observed.add(animation);
      finiteObserved = observed.size;
      const geometry = JSON.stringify([
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
        document.body.scrollWidth,
        document.body.scrollHeight,
        ...roots
          .filter((root) => root.getClientRects().length)
          .map((root) => {
            const { x, y, width, height } = root.getBoundingClientRect();
            return [x, y, width, height];
          }),
      ]);
      stable = !finite.length && geometry === previous ? stable + 1 : 0;
      if (stable >= 3)
        return {
          frames,
          finiteAnimationsObserved: finiteObserved,
          stableFrames: stable,
        };
      previous = geometry;
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
      frames++;
    }
    throw new Error(
      `Percy capture geometry/finite transitions did not settle within ${timeout}ms`,
    );
  }, timeoutMs);
}

export async function inspectPercyTypography(
  page: Page,
  { platformFonts = false, auditLaunch = false } = {},
) {
  const nodes = await page.evaluate(() => {
    const roots = [
      ...document.querySelectorAll(
        '#storybook-root, dialog, [role="dialog"], [data-qa="dt-tooltip"], [data-qa="dt-popover"], .tippy-box',
      ),
    ];
    const visible = (element: Element) =>
      element.checkVisibility({
        checkOpacity: true,
        checkVisibilityCSS: true,
      }) && element.getClientRects().length > 0;
    const selected = new Map<Element, string>();
    for (const selector of [
      '#storybook-root',
      'p',
      'code',
      'pre',
      'button',
      'input',
      'label',
      'kbd',
      'samp',
    ]) {
      const element = [...document.querySelectorAll(selector)].find(
        (el) => visible(el) && roots.some((root) => root.contains(el)),
      );
      if (element) selected.set(element, selector);
    }
    // Root wrappers often have no text of their own; include an actual glyph-bearing node.
    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (
          node.textContent?.trim() &&
          node.parentElement &&
          visible(node.parentElement)
        ) {
          if (!selected.has(node.parentElement))
            selected.set(node.parentElement, 'visible-story-text');
          break;
        }
      }
      if (selected.size >= 10) break;
    }
    return [...selected].slice(0, 10).map(([element, role]) => {
      const parts = [];
      for (let el: Element | null = element; el; el = el.parentElement) {
        const siblings = el.parentElement
          ? [...el.parentElement.children].filter(
              (s) => s.tagName === el!.tagName,
            )
          : [el];
        parts.unshift(
          `${CSS.escape(el.tagName.toLowerCase())}:nth-of-type(${siblings.indexOf(el) + 1})`,
        );
      }
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(element);
      const lines = [...range.getClientRects()];
      return {
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        rangeRectCount: lines.length,
        rangeRects: [
          ...lines.slice(0, 12),
          ...(lines.length > 12 ? [lines.at(-1)!] : []),
        ].map((line) => ({
          x: line.x,
          y: line.y,
          width: line.width,
          height: line.height,
        })),
        fontKerning: style.fontKerning,
        fontVariantLigatures: style.fontVariantLigatures,
        role,
        selector: parts.join(' > '),
        text: element.textContent?.trim().slice(0, 80),
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        lineHeight: style.lineHeight,
        letterSpacing: style.letterSpacing,
        fontFeatureSettings: style.fontFeatureSettings,
      };
    });
  });
  const { focus, geometry } = await page.evaluate(() => ({
    focus: {
      tag: document.activeElement?.tagName,
      qa: document.activeElement?.getAttribute('data-qa'),
      focusVisible: document.activeElement?.matches(':focus-visible') ?? false,
    },
    geometry: ['html', 'body', '#storybook-root'].map((selector) => {
      const element = document.querySelector(selector)!;
      const rect = element.getBoundingClientRect();
      return {
        selector,
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        bottom: rect.bottom,
        scrollHeight: element.scrollHeight,
        clientHeight: element.clientHeight,
      };
    }),
  }));
  if (!platformFonts) return { nodes, focus, geometry };
  const client = await page.context().newCDPSession(page);
  try {
    await client.send('DOM.enable');
    await client.send('CSS.enable');
    const documentNode = await client.send('DOM.getDocument');
    const resolved = [];
    for (const node of nodes) {
      const { nodeId } = await client.send('DOM.querySelector', {
        nodeId: documentNode.root.nodeId,
        selector: node.selector,
      });
      if (!nodeId)
        throw new Error('Diagnostic font node disappeared: ' + node.selector);
      resolved.push({
        ...node,
        ...(await client.send('CSS.getPlatformFontsForNode', { nodeId })),
      });
    }
    const version = await client.send('Browser.getVersion');
    const args = auditLaunch
      ? (await client.send('Browser.getBrowserCommandLine')).arguments
      : [];
    return {
      nodes: resolved,
      focus,
      geometry,
      version,
      observedFontArguments: args.filter((arg: string) =>
        /^--(?:font-|disable-lcd-text|disable-font-|force-color-profile)/.test(
          arg,
        ),
      ),
    };
  } finally {
    await client.detach();
  }
}

/** Diagnostic-only initial-modal A/B; preserve all component state and layout. */
export async function probePercyModalFocus(
  page: Page,
  mode: 'preserve' | 'blur',
  timeoutMs = 10_000,
) {
  if (!['preserve', 'blur'].includes(mode))
    throw new Error('Unknown modal focus probe');
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0)
    throw new Error('Invalid settling timeout');
  const inspect = (action: 'preserve' | 'blur' | 'inspect') =>
    page.evaluate((policy) => {
      const close = document.querySelector<HTMLButtonElement>(
        '[data-qa="dt-modal-close-button"]',
      );
      const modal = close?.closest<HTMLDialogElement>(
        'dialog[data-qa="dt-modal"]',
      );
      if (!close || !modal)
        throw new Error(
          'Modal focus probe requires the initial modal and close button',
        );
      const rect = (element: Element) => {
        const r = element.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      };
      const state = {
        open: modal.open,
        modal: rect(modal),
        close: rect(close),
        closeVisible: close.checkVisibility({
          checkOpacity: true,
          checkVisibilityCSS: true,
        }),
        text: modal.textContent,
        focused: document.activeElement === close,
        focusVisible: close.matches(':focus-visible'),
        activeTag: document.activeElement?.tagName,
        activeQa: document.activeElement?.getAttribute('data-qa'),
        boxShadow: getComputedStyle(close).boxShadow,
      };
      if (
        policy !== 'inspect' &&
        (!state.open ||
          !state.closeVisible ||
          !state.focused ||
          !state.focusVisible)
      )
        throw new Error(
          'Modal focus probe requires the open initial modal and focused close button',
        );
      if (policy === 'blur') close.blur();
      return state;
    }, action);
  const before = await inspect(mode);
  // Blur starts a box-shadow transition without changing geometry. Await its
  // actual completion before sampling the after state or taking the screenshot.
  const settling = await settlePercyCapture(page, timeoutMs);
  const after = await inspect('inspect');
  if (
    !after.open ||
    !after.closeVisible ||
    JSON.stringify(before.modal) !== JSON.stringify(after.modal) ||
    JSON.stringify(before.close) !== JSON.stringify(after.close) ||
    before.text !== after.text
  )
    throw new Error('Modal focus probe changed layout or component state');
  if (
    mode === 'preserve'
      ? !after.focused || !after.focusVisible
      : after.focused ||
        after.focusVisible ||
        !['BODY', 'HTML'].includes(after.activeTag ?? '')
  )
    throw new Error(
      'Modal focus probe did not retain its requested focus state',
    );
  return { policy: mode, before, after, settling };
}
