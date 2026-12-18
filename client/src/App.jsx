import { useEffect, useState } from 'react';

export default function App() {
  const [endpoints, setEndpoints] = useState([]);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  async function loadEndpoints() {
    const res = await fetch('/api/endpoints');
    setEndpoints(await res.json());
  }

  useEffect(() => {
    loadEndpoints();
  }, []);

  async function addEndpoint(e) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/endpoints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, url }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error || 'Failed to add endpoint');
    setName('');
    setUrl('');
    await loadEndpoints();
  }

  async function openHistory(ep) {
    setSelected(ep);
    const res = await fetch(`/api/endpoints/${ep._id}/history`);
    setHistory(await res.json());
  }

  async function checkEndpoint(ep) {
    setError('');
    const res = await fetch(`/api/endpoints/${ep._id}/check`, { method: 'POST' });
    if (!res.ok) return setError('Health check failed');
    await loadEndpoints();
    if (selected?._id === ep._id) {
      await openHistory(ep);
    }
  }

  async function removeEndpoint(id) {
    await fetch(`/api/endpoints/${id}`, { method: 'DELETE' });
    if (selected?._id === id) {
      setSelected(null);
      setHistory([]);
    }
    await loadEndpoints();
  }

  const healthyCount = endpoints.filter((ep) => ep.lastStatus === 'Healthy').length;
  const failedCount = endpoints.filter((ep) => ep.lastStatus === 'Failed').length;
  const pendingCount = endpoints.filter((ep) => ep.lastStatus === 'Pending').length;

  return (
    <main className="container">
      <h1>API Pulse Lite</h1>

      <section className="stats">
        <div className="stat-card">
          <div className="stat-label">Total</div>
          <div className="stat-value">{endpoints.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Healthy</div>
          <div className="stat-value">{healthyCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Failed</div>
          <div className="stat-value">{failedCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending</div>
          <div className="stat-value">{pendingCount}</div>
        </div>
      </section>

      <form onSubmit={addEndpoint} className="form-row">
        <input
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          className="url-input"
          placeholder="http://localhost:5000/api/demo/ok"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
        />
        <button type="submit">Register</button>
      </form>

      {error && <p className="error">{error}</p>}

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>URL</th>
              <th>Status</th>
              <th>Response Time</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {endpoints.map((ep) => (
              <tr key={ep._id}>
                <td>{ep.name}</td>
                <td>{ep.url}</td>
                <td>
                  <span className={`badge badge-${ep.lastStatus.toLowerCase()}`}>
                    {ep.lastStatus}
                  </span>
                </td>
                <td>{ep.lastResponseTimeMs !== null ? `${ep.lastResponseTimeMs} ms` : '—'}</td>
                <td className="actions">
                  <button onClick={() => checkEndpoint(ep)}>Check</button>
                  <button className="btn-secondary" onClick={() => openHistory(ep)}>
                    History
                  </button>
                  <button className="btn-danger" onClick={() => removeEndpoint(ep._id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <section className="history-card">
          <h2>History: {selected.name}</h2>
          <ul>
            {history.map((row) => (
              <li key={row._id}>
                {new Date(row.checkedAt).toLocaleString()} —{' '}
                <span className={`badge badge-${row.status.toLowerCase()}`}>{row.status}</span> (
                {row.responseTimeMs} ms)
                {row.errorMessage
                  ? ` — ${row.errorMessage}`
                  : row.statusCode
                    ? ` — HTTP ${row.statusCode}`
                    : ''}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
