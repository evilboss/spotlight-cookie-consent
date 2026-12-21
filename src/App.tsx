import { useEffect, useState } from 'react';
import Logo from './components/Logo';
import CookieBanner from './consent/CookieBanner';
import { STORAGE_KEY, useConsent } from './consent/ConsentContext';
import type { ConsentFlag, ConsentModeFlags } from './consent/ConsentContext';
import { clearDataLayerLog, subscribeDataLayer } from './consent/dataLayerLog';
import type { DataLayerEntry } from './consent/dataLayerLog';

const GTM_ID = import.meta.env.VITE_GTM_ID;
const GTM_ACTIVE = !!GTM_ID && GTM_ID !== 'GTM-XXXXXXX' && /^GTM-[A-Z0-9]+$/i.test(GTM_ID);

function Badge({ value }: { value: ConsentFlag }) {
  return <span className={`badge badge-${value}`}>{value}</span>;
}

function prettyStored(raw: string | null): string {
  if (raw === null) return 'null  // no decision saved yet';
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

const FLAG_KEYS: (keyof ConsentModeFlags)[] = [
  'analytics_storage',
  'ad_storage',
  'ad_user_data',
  'ad_personalization',
];

const STEPS = [
  {
    title: 'Default Denied',
    hint: 'Fresh load / Incognito',
    detail: 'Tag Assistant → Consent tab shows all four flags "Denied" on the Consent Initialization event.',
  },
  {
    title: 'Accept All',
    hint: 'Granted + tags firing',
    detail: 'cookie_consent_update fires; all flags flip to "Granted" and GA4 tags fire. _ga cookies appear.',
  },
  {
    title: 'Partial Save',
    hint: 'Analytics only',
    detail: 'Enable Analytics only → Save Selection. analytics_storage granted; ad_* flags stay denied.',
  },
  {
    title: 'Withdraw Consent',
    hint: 'Reverted to denied + cookies cleared',
    detail: 'All flags revert to denied, localStorage key removed, _ga / _ga_* cookies deleted, banner reopens.',
  },
];

export default function App() {
  const { flags, storedValue, consent } = useConsent();
  const log = useDataLayerLog();
  const cookies = useCookieString();
  const gaCookies = cookies
    .split(';')
    .map((c) => c.trim())
    .filter((c) => c.startsWith('_ga'));

  const sendTestEvent = () => {
    window.dataLayer.push({ event: 'spotlight_demo_event', timestamp: new Date().toISOString() });
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <Logo />
          <div>
            <h1>Spotlight Cookie Consent</h1>
            <p className="tagline">GTM · GA4 · Google Consent Mode v2 sandbox</p>
          </div>
        </div>
        <span className={`gtm-pill ${GTM_ACTIVE ? 'on' : 'off'}`}>
          {GTM_ACTIVE ? `GTM: ${GTM_ID}` : 'Offline demo mode (no GTM)'}
        </span>
      </header>

      <main className="grid">
        <section className="card inspector">
          <div className="card-head">
            <h2>Live Consent Inspector</h2>
            <button type="button" className="btn btn-amber" onClick={sendTestEvent}>
              Send Test Event
            </button>
          </div>

          <div className="inspector-cols">
            <div>
              <h3>
                Consent Mode v2 flags
              </h3>
              <ul className="flag-list">
                {FLAG_KEYS.map((k) => (
                  <li key={k}>
                    <code>{k}</code>
                    <Badge value={flags[k]} />
                  </li>
                ))}
              </ul>
              <p className="muted small">
                UI state: analytics=<b>{String(consent.analytics)}</b>, marketing=
                <b>{String(consent.marketing)}</b>
              </p>
            </div>

            <div>
              <h3>
                localStorage <code>{STORAGE_KEY}</code>
              </h3>
              <pre className="code-block">{prettyStored(storedValue)}</pre>
              <h3>GA cookies (document.cookie)</h3>
              <pre className="code-block">
                {gaCookies.length ? gaCookies.join('\n') : '— none —'}
              </pre>
            </div>
          </div>

          <div className="log-head">
            <h3>
              <code>dataLayer</code> Event Log <span className="muted small">(newest first)</span>
            </h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearDataLayerLog}>
              Clear log
            </button>
          </div>
          <ol className="event-log">
            {log.length === 0 && <li className="muted">No entries yet.</li>}
            {log.map((e) => (
              <li key={e.id} className={`log-${e.kind}`}>
                <div className="log-meta">
                  <span className="log-time">{e.time}</span>
                  <span className={`log-kind kind-${e.kind}`}>{e.kind}</span>
                  <span className="log-label">{e.label}</span>
                </div>
                <pre>{JSON.stringify(e.payload)}</pre>
              </li>
            ))}
          </ol>
        </section>

        <aside className="card checklist">
          <h2>Tag Assistant Demo Checklist</h2>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="step-num">{i + 1}</span>
                <div>
                  <strong>{s.title}</strong> <span className="muted">({s.hint})</span>
                  <p className="small">{s.detail}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="small muted">
            Attach a debugger at{' '}
            <a href="https://tagassistant.google.com" target="_blank" rel="noreferrer">
              tagassistant.google.com
            </a>{' '}
            and watch the <em>Consent</em> tab for each step.
          </p>
        </aside>
      </main>

      <CookieBanner />
    </div>
  );
}
