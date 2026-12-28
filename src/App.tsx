import { useEffect, useRef, useState } from 'react';
import Logo from './components/Logo';
import CookieBanner from './consent/CookieBanner';
import { STORAGE_KEY, useConsent } from './consent/ConsentContext';
import type { ConsentFlag, ConsentModeFlags } from './consent/ConsentContext';
import { clearDataLayerLog, subscribeDataLayer } from './consent/dataLayerLog';
import type { DataLayerEntry } from './consent/dataLayerLog';
import CookiebotPage from './pages/CookiebotPage';
import TagAssistantPage from './pages/TagAssistantPage';

type RoutePath = '/' | '/cookiebot' | '/tag-assistant';

function normalizePath(pathname: string): RoutePath {
  if (pathname === '/cookiebot') return '/cookiebot';
  if (pathname === '/tag-assistant') return '/tag-assistant';
  return '/';
}

const NAV_ITEMS: { path: RoutePath; label: string }[] = [
  { path: '/', label: 'Custom Consent Lab' },
  { path: '/cookiebot', label: 'Cookiebot + Calendly' },
  { path: '/tag-assistant', label: 'Tag Assistant Setup' },
];

const GTM_ID = import.meta.env.VITE_GTM_ID;
const GTM_ACTIVE = !!GTM_ID && GTM_ID !== 'GTM-XXXXXXX' && /^GTM-[A-Z0-9]+$/i.test(GTM_ID);

function prettyStored(raw: string | null): string | null {
  if (raw === null) return null;
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function useDataLayerLog(): DataLayerEntry[] {
  const [entries, setEntries] = useState<DataLayerEntry[]>([]);
  useEffect(() => subscribeDataLayer(setEntries), []);
  return entries;
}

function useCookieString(): string {
  const [cookies, setCookies] = useState(document.cookie);
  useEffect(() => {
    const id = window.setInterval(() => setCookies(document.cookie), 1000);
    return () => window.clearInterval(id);
  }, []);
  return cookies;
}

const FLAGS: { key: keyof ConsentModeFlags; description: string }[] = [
  { key: 'analytics_storage', description: 'Google Analytics may set cookies' },
  { key: 'ad_storage', description: 'Advertising cookies may be set' },
  { key: 'ad_user_data', description: 'User data may be sent to Google for ads' },
  { key: 'ad_personalization', description: 'Ads may be personalised' },
];

type StepId = 'default' | 'accept' | 'partial' | 'withdraw';

const STEPS: { id: StepId; title: string; action: string; expect: string }[] = [
  {
    id: 'default',
    title: 'Default denied',
    action: 'Open the page in a fresh or private window.',
    expect: 'Tag Assistant’s Consent tab shows all four signals denied on Consent Initialization.',
  },
  {
    id: 'accept',
    title: 'Accept all',
    action: 'Choose Accept all in the cookie panel.',
    expect: 'cookie_consent_update fires, every signal is granted, GA4 tags fire and _ga cookies appear.',
  },
  {
    id: 'partial',
    title: 'Partial save',
    action: 'Turn on Analytics only, then Save choices.',
    expect: 'analytics_storage is granted while the three ad signals stay denied.',
  },
  {
    id: 'withdraw',
    title: 'Withdraw consent',
    action: 'Open Cookie settings and choose Withdraw consent.',
    expect: 'Signals return to denied, the saved choice and _ga cookies are removed, the panel reopens.',
  },
];

/** Tick walkthrough steps off as the visitor reaches each consent state in this session. */
function useCompletedSteps(): Set<StepId> {
  const { consent, hasDecision } = useConsent();
  const [done, setDone] = useState<Set<StepId>>(() => new Set());
  const hadDecision = useRef(hasDecision);

  useEffect(() => {
    const reached: StepId[] = [];
    if (!hasDecision) reached.push('default');
    if (hasDecision && consent.analytics && consent.marketing) reached.push('accept');
    if (hasDecision && consent.analytics && !consent.marketing) reached.push('partial');
    if (hadDecision.current && !hasDecision) reached.push('withdraw');
    hadDecision.current = hasDecision;
    if (reached.length) {
      setDone((prev) => (reached.every((s) => prev.has(s)) ? prev : new Set([...prev, ...reached])));
    }
  }, [consent, hasDecision]);

  return done;
}

function SignalRow({ name, description, value }: { name: string; description: string; value: ConsentFlag }) {
  const [changed, setChanged] = useState(false);
  const previous = useRef(value);

  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    setChanged(true);
    const id = window.setTimeout(() => setChanged(false), 1200);
    return () => window.clearTimeout(id);
  }, [value]);

  return (
    <li className={`signal${changed ? ' is-changed' : ''}`}>
      <div className="signal-text">
        <code className="signal-name">{name}</code>
        <span className="signal-desc">{description}</span>
      </div>
      <div className={`signal-state is-${value}`} role="img" aria-label={`${name}: ${value}`}>
        <span className="seg seg-denied">Denied</span>
        <span className="seg seg-granted">Granted</span>
      </div>
    </li>
  );
}

export default function App() {
  const [route, setRoute] = useState<RoutePath>(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPopState = () => setRoute(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to: RoutePath) => {
    if (to === route) return;
    window.history.pushState({}, '', to);
    setRoute(to);
  };

  const { flags, storedValue, openBanner } = useConsent();
  const log = useDataLayerLog();
  const cookies = useCookieString();
  const done = useCompletedSteps();
  const trackingCookies = cookies
    .split(';')
    .map((c) => c.trim())
    .filter((c) => c.startsWith('_ga') || c.startsWith('_gcl_'));
  const stored = prettyStored(storedValue);
  const grantedCount = FLAGS.filter((f) => flags[f.key] === 'granted').length;
  const currentStep = STEPS.find((s) => !done.has(s.id))?.id;

  const sendTestEvent = () => {
    window.dataLayer.push({ event: 'spotlight_demo_event', timestamp: new Date().toISOString() });
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Logo size={40} />
          <div>
            <h1>Spotlight Cookie Consent</h1>
            <p>A sandbox for checking Google Consent Mode v2 with GTM and GA4</p>
          </div>
        </div>
        <div className="topbar-actions">
          <nav className="topnav" aria-label="Primary">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.path}
                href={item.path}
                className={`nav-link${route === item.path ? ' is-active' : ''}`}
                aria-current={route === item.path ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.path);
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <span className={`gtm-status ${GTM_ACTIVE ? 'is-on' : 'is-off'}`}>
            {GTM_ACTIVE ? (
              <>
                Container <code>{GTM_ID}</code>
              </>
            ) : (
              'Offline mode, no GTM container'
            )}
          </span>
          {route === '/' && (
            <button type="button" className="btn btn-outline" onClick={openBanner}>
              Cookie settings
            </button>
          )}
        </div>
      </header>

      {route === '/cookiebot' ? (
        <CookiebotPage />
      ) : route === '/tag-assistant' ? (
        <TagAssistantPage />
      ) : (
        <main className="layout">
        <section className="board" aria-labelledby="signals-title">
          <div className="section-head">
            <h2 id="signals-title">Consent signals</h2>
            <p className="section-meta">
              {grantedCount} of {FLAGS.length} granted
            </p>
          </div>
          <ul className="signals">
            {FLAGS.map((f) => (
              <SignalRow key={f.key} name={f.key} description={f.description} value={flags[f.key]} />
            ))}
          </ul>

          <div className="evidence">
            <div>
              <h3>Saved choice</h3>
              <p className="evidence-sub">
                localStorage <code>{STORAGE_KEY}</code>
              </p>
              {stored ? (
                <pre className="code">{stored}</pre>
              ) : (
                <p className="empty">Nothing saved yet. Make a choice in the cookie panel.</p>
              )}
            </div>
            <div>
              <h3>Tracking cookies</h3>
              <p className="evidence-sub">
                <code>_ga*</code> &amp; <code>_gcl_*</code> cookies in document.cookie
              </p>
              {trackingCookies.length ? (
                <pre className="code">{trackingCookies.join('\n')}</pre>
              ) : (
                <p className="empty">None set. GA4 and Google Ads write these once consent is granted.</p>
              )}
            </div>
          </div>
        </section>

        <aside className="walkthrough" aria-labelledby="walkthrough-title">
          <div className="section-head">
            <h2 id="walkthrough-title">Walkthrough</h2>
            <p className="section-meta">
              {done.size} of {STEPS.length} done
            </p>
          </div>
          <ol className="steps">
            {STEPS.map((s, i) => {
              const state = done.has(s.id) ? 'done' : s.id === currentStep ? 'current' : 'todo';
              return (
                <li key={s.id} className={`step is-${state}`}>
                  <span className="step-marker" aria-hidden="true">
                    {state === 'done' ? '✓' : i + 1}
                  </span>
                  <div>
                    <h3>
                      {s.title}
                      {state === 'done' && <span className="visually-hidden"> (done)</span>}
                    </h3>
                    <p>{s.action}</p>
                    <p className="step-expect">{s.expect}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="walkthrough-foot">
            Connect a debug session at{' '}
            <a href="https://tagassistant.google.com" target="_blank" rel="noreferrer">
              tagassistant.google.com
            </a>{' '}
            and keep its Consent tab open while you work through the steps.
          </p>
        </aside>

        <section className="log" aria-labelledby="log-title">
          <div className="section-head">
            <h2 id="log-title">
              <code>dataLayer</code> events
            </h2>
            <div className="log-actions">
              <button type="button" className="btn btn-quiet" onClick={clearDataLayerLog}>
                Clear
              </button>
              <button type="button" className="btn btn-outline" onClick={sendTestEvent}>
                Push test event
              </button>
            </div>
          </div>
          {log.length === 0 ? (
            <p className="empty">No events yet. Push a test event or change your cookie choice.</p>
          ) : (
            <div className="log-scroll">
              <table className="log-table">
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Type</th>
                    <th scope="col">Name</th>
                    <th scope="col">Payload</th>
                  </tr>
                </thead>
                <tbody>
                  {log.map((e) => {
                    const payload = JSON.stringify(e.payload);
                    return (
                      <tr key={e.id}>
                        <td className="log-time">{e.time}</td>
                        <td>
                          <span className={`kind kind-${e.kind}`}>{e.kind}</span>
                        </td>
                        <td className="log-name">{e.label}</td>
                        <td className="log-payload" title={payload}>
                          {payload}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        </main>
      )}

      {route === '/' && <CookieBanner />}
    </div>
  );
}
