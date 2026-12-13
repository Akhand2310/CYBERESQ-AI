import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AppProvider } from "./context/AppContext";
import { ActionCenterPage } from "./pages/ActionCenterPage";
import { DashboardPage } from "./pages/DashboardPage";
import { HelpPage } from "./pages/HelpPage";
import { InvestigationDetailPage } from "./pages/InvestigationDetailPage";
import { InvestigationsPage } from "./pages/InvestigationsPage";
import { NewInvestigationPage } from "./pages/NewInvestigationPage";
import { ReportPrintView } from "./pages/ReportPrintView";
import { ReportsPage } from "./pages/ReportsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SharedReportPage } from "./pages/SharedReportPage";
import { ThreatIntelPage } from "./pages/ThreatIntelPage";

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/shared/:token" element={<SharedReportPage />} />
          <Route
            path="/*"
            element={
              <Layout>
                <Routes>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/investigations/new" element={<NewInvestigationPage />} />
                  <Route path="/investigations" element={<InvestigationsPage />} />
                  <Route path="/investigations/:id" element={<InvestigationDetailPage />} />
                  <Route path="/threat-intel" element={<ThreatIntelPage />} />
                  <Route path="/action-center" element={<ActionCenterPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/reports/:id/print" element={<ReportPrintView />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/help" element={<HelpPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Layout>
            }
          />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
