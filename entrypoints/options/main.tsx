import { SlidersHorizontal, LockKeyhole } from 'lucide-react';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { Information } from '../../src/components/Information';
import { AppearanceControl } from '../../src/components/AppearanceControl';
import { Brand } from '../../src/components/Brand';
import './style.css';

function Options() {
  return <main className="settings">
    <div className="topbar"><Brand /><span><LockKeyhole size={13} aria-hidden="true" /> Local by design</span></div>
    <header><h1>My Information</h1><p>A little less repetition. All your details in one place.</p></header>
    <Information />
    <section className="panel" aria-labelledby="preferences-title">
      <h2 id="preferences-title" className="preferences-heading"><SlidersHorizontal size={17} aria-hidden="true" />Preferences</h2>
      <div className="preference"><AppearanceControl /></div>
    </section>
  </main>;
}
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><Options /></React.StrictMode>);
