import { Activity as ActivityIcon, Check, ChevronDown, CircleAlert, LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ACTIVITY_KEY, activityLabels, activityHelp, activityTone, recentActivity, type Activity } from '../features/writing/activity';

export function WritingActivity() {
  const [rows, setRows] = useState<Activity>([]);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState('all');
  useEffect(() => {
    let active = true;
    let latest = 0;
    async function refresh() {
      const version = ++latest;
      try {
        const response = await browser.runtime.sendMessage({ type: 'writing:activity' });
        if (active && version === latest) { setRows(recentActivity(response)); setError(false); }
      } catch { if (active && version === latest) setError(true); }
    }
    void refresh();
    const timer = setInterval(() => { void refresh(); }, 30_000);
    const focus = () => { void refresh(); };
    const changes: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, area) => {
      if (area === 'session' && changes[ACTIVITY_KEY] && active) setRows(recentActivity(changes[ACTIVITY_KEY].newValue));
    };
    browser.storage.onChanged.addListener(changes);
    window.addEventListener('focus', focus);
    return () => {
      active = false; clearInterval(timer);
      window.removeEventListener('focus', focus);
      browser.storage.onChanged.removeListener(changes);
    };
  }, []);
  const successful = rows.filter(row => activityTone(row.code) === 'success').length;
  const failed = rows.filter(row => activityTone(row.code) === 'error' || row.code === 'limit').length;
  const visible = [...rows].reverse().filter(row => filter === 'all' ||
    (filter === 'success' ? activityTone(row.code) === 'success' :
      activityTone(row.code) === 'error' || row.code === 'limit'));

  return <section className="panel writing-activity" aria-labelledby="activity-title">
    <div className="activity-heading"><h2 id="activity-title"><ActivityIcon size={17} aria-hidden="true" />Writing activity</h2><span>Last hour</span></div>
    <div className="activity-counts">
      <span>{rows.filter(row => row.sent || row.code === 'sent').length} API requests</span>
      <span className="activity-success">{successful} successful</span>
      <span className="activity-error">{failed} failed</span>
    </div>
    <label className="activity-filter">Show
      <select aria-label="Show activity" value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="all">All checks</option><option value="success">Successful</option><option value="failed">Failed</option>
      </select>
    </label>
    {error ? <p role="status">Could not load activity.</p> : !visible.length
      ? <p>{rows.length ? 'No checks match this filter.' : 'No checks yet. Focus a draft and press Alt+Shift+G.'}</p>
      : <div className="activity-list">{visible.map((row, index) => {
        const tone = activityTone(row.code);
        const StatusIcon = tone === 'success' ? Check : tone === 'pending' ? LoaderCircle : CircleAlert;
        return <details className="activity-item" data-tone={tone} key={row.requestId ?? `${row.time}-${index}`}>
          <summary><span className="activity-dot"><StatusIcon size={14} aria-hidden="true" /></span>
            <strong>{activityLabels[row.code]}</strong>
            <time dateTime={new Date(row.time).toISOString()}>{new Date(row.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
            <ChevronDown size={14} aria-hidden="true" />
          </summary>
          <div className="activity-detail"><p>{activityHelp[row.code]}</p>
            <dl>
              <div><dt>API request</dt><dd>{row.sent || row.code === 'sent' ? 'Sent to Groq' : row.requestId ? 'Not sent' : 'Earlier event · request unknown'}</dd></div>
              {row.model && <div><dt>Model</dt><dd>{row.model}</dd></div>}
              {row.durationMs !== undefined && <div><dt>Elapsed</dt><dd>{(row.durationMs / 1000).toFixed(1)}s</dd></div>}
              {row.retryAfter && <div><dt>Cooldown at check</dt><dd>{row.retryAfter}s</dd></div>}
            </dl>
          </div>
        </details>;
      })}</div>}
    <p className="activity-footnote">Up to 100 checks · This browser session · Drafts and keys stay out of activity</p>
  </section>;
}
