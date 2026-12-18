import { lazy, Suspense } from "react";
import {
  createRoutesFromElements,
  Navigate,
  Outlet,
  Route,
  useParams,
} from "react-router";
import { AuthGate, PermissionGate } from "@/auth/AuthGate";
import { AuthProvider } from "@/auth/AuthProvider";
import { Permissions } from "@/auth/permissions";
import { Button } from "@/components/Button";
import { CenteredCardContent } from "@/components/Containers";
import { NotificationCard } from "@/components/NotificationCard";
import { PageSpinner } from "@/components/Spinner";
import { ThemeVariant } from "@/components/utils";
import { LogoutPage } from "./pages/LogoutPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { RESOURCE_PERMISSION } from "./pages/main-page/resourceTabs";
import { ToasterSetup } from "./ToasterSetup";
import { PATHS, playbookDetailPath } from "./utils";

const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const NotFoundPage = lazy(() =>
  import("./pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage })),
);

// Load protected pages only after their access gates render the outlet.
const MainPage = lazy(() =>
  import("./pages/main-page/MainPage").then((m) => ({ default: m.MainPage })),
);
const ScrollPage = lazy(() =>
  import("./pages/main-page/MainPage").then((m) => ({ default: m.ScrollPage })),
);
const SettingsPage = lazy(() =>
  import("./pages/main-page/SettingsPage").then((m) => ({
    default: m.SettingsPage,
  })),
);
const MonitoringPage = lazy(() =>
  import("./pages/main-page/monitoring-page/MonitoringPage").then((m) => ({
    default: m.MonitoringPage,
  })),
);
const ExecutionDetailPage = lazy(() =>
  import("./pages/main-page/monitoring-page/ExecutionDetailPage").then((m) => ({
    default: m.ExecutionDetailPage,
  })),
);
const PlaybooksPage = lazy(() =>
  import("./pages/main-page/playbooks-page/PlaybooksPage").then((m) => ({
    default: m.PlaybooksPage,
  })),
);
const PlaybookDetailPage = lazy(() =>
  import("./pages/main-page/playbooks-page/playbook-detail-page/PlaybookDetailPage").then(
    (m) => ({ default: m.PlaybookDetailPage }),
  ),
);
const PlaybookVisualCreatePage = lazy(() =>
  import("./pages/main-page/playbooks-page/PlaybookVisualCreatePage").then(
    (m) => ({ default: m.PlaybookVisualCreatePage }),
  ),
);
const PlaybookCreatePage = lazy(() =>
  import("./pages/main-page/playbooks-page/PlaybookCreatePage").then((m) => ({
    default: m.PlaybookCreatePage,
  })),
);
const PlaybookJsonEditPage = lazy(() =>
  import("./pages/main-page/playbooks-page/PlaybookJsonEditPage").then((m) => ({
    default: m.PlaybookJsonEditPage,
  })),
);
const StorePage = lazy(() =>
  import("./pages/main-page/store-pages/StorePage").then((m) => ({
    default: m.StorePage,
  })),
);
const VariablesPage = lazy(() =>
  import("./pages/main-page/store-pages/VariablesPage").then((m) => ({
    default: m.VariablesPage,
  })),
);
const SecretsPage = lazy(() =>
  import("./pages/main-page/store-pages/SecretsPage").then((m) => ({
    default: m.SecretsPage,
  })),
);
const CacaoResourcesPage = lazy(() =>
  import("./pages/main-page/store-pages/CacaoResourcesPage").then((m) => ({
    default: m.CacaoResourcesPage,
  })),
);

function PageOutlet() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <Outlet />
    </Suspense>
  );
}

function App() {
  return (
    <AuthProvider>
      <ToasterSetup />
      <PageOutlet />
    </AuthProvider>
  );
}

function PageError() {
  return (
    <CenteredCardContent>
      <NotificationCard $variant={ThemeVariant.Error} role="alert">
        <p>Could not display this page. Reload to try again.</p>
        <Button onClick={() => window.location.reload()}>Reload page</Button>
      </NotificationCard>
    </CenteredCardContent>
  );
}

function LegacyPlaybookEditRedirect() {
  const { playbookId = "" } = useParams();
  return <Navigate to={playbookDetailPath(playbookId)} replace />;
}

export const routes = createRoutesFromElements(
  <Route Component={App} ErrorBoundary={PageError}>
    <Route path={PATHS.LOGIN} Component={LoginPage} />
    <Route path={PATHS.LOGIN_CALLBACK} Component={LoginPage} />
    <Route path={PATHS.LOGOUT} Component={LogoutPage} />
    <Route path={PATHS.NOT_FOUND} Component={NotFoundPage} />
    <Route Component={AuthGate}>
      <Route path={PATHS.BASE} Component={MainPage}>
        <Route Component={PageOutlet} ErrorBoundary={PageError}>
          <Route index element={<Navigate to={PATHS.DASHBOARD} replace />} />
          <Route Component={ScrollPage}>
            <Route
              path={PATHS.DASHBOARD}
              element={<PlaceholderPage content="⚠️ Dashboard coming soon!" />}
            />
            <Route path={PATHS.SETTINGS} Component={SettingsPage} />
            <Route
              element={<PermissionGate permission={Permissions.PlaybookRead} />}
            >
              <Route path={PATHS.PLAYBOOKS.BASE} Component={PlaybooksPage} />
              <Route
                path={PATHS.MONITORING.DETAIL}
                Component={ExecutionDetailPage}
              />
            </Route>
            <Route
              element={
                <PermissionGate permission={Permissions.PlaybookWrite} />
              }
            >
              <Route
                path={PATHS.PLAYBOOKS.IMPORT}
                Component={PlaybookCreatePage}
              />
              <Route
                path={PATHS.PLAYBOOKS.EDIT_JSON}
                Component={PlaybookJsonEditPage}
              />
            </Route>
          </Route>
          <Route
            element={<PermissionGate permission={Permissions.PlaybookRead} />}
          >
            <Route path={PATHS.MONITORING.BASE} Component={MonitoringPage} />
            <Route
              path={PATHS.PLAYBOOKS.DETAIL}
              Component={PlaybookDetailPage}
            />
            <Route
              path="/playbooks/:playbookId/edit"
              Component={LegacyPlaybookEditRedirect}
            />
          </Route>
          <Route
            element={<PermissionGate permission={Permissions.PlaybookWrite} />}
          >
            <Route
              path={PATHS.PLAYBOOKS.NEW}
              Component={PlaybookVisualCreatePage}
            />
          </Route>
          <Route
            element={
              <PermissionGate permission={RESOURCE_PERMISSION} allowAnonymous />
            }
          >
            <Route Component={StorePage}>
              <Route path={PATHS.VARIABLES} Component={VariablesPage} />
              <Route path={PATHS.SECRETS} Component={SecretsPage} />
              <Route
                path={PATHS.AUTHENTICATION_INFO}
                element={
                  <CacaoResourcesPage
                    key="authentication-info"
                    kind="authentication-info"
                  />
                }
              />
              <Route
                path={PATHS.TARGETS}
                element={<CacaoResourcesPage key="target" kind="target" />}
              />
            </Route>
          </Route>
        </Route>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to={PATHS.NOT_FOUND} replace />} />
  </Route>,
);
