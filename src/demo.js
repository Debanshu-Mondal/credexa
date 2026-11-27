// Live database demo login. Set this to the deployed API URL before hosting.
window.CREDEXA_API_URL = window.CREDEXA_API_URL || 'http://localhost:4000';
(() => {
  const button = document.getElementById('demoLaunch');
  if (!button) return;
  button.addEventListener('click', () => {
    const modal = document.getElementById('modal');
    const body = document.getElementById('modalBody');
    body.innerHTML = `
      <h2>Explore Credexa with a demo account</h2>
      <p>Choose a role. This signs in to a seeded Supabase Auth account and loads sample records stored in the database.</p>
      <div class="callout warn">Demo credentials are provisioned by the project owner. No real funds or verified invoices are involved.</div>
      <div class="modal-actions">
        <button class="btn btn-outline" id="demoBorrower">Borrower demo</button>
        <button class="btn btn-primary" id="demoFinancier">Financier demo</button>
      </div>
      <p id="demoResult" class="fine-print section-gap" aria-live="polite"></p>`;
    modal.showModal();
    for (const role of ['borrower', 'financier']) {
      document.getElementById(role === 'borrower' ? 'demoBorrower' : 'demoFinancier').addEventListener('click', async () => {
        const result = document.getElementById('demoResult');
        result.textContent = 'Connecting to the Credexa database…';
        try {
          const base = window.CREDEXA_API_URL.replace(/\/$/, '');
          const login = await fetch(base + '/api/demo/login', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role })
          });
          const auth = await login.json();
          if (!login.ok) throw new Error(auth.error || 'Demo login failed.');
          sessionStorage.setItem('credexa_demo_session', JSON.stringify(auth.session));
          const response = await fetch(base + '/api/dashboard?role=' + role, {
            headers: { Authorization: 'Bearer ' + auth.session.access_token }
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'Could not load demo data.');
          result.innerHTML = '<b>Connected successfully.</b><br>' +
            'Role: ' + role + '<br>Database invoices: ' + data.invoices.length +
            '<br>Investment records: ' + data.investments.length +
            '<br>Wallet ledger entries: ' + data.transactions.length +
            '<br><span class="hint">Authenticated session is active in this browser tab. Existing prototype controls remain simulated until individually wired to the API.</span>';
        } catch (error) {
          result.textContent = error.message + ' Configure Supabase, run the SQL migration and seed script, then start the API.';
        }
      });
    }
  });
})();