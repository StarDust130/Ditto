import { ArrowUpRight, UserRound } from 'lucide-react';
import { AppearanceControl } from '../../src/components/AppearanceControl';
import { Brand } from '../../src/components/Brand';

export default function App() {
  return <main className="popup">
    <Brand />
    <p className="intro">Your information, ready when you need it.</p>
    <button className="navigation" type="button" onClick={() => void browser.runtime.openOptionsPage()}>
      <span className="nav-icon"><UserRound size={18} aria-hidden="true" /></span>
      <span><strong>My Information</strong><small>Open your settings</small></span>
      <ArrowUpRight size={17} aria-hidden="true" />
    </button>
    <div className="popup-appearance"><AppearanceControl /></div>
  </main>;
}
