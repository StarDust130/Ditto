import { useEffect, useState } from 'react';
import { AUTOFILL_KEY, type AutofillSettings as Settings } from '../platform/autofill';

export function AutofillSettings() {
  const [settings, setSettings] = useState<Settings>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const reload = () => {
      void browser.runtime.sendMessage({ type: 'autofill:settings' })
        .then(setSettings).catch(() => setMessage('Autofill settings are unavailable.'));
    };
    const onChange: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, area) => {
      if (area === 'local' && changes[AUTOFILL_KEY]) reload();
    };
    browser.storage.onChanged.addListener(onChange);
    reload();
    return () => browser.storage.onChanged.removeListener(onChange);
  }, []);

  async function change(enabled: boolean) {
    setBusy(true);
    setMessage('');
    try {
      const result = await browser.runtime.sendMessage({ type: 'autofill:toggle', enabled });
      if (!result?.ok) throw new Error();
      setSettings({ enabled });
    } catch {
      setMessage('Could not update autofill settings.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="preference utility">
    <h3>Autofill</h3>
    <label><input type="checkbox" checked={settings?.enabled ?? false} disabled={busy || !settings}
      onChange={event => void change(event.target.checked)} /> Show the autofill card automatically</label>
    {message && <p role="alert">{message}</p>}
  </div>;
}
