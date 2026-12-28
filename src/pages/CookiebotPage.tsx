import { useEffect, useState } from 'react';

const COOKIEBOT_ID = import.meta.env.VITE_COOKIEBOT_ID?.trim() || '';
const CALENDLY_URL = import.meta.env.VITE_CALENDLY_URL?.trim() || 'https://calendly.com/your-handle/30min';

interface CookiebotConsent {
  necessary: boolean;
  preferences: boolean;
  statistics: boolean;
  marketing: boolean;
  stamp: string;
}

const DEFAULT_CONSENT: CookiebotConsent = {
  necessary: true,
  preferences: false,
  statistics: false,
  marketing: false,
  stamp: '',
};

const CATEGORIES: { key: keyof Omit<CookiebotConsent, 'stamp'>; label: string; description: string }[] = [
  { key: 'necessary', label: 'necessary', description: 'Essential for Cookiebot and core page functionality' },
  { key: 'preferences', label: 'preferences', description: 'Remembers user preferences and embedded widgets' },
  { key: 'statistics', label: 'statistics', description: 'Analytics and aggregated usage measurement' },
  { key: 'marketing', label: 'marketing', description: 'Third-party embeds, scheduling widgets, and ad tracking' },
];

function readCookiebotConsent(): CookiebotConsent | null {
  if (!window.Cookiebot?.consent) return null;
  const c = window.Cookiebot.consent;
  return {
    necessary: !!c.necessary,
    preferences: !!c.preferences,
    statistics: !!c.statistics,
    marketing: !!c.marketing,
    stamp: c.stamp || '',
  };
}

export default function CookiebotPage() {
  const hasCookiebotId = COOKIEBOT_ID.length > 0;
  const [consent, setConsent] = useState<CookiebotConsent>(() => readCookiebotConsent() ?? DEFAULT_CONSENT);
  const [scriptLoaded, setScriptLoaded] = useState<boolean>(() => !!window.Cookiebot);

  useEffect(() => {
    if (!hasCookiebotId) return;

    const syncFromWindow = () => {
      const current = readCookiebotConsent();
      if (current) {
        setConsent(current);
        setScriptLoaded(true);
      }
    };

    const events = ['CookiebotOnLoad', 'CookiebotOnAccept', 'CookiebotOnDecline', 'CookiebotOnConsentReady'];
    events.forEach((ev) => window.addEventListener(ev, syncFromWindow));

    if (!document.getElementById('Cookiebot')) {
      const script = document.createElement('script');
      script.id = 'Cookiebot';
      script.src = 'https://consent.cookiebot.com/uc.js';
      script.setAttribute('data-cbid', COOKIEBOT_ID);
      script.setAttribute('data-blockingmode', 'auto');
      script.type = 'text/javascript';
      script.async = true;
      script.onload = syncFromWindow;
      document.head.appendChild(script);
    } else {
      syncFromWindow();
    }

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, syncFromWindow));
    };
  }, [hasCookiebotId]);

  const calendlyAllowed = consent.preferences || consent.marketing;

  const handleOpenSettings = () => {
    if (hasCookiebotId && window.Cookiebot) {
      window.Cookiebot.renew();
    } else {
      setConsent({ ...DEFAULT_CONSENT, preferences: true, statistics: true, marketing: true, stamp: 'demo-granted' });
    }
  };

  const handleAcceptAllDemo = () => {
    if (hasCookiebotId && window.Cookiebot) {
      window.Cookiebot.submitCustomConsent(true, true, true);
    } else {
      setConsent({ necessary: true, preferences: true, statistics: true, marketing: true, stamp: 'demo-granted' });
    }
  };

  const handleWithdraw = () => {
    if (hasCookiebotId && window.Cookiebot) {
      window.Cookiebot.withdraw();
    } else {
      setConsent(DEFAULT_CONSENT);
    }
  };

  return (
    <main className="layout-single">
      <section className="page-hero">
        <div>
          <h2>Cookiebot + Calendly Integration</h2>
          <p className="page-lead">
            Dedicated route for testing Cookiebot&apos;s <code>uc.js</code> banner and consent-gated Calendly
            scheduling without overlap from the custom React banner.
          </p>
        </div>
        <span className={`gtm-status ${hasCookiebotId ? 'is-on' : 'is-off'}`}>
          {hasCookiebotId
            ? scriptLoaded
              ? `Cookiebot active (${COOKIEBOT_ID})`
              : `Loading Cookiebot (${COOKIEBOT_ID})…`
            : 'Demo mode — set VITE_COOKIEBOT_ID for live uc.js'}
        </span>
      </section>

      <div className="two-col">
        <section aria-labelledby="cb-signals-title">
          <div className="section-head">
            <h3 id="cb-signals-title">Cookiebot consent state</h3>
            <p className="section-meta">{consent.stamp ? `Stamp: ${consent.stamp}` : 'No consent stamp yet'}</p>
          </div>
          <ul className="signals">
            {CATEGORIES.map((cat) => {
              const granted = consent[cat.key];
              return (
                <li key={cat.key} className="signal">
                  <div className="signal-text">
                    <code className="signal-name">{cat.label}</code>
                    <span className="signal-desc">{cat.description}</span>
                  </div>
                  <div
                    className={`signal-state is-${granted ? 'granted' : 'denied'}`}
                    role="img"
                    aria-label={`${cat.label}: ${granted ? 'granted' : 'denied'}`}
                  >
                    <span className="seg seg-denied">Denied</span>
                    <span className="seg seg-granted">Granted</span>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="cb-actions">
            <button type="button" className="btn btn-solid" onClick={handleAcceptAllDemo}>
              {hasCookiebotId ? 'Grant all via Cookiebot' : 'Simulate grant all'}
            </button>
            <button type="button" className="btn btn-outline" onClick={handleOpenSettings}>
              {hasCookiebotId ? 'Open Cookiebot settings' : 'Simulate preferences'}
            </button>
            <button type="button" className="btn btn-quiet" onClick={handleWithdraw}>
              Withdraw Cookiebot consent
            </button>
          </div>
        </section>

        <section aria-labelledby="calendly-title">
          <div className="section-head">
            <h3 id="calendly-title">Calendly inline embed</h3>
            <p className="section-meta">Requires preferences or marketing</p>
          </div>

          {calendlyAllowed ? (
            <div className="calendly-frame-wrap">
              <iframe
                title="Calendly Scheduling"
                src={`${CALENDLY_URL}?hide_gdpr_banner=1`}
                className="calendly-frame"
                loading="lazy"
              />
              <p className="calendly-foot">
                Embedding <code>{CALENDLY_URL}</code>.{' '}
                <a href={CALENDLY_URL} target="_blank" rel="noreferrer">
                  Open in new tab
                </a>
              </p>
            </div>
          ) : (
            <div className="calendly-blocked">
              <span className="blocked-badge">Blocked until consent</span>
              <h4>Calendly widget is paused</h4>
              <p>
                Calendly uses third-party cookies for scheduling. Grant <code>preferences</code> or{' '}
                <code>marketing</code> consent in Cookiebot to load the embed.
              </p>
              <button type="button" className="btn btn-solid" onClick={handleOpenSettings}>
                {hasCookiebotId ? 'Review Cookiebot consent' : 'Grant consent to load Calendly'}
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
