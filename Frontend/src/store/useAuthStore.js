import { create } from "zustand";
import toast from "react-hot-toast";
import { axiosInstance, requestError } from "../lib/axios.js";
import { socket } from "../lib/socket.js";
import { localPreview } from "../lib/config.js";
import useGoalsStore from "./useGoalsStore.js";
import useCommunityStore from "./useCommunityStore.js";
import { usePreparationStore } from "./usePreparationStore.js";

let authCheck;
let sessionRevision = 0;
let profileRevision = 0;
export const accountChangedKey = "pathpilot:account-changed";
const sessionHintKey = "pathpilot:session-present";

export function hasSessionHint() {
  try { return localStorage.getItem(sessionHintKey) === "yes"; } catch { return false; }
}

function rememberSession(present) {
  try {
    if (present) localStorage.setItem(sessionHintKey, "yes");
    else localStorage.removeItem(sessionHintKey);
  } catch { /* Browser storage can be unavailable. */ }
}

async function fetchSession(waitForStartup) {
  if (!waitForStartup) return readSession(15_000);
  const deadline = Date.now() + 75_000;
  let lastError;
  for (const delay of [0, 4000, 10000, 20000, 26000]) {
    if (delay >= deadline - Date.now()) break;
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    try {
      return await readSession(Math.min(15_000, Math.max(1, deadline - Date.now())));
    } catch (error) {
      const status = error.response?.status;
      if (status && ![502, 503, 504].includes(status)) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

async function readSession(timeout) {
  const { data } = await axiosInstance.get("/auth/check", { timeout });
  if (!data || typeof data._id !== "string") throw new Error("Invalid account-service response");
  return data;
}

function signalAccountChange() {
  try { localStorage.setItem(accountChangedKey, crypto.randomUUID()); } catch { /* The current tab still updates. */ }
}

function clearPrivateState() {
  sessionRevision++;
  socket.disconnect();
  useGoalsStore.getState().reset();
  useCommunityStore.getState().reset();
  usePreparationStore.getState().reset();
}
export const useAuthStore = create((set, get) => {
  async function submit(kind, pending, data, message) {
    const errorField = `${kind}Error`;
    if (get()[pending]) return false;
    set({ [pending]: true, [errorField]: null });
    try {
      const res = await axiosInstance.post(`/auth/${kind}`, data);
      clearPrivateState();
      set({ authUser: res.data, sessionError: null, sessionExpired: false, isUpdatingProfile: false, isCheckingAuth: false });
      rememberSession(true);
      signalAccountChange();
      toast.success(message);
      return true;
    } catch (error) {
      const fallback = kind === "signup" ? "Could not create your account." : "Could not log in.";
      set({ [errorField]: requestError(error, fallback) });
      return false;
    } finally {
      set({ [pending]: false });
    }
  }

  return {
    authUser: null,
    sessionError: null,
    sessionExpired: false,
    loginError: null,
    signupError: null,
    clearAuthFormError: (kind) => set({ [`${kind}Error`]: null }),
    isSigningUp: false,
    isLoggingIn: false,
    isLoggingOut: false,
    isUpdatingProfile: false,
    isCheckingAuth: true,

    checkAuth: (background = false) => {
      if (authCheck) return authCheck;
      const quiet = background === true && !!get().authUser;
      if (!quiet) set({ isCheckingAuth: true, sessionError: null });
      const revision = sessionRevision;
      const photoRevision = profileRevision;
      authCheck = fetchSession(!localPreview && !quiet).then((data) => {
        if (revision !== sessionRevision) return;
        rememberSession(true);
        if (get().authUser?._id !== data._id) {
          clearPrivateState();
          set({ authUser: data, isUpdatingProfile: false, sessionExpired: false, sessionError: null });
        } else if (photoRevision === profileRevision) {
          const prior = get().authUser?.eligibility;
          if ((prior?.workspace && !data.eligibility?.workspace) || (prior?.collaboration && !data.eligibility?.collaboration)) clearPrivateState();
          set({ authUser: data, sessionExpired: false, sessionError: null });
        }
      }).catch((error) => {
        if (revision !== sessionRevision) return;
        if (error.response?.status === 401) {
          rememberSession(false);
          const wasSignedIn = !!get().authUser;
          if (wasSignedIn) clearPrivateState();
          set({ authUser: null, isUpdatingProfile: false, sessionExpired: wasSignedIn || get().sessionExpired });
        } else if (!quiet) {
          set({ sessionError: requestError(error, "Account service is unavailable") });
        }
      }).finally(() => {
        if (!quiet) set({ isCheckingAuth: false });
        authCheck = undefined;
      });
      return authCheck;
    },

    signup: (data) => submit("signup", "isSigningUp", data, "Account created"),
    login: (data) => submit("login", "isLoggingIn", data, "Signed in"),

    confirmEligibility: async (data) => {
      const revision = sessionRevision;
      try {
        const { data: account } = await axiosInstance.post("/auth/eligibility", data);
        if (revision !== sessionRevision || account._id !== get().authUser?._id) return { ok: false, message: "Your session changed. Sign in again." };
        clearPrivateState();
        set({ authUser: account });
        signalAccountChange();
        return { ok: true };
      } catch (error) {
        return { ok: false, message: requestError(error, "Could not confirm your account eligibility.") };
      }
    },

    logout: async () => {
      if (get().isLoggingOut) return false;
      set({ isLoggingOut: true });
      try {
        await axiosInstance.post("/auth/logout");
        clearPrivateState();
        set({ authUser: null, sessionError: null, sessionExpired: false, isUpdatingProfile: false });
        rememberSession(false);
        signalAccountChange();
        toast.success("Signed out");
        return true;
      } catch (error) {
        toast.error(requestError(error, "Could not sign out"));
        return false;
      } finally {
        set({ isLoggingOut: false });
      }
    },

    updateProfile: async (data) => {
      if (!get().authUser || get().isUpdatingProfile) return { ok: false, message: "Could not start the upload. Try again." };
      const revision = sessionRevision;
      set({ isUpdatingProfile: true });
      try {
        const res = await axiosInstance.put("/auth/update-profile", { ...data, accountId: get().authUser._id }, { timeout: 25000 });
        if (revision !== sessionRevision) return { ok: false };
        if (res.data?._id !== get().authUser?._id) {
          await get().checkAuth(true);
          return { ok: false, message: "Your signed-in account changed. Choose a photo again." };
        }
        profileRevision++;
        set({ authUser: res.data });
        signalAccountChange();
        return { ok: true };
      } catch (error) {
        if (revision === sessionRevision && error.response?.status === 409) await get().checkAuth(true);
        return { ok: false, message: error.response?.status === 503
          ? "Photo uploads are unavailable in this preview. Your current photo is unchanged."
          : requestError(error, "Could not update your profile photo. Try again.") };
      } finally {
        if (revision === sessionRevision) set({ isUpdatingProfile: false });
      }
    },
  };
});

axiosInstance.interceptors.request.use((config) => {
  config.pathPilotSessionRevision = sessionRevision;
  const accountId = useAuthStore.getState().authUser?._id;
  if (accountId && !["/auth/check", "/auth/login", "/auth/signup"].includes(config.url)) {
    config.headers.set("X-PathPilot-Account", accountId);
  }
  return config;
}, undefined, { synchronous: true });

axiosInstance.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 409 && error.response.data?.code === "ACCOUNT_CHANGED" &&
      error.config?.pathPilotSessionRevision === sessionRevision) {
    void useAuthStore.getState().checkAuth(true);
  }
  if (error.response?.status === 403 && ["ELIGIBILITY_REQUIRED", "FEATURE_UNAVAILABLE"].includes(error.response.data?.code) &&
      error.config?.pathPilotSessionRevision === sessionRevision) void useAuthStore.getState().checkAuth(true);
  if (error.response?.status === 401 && error.config?.pathPilotSessionRevision === sessionRevision && error.config.url !== "/auth/check" &&
      useAuthStore.getState().authUser) {
    clearPrivateState();
    rememberSession(false);
    useAuthStore.setState({ authUser: null, sessionExpired: true, sessionError: null, isUpdatingProfile: false });
    toast.error("Your session expired. Sign in again.");
  }
  return Promise.reject(error);
});
