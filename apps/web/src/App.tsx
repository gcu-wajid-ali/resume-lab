import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { Layout } from "./components/Layout";
import { AnalysePage } from "./pages/AnalysePage";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { NewResumePage } from "./pages/NewResumePage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { PrintPage } from "./pages/PrintPage";
import { ProfilePage } from "./pages/ProfilePage";
import { StudioPage } from "./pages/StudioPage";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { loading, email } = useAuth();
  if (loading) return <p>Loading…</p>;
  if (!email) return <Navigate to="/login" replace />;
  return children;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/print/:id" element={<PrintPage />} />
      <Route element={<Layout />}>
        <Route
          path="/"
          element={
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/onboarding"
          element={
            <RequireAuth>
              <OnboardingPage />
            </RequireAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route
          path="/resumes/new"
          element={
            <RequireAuth>
              <NewResumePage />
            </RequireAuth>
          }
        />
        <Route
          path="/studio/:id"
          element={
            <RequireAuth>
              <StudioPage />
            </RequireAuth>
          }
        />
        <Route
          path="/analyse/:id"
          element={
            <RequireAuth>
              <AnalysePage />
            </RequireAuth>
          }
        />
      </Route>
    </Routes>
  );
}