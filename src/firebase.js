import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection, deleteDoc, deleteField, doc, getDoc, getFirestore, limit, onSnapshot,
  orderBy, query, serverTimestamp, setDoc, where, addDoc,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseReady = [firebaseConfig.apiKey, firebaseConfig.authDomain, firebaseConfig.projectId, firebaseConfig.appId].every(Boolean);
const app = firebaseReady ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
export const googleProvider = new GoogleAuthProvider();

const stateRef = uid => doc(db, 'users', uid, 'appData', 'state');

export async function ensureUserProfile(user, displayName = user.displayName || '') {
  if (!db) return;
  const profile = doc(db, 'users', user.uid);
  const existing = await getDoc(profile);
  await setDoc(profile, {
    uid: user.uid,
    email: user.email || '',
    displayName: displayName || user.displayName || '',
    photoURL: user.photoURL || '',
    provider: user.providerData?.[0]?.providerId || 'password',
    ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export function subscribeUserAppData(uid, next, error) {
  return onSnapshot(stateRef(uid), snapshot => next(snapshot.exists() ? snapshot.data() : null), error);
}

export async function writeUserAppData(uid, data) {
  if (!db) throw new Error('Firebase is not configured.');
  await setDoc(stateRef(uid), { ...data, posts: deleteField(), updatedAt: serverTimestamp() }, { merge: true });
}

export function subscribeTitles(next, error) {
  return onSnapshot(query(collection(db, 'titles'), limit(300)), snapshot => {
    next(snapshot.docs.map(item => ({ id: item.id, ...item.data() })));
  }, error);
}

export function subscribePublicProfiles(next, error) {
  return onSnapshot(query(collection(db, 'publicProfiles'), where('visibility', '==', 'public'), limit(100)), snapshot => {
    next(snapshot.docs.map(item => ({ id: item.id, ...item.data() })));
  }, error);
}

export function subscribeActivity(next, error) {
  return onSnapshot(query(collection(db, 'activity'), orderBy('createdAt', 'desc'), limit(50)), snapshot => {
    next(snapshot.docs.map(item => ({ id: item.id, ...item.data() })));
  }, error);
}

export async function publishPublicProfile(uid, profile) {
  if (!db) return;
  // Replace the public document so stale fields from earlier schema versions
  // cannot make a valid visibility update fail Firestore's exact-key rules.
  await setDoc(doc(db, 'publicProfiles', uid), { ...profile, updatedAt: serverTimestamp() });
}

export async function createActivityPost(uid, post) {
  if (!db) throw new Error('Firebase is not configured.');
  return addDoc(collection(db, 'activity'), { ...post, uid, createdAt: serverTimestamp() });
}

export function subscribeReactions(postId, uid, next, error) {
  const reactionsRef = collection(db, 'activity', postId, 'reactions');
  return onSnapshot(reactionsRef, snapshot => next({ count: snapshot.size, liked: snapshot.docs.some(item => item.id === uid) }), error);
}

export async function toggleReaction(postId, uid, liked) {
  const reactionRef = doc(db, 'activity', postId, 'reactions', uid);
  if (liked) await deleteDoc(reactionRef);
  else await setDoc(reactionRef, { uid, createdAt: serverTimestamp() });
}

export function subscribeComments(postId, next, error) {
  return onSnapshot(query(collection(db, 'activity', postId, 'comments'), orderBy('createdAt', 'desc'), limit(5)), snapshot => {
    next(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).reverse());
  }, error);
}

export async function createComment(postId, comment) {
  return addDoc(collection(db, 'activity', postId, 'comments'), { ...comment, createdAt: serverTimestamp() });
}
