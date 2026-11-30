import { useEffect, useState } from 'react';
import { APPEARANCE_KEY, parseAppearance, readAppearance, writeAppearance, type Appearance } from '../platform/appearance';

export function AppearanceControl() {
  const [appearance, setAppearance] = useState<Appearance>('auto');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let changed = false;
    const onChange = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      if (area === 'local' && APPEARANCE_KEY in changes) {
        changed = true;
        setAppearance(parseAppearance(changes[APPEARANCE_KEY].newValue));
      }
    };
    browser.storage.onChanged.addListener(onChange);
    readAppearance(browser.storage.local).then(value => {
      if (active && !changed) setAppearance(value);
    }).catch(() => {
      if (active) setError('Could not load appearance preference.');
    }).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; browser.storage.onChanged.removeListener(onChange); };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = appearance;
  }, [appearance]);

  async function changeAppearance(value: Appearance) {
    setError('');
    setReady(false);
    try {
      await writeAppearance(browser.storage.local, value);
      setAppearance(value);
    } catch {
      setError('Could not save appearance preference. Please try again.');
    } finally {
      setReady(true);
    }
  }

  return <div className="appearance">
    <div><label htmlFor="appearance">Appearance</label><p>Choose how Ditto looks on this device.</p></div>
    <select id="appearance" value={appearance} disabled={!ready} onChange={event => void changeAppearance(event.target.value as Appearance)}>
      <option value="auto">Auto</option><option value="light">Light</option><option value="dark">Dark</option>
    </select>
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
}
