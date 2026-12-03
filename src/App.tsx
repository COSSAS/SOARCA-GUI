import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { AuthGate, PermissionGate } from "@/auth/AuthGate";
import { Permissions } from "@/auth/permissions";

import { ToasterSetup } from "./ToasterSetup";
import { CenteredCardContent, Spinner, ThemeSize } from "./components";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { MainPage, ScrollPage } from "./pages/main-page/MainPage";
import { SettingsPage } from "./pages/main-page/SettingsPage";
import { ExecutionDetailPage } from "./pages/main-page/monitoring-page/ExecutionDetailPage";
import { MonitoringPage } from "./pages/main-page/monitoring-page/MonitoringPage";
import { PlaybookCreatePage } from "./pages/main-page/playbooks-page/PlaybookCreatePage";
import { PlaybookJsonEditPage } from "./pages/main-page/playbooks-page/PlaybookJsonEditPage";
import { PlaybooksPage } from "./pages/main-page/playbooks-page/PlaybooksPage";
import { PlaybookDetailPage } from "./pages/main-page/playbooks-page/playbook-detail-page/PlaybookDetailPage";
import { StorePage } from "./pages/main-page/store-pages/StorePage";
import { RESOURCE_TABS } from "./pages/main-page/store-pages/utils";
import { PATHS } from "./utils";

// The visual editor pulls in React Flow, so it is only loaded when opened.
const PlaybookVisualEditPage = lazy(() =>
  import("./pages/main-page/playbooks-page/visual-editor/pages/PlaybookVisualEditPage").then(
    (m) => ({ default: m.PlaybookVisualEditPage }),
  ),
);
const PlaybookVisualCreatePage = lazy(() =>
  import("./pages/main-page/playbooks-page/visual-editor/pages/PlaybookVisualCreatePage").then(
    (m) => ({ default: m.PlaybookVisualCreatePage }),
  ),
);

const withSuspense = (page: React.ReactNode) => (
  <Suspense
    fallback={
      <CenteredCardContent>
        <Spinner $size={ThemeSize.Medium} />
      </CenteredCardContent>
    }
  >
    {page}
  </Suspense>
);

function App() {
  return (
    <>
      <ToasterSetup />
      <Routes>
        <Route path={PATHS.LOGIN} element={<LoginPage />} />
        <Route path={PATHS.LOGIN_CALLBACK} element={<LoginPage />} />
        <Route path={PATHS.NOT_FOUND} element={<NotFoundPage />} />
        <Route path={PATHS.BASE} element={<MainPage />}>
          <Route element={<AuthGate />}>
            <Route index element={<Navigate to={PATHS.DASHBOARD} replace />} />
            <Route element={<ScrollPage />}>
              <Route
                path={PATHS.DASHBOARD}
                element={
                  <PlaceholderPage content="⚠️ Dashboard coming soon!" />
                }
              />
              <Route
                element={
                  <PermissionGate permission={Permissions.PlaybookRead} />
                }
              >
                <Route
                  path={PATHS.PLAYBOOKS.BASE}
                  element={<PlaybooksPage />}
                />
                <Route
                  path={PATHS.MONITORING.BASE}
                  element={<MonitoringPage />}
                />
                <Route
                  path={PATHS.MONITORING.DETAIL}
                  element={<ExecutionDetailPage />}
                />
              </Route>
              <Route
                element={
                  <PermissionGate permission={Permissions.PlaybookWrite} />
                }
              >
                <Route
                  path={PATHS.PLAYBOOKS.UPLOAD}
                  element={<PlaybookCreatePage />}
                />
                <Route
                  path={PATHS.PLAYBOOKS.EDIT_JSON}
                  element={<PlaybookJsonEditPage />}
                />
              </Route>
              <Route path={PATHS.SETTINGS} element={<SettingsPage />} />
            </Route>
            <Route
              element={<PermissionGate permission={Permissions.PlaybookRead} />}
            >
              <Route
                path={PATHS.PLAYBOOKS.DETAIL}
                element={<PlaybookDetailPage />}
              />
            </Route>
            <Route
              element={
                <PermissionGate permission={Permissions.PlaybookWrite} />
              }
            >
              <Route
                path={PATHS.PLAYBOOKS.NEW}
                element={withSuspense(<PlaybookVisualCreatePage />)}
              />
              <Route
                path={PATHS.PLAYBOOKS.EDIT}
                element={withSuspense(<PlaybookVisualEditPage />)}
              />
            </Route>
            {RESOURCE_TABS.map(({ path, permission }) => (
              <Route
                key={path}
                element={<PermissionGate permission={permission} />}
              >
                <Route path={path} element={<StorePage />} />
              </Route>
            ))}
          </Route>
        </Route>
        <Route path="*" element={<Navigate to={PATHS.NOT_FOUND} replace />} />
      </Routes>
    </>
  );
}

export default App;
