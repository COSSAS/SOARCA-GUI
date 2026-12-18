import styled from "styled-components";
import { DetailsValue } from "@/components/Details";
import { ScrollArea } from "@/components/ScrollArea";
import { Spacer } from "@/components/Spacer";

export const AccountMenu = styled.div`
  margin-inline: -${({ theme }) => theme.spacing.xs};

  > button {
    gap: ${({ theme }) => theme.spacing.sm};
    justify-content: flex-start;

    width: 100%;
    padding: ${({ theme }) => theme.spacing.xs};
    border-radius: ${({ theme }) => theme.radius.md};

    text-align: left;
  }
`;

export const AccountMenuContent = styled(Spacer)`
  padding: ${({ theme }) => theme.spacing.md};

  ${DetailsValue} {
    overflow: hidden;
    max-width: 100%;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

export const AccountAvatar = styled.span`
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;

  width: 2.5rem;
  height: 2.5rem;
  border-radius: ${({ theme }) => theme.radius.full};

  font: ${({ theme }) => theme.typography.bodyMedium.font};
  color: ${({ theme }) => theme.colors.info.solidText};

  background: ${({ theme }) => theme.colors.info.solidBg};
`;

export const AccountIdentity = styled.span`
  overflow: hidden;
  display: flex;
  flex: 1;
  flex-direction: column;

  min-width: 0;
`;

export const AccountName = styled.span`
  overflow: hidden;
  font: ${({ theme }) => theme.typography.bodyMedium.font};
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const AccountEmail = styled.span`
  overflow: hidden;

  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.secondary};
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const MainWrapper = styled.div`
  overflow: hidden;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);

  height: 100%;
`;

export const MainArea = styled.main`
  overflow: hidden;
  display: flex;
  flex-direction: column;

  min-width: 0;
  min-height: 0;

  background-color: ${({ theme }) => theme.colors.secondary.bg};
`;

export const PageScroll = styled(ScrollArea)`
  flex: 1;
`;

export const PaddedPage = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;

  min-width: 550px;
  padding: ${({ theme }) => theme.spacing.lg};
`;
