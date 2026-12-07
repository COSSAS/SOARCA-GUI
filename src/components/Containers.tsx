import styled from "styled-components";

export interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  $backgroundImage?: string;
}

/**
 * Full-height page container with centered content.
 * Useful for simple pages with minimal layout requirements, such as login or error pages.
 * Accepts an optional background image.
 * @param $backgroundImage - URL of the background image
 * @example
 * <PageContainer $backgroundImage={soarcaBackground}>
 *   <YourContent />
 * </PageContainer>
 */
export const PageContainer = styled.div<PageContainerProps>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;

  min-height: 100vh;

  background-color: ${({ theme }) => theme.colors.background.secondary};
  ${({ $backgroundImage }) =>
    $backgroundImage &&
    `
    background-image: url(${$backgroundImage});
    background-size: cover;
    background-position: center;
    background-repeat: no-repeat;
  `}
`;

/** Centers its content, such as a loading spinner, in the space it is given. */
export const CenteredCardContent = styled.div`
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;

  width: 100%;
  min-height: 12rem;
`;

/** A row of header controls, such as filters, a search box and buttons. */
export const HeaderActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.md};
  align-items: center;

  min-width: 0;

  > input:not([type="checkbox"]):not([type="radio"]) {
    width: 15rem;
    max-width: 100%;
  }

  > select {
    width: 9rem;
  }
`;
