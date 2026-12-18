import type { PropsWithChildren } from "react";
import { IconLogout } from "@tabler/icons-react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "@/auth/AuthContext";
import { loginUrl } from "@/auth/login";
import type { Permission } from "@/auth/permissions";
import { Button, ButtonIndicator } from "@/components/Button";
import { CardTitle } from "@/components/cards/Card";
import { CenteredCardContent } from "@/components/Containers";
import { Link } from "@/components/Link";
import { NotificationCard } from "@/components/NotificationCard";
import { Spacer } from "@/components/Spacer";
import { PageSpinner } from "@/components/Spinner";
import { Text } from "@/components/Typography";
import { ThemeVariant } from "@/components/utils";
import { PATHS } from "@/utils";

export function RequirePermission({
  permission,
  children,
}: PropsWithChildren<{ permission: Permission }>) {
  const { can } = useAuth();
  return can(permission) ? children : null;
}

export function AuthError() {
  const auth = useAuth();
  return (
    <Spacer $direction="vertical" $gap="md" $align="center">
      <NotificationCard $variant={ThemeVariant.Error}>
        <CardTitle>Sign-in unavailable</CardTitle>
        <Text>
          We could not check your sign-in status. Please try again. If the
          problem continues, contact your administrator.
        </Text>
        <Button onClick={auth.retry}>Try again</Button>
      </NotificationCard>
    </Spacer>
  );
}

export function NoAccess() {
  const { logout } = useAuth();
  return (
    <NotificationCard $variant={ThemeVariant.Warning}>
      <CardTitle>No access to SOARCA</CardTitle>
      <Text>
        You are signed in, but your account has no SOARCA role. Ask your
        administrator to assign one, then sign in again.
      </Text>
      <Button onClick={logout}>
        Log out
        <ButtonIndicator $icon={IconLogout} />
      </Button>
    </NotificationCard>
  );
}

export function AuthGate() {
  const auth = useAuth();
  const location = useLocation();
  if (auth.isLoading) return <PageSpinner />;
  if (auth.isError) {
    return (
      <CenteredCardContent>
        <AuthError />
      </CenteredCardContent>
    );
  }
  if (auth.noAccess) {
    return (
      <CenteredCardContent>
        <NoAccess />
      </CenteredCardContent>
    );
  }
  if (!auth.user) {
    const returnTo = location.pathname + location.search + location.hash;
    return <Navigate to={loginUrl({ returnTo })} replace />;
  }
  return <Outlet />;
}

export function PermissionGate({
  permission,
  allowAnonymous = false,
}: {
  permission: Permission;
  allowAnonymous?: boolean;
}) {
  const { can, user } = useAuth();
  if (can(permission) || (allowAnonymous && user?.anonymous)) return <Outlet />;
  return (
    <CenteredCardContent>
      <NotificationCard $variant={ThemeVariant.Error}>
        <CardTitle>Access denied</CardTitle>
        <Text>
          You do not have permission to view this page. Contact your
          administrator if you need access.
        </Text>
        <Link $to={PATHS.BASE}>Go to home</Link>
      </NotificationCard>
    </CenteredCardContent>
  );
}
