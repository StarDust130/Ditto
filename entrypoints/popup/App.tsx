import { ArrowUpRight, UserRound, LockKeyhole } from 'lucide-react';
import { Brand } from '../../src/components/Brand';

export default function App() {
  return <main className="popup">
    <Brand />
    <h1>Less typing.<br />More doing.</h1>
    <button className="navigation" type="button" onClick={() => void browser.runtime.openOptionsPage()}>
      <UserRound size={19} aria-hidden="true" />
      <span><strong>My Information</strong><small>Manage your saved details</small></span>
      <ArrowUpRight size={16} aria-hidden="true" />
    </button>
    <p className="popup-note"><LockKeyhole size={12} aria-hidden="true" /> Yours. On this device.</p>
  </main>;
}
