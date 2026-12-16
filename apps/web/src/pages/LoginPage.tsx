import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";

export function LoginPage() {
  const [email, setEmail] = useState("demo@resume-lab.local");
  const [password, setPassword] = useState("demo1234");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { refresh } = useAuth();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      if (mode === "login") await api.login(email, password);
      else await api.register(email, password);
      await refresh();
      navigate("/");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="card login-hero">
      <p className="brand" style={{ marginBottom: "0.75rem" }}>
        Student Resume <span>Lab</span>
      </p>
      <h1>Welcome back</h1>
      <p className="hint">
        Sign in to craft a graduate CV, tailor it to roles, and export Markdown or
        PDF.
      </p>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
          />
        </div>
        {error ? <p style={{ color: "#9f1239" }}>{error}</p> : null}
        <button type="submit" className="btn btn-primary" style={{ width: "100%" }}>
          {mode === "login" ? "Sign in" : "Create account"}
        </button>
      </form>
      <p className="hint" style={{ marginTop: "1rem" }}>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "Need an account? Register" : "Have an account? Sign in"}
        </button>
      </p>
      <p className="hint">
        Demo: <code>demo@resume-lab.local</code> / <code>demo1234</code>
      </p>
      <p>
        <Link to="/">← Back</Link>
      </p>
    </div>
  );
}