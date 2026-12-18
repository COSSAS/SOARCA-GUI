import { useEffect } from "react";
import toast from "react-hot-toast";
import { Navigate, useLocation, useNavigate } from "react-router";
import styled from "styled-components";

import { beginSignOut, isSigningOut } from "@/auth/oidc";
import { CenteredCardContent, Spinner } from "@/components";
import { PATHS } from "@/utils";

/**
 * The logout button sets this state after the unsaved-changes guard approves.
 * Visiting /logout directly does not sign the user out.
 */
export const LogoutPage: React.FC = () => {
  const navigate = useNavigate();
  const state: unknown = useLocation().state;
  const requested =
    typeof state === "object" &&
    state !== null &&
    (state as { signOut?: unknown }).signOut === true;

  useEffect(() => {
    if (!requested || isSigningOut()) return;
    void beginSignOut().then(
      // Replaces this entry, so Back after signing in again does not land
      // here and sign the user out a second time.
      (url) => window.location.replace(url),
      () => {
        toast.error("Could not sign you out. Please try again.", {
          id: "sign-out",
        });
        navigate(-1);
      },
    );
  }, [requested, navigate]);

  // If the browser restores this page from its back-forward cache after
  // sign-out, return to login. The tokens are already gone.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.replace(PATHS.LOGIN);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  if (!requested) return <Navigate to={PATHS.BASE} replace />;
  return (
    <FullPage>
      <Spinner />
    </FullPage>
  );
};

const FullPage = styled(CenteredCardContent)`
  min-height: 100vh;
`;
