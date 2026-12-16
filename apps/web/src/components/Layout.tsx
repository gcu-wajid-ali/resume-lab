import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

export function Layout() {
  const { email, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="shell">
      <header className="topbar no-print">
        <Link to="/" className="brand">
          Student <span>Resume Lab</span>
        </Link>
        {email ? (
          <nav className="nav">
            <Link to="/">Dashboard</Link>
            <Link to="/profile">Profile</Link>
            <Link to="/onboarding">Wizard</Link>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={async () => {
                await logout();
                navigate("/login");
              }}
            >
              Sign out
            </button>
          </nav>
        ) : null}
      </header>
      <Outlet />
    </div>
  );
}