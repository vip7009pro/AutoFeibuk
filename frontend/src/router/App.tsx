import { Navigate, Route, Routes } from "react-router-dom";
import { useAuthStore } from "../store/auth";
import { Layout } from "../ui/Layout";
import { LoginPage } from "../pages/LoginPage";
import { DashboardPage } from "../pages/DashboardPage";
import { ManagedPagesPage } from "../pages/ManagedPagesPage";
import { SourcePagesPage } from "../pages/SourcePagesPage";
import { AutomationMonitorPage } from "../pages/AutomationMonitorPage";
import { PostHistoryPage } from "../pages/PostHistoryPage";
import { ScanPage } from "../pages/ScanPage";

export function App() {
  const token = useAuthStore((s) => s.token);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/*"
        element={token ? <Layout /> : <Navigate to="/login" replace />}
      >
        <Route index element={<DashboardPage />} />
        <Route path="managed-pages" element={<ManagedPagesPage />} />
        <Route path="sources" element={<SourcePagesPage />} />
        <Route path="automation" element={<AutomationMonitorPage />} />
        <Route path="scan" element={<ScanPage />} />
        <Route path="history" element={<PostHistoryPage />} />
      </Route>
    </Routes>
  );
}
