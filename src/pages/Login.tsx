import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);

    if (error) {
      setMsg(error.message);
      return;
    }

    navigate("/", { replace: true });
  }

  return (
    <div className="authShell">
      <div className="authCard">
        <h1 className="authTitle">Mentor Login</h1>
        <p className="authSub">Use your admin-provided credentials to sign in.</p>

        <form onSubmit={handleLogin} className="authForm">
          <label className="authLabel">
            Email
            <input
              className="authInput"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@college.edu"
              required
            />
          </label>

          <label className="authLabel">
            Password
            <input
              className="authInput"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </label>

          {msg && <div className="authMsg">{msg}</div>}

          <button className="btn primary authBtn" type="submit" disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </button>

          <div className="authNote">
            No signup here — accounts are created by the admin.
          </div>
        </form>
      </div>
    </div>
  );
}
