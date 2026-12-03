import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";
import type { HTMLAttributes, Ref } from "react";
import styled from "styled-components";

/** Pointer area of a scrollbar. The visible thumb is a 2px line in its middle. */
export const SCROLLBAR_TRACK_SIZE = "12px";

// A flex column, so the viewport shrinks to a height or max-height set on the area.
const Root = styled(ScrollAreaPrimitive.Root)`
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;

  &:has(> [data-orientation="horizontal"]) {
    padding-bottom: ${SCROLLBAR_TRACK_SIZE};
  }
`;

// Set --scroll-area-radius on a rounded, bordered area to clip the content
// to the inside of its border.
const Viewport = styled(ScrollAreaPrimitive.Viewport)`
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  border-radius: var(--scroll-area-radius, 0);
`;

const Track = styled(ScrollAreaPrimitive.Scrollbar)`
  touch-action: none;
  user-select: none;
  display: flex;
  align-items: center;

  &[data-orientation="vertical"] {
    --radix-scroll-area-thumb-width: ${SCROLLBAR_TRACK_SIZE};

    flex-direction: column;
    width: ${SCROLLBAR_TRACK_SIZE};
  }

  &[data-orientation="horizontal"] {
    --radix-scroll-area-thumb-height: ${SCROLLBAR_TRACK_SIZE};

    height: ${SCROLLBAR_TRACK_SIZE};
  }
`;

const Thumb = styled(ScrollAreaPrimitive.Thumb)`
  position: relative;

  &::before {
    content: "";
    position: absolute;
    border-radius: ${({ theme }) => theme.radius.full};
    background: ${({ theme }) => theme.colors.primary.main};
  }

  [data-orientation="vertical"] > &::before {
    inset: 0 5px;
  }

  [data-orientation="horizontal"] > &::before {
    inset: 5px 0;
  }
`;

const Corner = styled(ScrollAreaPrimitive.Corner)`
  width: ${SCROLLBAR_TRACK_SIZE};
  height: ${SCROLLBAR_TRACK_SIZE};
`;

/**
 * Scrolls its content with thin scrollbars that show only on overflow. The
 * horizontal scrollbar takes space below the content. The vertical scrollbar
 * lies over the right edge of the content, so the content never shifts. With
 * `scrollbarOutside`, it sits in the 12px just outside the right edge instead,
 * and the parent must leave that space free. With `horizontalOnly`, the area
 * never scrolls up and down. With `verticalOnly`, the area never scrolls
 * sideways. With `fillHeight`, the content is a flex column at least as tall as
 * the area, so a child with `flex: 1` fills the free space.
 */
export function ScrollArea({
  children,
  scrollbarOutside = false,
  horizontalOnly = false,
  verticalOnly = false,
  fillHeight = false,
  ref,
  ...rest
}: Omit<HTMLAttributes<HTMLDivElement>, "dir"> & {
  scrollbarOutside?: boolean;
  horizontalOnly?: boolean;
  verticalOnly?: boolean;
  fillHeight?: boolean;
  ref?: Ref<HTMLDivElement>;
}) {
  const contentStyle = fillHeight
    ? horizontalOnly
      ? {
          display: "flex",
          flexDirection: "column" as const,
          width: "fit-content",
          minWidth: "100%",
          height: "100%",
        }
      : {
          display: "flex",
          flexDirection: "column" as const,
          minWidth: 0,
          minHeight: "100%",
        }
    : { display: "block", minWidth: 0 };

  return (
    <Root {...rest} type="auto">
      <Viewport ref={ref} disableImplicitContentElement>
        {/* Radix rechecks overflow when the content resizes, so vertical scroll areas stay auto-height while horizontalOnly locks height to 100%. */}
        <ScrollAreaPrimitive.Content style={contentStyle}>
          {children}
        </ScrollAreaPrimitive.Content>
      </Viewport>
      {!horizontalOnly && (
        <Track
          orientation="vertical"
          // Radix sets `right: 0` inline, so only an inline style can move the track.
          style={
            scrollbarOutside ? { right: `-${SCROLLBAR_TRACK_SIZE}` } : undefined
          }
        >
          <Thumb />
        </Track>
      )}
      {!verticalOnly && (
        <Track orientation="horizontal">
          <Thumb />
        </Track>
      )}
      {!horizontalOnly && !verticalOnly && <Corner />}
    </Root>
  );
}
