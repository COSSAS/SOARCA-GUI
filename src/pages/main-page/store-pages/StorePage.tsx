import { NavLink, useLocation } from "react-router";

import { useAuth } from "@/auth/AuthContext";
import { TablePage } from "@/components";
import { PATHS } from "@/utils";

import { TableTabs } from "./StorePages.styles";
import { CacaoResourcesPage } from "./CacaoResourcesPage";
import { SecretsPage } from "./SecretsPage";
import { RESOURCE_TABS, resourceTabAt } from "./utils";
import { VariablesPage } from "./VariablesPage";

export function StorePage() {
  const { can } = useAuth();
  const { pathname } = useLocation();
  const active = resourceTabAt(pathname)?.path;

  return (
    <TablePage>
      <TableTabs>
        {RESOURCE_TABS.filter((tab) => can(tab.permission)).map((tab) => (
          <NavLink key={tab.path} to={tab.path}>
            {tab.label}
          </NavLink>
        ))}
      </TableTabs>
      {active === PATHS.SECRETS ? (
        <SecretsPage />
      ) : active === PATHS.AUTHENTICATION_INFO ? (
        <CacaoResourcesPage
          key="authentication-info"
          kind="authentication-info"
        />
      ) : active === PATHS.TARGETS ? (
        <CacaoResourcesPage key="target" kind="target" />
      ) : (
        <VariablesPage />
      )}
    </TablePage>
  );
}
