import React from 'react';
import ReactDOM from 'react-dom/client';
import { UserRound } from 'lucide-react';
import { AppearanceControl } from '../../src/components/AppearanceControl';
import { Brand } from '../../src/components/Brand';
import './style.css';

function Options() {
  return <main className="settings">
    <Brand />
    <header><h1>My Information</h1><p>Your saved details will live here, on this device.</p></header>
    <section className="panel empty" aria-labelledby="empty-title">
      <span className="empty-icon"><UserRound size={22} aria-hidden="true" /></span>
      <h2 id="empty-title">Nothing saved yet</h2>
      <p>Adding information will be available in a future update.</p>
    </section>
    <section className="panel" aria-labelledby="preferences-title">
      <h2 id="preferences-title">Preferences</h2>
      <div className="preference"><AppearanceControl /></div>
    </section>
  </main>;
}
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><Options /></React.StrictMode>);
