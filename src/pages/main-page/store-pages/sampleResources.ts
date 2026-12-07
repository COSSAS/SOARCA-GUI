import type {
  CacaoFieldMapping,
  CacaoResource,
  CacaoResourceKind,
  SecretMetadata,
  SecretVersion,
  StoredVariable,
  StoredVariableVersion,
} from "@/types";

const created = "2026-01-12T09:00:00Z";
const modified = "2026-05-10T08:00:00Z";
const identity = "identity--demo";

export type SampleVariable = StoredVariable & {
  versions: StoredVariableVersion[];
};

const variable = (
  name: string,
  type: string,
  values: [string, ...string[]],
  description: string,
): SampleVariable => ({
  name,
  type,
  value: values[values.length - 1],
  description,
  version: values.length,
  oldest_version: 1,
  created,
  modified,
  created_by: identity,
  modified_by: identity,
  versions: values.map((value, index) => ({
    version: index + 1,
    value,
    created: index === values.length - 1 ? modified : created,
    created_by: identity,
    current: index === values.length - 1,
  })),
});

export const sampleVariables: SampleVariable[] = [
  variable(
    "fw-api-user",
    "string",
    ["soarca", "soarca-demo"],
    "Example firewall service account",
  ),
  variable(
    "firewall-mgmt-ip",
    "ipv4-addr",
    ["192.0.2.10"],
    "Example firewall management address",
  ),
  variable(
    "soc-mail-domain",
    "string",
    ["soc.example.org"],
    "Example notification domain",
  ),
  variable("block-max-retries", "integer", ["5", "3"], "Example retry limit"),
  variable("auto-block-enabled", "bool", ["false"], "Example approval setting"),
  variable(
    "soc-ssh-user",
    "string",
    ["responder"],
    "Example responder account",
  ),
  variable(
    "web-proxy-url",
    "uri",
    ["https://proxy.example.org:8443"],
    "Example outbound proxy",
  ),
  variable(
    "api-timeout",
    "integer",
    ["30", "60"],
    "Example request timeout in seconds",
  ),
];

export type SampleSecret = SecretMetadata & { versions: SecretVersion[] };

const secret = (
  name: string,
  kind: SecretMetadata["kind"],
  description: string,
  versions: [SecretVersion, ...SecretVersion[]],
): SampleSecret => ({
  name,
  kind,
  description,
  version: versions[versions.length - 1].version,
  oldest_version: versions[0].version,
  created: versions[0].created,
  modified: versions[versions.length - 1].created,
  versions,
});

export const sampleSecrets: SampleSecret[] = [
  secret(
    "fw-api-password",
    "password",
    "Example firewall credential metadata",
    [
      { version: 1, created, destroyed: true },
      { version: 2, created, deleted: modified },
      { version: 3, created: modified, current: true },
    ],
  ),
  secret("jira-token", "token", "Example incident service token metadata", [
    { version: 1, created },
    { version: 2, created: modified, current: true },
  ]),
  secret("jira-base-url", "url", "Example service URL metadata", [
    { version: 1, created, current: true },
  ]),
  secret("soc-ssh-key", "ssh-private-key", "Example responder key metadata", [
    { version: 1, created, current: true },
  ]),
  secret("teams-webhook", "generic", "Example deleted secret metadata", [
    { version: 1, created, current: true, deleted: modified },
  ]),
  secret("legacy-kms-key", "invalid", "Example unreadable secret metadata", [
    { version: 1, created, current: true },
  ]),
  secret(
    "response-api-token",
    "token",
    "Example response platform token metadata",
    [{ version: 1, created, current: true }],
  ),
  secret("proxy-password", "password", "Example proxy credential metadata", [
    { version: 1, created },
    { version: 2, created: modified, current: true },
  ]),
];

const authenticationId = "http-basic--5d2e9a71-2e78-4e16-9e00-a29b8ae01300";
const responseAuthenticationId = "oauth2--7aa210c4-5c30-4819-8619-79f420d27016";
const sshAuthenticationId = "private-key--a04a71f5-c681-4dfb-b4f2-f428bf1763c3";
const proxyAuthenticationId = "user-auth--cd8f7c96-8b64-4938-83b9-7abf56a5b421";
const targetId = "http-api--9c41e0b2-6af2-4403-8c11-bff974f62948";

export const sampleCacaoResources: {
  [K in CacaoResourceKind]: CacaoResource<K>[];
} = {
  "authentication-info": [
    {
      version: 1,
      modified,
      modified_by: identity,
      object: {
        id: authenticationId,
        type: "http-basic",
        name: "firewall-api",
        description: "Example firewall authentication",
      },
    },
    {
      version: 1,
      modified,
      modified_by: identity,
      object: {
        id: responseAuthenticationId,
        type: "oauth2",
        name: "response-platform-api",
        description: "Example response platform token authentication",
      },
    },
    {
      version: 2,
      modified,
      modified_by: identity,
      object: {
        id: sshAuthenticationId,
        type: "private-key",
        name: "responder-ssh",
        description: "Example responder SSH authentication",
      },
    },
    {
      version: 1,
      modified,
      modified_by: identity,
      object: {
        id: proxyAuthenticationId,
        type: "user-auth",
        name: "outbound-proxy",
        description: "Example proxy account authentication",
      },
    },
  ],
  target: [
    {
      version: 2,
      modified,
      modified_by: identity,
      object: {
        id: targetId,
        type: "http-api",
        name: "perimeter-firewall",
        description: "Example firewall management API",
        address: { url: ["https://firewall.example.org/api"] },
        port: "443",
        authentication_info: authenticationId,
      },
    },
    {
      version: 1,
      modified,
      modified_by: identity,
      object: {
        id: "http-api--1dd05dc8-a0fb-4b79-a50e-053ae868dbec",
        type: "http-api",
        name: "response-platform",
        description: "Example incident response API",
        address: { url: ["https://response.example.org/api"] },
        port: "443",
        authentication_info: responseAuthenticationId,
      },
    },
    {
      version: 3,
      modified,
      modified_by: identity,
      object: {
        id: "ssh--06950cf9-c484-4bb3-9bc5-863eddb48bdf",
        type: "ssh",
        name: "soc-jump-host",
        description: "Example responder jump host",
        address: { ipv4: ["192.0.2.25"], dname: ["jump.soc.example.org"] },
        port: "22",
        authentication_info: sshAuthenticationId,
      },
    },
    {
      version: 1,
      modified,
      modified_by: identity,
      object: {
        id: "linux--4f44f277-b43d-4c64-b6ad-609520834ba6",
        type: "linux",
        name: "forensics-workstation",
        description: "Example Linux investigation workstation",
        address: { ipv4: ["198.51.100.40"], ipv6: ["2001:db8::40"] },
        authentication_info: sshAuthenticationId,
      },
    },
    {
      version: 1,
      modified,
      modified_by: identity,
      object: {
        id: "net-address--589c544f-78dc-44ca-9889-38fdf64c0a99",
        type: "net-address",
        name: "internal-dns",
        description: "Example network service",
        address: { ipv4: ["203.0.113.53"], dname: ["dns.example.org"] },
        port: "53",
      },
    },
    {
      version: 2,
      modified,
      modified_by: identity,
      object: {
        id: "http-api--364d7a29-77b5-48a5-b687-86dbd6632c92",
        type: "http-api",
        name: "outbound-web-proxy",
        description: "Example outbound proxy management API",
        address: { url: ["https://proxy.example.org/api"] },
        port: "8443",
        authentication_info: proxyAuthenticationId,
      },
    },
  ],
};

export const sampleFieldMappings: Record<string, CacaoFieldMapping> = {
  [authenticationId]: {
    version: 1,
    modified,
    modified_by: identity,
    fields: {
      user_id: { variable: "fw-api-user", status: "ok" },
      password: { secret: "fw-api-password", status: "ok" },
    },
  },
  [responseAuthenticationId]: {
    version: 1,
    modified,
    modified_by: identity,
    fields: {
      token: { secret: "response-api-token", status: "ok" },
    },
  },
  [sshAuthenticationId]: {
    version: 2,
    modified,
    modified_by: identity,
    fields: {
      username: { variable: "soc-ssh-user", status: "ok" },
      private_key: { secret: "soc-ssh-key", status: "ok" },
    },
  },
  [proxyAuthenticationId]: {
    version: 1,
    modified,
    modified_by: identity,
    fields: {
      username: { variable: "fw-api-user", status: "ok" },
      password: { secret: "proxy-password", status: "ok" },
    },
  },
};
