import { NavLink, Outlet } from "react-router";

import { Notice, TablePage } from "@/components";
import { RESOURCE_TABS } from "../resourceTabs";
import { ResourceNotice, TableTabs } from "./StorePages.styles";

export function StorePage() {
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
      <Outlet />
    </TablePage>
  );
}
