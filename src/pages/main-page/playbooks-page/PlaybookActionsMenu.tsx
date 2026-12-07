import {
  IconBraces,
  IconDotsVertical,
  IconFileCode,
  IconPencil,
  IconPlayerPlay,
  IconTrash,
} from "@tabler/icons-react";
import React from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router";
import styled from "styled-components";

import { formatErrorForToast } from "@/api/utils";
import { RequirePermission } from "@/auth/AuthGate";
import { Permissions } from "@/auth/permissions";
import {
  downloadExport,
  getVariantColors,
  Icon,
  Popover,
  PopoverItem,
  ThemeVariant,
} from "@/components";
import { Playbook } from "@/types";
import { PATHS } from "@/utils";

import type { PlaybookDetailState } from "./playbook-detail-page/PlaybookDetailPage";
import { usePlaybookActions } from "./usePlaybookActions";
import { generatePlaybookFilename } from "./utils";

interface PlaybookActionsMenuProps {
  playbook: Playbook;
}

const PlaybookActionItem = styled(PopoverItem)<{ $variant: ThemeVariant }>`
  ${({ theme, $variant }) => {
    const colors = getVariantColors(theme, $variant);
    return `
      color: ${colors.border};

      &:hover:not(:disabled) {
        background: color-mix(
          in srgb,
          ${colors.solidBg} ${theme.interactions.subtleMix},
          ${theme.colors.background.primary}
        );
      }

      &:focus-visible {
        outline-color: ${colors.border};
      }
    `;
  }}
`;

export const PlaybookActionsMenu: React.FC<PlaybookActionsMenuProps> = ({
  playbook,
}) => {
  const navigate = useNavigate();
  const { openRun, openDelete, running, deleting, dialogs } =
    usePlaybookActions(playbook);

  const handleExport = () => {
    try {
      downloadExport(playbook, "json", generatePlaybookFilename(playbook));
      toast.success("Playbook exported");
    } catch (error) {
      toast.error(formatErrorForToast(error, "Failed to export playbook"));
    }
  };

  return (
    <>
      <Popover
        id={`playbook-actions-${playbook.id}`}
        $label={`Actions for ${playbook.name}`}
        $trigger={<Icon $icon={IconDotsVertical} />}
      >
        <RequirePermission permission={Permissions.PlaybookWrite}>
          <PopoverItem
            onClick={() =>
              navigate(
                PATHS.PLAYBOOKS.DETAIL.replace(":playbookId", playbook.id),
                { state: { editing: true } satisfies PlaybookDetailState },
              )
            }
          >
            <Icon $icon={IconPencil} />
            Edit
          </PopoverItem>
          <PopoverItem
            onClick={() =>
              navigate(
                PATHS.PLAYBOOKS.EDIT_JSON.replace(":playbookId", playbook.id),
              )
            }
          >
            <Icon $icon={IconBraces} />
            Edit JSON
          </PopoverItem>
        </RequirePermission>
        <PlaybookActionItem
          $variant={ThemeVariant.Accent}
          onClick={handleExport}
        >
          <Icon $icon={IconFileCode} />
          Export
        </PlaybookActionItem>
        <RequirePermission permission={Permissions.PlaybookExecute}>
          <PlaybookActionItem
            $variant={ThemeVariant.Success}
            onClick={openRun}
            disabled={running}
          >
            <Icon $icon={IconPlayerPlay} />
            Run
          </PlaybookActionItem>
        </RequirePermission>
        <RequirePermission permission={Permissions.PlaybookWrite}>
          <PlaybookActionItem
            $variant={ThemeVariant.Error}
            onClick={openDelete}
            disabled={deleting}
          >
            <Icon $icon={IconTrash} />
            Delete
          </PlaybookActionItem>
        </RequirePermission>
      </Popover>

      {dialogs}
    </>
  );
};
