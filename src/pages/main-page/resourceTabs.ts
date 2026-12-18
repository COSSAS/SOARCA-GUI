import { Permissions } from "@/auth/permissions";
import { PATHS } from "@/utils";

/** Read-only sample tabs share the playbook reader audience. */
export const RESOURCE_PERMISSION = Permissions.PlaybookRead;
export const RESOURCE_TABS = [
  { path: PATHS.VARIABLES, label: "Variables" },
  { path: PATHS.SECRETS, label: "Secrets" },
  { path: PATHS.AUTHENTICATION_INFO, label: "Authentication" },
  { path: PATHS.TARGETS, label: "Targets" },
].map((tab) => ({ ...tab, permission: RESOURCE_PERMISSION }));
