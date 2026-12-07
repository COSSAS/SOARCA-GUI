import { useLayoutEffect, useRef, type ReactNode } from "react";
import styled from "styled-components";

import { ScrollArea } from "@/components";

type VersionState = "current" | "previous" | "deleted" | "destroyed";

type VersionTimelineItem = {
  version: number;
  current?: boolean;
  state?: Exclude<VersionState, "current">;
  modifiedTitle: string;
  details?: ReactNode;
  action?: ReactNode;
};

const DOT_SIZE = "0.7rem";

const stateLabels: Record<VersionState, { label: string; title: string }> = {
  current: { label: "Current", title: "The version in use" },
  previous: { label: "Previous", title: "An older version, not in use" },
  deleted: {
    label: "Deleted",
    title: "Hidden from use. An operator can still restore it.",
  },
  destroyed: {
    label: "Destroyed",
    title: "Data removed for good. It cannot be restored.",
  },
};

const Timeline = styled.ol`
  display: flex;
  width: max-content;
  margin-inline: auto;
  list-style: none;
`;

const Entry = styled.li`
  display: flex;
  flex: 1 0 14rem;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;

  min-width: 0;
  padding-bottom: ${({ theme }) => theme.spacing.xs};
`;

const Node = styled.div`
  position: relative;

  display: flex;
  align-items: center;
  justify-content: center;

  width: 100%;

  &::before,
  &::after {
    content: "";

    position: absolute;
    top: 50%;

    width: 50%;
    height: 1px;

    background: ${({ theme }) => theme.colors.border.medium};
  }

  &::before {
    left: 0;
  }

  &::after {
    right: 0;
  }

  li:first-child &::before,
  li:last-child &::after {
    display: none;
  }
`;

const Dot = styled.span`
  position: relative;
  z-index: 1;

  display: block;

  width: ${DOT_SIZE};
  height: ${DOT_SIZE};
  border: 2px solid ${({ theme }) => theme.colors.border.dark};
  border-radius: 50%;

  background: ${({ theme }) => theme.colors.dataTable.detailBg};

  [data-current] & {
    border-color: ${({ theme }) => theme.colors.success.text};
  }

  [data-state="deleted"] & {
    border-color: ${({ theme }) => theme.colors.warning.text};
  }

  [data-state="destroyed"] & {
    border-color: ${({ theme }) => theme.colors.error.text};
  }
`;

const Version = styled.strong`
  [data-current] & {
    color: ${({ theme }) => theme.colors.success.text};
  }

  [data-state="deleted"] & {
    color: ${({ theme }) => theme.colors.warning.text};
  }

  [data-state="destroyed"] & {
    color: ${({ theme }) => theme.colors.error.text};
  }
`;

const Legend = styled.ul`
  display: flex;
  gap: ${({ theme }) => theme.spacing.md};
  align-items: center;

  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.secondary};
  list-style: none;

  li {
    display: flex;
    gap: ${({ theme }) => theme.spacing.xs};
    align-items: center;
  }

  ${Dot} {
    background: transparent;
  }
`;

const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
  align-items: center;

  max-width: 100%;
  padding-inline: ${({ theme }) => theme.spacing.sm};

  font: ${({ theme }) => theme.typography.caption.font};
  text-align: center;
`;

const Heading = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;

  min-height: ${({ theme }) => theme.control_height.sm};

  font: ${({ theme }) => theme.typography.caption.font};
`;

const versionTooltip = (item: VersionTimelineItem) => {
  const parts: string[] = [];
  if (item.current) parts.push("Current version");
  if (item.state) {
    const { label, title } = stateLabels[item.state];
    parts.push(`${label}. ${title}`);
  }
  return parts.length > 0
    ? `${parts.join(" · ")}\n${item.modifiedTitle}`
    : item.modifiedTitle;
};

/** Explains the colors that `VersionTimeline` uses for the given states. */
export function VersionLegend({ states }: { states: VersionState[] }) {
  return (
    <Legend aria-label="Version colors">
      {states.map((state) => (
        <li
          key={state}
          title={stateLabels[state].title}
          data-current={state === "current" || undefined}
          data-state={state}
        >
          <Dot />
          {stateLabels[state].label}
        </li>
      ))}
    </Legend>
  );
}

export function VersionTimeline({
  items,
  label,
}: {
  items: VersionTimelineItem[];
  label: string;
}) {
  const currentRef = useRef<HTMLLIElement>(null);
  const currentVersion = items.find((item) => item.current)?.version;

  useLayoutEffect(() => {
    currentRef.current?.scrollIntoView?.({
      inline: "nearest",
      block: "nearest",
    });
  }, [currentVersion]);

  return (
    <ScrollArea horizontalOnly>
      <Timeline aria-label={label}>
        {items.map((item) => (
          <Entry
            key={item.version}
            ref={item.current ? currentRef : undefined}
            data-current={item.current || undefined}
            data-state={item.state}
          >
            <Heading>
              <Version title={versionTooltip(item)}>v{item.version}</Version>
              {item.action}
            </Heading>
            <Node>
              <Dot />
            </Node>
            <Content>{item.details}</Content>
          </Entry>
        ))}
      </Timeline>
    </ScrollArea>
  );
}
