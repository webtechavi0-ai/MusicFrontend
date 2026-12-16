import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest, type MusicUser } from "@/app/lib/api";
import { Icon } from "@/app/_components/icon";

export function LoginModal({
  onSuccess,
  onClose,
  onSignup,
  message,
}: {
  onSuccess: (token: string, user: MusicUser) => Promise<void>;
  onClose: () => void;
  onSignup: () => void;
  message: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<{
        token: string;
        data: { user: MusicUser };
      }>("/auth/login", undefined, {
        method: "POST",
        body: { email: email.trim(), password },
      });
      await onSuccess(result.token, result.data.user);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "We couldn't sign you in. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        aria-labelledby="login-title"
        aria-modal="true"
        className="auth-card login-modal"
        role="dialog"
      >
        <button
          aria-label="Close sign in"
          className="icon-button modal-close"
          onClick={onClose}
          type="button"
        >
          <Icon name="close" size={18} />
        </button>
        <div className="auth-card-heading">
          <span className="section-kicker">WELCOME BACK</span>
          <h2 id="login-title">Come on in.</h2>
          <p>Sign in and pick up where you left off.</p>
        </div>
        <form className="auth-form login-form" onSubmit={submit}>
          <label>
            <span>Email address</span>
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              ref={emailRef}
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            <span>Password</span>
            <input
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your password"
              required
              type="password"
              value={password}
            />
          </label>
          {(error || message) && (
            <p className="form-error" role="alert">
              {error || message}
            </p>
          )}
          <button
            className="primary-button auth-submit"
            disabled={busy}
            type="submit"
          >
            {busy ? "One moment…" : "Sign in to your space"}
            {!busy && <Icon name="arrow" size={18} />}
          </button>
        </form>
        <div className="auth-switch">
          New to TwinSoul?{" "}
          <button className="text-button" onClick={onSignup} type="button">
            Create an account
          </button>
        </div>
      </div>
    </div>
  );
}
