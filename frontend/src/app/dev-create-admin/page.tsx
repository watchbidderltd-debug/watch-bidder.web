'use client';

import { useState } from 'react';
import { createAdminUser } from './actions';

export default function DevCreateAdminPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('loading');
    setError('');

    const result = await createAdminUser({ name, email, password });

    if (result.success) {
      setStatus('ok');
    } else {
      setStatus('error');
      setError(result.error);
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: '80px auto', fontFamily: 'monospace', padding: '0 16px' }}>
      <h1 style={{ fontSize: 18, marginBottom: 4 }}>[DEV] Create Admin User</h1>
      <p style={{ fontSize: 12, color: '#888', marginBottom: 24 }}>
        Development only. Blocked in production.
      </p>

      {status === 'ok' ? (
        <p style={{ color: 'green' }}>Admin created: {email}</p>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            type="text"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            style={inputStyle}
          />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={inputStyle}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={inputStyle}
          />
          {status === 'error' && (
            <p style={{ color: 'red', fontSize: 13 }}>{error}</p>
          )}
          <button type="submit" disabled={status === 'loading'} style={buttonStyle}>
            {status === 'loading' ? 'Creating...' : 'Create Admin'}
          </button>
        </form>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  padding: '8px 12px',
  border: '1px solid #ccc',
  borderRadius: 4,
  fontSize: 14,
  fontFamily: 'monospace',
};

const buttonStyle: React.CSSProperties = {
  padding: '10px',
  background: '#111',
  color: '#fff',
  border: 'none',
  borderRadius: 4,
  cursor: 'pointer',
  fontSize: 14,
  fontFamily: 'monospace',
};
