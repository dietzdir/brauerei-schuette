"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const AUTO_REDIRECT_GUARD_KEY = "schuette_admin_auto_redirect_ts";

export default function LoginPage() {
  const {
    user,
    loading: authLoading,
    isAdmin,
    loginWithEmailPassword,
    loginWithGoogle,
    ensureAdminSessionCookie,
    resetPassword,
  } = useAuth();
  const [viewMode, setViewMode] = useState<"login" | "forgot_password">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkingAdminSession, setCheckingAdminSession] = useState(false);
  const autoRedirectAttemptedRef = useRef<string | null>(null);

  // Auto-redirect if the visitor is already signed in with an admin account on the frontend
  useEffect(() => {
    if (authLoading || !user || user.isAnonymous || !isAdmin) return;
    if (autoRedirectAttemptedRef.current === user.uid) return;
    autoRedirectAttemptedRef.current = user.uid;

    try {
      const lastAttempt = Number(sessionStorage.getItem(AUTO_REDIRECT_GUARD_KEY) || "0");
      if (lastAttempt && Date.now() - lastAttempt < 5000) {
        sessionStorage.removeItem(AUTO_REDIRECT_GUARD_KEY);
        setError("Die Admin-Sitzung konnte nicht überprüft werden. Bitte melde dich erneut an.");
        return;
      }
    } catch {
      // Ignore storage access restrictions
    }

    let cancelled = false;
    setCheckingAdminSession(true);
    ensureAdminSessionCookie(user)
      .then((ok) => {
        if (cancelled) return;
        if (ok) {
          try {
            sessionStorage.setItem(AUTO_REDIRECT_GUARD_KEY, String(Date.now()));
          } catch {
            // Ignore storage access restrictions
          }
          window.location.assign("/admin");
        } else {
          setError("Die Admin-Sitzung konnte nicht automatisch hergestellt werden. Bitte melde dich erneut an.");
          setCheckingAdminSession(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Die Admin-Sitzung konnte nicht automatisch hergestellt werden. Bitte melde dich erneut an.");
          setCheckingAdminSession(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isAdmin, ensureAdminSessionCookie]);

  const handleGoogleLogin = async () => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const loggedInUser = await loginWithGoogle({ selectAccount: true });
      const ok = await ensureAdminSessionCookie(loggedInUser);
      if (!ok) {
        setError("Dieses Konto besitzt keine Administrator-Rechte.");
        return;
      }
      try {
        sessionStorage.removeItem(AUTO_REDIRECT_GUARD_KEY);
      } catch {
        // Ignore
      }
      window.location.assign("/admin");
    } catch (err: any) {
      if (err?.code === "auth/popup-closed-by-user" || err?.code === "auth/cancelled-popup-request") {
        return;
      }
      console.error(err);
      setError("Google-Anmeldung fehlgeschlagen. Bitte versuche es erneut.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const loggedInUser = await loginWithEmailPassword(email, password);
      const ok = await ensureAdminSessionCookie(loggedInUser);
      if (!ok) {
        setError("Dieses Konto besitzt keine Administrator-Rechte.");
        return;
      }
      try {
        sessionStorage.removeItem(AUTO_REDIRECT_GUARD_KEY);
      } catch {
        // Ignore
      }
      window.location.assign("/admin");
    } catch (err: any) {
      console.error(err);
      if (
        err.code === "auth/invalid-credential" ||
        err.code === "auth/user-not-found" ||
        err.code === "auth/wrong-password" ||
        err.code === "auth/invalid-email"
      ) {
        setError("Ungültige E-Mail-Adresse oder falsches Passwort.");
      } else {
        setError("Anmeldung fehlgeschlagen. Bitte überprüfe deine Zugangsdaten.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!email) {
      setError("Bitte gib zuerst deine E-Mail-Adresse ein.");
      return;
    }
    try {
      setLoading(true);
      await resetPassword(email);
      setSuccessMsg("E-Mail zum Zurücksetzen gesendet! Bitte prüfe deinen Posteingang.");
    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/user-not-found") {
        setError("Diese E-Mail-Adresse ist nicht registriert.");
      } else {
        setError("Fehler beim Senden der E-Mail zum Zurücksetzen.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-[#f9f9f9]">
      <div className="w-full max-w-md space-y-8 rounded-none bg-white p-8 border border-[#c8d3d5] shadow-xs">
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-none bg-[#0f4851]/10 text-[#0f4851] text-xs font-bold uppercase tracking-widest mb-2">
            Verwaltung
          </div>
          <h2 className="font-heading text-3xl uppercase tracking-wider text-[#0f4851]">
            {viewMode === "forgot_password" ? "Passwort vergessen" : "Admin Login"}
          </h2>
          <p className="text-xs font-medium uppercase tracking-wider text-[#505c5f]">
            {viewMode === "forgot_password"
              ? "Wir senden dir einen Link zur Passwortänderung."
              : "Bitte melde dich an, um auf das Dashboard zuzugreifen."}
          </p>
        </div>

        {error && (
          <div className="rounded-none bg-red-50 border border-red-200 p-4 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="rounded-none bg-emerald-50 border border-emerald-200 p-4 text-xs font-semibold text-emerald-800">
            {successMsg}
          </div>
        )}

        {checkingAdminSession && (
          <div className="rounded-none bg-[#0f4851]/5 border border-[#0f4851]/20 p-4 text-xs font-semibold text-[#0f4851]">
            Admin-Sitzung wird überprüft…
          </div>
        )}

        {viewMode === "forgot_password" ? (
          <form onSubmit={handleResetPassword} className="mt-8 space-y-6">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-[#505c5f]">
                E-Mail-Adresse
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="info@rottmersleber-brauerei.de"
                className="bg-white rounded-none border-[#c8d3d5] h-10 text-xs"
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-[#00A8BC] hover:bg-[#0092a4] text-white rounded-none font-bold uppercase tracking-wider h-11 shadow-xs"
              disabled={loading}
            >
              {loading ? "Wird gesendet..." : "Link anfordern"}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="w-full text-xs font-bold uppercase tracking-wider text-[#505c5f] hover:text-[#0f4851] rounded-none"
              onClick={() => {
                setViewMode("login");
                setError(null);
                setSuccessMsg(null);
              }}
            >
              Zurück zum Login
            </Button>
          </form>
        ) : (
          <div className="mt-8 space-y-6">
            <Button
              type="button"
              variant="outline"
              onClick={handleGoogleLogin}
              disabled={loading || checkingAdminSession}
              className="w-full h-11 rounded-none border-[#c8d3d5] bg-white hover:bg-[#f1f5f6] text-[#0f4851] font-bold uppercase tracking-wider text-xs shadow-xs cursor-pointer"
            >
              <svg className="w-4 h-4 mr-2 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              Mit Google anmelden
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-[#c8d3d5]" />
              </div>
              <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest">
                <span className="bg-white px-2 text-[#505c5f]">oder mit E-Mail</span>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-[#505c5f]">
                    E-Mail Adresse
                  </Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="info@rottmersleber-brauerei.de"
                    className="bg-white rounded-none border-[#c8d3d5] h-10 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-[#505c5f]">
                      Passwort
                    </Label>
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode("forgot_password");
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className="text-[10px] sm:text-xs text-[#00A8BC] hover:underline font-bold uppercase tracking-wider"
                    >
                      Passwort vergessen?
                    </button>
                  </div>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className="bg-white rounded-none border-[#c8d3d5] h-10 text-xs"
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-[#00A8BC] hover:bg-[#0092a4] text-white rounded-none font-bold uppercase tracking-wider h-11 shadow-xs"
                disabled={loading || checkingAdminSession}
              >
                {loading ? "Anmeldung läuft..." : "Anmelden"}
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
