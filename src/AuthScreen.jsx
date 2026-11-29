import React,{useState} from 'react';
import { createUserWithEmailAndPassword,GoogleAuthProvider,signInWithEmailAndPassword,signInWithPopup,updateProfile } from 'firebase/auth';
import { ArrowRight,Eye,EyeOff,LoaderCircle,Mail,Orbit,Sparkles,UserRound } from 'lucide-react';
import SceneIllustration from './SceneIllustration.jsx';
import { auth,ensureUserProfile,googleProvider } from './firebase.js';
import './auth.css';

function errorMessage(error){const messages={
 'auth/email-already-in-use':'There is already an account for this email. Try signing in.',
 'auth/invalid-email':'That email address does not look right.',
 'auth/invalid-credential':'Email or password is incorrect. Please try again.',
 'auth/user-not-found':'We could not find an account with that email.',
 'auth/wrong-password':'That password is not correct.',
 'auth/weak-password':'Use a password with at least 6 characters.',
 'auth/popup-closed-by-user':'The Google sign-in window was closed before finishing.',
 'auth/popup-blocked':'Your browser blocked the sign-in window. Allow pop-ups and try again.',
 'auth/too-many-requests':'Too many attempts. Wait a little and try again.',
 'auth/network-request-failed':'Network error. Check your connection and try again.',
 'auth/operation-not-allowed':'This sign-in method is not enabled in your Firebase Authentication settings.',
 'auth/unauthorized-domain':'Add this app domain to the authorized domains in Firebase Authentication.',
};return messages[error?.code]||'Something went wrong. Please try again.'}
export default function AuthScreen({firebaseMissing=false}){
 const[mode,setMode]=useState('signup'),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[showPassword,setShowPassword]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const isSignup=mode==='signup';
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{
  if(isSignup){const result=await createUserWithEmailAndPassword(auth,email.trim(),password);if(name.trim())await updateProfile(result.user,{displayName:name.trim()});await ensureUserProfile(result.user,name.trim())}
  else{const result=await signInWithEmailAndPassword(auth,email.trim(),password);await ensureUserProfile(result.user)}
 }catch(err){setError(errorMessage(err))}finally{setBusy(false)}}
 async function google(){setBusy(true);setError('');try{const result=await signInWithPopup(auth,googleProvider);await ensureUserProfile(result.user)}catch(err){setError(errorMessage(err))}finally{setBusy(false)}}
 return <main className="auth-page"><div className="auth-grain"/><div className="auth-shell"><section className="auth-art-panel"><button className="auth-brand" aria-label="Otaku World"><span><Orbit size={21}/></span><b>OTAKU<span>WORLD</span></b></button><div className="art-orbit art-orbit-one"/><div className="art-orbit art-orbit-two"/><div className="auth-illustration"><SceneIllustration kind="wand"/></div><div className="auth-art-copy"><div className="handwritten">Your next chapter starts here.</div><p>One little universe for every story you love.</p><div className="auth-art-tags"><span><Sparkles size={13}/> anime</span><span><Orbit size={13}/> manga</span><span><BookIcon/> books</span></div></div><span className="auth-star star-a">✳</span><span className="auth-star star-b">✦</span><span className="auth-star star-c">✳</span></section>
 <section className="auth-form-panel"><div className="auth-mobile-brand"><Orbit size={20}/> OTAKU<span>WORLD</span></div><div className="auth-form-wrap"><div className="auth-kicker"><span/> YOUR STORY UNIVERSE</div><h1>{isSignup?'Find your people.':'Welcome back.'}</h1><p className="auth-subtitle">{isSignup?'Make a little space for all the stories you love.':'Your stories have been waiting for you.'}</p>
 {firebaseMissing?<div className="config-notice"><strong>Firebase setup needed</strong><p>Add your Firebase web app values to <code>.env.local</code> using <code>.env.example</code> as a guide, then restart the development server. Enable Email/Password and Google in Firebase Authentication, and create a Firestore database.</p></div>:<>
 <button className="google-button" onClick={google} disabled={busy}><GoogleMark/>{busy?'Connecting…':'Continue with Google'}</button><div className="auth-divider"><span/>or continue with email<span/></div>
 <form className="auth-form" onSubmit={submit}>
 {isSignup&&<label>Your name<div className="auth-input"><UserRound size={17}/><input value={name} onChange={e=>setName(e.target.value)} placeholder="What should we call you?" autoComplete="name" required/></div></label>}
 <label>Email address<div className="auth-input"><Mail size={17}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></div></label>
 <label>Password<div className="auth-input"><span className="lock-symbol">●</span><input type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={isSignup?'At least 6 characters':'Your password'} autoComplete={isSignup?'new-password':'current-password'} minLength={6} required/><button type="button" className="reveal-password" onClick={()=>setShowPassword(!showPassword)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>
 {error&&<div className="auth-error" role="alert">{error}</div>}
 <button type="submit" className="auth-submit" disabled={busy}>{busy?<LoaderCircle className="spin" size={17}/>:<>{isSignup?'Create my account':'Sign in'}<ArrowRight size={17}/></>}</button>
 </form><div className="auth-switch">{isSignup?'Already part of the story?':'New to Otaku World?'} <button onClick={()=>{setMode(isSignup?'signin':'signup');setError('')}}>{isSignup?'Sign in':'Create an account'}</button></div>
 </>}
 <div className="auth-privacy"><span><Orbit size={14}/></span>Your account and story lists sync securely with Firebase.</div></div><footer className="auth-footer">MADE FOR PEOPLE WHO LOVE A GOOD STORY <span>✳</span></footer></section></div></main>
}
function BookIcon(){return <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M2 3.5c2-.8 4-.5 6 .7v9c-2-1.2-4-1.5-6-.7zm12 0c-2-.8-4-.5-6 .7v9c2-1.2 4-1.5 6-.7z"/></svg>}
function GoogleMark(){return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.7c3.9-3.6 6-8.9 6-14.9z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.7-5c-1.8 1.2-4.1 2-6.8 2-5.2 0-9.6-3.5-11.2-8.2H5.9v5.2A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.8 28a12 12 0 0 1 0-7.7v-5.2H5.9a20 20 0 0 0 0 18.1z"/><path fill="#EA4335" d="M24 12c3 0 5.8 1 7.9 3.1l5.9-5.9C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.9 15.1l6.9 5.2C14.4 15.5 18.8 12 24 12z"/></svg>}
