import React, { createContext, useContext } from "react";
import {
  PopoverBody,
  PopoverContent,
  PopoverItemButton,
  PopoverTrigger,
} from "./Popover.styles";
import { ScrollArea } from "./ScrollArea";

const PopoverContext = createContext<string | undefined>(undefined);

export interface PopoverProps extends React.HTMLAttributes<HTMLDivElement> {
  id: string;
  $label: string;
  $trigger: React.ReactNode;
  $compact?: boolean;
  children: React.ReactNode;
}

export const Popover: React.FC<PopoverProps> = ({
  $label,
  $trigger,
  $compact,
  id,
  children,
  ...contentProps
}) => {
  const anchorName = `--${id}`;

  return (
    <>
      <PopoverTrigger
        type="button"
        $anchorName={anchorName}
        $compact={$compact}
        popoverTarget={id}
        aria-label={$label}
      >
        {$trigger}
      </PopoverTrigger>
      <PopoverContext value={id}>
        <PopoverContent
          {...contentProps}
          id={id}
          popover="auto"
          $anchorName={anchorName}
        >
          <ScrollArea verticalOnly>
            <PopoverBody>{children}</PopoverBody>
          </ScrollArea>
        </PopoverContent>
      </PopoverContext>
    </>
  );
};

export type PopoverItemProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

export const PopoverItem: React.FC<PopoverItemProps> = ({
  children,
  ...props
}) => {
  const targetId = useContext(PopoverContext);

  return (
    <PopoverItemButton
      type="button"
      popoverTarget={targetId}
      popoverTargetAction="hide"
      {...props}
    >
      {children}
    </PopoverItemButton>
  );
};
