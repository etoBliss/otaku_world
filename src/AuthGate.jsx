import React, { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AlertCircle, LoaderCircle } from 'lucide-react';
import App from './App.jsx';
import AuthScreen from './AuthScreen.jsx';
import { auth, firebaseReady, subscribeUserAppData } from './firebase.js';

export default function AuthGate() {
  const [user, setUser] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!firebaseReady) { setLoading(false); return; }
    let stopData = null;
    const stopAuth = onAuthStateChanged(auth, current => {
      stopData?.();
      stopData = null;
      setUser(current);
      setProfileData(null);
      setError('');
      if (!current) { setLoading(false); return; }
      setLoading(true);
      stopData = subscribeUserAppData(current.uid, data => {
        setProfileData(data);
        setLoading(false);
      }, () => {
        setError('Your cloud data could not be loaded. Check Firestore rules and your connection.');
        setLoading(false);
      });
    });
    return () => { stopData?.(); stopAuth(); };
  }, []);

  if (!firebaseReady) return <AuthScreen firebaseMissing />;
  if (loading) return <div className="auth-loading"><LoaderCircle className="spin" /><span>Opening your story universe…</span></div>;
  if (!user) return <AuthScreen />;
  return <><App key={user.uid} user={user} profileData={profileData} />{error && <div className="auth-warning"><AlertCircle size={16} />{error}</div>}</>;
}
