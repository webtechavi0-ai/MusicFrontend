import { useState, type FormEvent } from "react";
import { apiRequest, type MusicUser } from "@/app/lib/api";
import { Icon } from "@/app/_components/icon";

export function AuthScreen({
  onSuccess,
  message,
  onBack,
  onLogin,
}: {
  onSuccess: (token: string, user: MusicUser) => Promise<void>;
  message: string;
  onBack: () => void;
  onLogin: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<{
        token: string;
        data: { user: MusicUser };
      }>("/auth/register", undefined, {
        method: "POST",
        body: {
          name: name.trim(),
          email: email.trim(),
          password,
        },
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
    <main className="auth-page">
      <div className="auth-backdrop auth-backdrop-one" />
      <div className="auth-backdrop auth-backdrop-two" />
      <button
        aria-label="Back to Discover"
        className="auth-brand auth-brand-link"
        onClick={onBack}
        type="button"
      >
        <span className="brand-mark">
          <Icon name="music" size={20} />
        </span>{" "}
        twinsoul
      </button>

      <div className="auth-layout auth-layout-single">
        <section className="auth-card">
          <div className="auth-card-heading">
            <span className="section-kicker">YOUR NEXT CHAPTER</span>
            <h2>Make it yours.</h2>
            <p>Create an account to start your listening journey.</p>
          </div>
          <form onSubmit={submit} className="auth-form">
            <label>
              <span>Your name</span>
              <input
                autoComplete="name"
                maxLength={80}
                onChange={(event) => setName(event.target.value)}
                placeholder="How should we call you?"
                required
                value={name}
              />
            </label>
            <label>
              <span>Email address</span>
              <input
                autoComplete="email"
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={email}
              />
            </label>
            <label>
              <span>Password</span>
              <input
                autoComplete="new-password"
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                required
                type="password"
                value={password}
              />
              <small>8 characters minimum · up to 72 bytes</small>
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
              {busy ? "One moment…" : "Create your account"}
              {!busy && <Icon name="arrow" size={18} />}
            </button>
          </form>
          <div className="auth-switch">
            Already have an account?{" "}
            <button className="text-button" onClick={onLogin} type="button">
              Sign in
            </button>
          </div>
          <div className="auth-footnote">
            <span /> A little more soul in every session <span />
          </div>
        </section>
      </div>
    </main>
  );
}
