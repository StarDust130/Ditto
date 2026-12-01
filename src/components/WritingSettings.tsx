import { Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { MODELS, WRITING_SETTINGS_KEY, type Model } from '../features/writing/contract';

type Settings = { enabled: boolean; model: Model };
type Status = { ok: true; settings: Settings; hasKey: boolean } | { ok: false };

export function WritingSettings() {
  const [status, setStatus] = useState<Status>();
  const [settings, setSettings] = useState<Settings>({ enabled: false, model: MODELS[0] });
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    let latest = 0;
    function refresh(initial = false) {
      const version = ++latest;
      void browser.runtime.sendMessage({ type: 'writing:settings' }).then((result: Status) => {
        if (!active || version !== latest) return;
        setStatus(result ?? { ok: false });
        if (result?.ok) {
          setSettings(current => initial ? result.settings : { ...current, enabled: result.settings.enabled });
        }
      }).catch(() => { if (initial && active && version === latest) setStatus({ ok: false }); });
    }
    const changes: Parameters<typeof browser.storage.onChanged.addListener>[0] = (updated, area) => {
      if (area === 'local' && updated[WRITING_SETTINGS_KEY]) refresh();
    };
    browser.storage.onChanged.addListener(changes);
    refresh(true);
    return () => {
      active = false;
      browser.storage.onChanged.removeListener(changes);
    };
  }, []);

  async function save(removeKey = false) {
    setMessage('');
    const replacement = key.trim();
    if (!removeKey && replacement && !/^gsk_[\w-]+$/.test(replacement)) {
      setMessage('Enter a Groq key that starts with gsk_.');
      return;
    }
    setBusy(true);
    try {
      const result: Status = await browser.runtime.sendMessage({
        type: 'writing:save', settings,
        ...(removeKey ? { removeKey: true } : replacement ? { key: replacement } : {}),
      });
      if (!result?.ok) throw new Error();
      setStatus(result);
      setSettings(result.settings);
      setKey('');
      setMessage(removeKey ? 'API key removed.' : 'Writing settings saved.');
    } catch {
      setMessage('Could not save writing settings. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy) void save();
  }

  return <section className="panel writing-settings" aria-labelledby="writing-title">
    <div className="writing-heading">
      <span className="writing-mark"><Sparkles aria-hidden="true" size={17} /></span>
      <div>
        <h2 id="writing-title">Writing</h2>
        <p>Fix grammar and spelling while keeping your tone.</p>
      </div>
      {status?.ok && <span className="writing-state">{status.settings.enabled ? 'On' : 'Off'}</span>}
    </div>
    {!status ? <p role="status">Loading writing settings…</p> : !status.ok
      ? <p role="status">Writing needs a browser that can protect extension storage. Reload Ditto in Chromium and try again.</p>
      : <form className="writing-form" onSubmit={submit}>
        <div className="writing-disclosure">When you click Fix grammar, Ditto sends the selected text or current field to Groq.</div>
        <label className="writing-toggle"><input type="checkbox" checked={settings.enabled}
          disabled={busy || (!status.hasKey && !key.trim())}
          onChange={event => setSettings({ ...settings, enabled: event.target.checked })} /> Enable grammar check</label>
        <div className="writing-grid">
          <label>Groq API key
            <input type="password" autoComplete="off" value={key} maxLength={200} spellCheck={false}
              disabled={busy} placeholder={status.hasKey ? '••••••••  Key saved' : 'Paste your Groq API key'}
              onChange={event => {
                setKey(event.target.value);
                if (!status.hasKey && !key) setSettings({ ...settings, enabled: true });
              }} />
          </label>
          <label>Model
            <select disabled={busy} value={settings.model} onChange={event => setSettings({ ...settings, model: event.target.value as Model })}>
              <option value={MODELS[0]}>GPT-OSS 20B</option>
              <option value={MODELS[1]}>GPT-OSS 120B</option>
            </select>
          </label>
        </div>
        <div className="writing-actions">
          {status.hasKey && <button type="button" disabled={busy} onClick={() => void save(true)}>Remove key</button>}
          <button type="submit" className="writing-save" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
        {message && <p role="status">{message}</p>}
      </form>}
  </section>;
}
