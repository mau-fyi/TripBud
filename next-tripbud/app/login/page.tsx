'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const router = useRouter();

  const handleLogin = async (e) => {
    e.preventDefault();

    console.log('Logging in with username:', username);

    setSuccess('Login simulated! Check the console for the data.');
    sessionStorage.setItem('userName', username);
    sessionStorage.setItem('userId', '12345');
    setTimeout(() => {
      router.push('/dashboard');
    }, 2000);
  };

  return (
    <div className="container">
      <div className="row">
        <h1 className="text-[var(--third-color)] text-5xl mt-[10vh]">Log In</h1>
      </div>
      <div className="row">
        <form onSubmit={handleLogin} className="flex flex-col items-center">
          <input
            className="border-b-2 border-[var(--second-color)] text-lg h-[5vh] w-[30vw] outline-none px-2"
            id="login-username"
            placeholder="Press 'Enter' when done"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <label className="text-left w-[30vw] mt-0">Name</label>
        </form>
        {error && <p className="error">{error}</p>}
        {success && <p className="success">{success}</p>}
      </div>
    </div>
  );
}
