import { useEffect, useState } from 'react';

const GTM_ID = import.meta.env.VITE_GTM_ID;
const GTM_ACTIVE = !!GTM_ID && GTM_ID !== 'GTM-XXXXXXX' && /^GTM-[A-Z0-9]+$/i.test(GTM_ID);

interface DetectionState {
  hasDataLayer: boolean;
  dataLayerCount: number;
  hasGtag: boolean;
  defaultFirst: boolean;
  gtmScriptPresent: boolean;
}

function inspectRuntime(): DetectionState {
  const dl = Array.isArray(window.dataLayer) ? window.dataLayer : [];
  const first = dl[0];
  let defaultFirst = false;
  if (first && (Array.isArray(first) || Object.prototype.toString.call(first) === '[object Arguments]')) {
    const args = Array.from(first as ArrayLike<unknown>);
    defaultFirst = args[0] === 'consent' && args[1] === 'default';
  }
  const gtmScriptPresent = Array.from(document.scripts).some((s) =>
    s.src.includes('googletagmanager.com/gtm.js')
  );

  return {
    hasDataLayer: Array.isArray(window.dataLayer),
    dataLayerCount: dl.length,
    hasGtag: typeof window.gtag === 'function',
    defaultFirst,
    gtmScriptPresent,
  };
}

export default function TagAssistantPage() {
  const [runtime, setRuntime] = useState<DetectionState>(inspectRuntime);

  useEffect(() => {
    const id = window.setInterval(() => setRuntime(inspectRuntime()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const checks = [
    {
      label: 'VITE_GTM_ID configured',
      ok: GTM_ACTIVE,
      detail: GTM_ACTIVE ? `Using container ${GTM_ID}` : 'Not set (or placeholder GTM-XXXXXXX)',
    },
    {
      label: 'window.dataLayer & gtag() ready',
      ok: runtime.hasDataLayer && runtime.hasGtag,
      detail: `${runtime.dataLayerCount} entries recorded in dataLayer`,
    },
    {
      label: 'Consent default is first dataLayer entry',
      ok: runtime.defaultFirst,
      detail: runtime.defaultFirst
        ? "gtag('consent', 'default', …) ran synchronously before GTM"
        : 'First entry is not a consent default command',
    },
    {
      label: 'gtm.js script injected',
      ok: runtime.gtmScriptPresent,
      detail: runtime.gtmScriptPresent
        ? 'googletagmanager.com/gtm.js present in document'
        : 'Offline demo mode (no external GTM script loaded)',
    },
  ];

  return (
    <main className="layout-single">
      <section className="page-hero">
        <div>
          <h2>Tag Assistant Setup &amp; Detection</h2>
          <p className="page-lead">
            Live runtime checks for GTM and Consent Mode v2 readiness, plus instructions for connecting Google Tag
            Assistant.
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={() => setRuntime(inspectRuntime())}>
          Re-check runtime
        </button>
      </section>

      <div className="two-col">
        <section aria-labelledby="ta-checks-title">
          <div className="section-head">
            <h3 id="ta-checks-title">Runtime detection</h3>
          </div>
          <ul className="signals">
            {checks.map((c) => (
              <li key={c.label} className="signal">
                <div className="signal-text">
                  <span className="signal-name">{c.label}</span>
                  <span className="signal-desc">{c.detail}</span>
                </div>
                <div className={`signal-state is-${c.ok ? 'granted' : 'denied'}`}>
                  <span className="seg seg-denied">Off</span>
                  <span className="seg seg-granted">Ready</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ta-steps-title">
          <div className="section-head">
            <h3 id="ta-steps-title">Connecting Tag Assistant</h3>
          </div>
          <ol className="steps card-steps">
            <li className="step is-current">
              <span className="step-marker" aria-hidden="true">1</span>
              <div>
                <h3>Configure GTM container</h3>
                <p>
                  Add your test GA4 Google Tag in GTM triggered on <strong>Initialization – All Pages</strong> and
                  publish the container.
                </p>
              </div>
            </li>
            <li className="step is-todo">
              <span className="step-marker" aria-hidden="true">2</span>
              <div>
                <h3>Set VITE_GTM_ID</h3>
                <p>
                  Copy <code>.env.example</code> to <code>.env.local</code>, set <code>VITE_GTM_ID=GTM-…</code>, and
                  restart <code>npm run dev</code>.
                </p>
              </div>
            </li>
            <li className="step is-todo">
              <span className="step-marker" aria-hidden="true">3</span>
              <div>
                <h3>Open Tag Assistant</h3>
                <p>
                  Visit{' '}
                  <a href="https://tagassistant.google.com" target="_blank" rel="noreferrer">
                    tagassistant.google.com
                  </a>
                  , add <code>http://localhost:5173</code>, and inspect the <strong>Consent</strong> tab while testing
                  accept, reject, and withdraw on <strong>Custom Consent Lab</strong>.
                </p>
              </div>
            </li>
          </ol>
        </section>
      </div>
    </main>
  );
}
