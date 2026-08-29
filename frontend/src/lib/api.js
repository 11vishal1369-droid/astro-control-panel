/**
 * Axios instance pre-configured with:
 *   1. Base URL from REACT_APP_BACKEND_URL
 *   2. Bearer token from the current Firebase user (auto-attached on every request)
 *   3. 401 handling: forces a sign-out so the login page reappears
 *
 * Also patches the GLOBAL `axios` default so every legacy call in the existing
 * pages (which do `import axios from "axios"; axios.get(...)`) automatically
 * carries the Firebase ID token without a page-by-page rewrite.
 */
import axios from "axios";
import { firebaseAuth } from "./firebase";
import { getIdToken, signOut } from "firebase/auth";

const API_BASE = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Named instance used by the auth screens + new code
export const api = axios.create({ baseURL: API_BASE });

const attachAuth = async (config) => {
  const user = firebaseAuth.currentUser;
  if (user) {
    try {
      const token = await getIdToken(user, /* forceRefresh */ false);
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    } catch (e) { /* fall through — server will return 401 */ }
  }
  return config;
};

const handleAuthError = async (error) => {
  if (error?.response?.status === 401) {
    try { await signOut(firebaseAuth); } catch {}
  }
  return Promise.reject(error);
};

// Attach to the named instance
api.interceptors.request.use(attachAuth);
api.interceptors.response.use((r) => r, handleAuthError);

// ALSO patch the global axios default so every legacy `import axios from "axios"`
// call gets the token automatically. This keeps the migration surgical.
axios.interceptors.request.use(attachAuth);
axios.interceptors.response.use((r) => r, handleAuthError);

export const API_URL = API_BASE;
