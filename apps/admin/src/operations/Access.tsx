"use client";
import { useState, useRef, type FormEvent } from "react";
import { request, failure, RequestError } from "./api";
import { Brand } from "./ui";
import dynamic from "next/dynamic";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import QueryProvider from "../app/QueryProvider";
import { sessionOptions } from "./query/session";
import { keys } from "./query/keys";
const Workspace = dynamic(() => import("./Workspace"), {
  ssr: false,
  loading: () => (
    <p className="empty" role="status">
      Opening workspace…
    </p>
  ),
});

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
  const client = useQueryClient();
  const [screen, setStep] = useState<Step | null>(null);
  const session = useQuery({ ...sessionOptions, enabled: screen === null });
  const user = session.data;
  const step: Step =
    screen ??
    (session.isError
      ? session.error instanceof RequestError && session.error.status === 403
        ? "denied"
        : "offline"
      : session.isPending
        ? "checking"
        : !user
          ? "login"
          : user.role !== "admin"
            ? "denied"
            : user.mustChangePassword
              ? "change"
              : "ready");
  const [busy, setBusy] = useState(false);
  const submitted = useRef(false);
  const [visible, showPassword] = useState(false);
  const [message, setNotice] = useState("");
  const notice =
    step === "offline"
      ? failure(session.error)
      : message ||
        (step === "denied"
          ? "Sign in with a business administrator account."
          : "");
  function reset(next: Step, message = "") {
    void client.cancelQueries({ queryKey: keys.session });
    client.setQueryData(keys.session, null);
    showPassword(false);
    setStep(next);
    setNotice(message);
  }
  function expire(status: number) {
    if (status === 403)
      reset(
        "denied",
        "The API denied access. Check your account setup or sign in again.",
      );
    else reset("login", "Your session expired. Sign in again.");
  }
  async function check() {
    setStep("checking");
    setNotice("");
    await session.refetch();
    setStep(null);
  }
  // Keep passwords and verification codes out of the query and mutation caches.
  async function logout() {
    if (submitted.current) return;
    submitted.current = true;
    setBusy(true);
    reset("checking");
    try {
      await request("auth/sign-out", "POST", {});
      reset("login");
    } catch {
      reset("denied", "Could not confirm sign-out. Please retry.");
    } finally {
      submitted.current = false;
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitted.current) return;
    submitted.current = true;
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
      showPassword(false);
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
      submitted.current = false;
      setBusy(false);
    }
  }
  if (step === "ready" && user)
    return (
      <QueryProvider key={user.id} onDenied={expire}>
        <Workspace name={user.name || user.email} logout={logout} />
      </QueryProvider>
    );
  const challenge = step === "totp" || step === "backup";
  return (
    <div className="access">
      <div className="vista">
        <strong>
          Operations
          <br />
          workspace
        </strong>
      </div>
      <section>
        <Brand />
        <h1>{titles[step]}</h1>
        {step === "login" && (
          <p>
            Use your business admin account to access Himalayan Crest
            operations.
          </p>
        )}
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
                  <span className="password">
                    <input
                      aria-label="Password"
                      name="password"
                      type={visible ? "text" : "password"}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      className="link"
                      aria-label={visible ? "Hide password" : "Show password"}
                      onClick={() => showPassword(!visible)}
                    >
                      {visible ? "Hide" : "Show"}
                    </button>
                  </span>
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
