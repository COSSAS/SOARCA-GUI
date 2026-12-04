export const Permissions = {
  StatusRead: "status:read",
  PlaybookRead: "playbook:read",
  PlaybookWrite: "playbook:write",
  PlaybookExecute: "playbook:execute",
  SecretRead: "secret:read",
  SecretWrite: "secret:write",
  VariableRead: "variable:read",
  VariableWrite: "variable:write",
  AuthenticationInfoRead: "authentication-info:read",
  AuthenticationInfoWrite: "authentication-info:write",
  AuthenticationInfoUse: "authentication-info:use",
  TargetRead: "target:read",
  TargetWrite: "target:write",
  TargetUse: "target:use",
  MappingRead: "mapping:read",
  MappingWrite: "mapping:write",
} as const;

export type Permission = (typeof Permissions)[keyof typeof Permissions];

// Resources are sample-only until SOARCA supports their APIs.
export const STORED_RESOURCES_AVAILABLE = false;
export const STORED_RESOURCES_UNAVAILABLE_MESSAGE =
  "Stored resources are preview-only and cannot be used in playbooks until SOARCA supports them.";
