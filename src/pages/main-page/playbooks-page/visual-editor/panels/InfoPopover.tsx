import { IconInfoCircle } from "@tabler/icons-react";
import { useId } from "react";
import { Icon, Popover, ThemeSize } from "@/components";
import { HelpSection, Hint } from "./Panel.styles";

export function InfoPopover({ label, text }: { label: string; text: string }) {
  const id = `info-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <Popover
      id={id}
      $label={label}
      $compact
      $trigger={<Icon $icon={IconInfoCircle} $size={ThemeSize.Small} />}
    >
      <HelpSection>
        <Hint>{text}</Hint>
      </HelpSection>
    </Popover>
  );
}
