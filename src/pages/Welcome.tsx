import { useNavigate } from 'react-router-dom';
import { useSettings } from '../lib/store';
import { Logo, Wordmark } from '../components/Logo';
import { IconPin } from '../components/Icons';

/** First-run screen. Shown once per device, then Nearby is the home screen. */
export default function Welcome() {
  const [settings, setSettings] = useSettings();
  const navigate = useNavigate();
  const go = (to: string) => {
    setSettings({ ...settings, welcomed: true });
    navigate(to, { replace: true });
  };

  return (
    <div className="shell">
      <div className="welcome-panel">
        <div className="welcome-hill" aria-hidden="true" />
        <div style={{ position: 'relative', filter: 'drop-shadow(0 14px 14px rgba(27,26,24,0.16))' }}>
          <Logo variant="full" size={200} title="GolfNut logo" />
        </div>
        <div style={{ textAlign: 'center', position: 'relative' }}>
          <h1 style={{ margin: 0, lineHeight: 1 }}><Wordmark size={52} /></h1>
          <p style={{ margin: '12px 0 0', fontSize: 17, lineHeight: 1.4, color: 'var(--ink-deep)' }}>
            Ranges still open after work,<br />wherever work takes you.
          </p>
        </div>
      </div>
      <div style={{ padding: '20px 20px calc(24px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button className="btn-ink-lime" onClick={() => go('/')}><IconPin size={18} />Find a range near me</button>
        <button className="btn-outline" style={{ height: 52, borderRadius: 16, fontSize: 16 }} onClick={() => go('/places')}>Set home &amp; work</button>
      </div>
    </div>
  );
}
