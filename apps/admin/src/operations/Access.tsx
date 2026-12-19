"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { accessEvent, request, failure, RequestError } from "./api";
import { Brand } from "./ui";
import Peaks from "./Peaks";
import Workspace from "./Workspace";

type User = {
  id: string;
  role: string;
  name?: string;
  email: string;
  mustChangePassword?: boolean;
};
type Step =
  | "checking"
  | "login"
  | "totp"
  | "backup"
  | "change"
  | "denied"
  | "offline"
  | "ready";
const titles = {
  checking: "Checking session…",
  login: "Sign in",
  totp: "Two-step verification",
  backup: "Use a backup code",
  change: "Change your password",
  denied: "Admin access required",
  offline: "Connection unavailable",
  ready: "Opening workspace…",
};

export default function Access() {
  const [step, setStep] = useState<Step>("checking");
  const [user, setUser] = useState<User>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  function reset(next: Step, message = "") {
    setUser(undefined);
    setStep(next);
    setNotice(message);
  }
  const check = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await request<{ user: User } | null>(
        "auth/get-session",
        "GET",
        undefined,
        signal,
      );
      if (signal?.aborted) return;
      if (!data?.user) {
        reset("login");
        return;
      }
      if (data.user.role !== "admin") {
        reset("denied", "Sign in with a business administrator account.");
        return;
      }
      setNotice("");
      setUser(data.user);
      setStep(data.user.mustChangePassword ? "change" : "ready");
    } catch (err) {
      if (signal?.aborted) return;
      if (err instanceof RequestError && err.status === 401) reset("login");
      else reset("offline", failure(err));
    }
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    queueMicrotask(() => {
      if (!ctrl.signal.aborted) void check(ctrl.signal);
    });
    function expire(event: Event) {
      if ((event as CustomEvent).detail === 403)
        reset(
          "denied",
          "The API denied access. Check your account setup or sign in again.",
        );
      else reset("login", "Your session expired. Sign in again.");
    }
    window.addEventListener(accessEvent, expire);
    return () => {
      ctrl.abort();
      window.removeEventListener(accessEvent, expire);
    };
  }, [check]);
  useEffect(() => {
    if (step !== "ready") return;
    const ctrl = new AbortController();
    function refresh() {
      if (!document.hidden) void check(ctrl.signal);
    }
    document.addEventListener("visibilitychange", refresh);
    const interval = setInterval(refresh, 300000);
    return () => {
      clearInterval(interval);
      ctrl.abort();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [step, check]);
  async function logout() {
    if (busy) return;
    setBusy(true);
    reset("checking");
    try {
      await request("auth/sign-out", "POST", {});
      reset("login");
    } catch {
      reset("denied", "Could not confirm sign-out. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = new FormData(e.currentTarget);
    setBusy(true);
    setNotice("");
    try {
      if (step === "change") {
        if (fields.get("newPassword") !== fields.get("confirm")) {
          setNotice("The new passwords do not match.");
          return;
        }
        await request("auth/password/change", "POST", {
          currentPassword: fields.get("currentPassword"),
          newPassword: fields.get("newPassword"),
        });
        reset("login", "Password changed. Sign in with your new password.");
        return;
      }
      if (step === "login") {
        const data = await request<{ twoFactorRedirect?: boolean }>(
          "auth/sign-in/email",
          "POST",
          {
            email: String(fields.get("email")).trim(),
            password: fields.get("password"),
          },
        );
        if (data.twoFactorRedirect) {
          setStep("totp");
          return;
        }
      } else {
        await request(
          "auth/two-factor/verify-" +
            (step === "backup" ? "backup-code" : "totp"),
          "POST",
          { code: String(fields.get("code")).trim() },
        );
      }
      await check();
    } catch (err) {
      setNotice(
        err instanceof RequestError && [400, 401, 403].includes(err.status)
          ? step === "login"
            ? "Check your email and password."
            : step === "change"
              ? "Check your current password and choose a different new password."
              : "Check your code or restart sign-in."
          : failure(err),
      );
    } finally {
      setBusy(false);
    }
  }
  if (step === "ready" && user)
    return (
      <Workspace key={user.id} name={user.name || user.email} logout={logout} />
    );
  const challenge = step === "totp" || step === "backup";
  return (
    <div className="access">
      <div className="vista">
        <Peaks />
        <strong>Himalayan Crest</strong>
      </div>
      <section>
        <Brand />
        <h1>{titles[step]}</h1>
        {notice && <p role="alert">{notice}</p>}
        {(step === "login" || step === "change" || challenge) && (
          <form key={step} onSubmit={submit}>
            {step === "login" && (
              <>
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    maxLength={254}
                  />
                </label>
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                </label>
              </>
            )}
            {step === "change" && (
              <>
                <label>
                  Current password
                  <input
                    type="password"
                    name="currentPassword"
                    autoComplete="current-password"
                    required
                  />
                </label>
                <label>
                  New password
                  <input
                    type="password"
                    name="newPassword"
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    required
                  />
                </label>
                <label>
                  Repeat new password
                  <input
                    type="password"
                    name="confirm"
                    autoComplete="new-password"
                    required
                  />
                </label>
              </>
            )}
            {challenge && (
              <label>
                {step === "totp" ? "Authenticator code" : "Backup code"}
                <input
                  name="code"
                  required
                  autoComplete="one-time-code"
                  inputMode={step === "totp" ? "numeric" : "text"}
                />
              </label>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? "Please wait…"
                : challenge
                  ? "Verify code"
                  : step === "change"
                    ? "Update password"
                    : "Sign in"}
            </button>
            {challenge && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  className="link"
                  onClick={() => reset(step === "totp" ? "backup" : "totp")}
                >
                  {step === "totp" ? "Use backup code" : "Use authenticator"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => reset("login")}
                >
                  Back to sign in
                </button>
              </>
            )}
          </form>
        )}
        {step === "offline" && (
          <button
            className="primary"
            onClick={() => {
              reset("checking");
              void check();
            }}
          >
            Retry
          </button>
        )}
        {(step === "denied" || step === "change") && (
          <button disabled={busy} className="link exit" onClick={logout}>
            Sign out
          </button>
        )}
      </section>
    </div>
  );
}
