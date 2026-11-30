import { useState } from 'react';
import { createRoot } from 'react-dom/client';

function Form() {
  const [mount, setMount] = useState(0);
  const [value, setValue] = useState('');
  return <form onSubmit={event => event.preventDefault()}>
    <button type="button" onClick={() => setMount(key => key + 1)}>Mount or replace input</button>
    {mount > 0 && <label key={mount}>Your Name <input value={value} onChange={event => setValue(event.target.value)} /></label>}
    <output aria-label="React state">{value}</output>
  </form>;
}

createRoot(document.getElementById('root')!).render(<Form />);
