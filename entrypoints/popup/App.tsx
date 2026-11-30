import { ArrowUpRight, ScanLine, Undo2, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ToolbarFillResult } from '../../src/platform/autofill';
import { Brand } from '../../src/components/Brand';

export default function App() {
  const [busy, setBusy] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [message, setMessage] = useState('');
  const [choice, setChoice] = useState<Extract<ToolbarFillResult, { status: 'choose' }>>();
  const [groupId, setGroupId] = useState('');

  useEffect(() => {
    void browser.runtime.sendMessage({ type: 'autofill:toolbar-status' })
      .then(result => setCanUndo(Boolean(result?.canUndo))).catch(() => {});
  }, []);

  async function fill() {
    if (busy || (choice && !groupId)) return;
    setBusy(true);
    setMessage('');
    try {
      const response: ToolbarFillResult | undefined = await browser.runtime.sendMessage({
        type: 'autofill:toolbar-fill',
        ...(choice ? { selection: { groupId, offerId: choice.offerId } } : {}),
      });
      if (response?.status === 'filled') {
        window.close();
        return;
      }
      if (response?.status === 'choose') {
        setChoice(response);
        setGroupId('');
        return;
      }
      setChoice(undefined);
      setMessage(response?.status === 'empty' ? 'No matching empty fields.'
        : response?.status === 'stale' ? 'Nothing filled. Try again if the form changed.'
          : 'Autofill is unavailable on this page.');
    } catch {
      setMessage('Autofill is unavailable on this page.');
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    setBusy(true);
    setMessage('');
    try {
      const result = await browser.runtime.sendMessage({ type: 'autofill:toolbar-undo' });
      setCanUndo(false);
      setMessage(result?.ok ? 'Fill undone.' : 'No unchanged fields to undo.');
    } catch {
      setMessage('Undo is unavailable on this page.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="popup" aria-label="Ditto">
    <header className="popup-header"><Brand /></header>
    {choice && <div className="form-choice">
      <label htmlFor="fill-form">Choose a form</label>
      <select id="fill-form" value={groupId} disabled={busy} onChange={event => setGroupId(event.target.value)}>
        <option value="" disabled>Select form</option>
        {choice.groups.map(group => <option key={group.groupId} value={group.groupId}>{group.title} · {group.count}</option>)}
      </select>
    </div>}
    <button className="action primary" type="button" disabled={busy || Boolean(choice && !groupId)} onClick={() => void fill()}>
      <ScanLine size={18} aria-hidden="true" /><span>{busy ? 'Working…' : 'Autofill'}</span><ArrowUpRight size={14} aria-hidden="true" />
    </button>
    {canUndo && <button className="action" type="button" disabled={busy} onClick={() => void undo()}>
      <Undo2 size={16} aria-hidden="true" /><span>Undo last fill</span>
    </button>}
    <button className="action settings-link" type="button" onClick={() => void browser.runtime.openOptionsPage()}>
      <span className="settings-icon"><UserRound size={17} aria-hidden="true" /></span>
      <span className="action-copy"><strong>My Information</strong><small>Manage saved details</small></span>
      <ArrowUpRight size={13} aria-hidden="true" />
    </button>
    {message && <p role="status">{message}</p>}
  </main>;
}
