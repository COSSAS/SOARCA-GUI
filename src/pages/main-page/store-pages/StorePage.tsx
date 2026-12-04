import { NavLink, useLocation } from "react-router";

import { Notice, TablePage } from "@/components";
import { PATHS } from "@/utils";

import { ResourceNotice, TableTabs } from "./StorePages.styles";
import { CacaoResourcesPage } from "./CacaoResourcesPage";
import { SecretsPage } from "./SecretsPage";
import { RESOURCE_TABS, resourceTabAt } from "./utils";
import { VariablesPage } from "./VariablesPage";

export function StorePage() {
  const { pathname } = useLocation();
  const active = resourceTabAt(pathname)?.path;

  return (
    <TablePage>
      <ResourceNotice>
        <Notice message="Preview only. These are read-only sample resources, not data from SOARCA. They cannot be used in playbooks. No real secret values are included." />
      </ResourceNotice>
      <TableTabs>
        {RESOURCE_TABS.map((tab) => (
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
