import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { finishOidcLogin } from '../services/authService.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const { completeCloudLogin, setAuthError } = useAuth();
  const [message, setMessage] = useState('Completing secure sign-in…');

  useEffect(() => {
    let active = true;

    async function complete() {
      try {
        await finishOidcLogin();
        await completeCloudLogin();
        const returnTo = sessionStorage.getItem('shawarma-return-to') || '/dashboard';
        sessionStorage.removeItem('shawarma-return-to');
        if (active) navigate(returnTo, { replace: true });
      } catch (error) {
        const text = error.message || 'Sign-in failed.';
        setAuthError(text);
        setMessage(text);
        setTimeout(() => active && navigate('/login', { replace: true }), 1200);
      }
    }

    complete();
    return () => { active = false; };
  }, [completeCloudLogin, navigate, setAuthError]);

  return (
    <div className="auth-loading-page">
      <div className="brand-mark large">S</div>
      <h1>Shawarma Stock</h1>
      <p>{message}</p>
    </div>
  );
}
