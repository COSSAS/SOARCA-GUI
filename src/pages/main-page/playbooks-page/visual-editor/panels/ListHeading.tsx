import { IconPlus } from "@tabler/icons-react";

import { IconButton } from "@/components";

import { ListHeadingRow, SectionHeading, SectionTitle } from "./Panel.styles";

type ListHeadingProps = {
  /** Id of the title, to name the list below it. */
  id?: string;
  children: React.ReactNode;
  /** Info icon or other controls after the title. */
  extra?: React.ReactNode;
  actions?: React.ReactNode;
  /** What the add button adds, e.g. "variable". */
  itemLabel: string;
  /** Leave out to hide the add button. */
  onNew?: () => void;
};

/** A list's title with its add button. The row is as tall with or without the button. */
export const ListHeading: React.FC<ListHeadingProps> = ({
  id,
  children,
  extra,
  actions,
  itemLabel,
  onNew,
}) => (
  <ListHeadingRow>
    <SectionHeading>
      <SectionTitle id={id}>{children}</SectionTitle>
      {extra}
    </SectionHeading>
    {(actions || onNew) && (
      <SectionHeading>
        {actions}
        {onNew && (
          <IconButton
            $icon={IconPlus}
            $label={`New ${itemLabel}`}
            onClick={onNew}
          />
        )}
      </SectionHeading>
    )}
  </ListHeadingRow>
);
