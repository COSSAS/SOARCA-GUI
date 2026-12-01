import { IconFilePlus, IconUpload } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { playbookQueries } from "@/api/playbookQueries";
import { RequirePermission } from "@/auth/AuthGate";
import { Permissions } from "@/auth/permissions";
import {
  Button,
  CardBody,
  CardContainer,
  CardHeader,
  CardTitle,
  CenteredCardContent,
  HeaderActions,
  Icon,
  Input,
  QueryError,
  Spinner,
  Text,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import { Playbook, Step } from "@/types";
import { PATHS, sortByString } from "@/utils";

import { PlaybookActionsMenu } from "./PlaybookActionsMenu";
import {
  PlaybookActions,
  PlaybookDescription,
  PlaybookInfo,
  PlaybookList,
  PlaybookListItem,
  PlaybookName,
  TimelineContainer,
  TimelineDot,
  TimelineLabel,
  TimelineLine,
  TimelineStep,
  TimelineSteps,
} from "./PlaybooksPage.styles";
import { filterPlaybooks, getOrderedSteps } from "./utils";

interface PlaybookTimelineProps {
  workflow: Record<string, Step>;
  workflowStart: string;
}

const PlaybookTimeline: React.FC<PlaybookTimelineProps> = ({
  workflow,
  workflowStart,
}) => {
  const [containerWidth, setContainerWidth] = useState(0);
  const containerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => setContainerWidth(el.offsetWidth);
    updateWidth();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Calculate max visible steps based on container width
  const getMaxVisibleSteps = () => {
    if (containerWidth < 200) return 1;
    if (containerWidth < 400) return 2;
    if (containerWidth < 600) return 3;
    if (containerWidth < 800) return 4;
    if (containerWidth < 1000) return 5;
    if (containerWidth < 1200) return 6;
    return 8;
  };

  const steps = getOrderedSteps(workflow, workflowStart);
  const maxVisible = getMaxVisibleSteps();
  const displaySteps = steps.slice(0, maxVisible);
  const hiddenCount = Math.max(0, steps.length - maxVisible);

  return (
    <TimelineContainer ref={containerRef}>
      <TimelineLine />
      <TimelineSteps>
        {displaySteps.map((step, index) => {
          const position = index % 2 === 0 ? "top" : "bottom";
          const stepType = step.type || "action";

          return (
            <TimelineStep key={step.id} $position={position}>
              <TimelineDot $type={stepType} />
              <TimelineLabel $position={position} title={step.name || step.id}>
                {step.name || step.type || "Step"}
              </TimelineLabel>
            </TimelineStep>
          );
        })}
        {hiddenCount > 0 && (
          <TimelineStep $position="bottom">
            <TimelineDot $type="action" />
            <TimelineLabel $position="bottom">
              +{hiddenCount} more
            </TimelineLabel>
          </TimelineStep>
        )}
      </TimelineSteps>
    </TimelineContainer>
  );
};

interface PlaybookItemProps {
  playbook: Playbook;
  onClick: () => void;
}

const PlaybookItem: React.FC<PlaybookItemProps> = ({ playbook, onClick }) => {
  return (
    <PlaybookListItem onClick={onClick}>
      <PlaybookInfo>
        <PlaybookName>{playbook.name}</PlaybookName>
        <PlaybookDescription>
          {playbook.description || "No description available"}
        </PlaybookDescription>
      </PlaybookInfo>

      <PlaybookTimeline
        workflow={playbook.workflow}
        workflowStart={playbook.workflow_start}
      />
      <PlaybookActions onClick={(e) => e.stopPropagation()}>
        <PlaybookActionsMenu playbook={playbook} />
      </PlaybookActions>
    </PlaybookListItem>
  );
};

export const PlaybooksPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const query = useQuery(playbookQueries.list());

  const sortedPlaybooks = sortByString(
    filterPlaybooks(query.data ?? [], search),
    (p) => p.name || "",
    true,
    false,
  );

  const handlePlaybookClick = (playbookId: string) => {
    navigate(PATHS.PLAYBOOKS.DETAIL.replace(":playbookId", playbookId));
  };

  const renderBody = () => {
    if (query.isLoading)
      return (
        <CenteredCardContent>
          <Spinner $size={ThemeSize.Medium} />
        </CenteredCardContent>
      );
    if (query.isLoadingError)
      return (
        <CenteredCardContent>
          <QueryError query={query} fallback="Could not load playbooks" />
        </CenteredCardContent>
      );
    if (sortedPlaybooks.length === 0)
      return (
        <Text>
          {search.trim()
            ? `No playbooks match "${search.trim()}"`
            : "No playbooks available"}
        </Text>
      );
    return (
      <PlaybookList>
        {sortedPlaybooks.map((playbook) => (
          <PlaybookItem
            key={playbook.id}
            playbook={playbook}
            onClick={() => handlePlaybookClick(playbook.id)}
          />
        ))}
      </PlaybookList>
    );
  };

  return (
    <CardContainer>
      <CardHeader>
        <CardTitle>Playbooks</CardTitle>
        <HeaderActions>
          <Input
            id="playbooks-search"
            type="search"
            placeholder="Search by name, ID or type"
            aria-label="Search playbooks"
            value={search}
            autoFocus
            onChange={(e) => setSearch(e.target.value)}
          />
          <RequirePermission permission={Permissions.PlaybookWrite}>
            <Button
              $variant={ThemeVariant.Primary}
              $ghost
              onClick={() => navigate(PATHS.PLAYBOOKS.UPLOAD)}
            >
              <Icon $icon={IconUpload} />
              Upload
            </Button>
            <Button
              $variant={ThemeVariant.Primary}
              onClick={() => navigate(PATHS.PLAYBOOKS.NEW)}
            >
              <Icon $icon={IconFilePlus} />
              New
            </Button>
          </RequirePermission>
        </HeaderActions>
      </CardHeader>
      <CardBody>{renderBody()}</CardBody>
    </CardContainer>
  );
};
