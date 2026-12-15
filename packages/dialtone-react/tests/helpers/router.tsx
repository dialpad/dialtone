import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { DtLinkProvider, type DtRouterLinkProps } from '../../common/link';

// The named route of dialtone-vue's `tests/helpers/router.js`.
const TEST_NAMED_ROUTES = { b: '/b/:id' };

/**
 * A small in-memory router for tests and stories of components that navigate with `to`, standing in for the real Vue Router memory
 * router that dialtone-vue's tests and Storybook install. It resolves `to` and handles a click the way vue-router's RouterLink does: it
 * leaves the click alone when it was already cancelled, carries a modifier, isn't the primary button, or targets
 * another window; otherwise it cancels it and pushes (or replaces). History starts as `/` then `path`, so `back()`
 * shows whether a click pushed or replaced.
 */
export function createMemoryRouter (path = '/c', namedRoutes: Record<string, string> = TEST_NAMED_ROUTES) {
  const entries = ['/', path];
  let index = 1;
  const listeners = new Set<() => void>();
  const change = (update: () => void) => {
    update();
    listeners.forEach(listener => listener());
  };

  // A path resolves as it is; a route location object by its `name` and `params`.
  const resolve = (to: DtRouterLinkProps['to']): string => {
    if (typeof to === 'string') return to;
    // A location object with a string `path` resolves by that path, as Vue Router does.
    if (typeof to.path === 'string') return to.path;
    const params = (to.params ?? {}) as Record<string, string>;
    const pattern = namedRoutes[to.name as string] ?? '/';
    return pattern.replace(/:(\w+)/g, (_, key: string) => params[key]);
  };

  const router = {
    get path () { return entries[index]; },
    resolve,
    push: (to: DtRouterLinkProps['to']) => change(() => {
      entries.splice(index + 1, entries.length, resolve(to));
      index += 1;
    }),
    replace: (to: DtRouterLinkProps['to']) => change(() => { entries[index] = resolve(to); }),
    back: () => change(() => { index = Math.max(0, index - 1); }),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };

  function MemoryRouterLink ({ to, replace, onClick, className, ref, ...rest }: DtRouterLinkProps) {
    const current = useSyncExternalStore(router.subscribe, () => router.path);
    const href = resolve(to);
    const exact = current === href;
    const active = exact || (href !== '/' && current.startsWith(`${href}/`));
    const classes = [className, active && 'router-link-active', exact && 'router-link-exact-active']
      .filter(Boolean).join(' ');

    return (
      <a
        {...rest}
        href={href}
        className={classes}
        ref={ref}
        onClick={event => {
          const modified = event.metaKey || event.altKey || event.ctrlKey || event.shiftKey;
          const target = event.currentTarget.getAttribute('target');
          if (!modified && !event.defaultPrevented && event.button === 0 && !/\b_blank\b/i.test(target ?? '')) {
            event.preventDefault();
            if (replace) router.replace(to); else router.push(to);
          }
          // The router's handler runs first, then the consumer's, so `onClick` can't cancel the navigation.
          onClick?.(event);
        }}
      />
    );
  }

  const Provider = ({ children }: { children?: ReactNode }) => (
    <DtLinkProvider component={MemoryRouterLink}>{children}</DtLinkProvider>
  );

  return { router, Provider };
}

/**
 * Stories: dialtone-vue's `.storybook/preview.js` installs a memory router for the stories that set
 * `parameters.router`. This does the same around one story, with its own routes and starting path.
 */
export function MemoryRouterProvider ({ path, routes, children }: {
  path: string;
  routes: Record<string, string>;
  children?: ReactNode | ((router: ReturnType<typeof createMemoryRouter>['router']) => ReactNode);
}) {
  const [{ router, Provider }] = useState(() => createMemoryRouter(path, routes));
  return <Provider>{typeof children === 'function' ? children(router) : children}</Provider>;
}
