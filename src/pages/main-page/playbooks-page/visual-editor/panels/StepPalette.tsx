import {
  IconChevronDown,
  IconChevronUp,
  IconKeyboard,
  IconLayoutGrid,
} from "@tabler/icons-react";
import { useReactFlow } from "@xyflow/react";
import { useState } from "react";

import {
  Badge,
  BadgeShape,
  Icon,
  IconButton,
  Popover,
  ThemeSize,
} from "@/components";
import type { Playbook } from "@/types";

import { STEP_TYPE_MIME } from "../canvas/constants";
import { StepIcon } from "../canvas/StepIcon";
import type { Position } from "../model/coordinates";
import { findFreeSpot } from "../model/layout";
import { canAddStep } from "../model/rules";
import { isStepTypeSupported } from "../model/soarca";
import type { CacaoSpec } from "../model/specs";
import {
  HelpItem,
  HelpSection,
  Hint,
  PaletteHeading,
  PaletteItem,
  PaletteItems,
  PaletteItemsInner,
  PaletteList,
} from "./Panel.styles";

const CONTROLS: [keys: string, action: string][] = [
  ["Click", "Select a step"],
  ["Double-click", "Open step details"],
  ["Ctrl or Cmd + click", "Add a step to the selection, or remove it"],
  ["Shift + drag", "Select the steps in an area"],
  ["Drag from a port", "Connect to another step"],
  ["Right-click", "Menu for a step, port, connection or the canvas"],
  ["Delete", "Remove the selected steps or connection"],
  ["Scroll", "Zoom"],
  ["Drag the canvas", "Move around"],
];

const CENTER_ANIMATION_MS = 300;

type StepPaletteProps = {
  playbook: Playbook;
  spec: CacaoSpec;
  onAddStep: (type: string, position: Position) => void;
  onAutoLayout: () => void;
};

/** Step types of the spec as an icon column over the canvas. Drag one onto the canvas, or click to add it below the last step. */
export const StepPalette: React.FC<StepPaletteProps> = ({
  playbook,
  spec,
  onAddStep,
  onAutoLayout,
}) => {
  const { setCenter, getZoom } = useReactFlow();
  const [collapsed, setCollapsed] = useState(false);

  const handleClick = (type: string) => {
    const position = findFreeSpot(playbook);
    onAddStep(type, position);
    setCenter(position.x, position.y, {
      zoom: getZoom(),
      duration: CENTER_ANIMATION_MS,
    });
  };

  return (
    <PaletteList role="group" aria-label="Add a step">
      <PaletteHeading>
        <Popover
          id="canvas-controls"
          $label="Canvas controls"
          $compact
          $trigger={<Icon $icon={IconKeyboard} $size={ThemeSize.Small} />}
        >
          <HelpSection>
            {CONTROLS.map(([keys, action]) => (
              <HelpItem key={keys}>
                <Badge $shape={BadgeShape.Rounded}>{keys}</Badge>
                <Hint>{action}</Hint>
              </HelpItem>
            ))}
          </HelpSection>
        </Popover>
      </PaletteHeading>
      <PaletteHeading>
        <IconButton
          $icon={IconLayoutGrid}
          $label="Auto layout"
          onClick={onAutoLayout}
        />
      </PaletteHeading>
      <PaletteItems $collapsed={collapsed} inert={collapsed}>
        <PaletteItemsInner>
          {Object.entries(spec.stepTypes).map(([type, definition]) => (
            <PaletteItem
              key={type}
              draggable={canAddStep(playbook, type)}
              disabled={!canAddStep(playbook, type)}
              aria-label={`Add ${definition.label}`}
              title={
                isStepTypeSupported(type)
                  ? definition.label
                  : `${definition.label}: SOARCA does not run this step yet`
              }
              onDragStart={(e) => e.dataTransfer.setData(STEP_TYPE_MIME, type)}
              onClick={() => handleClick(type)}
            >
              <StepIcon icon={definition.icon} $color={definition.color} />
            </PaletteItem>
          ))}
        </PaletteItemsInner>
      </PaletteItems>
      <PaletteHeading>
        <IconButton
          $icon={collapsed ? IconChevronDown : IconChevronUp}
          $label={collapsed ? "Show step types" : "Hide step types"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((current) => !current)}
        />
      </PaletteHeading>
    </PaletteList>
  );
};
