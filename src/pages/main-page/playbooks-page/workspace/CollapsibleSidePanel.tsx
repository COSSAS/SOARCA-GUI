import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { Icon, ThemeSize } from "@/components";

import {
  SidePanel,
  SidePanelContent,
  SidePanelHeader,
  SidePanelHeading,
  SidePanelInner,
  SidePanelTabbedContent,
  SidePanelTitle,
  SidePanelToggle,
} from "./SidePanel.styles";

type CollapsibleSidePanelProps = {
  side: "left" | "right";
  label: string;
  title: ReactNode;
  actions?: ReactNode;
  /** The children bring their own scroll area below fixed tabs, see PanelBody. */
  tabbed?: boolean;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
};

export const CollapsibleSidePanel = ({
  side,
  label,
  title,
  actions,
  tabbed = false,
  collapsed,
  onToggle,
  children,
}: CollapsibleSidePanelProps) => {
  const pointsLeft = (side === "left") !== collapsed;
  const action = `${collapsed ? "Expand" : "Collapse"} ${label}`;

  return (
    <SidePanel $side={side} $collapsed={collapsed}>
      <SidePanelHeader $side={side}>
        <SidePanelToggle type="button" title={action} onClick={onToggle}>
          <Icon
            $icon={pointsLeft ? IconChevronLeft : IconChevronRight}
            $size={ThemeSize.Small}
          />
        </SidePanelToggle>
        <SidePanelHeading $collapsed={collapsed} inert={collapsed}>
          <SidePanelTitle>{title}</SidePanelTitle>
          {actions}
        </SidePanelHeading>
      </SidePanelHeader>
      {tabbed ? (
        <SidePanelTabbedContent $collapsed={collapsed} inert={collapsed}>
          {children}
        </SidePanelTabbedContent>
      ) : (
        <SidePanelContent $collapsed={collapsed} inert={collapsed}>
          <SidePanelInner>{children}</SidePanelInner>
        </SidePanelContent>
      )}
    </SidePanel>
  );
};
