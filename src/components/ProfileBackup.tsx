import { useState, type ChangeEvent } from 'react';
import { MAX_BACKUP_BYTES, parseBackup } from '../domain/profile/backup';
import type { Profile } from '../domain/profile/profile';

export function ProfileBackup() {
  const [backup, setBackup] = useState<{ raw: string; count: number }>();
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  function report(text: string, failed = false) {
    setMessage(text);
    setError(failed);
  }

  async function exportBackup() {
    setBusy(true);
    try {
      const result: { ok: boolean; profile?: Profile } = await browser.runtime.sendMessage({ type: 'profile:read' });
      if (!result?.ok || !result.profile) throw new Error('Could not read saved information.');
      const { schemaVersion, fields } = result.profile;
      const text = JSON.stringify({ schemaVersion, fields: fields.map(({ id, label, value, aliases, kind, updatedAt }) =>
        ({ id, label, value, aliases, kind, updatedAt })) });
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ditto-profile.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      report('Backup exported.');
    } catch {
      report('Could not export saved information.', true);
    } finally {
      setBusy(false);
    }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBackup(undefined);
    setBusy(true);
    report('');
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('Backup exceeds 10 MB.');
      const raw = await file.text();
      const profile = parseBackup(raw);
      setBackup({ raw, count: profile.fields.length });
      setMode('merge');
    } catch (cause) {
      report(cause instanceof Error ? cause.message : 'Could not open this backup.', true);
    } finally {
      setBusy(false);
    }
  }

  async function importBackup() {
    if (!backup || busy) return;
    setBusy(true);
    try {
      const result = await browser.runtime.sendMessage({ type: 'profile:import', mode, raw: backup.raw });
      if (!result?.ok) throw new Error(result?.error ?? 'Could not import the backup.');
      report('Backup imported.');
      setBackup(undefined);
    } catch (cause) {
      report(cause instanceof Error ? cause.message : 'Could not import the backup.', true);
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel utility" aria-labelledby="backup-title">
    <h2 id="backup-title">Profile backup</h2>
    <p>Backups contain your saved information in plain text. Keep them somewhere private.</p>
    <div className="backup-actions">
      <button type="button" disabled={busy} onClick={() => void exportBackup()}>Export JSON</button>
      <label>Open a JSON backup <input type="file" accept=".json,application/json" disabled={busy} onChange={event => void chooseFile(event)} /></label>
    </div>
    {backup && <fieldset>
      <legend>Import {backup.count} {backup.count === 1 ? 'field' : 'fields'}</legend>
      <label><input type="radio" name="import-mode" checked={mode === 'merge'} disabled={busy} onChange={() => setMode('merge')} /> Merge new fields with saved information</label>
      <label><input type="radio" name="import-mode" checked={mode === 'replace'} disabled={busy} onChange={() => setMode('replace')} /> Replace all saved information with this backup</label>
      <div className="backup-actions">
        <button type="button" disabled={busy} onClick={() => setBackup(undefined)}>Cancel import</button>
        <button type="button" disabled={busy} onClick={() => void importBackup()}>{mode === 'replace' ? 'Confirm replacement' : 'Confirm merge'}</button>
      </div>
    </fieldset>}
    {message && <p role={error ? 'alert' : 'status'}>{message}</p>}
  </section>;
}
