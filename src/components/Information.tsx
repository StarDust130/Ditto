import { Plus, Pencil, Trash2, Search, FileText, Mail, Phone, Link, Calendar, Hash, UserRound, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { fieldInputSchema, type FieldInput, type Profile, type SavedField } from '../domain/profile/profile';
import { PROFILE_KEY } from '../platform/profile';

type Response = { ok: true; profile: Profile } | { ok: false; error: string };
type Draft = { label: string; value: string; aliases: string; kind: FieldInput['kind'] };
const blank = (): Draft => ({ label: '', value: '', aliases: '', kind: 'text' });

export function Information() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingId, setEditingId] = useState<string>();
  const [formError, setFormError] = useState('');
  const [deleteId, setDeleteId] = useState<string>();

  const load = useCallback(async () => {
    try {
      const response: Response = await browser.runtime.sendMessage({ type: 'profile:read' });
      if (!response?.ok) throw new Error(response?.error || 'Could not load your information.');
      setProfile(response.profile); setError('');
    } catch (cause) {
      setProfile(null); setError(cause instanceof Error ? cause.message : 'Could not load your information.');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(load);
    const onChange = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && PROFILE_KEY in changes) void load();
    };
    browser.storage.onChanged.addListener(onChange);
    return () => browser.storage.onChanged.removeListener(onChange);
  }, [load]);

  function edit(field?: SavedField) {
    setEditingId(field?.id); setFormError(''); setDeleteId(undefined);
    setDraft(field ? { label: field.label, value: field.value, aliases: field.aliases.join('\n'), kind: field.kind } : blank());
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || busy) return;
    const field = { ...draft, aliases: draft.aliases.split('\n').map(a => a.trim()).filter(Boolean) };
    const result = fieldInputSchema.safeParse(field);
    if (!result.success) {
      setFormError(result.error.issues.map(issue => `${issue.path[0] === 'value' ? 'Value' : issue.path[0] === 'label' ? 'Label' : 'Field'}: ${issue.message}`).join(' '));
      return;
    }
    setBusy(true); setFormError('');
    try {
      const response: Response = await browser.runtime.sendMessage({ type: 'profile:save', id: editingId, field: result.data });
      if (!response?.ok) throw new Error(response?.error || 'Could not save your information.');
      setProfile(response.profile); setDraft(null);
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not save your information.'); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    setBusy(true); setError('');
    try {
      const response: Response = await browser.runtime.sendMessage({ type: 'profile:delete', id });
      if (!response?.ok) throw new Error(response?.error || 'Could not delete this field.');
      setProfile(response.profile); setDeleteId(undefined);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not delete this field.'); }
    finally { setBusy(false); }
  }
  const visible = profile?.fields.filter(field => field.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) ?? [];
  return <section className="panel information" aria-labelledby="information-title">
    <div className="section-heading"><div><h2 id="information-title">Saved information</h2><p>Stored locally on this device.</p></div>
      {profile && !draft && <button type="button" className="primary" onClick={() => edit()}><Plus size={16} aria-hidden="true" />Add field</button>}
    </div>
    <p className="privacy-note"><ShieldCheck size={15} aria-hidden="true" /><span>Keep it personal, not sensitive. Never save passwords, codes, or payment details. Storage is not encrypted.</span></p>
    {loading && <p role="status">Loading your information…</p>}
    {error && <div className="notice" role="alert">{error} {!profile && <button type="button" onClick={() => { setLoading(true); void load(); }}>Try again</button>}</div>}
    {draft && <form className="editor" onSubmit={event => void save(event)} noValidate>
      <h3>{editingId ? 'Edit field' : 'Add a field'}</h3>
      <label htmlFor="field-label">Label</label><input id="field-label" autoFocus maxLength={100} value={draft.label} onChange={e => setDraft({ ...draft, label: e.target.value })} placeholder="e.g. Full name" />
      <label htmlFor="field-kind">Type</label><select id="field-kind" value={draft.kind} onChange={e => setDraft({ ...draft, kind: e.target.value as Draft['kind'] })}>
        <option value="text">Text</option><option value="email">Email</option><option value="tel">Phone</option><option value="url">URL</option><option value="textarea">Long answer</option><option value="number">Number</option><option value="date">Date</option>
      </select>
      <label htmlFor="field-value">Value</label><textarea id="field-value" maxLength={10000} rows={draft.kind === 'textarea' ? 5 : 2} value={draft.value} onChange={e => setDraft({ ...draft, value: e.target.value })} />
      <label htmlFor="field-aliases">Aliases <span className="optional">(optional, one per line)</span></label><textarea id="field-aliases" rows={2} value={draft.aliases} onChange={e => setDraft({ ...draft, aliases: e.target.value })} placeholder="Other names for this field" />
      {formError && <p className="notice" role="alert">{formError}</p>}
      <div className="actions"><button type="button" disabled={busy} onClick={() => setDraft(null)}>Cancel</button><button className="primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save field'}</button></div>
    </form>}
    {profile && profile.fields.length > 0 && <div className="list">
      <label className="search-label" htmlFor="search"><Search size={16} aria-hidden="true" />Search by label</label><input id="search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search information" />
      {visible.length === 0 && <p>No matching fields.</p>}
      {visible.map(field => <article className="field" key={field.id}>
        <span className="field-icon">{(() => { const Icon = ({ email: Mail, tel: Phone, url: Link, textarea: FileText, date: Calendar, number: Hash, text: UserRound })[field.kind]; return <Icon size={18} aria-hidden="true" />; })()}</span><div className="field-copy"><h3>{field.label}</h3><p className="field-value">{field.value}</p>{field.aliases.length > 0 && <p className="aliases">Aliases: {field.aliases.join(', ')}</p>}</div>
        {deleteId === field.id ? <div className="delete-confirm"><span>Delete this field?</span><button type="button" disabled={busy} onClick={() => setDeleteId(undefined)}>Cancel</button><button type="button" disabled={busy} onClick={() => void remove(field.id)}>Confirm delete</button></div> : <div className="field-actions"><button type="button" onClick={() => edit(field)} aria-label={`Edit ${field.label}`} title={`Edit ${field.label}`}><Pencil size={15} aria-hidden="true" /></button><button type="button" onClick={() => setDeleteId(field.id)} aria-label={`Delete ${field.label}`} title={`Delete ${field.label}`}><Trash2 size={15} aria-hidden="true" /></button></div>}
      </article>)}
    </div>}
    {profile && profile.fields.length === 0 && !draft && <div className="empty"><h3>Nothing saved yet</h3><p>Add a field to keep useful information close at hand.</p></div>}
  </section>;
}
