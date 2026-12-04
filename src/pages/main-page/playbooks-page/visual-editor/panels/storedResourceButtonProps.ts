import { STORED_RESOURCES_UNAVAILABLE_MESSAGE } from "@/auth/permissions";

export const disabledStoredResourceButtonProps = {
  disabled: true,
  title: STORED_RESOURCES_UNAVAILABLE_MESSAGE,
  "aria-description": STORED_RESOURCES_UNAVAILABLE_MESSAGE,
};
