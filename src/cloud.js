// Login and sync. Built into public/cloud.js with: npx esbuild src/cloud.js --bundle --minify --format=esm --outfile=public/cloud.js
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, onSnapshot, writeBatch,
  waitForPendingWrites, terminate, clearIndexedDbPersistence } from 'firebase/firestore';

// Data: users/{uid} holds budgets, carry and cats; users/{uid}/items/{id} holds one expense each.
export function start(config, onUser) {
  const app = initializeApp(config);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  if (config.authEmulator) connectAuthEmulator(auth, config.authEmulator, { disableWarnings: true });
  const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  onAuthStateChanged(auth, u => onUser(u && { uid: u.uid, email: u.email }));
  let sending = 0, emit = () => {};
  return {
    signIn: (e, p) => signInWithEmailAndPassword(auth, e, p),
    signUp: (e, p) => createUserWithEmailAndPassword(auth, e, p),
    reset: e => sendPasswordResetEmail(auth, e),
    // Calls back with the server's state, but never while own changes are still on their way.
    watch(uid, onState, onError) {
      let main, items, seen = false;
      emit = () => {
        if (!main || !items || sending) return;
        if ([main, items].some(s => s.metadata.hasPendingWrites)) return;
        if (!seen && (main.metadata.fromCache || items.metadata.fromCache)) return;
        seen = true;
        onState(main.exists() ? { ...main.data(), items: items.docs.map(d => ({ ...d.data(), id: d.id })) } : null);
      };
      const o = { includeMetadataChanges: true };
      onSnapshot(doc(db, 'users', uid), o, s => { main = s; emit(); }, onError);
      onSnapshot(collection(db, 'users', uid, 'items'), o, s => { items = s; emit(); }, onError);
    },
    // ops: [id or null for the main document, data or null to delete]
    async push(uid, ops) {
      const all = [];
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(db);
        for (const [id, data] of ops.slice(i, i + 400)) {
          const ref = id === null ? doc(db, 'users', uid) : doc(db, 'users', uid, 'items', id);
          data ? b.set(ref, data) : b.delete(ref);
        }
        all.push(b.commit());
      }
      sending++;
      try { await Promise.all(all); } finally { sending--; emit(); }
    },
    flush: () => waitForPendingWrites(db),
    async signOut() { await signOut(auth); try { await terminate(db); await clearIndexedDbPersistence(db); } catch {} }
  };
}
