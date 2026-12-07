import { IconCheck, IconCircleX } from "@tabler/icons-react";
import { Toaster } from "react-hot-toast";
import { useTheme } from "styled-components";
import { Icon } from "./components/Icon";

/**
 * ToasterSetup component to configure and display toast notifications.
 */
export const ToasterSetup: React.FC = () => {
  const theme = useTheme();

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: theme.toasterDuration.info,
        style: {
          font: theme.typography.bodyMedium.font,
          background: theme.colors.background.primary,
          color: theme.colors.text.primary,
          border: `1px solid ${theme.colors.border.light}`,
          borderRadius: theme.radius.md,
          boxShadow: theme.shadows.md,
          padding: `${theme.spacing.md} ${theme.spacing.lg}`,
        },
        success: {
          duration: theme.toasterDuration.success,
          style: {
            borderColor: theme.colors.success.border,
            background: theme.colors.success.solidBg,
            color: theme.colors.success.solidText,
          },
          icon: <Icon $icon={IconCheck} $round $ghost />,
        },
        error: {
          duration: theme.toasterDuration.error,
          style: {
            borderColor: theme.colors.error.border,
            background: theme.colors.error.solidBg,
            color: theme.colors.error.solidText,
          },
          icon: <Icon $icon={IconCircleX} $round $ghost />,
        },
      }}
    />
  );
};
