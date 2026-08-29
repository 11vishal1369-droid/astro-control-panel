/**
 * AuthContext: exposes the current Firebase user + admin flag, and helpers
 * to sign in / sign out. All admin routes read from this context to enforce
 * "logged-in AND admin".
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  sendPasswordResetEmail,
  getIdTokenResult,
} from "firebase/auth";
import { firebaseAuth } from "./firebase";
import { api } from "./api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser]         = useState(null);
  const [claims, setClaims]     = useState(null);
  const [loading, setLoading]   = useState(true);
  const [serverInfo, setServer] = useState(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(firebaseAuth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const tok = await getIdTokenResult(u, /* forceRefresh */ true);
          setClaims(tok.claims || {});
          // ping the backend to also validate token + fetch admin flag from server truth
          try {
            const r = await api.post("/auth/verify");
            setServer(r.data);
          } catch {
            setServer(null);
          }
        } catch {
          setClaims({});
        }
      } else {
        setClaims(null);
        setServer(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const signIn = useCallback(async (email, password) => {
    await signInWithEmailAndPassword(firebaseAuth, email, password);
  }, []);

  const signUp = useCallback(async (email, password) => {
    await createUserWithEmailAndPassword(firebaseAuth, email, password);
  }, []);

  const signOutUser = useCallback(async () => {
    await fbSignOut(firebaseAuth);
  }, []);

  const resetPassword = useCallback(async (email) => {
    await sendPasswordResetEmail(firebaseAuth, email);
  }, []);

  const refreshClaims = useCallback(async () => {
    const u = firebaseAuth.currentUser;
    if (!u) return null;
    const tok = await getIdTokenResult(u, /* forceRefresh */ true);
    setClaims(tok.claims || {});
    try {
      const r = await api.post("/auth/verify");
      setServer(r.data);
      return r.data;
    } catch { return null; }
  }, []);

  // Truth: backend must say is_admin=true. Frontend claim is optimistic.
  const isAdmin = useMemo(() => {
    return !!(serverInfo?.is_admin) || !!(claims?.admin);
  }, [serverInfo, claims]);

  const value = useMemo(() => ({
    user, claims, isAdmin, loading, serverInfo,
    signIn, signUp, signOut: signOutUser, resetPassword, refreshClaims,
  }), [user, claims, isAdmin, loading, serverInfo, signIn, signUp, signOutUser, resetPassword, refreshClaims]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
};
