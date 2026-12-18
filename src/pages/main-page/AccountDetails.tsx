import { DetailsItem, DetailsValue } from "@/components/Details";
import { FormLabel } from "@/components/Form";
import type { SessionUser } from "@/types";

interface AccountDetailsProps {
  user: SessionUser;
  detailed?: boolean;
}

export const AccountDetails = ({
  user,
  detailed = false,
}: AccountDetailsProps) => (
  <>
    <DetailsItem>
      <FormLabel>Full name</FormLabel>
      <DetailsValue title={user.name || undefined}>
        {user.name || "Not provided"}
      </DetailsValue>
    </DetailsItem>
    <DetailsItem>
      <FormLabel>Email</FormLabel>
      <DetailsValue title={user.email || undefined}>
        {user.email || "Not provided"}
      </DetailsValue>
    </DetailsItem>
    {detailed && (
      <>
        <DetailsItem>
          <FormLabel>Account ID</FormLabel>
          <DetailsValue>{user.subject}</DetailsValue>
        </DetailsItem>
        <DetailsItem>
          <FormLabel>Permissions</FormLabel>
          <DetailsValue>
            {user.permissions.join(", ") || "None assigned"}
          </DetailsValue>
        </DetailsItem>
      </>
    )}
  </>
);
