import { RepForm } from "@/components/sponsor/rep-form";
import { hasRequest } from "@/lib/db/queries/representatives";
import { after } from "next/server";
import {
  SponsorPortalEmpty,
  SponsorPortalViewPanel,
} from "@/components/sponsor/portal-view";
import {
  getSponsorPortalByToken,
  touchPortalLinkAccess,
} from "@/lib/db/queries/sponsor-portal";
import { portalTokenSchema } from "@/lib/schemas/sponsor-portal";

type Props = {
  params: Promise<{ token: string }>;
};

export default async function SponsorPortalPage({ params }: Props) {
  const { token: rawToken } = await params;
  const parsed = portalTokenSchema.safeParse({ token: rawToken });

  if (!parsed.success) {
    return (
      <SponsorPortalEmpty
        title="Link not valid"
        message="This sponsor link looks incomplete or malformed. Ask the event team for a fresh link."
      />
    );
  }

  const data = await getSponsorPortalByToken(parsed.data.token);
  if (!data) {
    return (
      <SponsorPortalEmpty
        title="Link unavailable"
        message="This link was revoked, expired, or is no longer tied to a confirmed sponsorship. Contact the event team for help."
      />
    );
  }

  // Best-effort access stamp. `after` keeps the function alive until it lands.
  after(() => touchPortalLinkAccess(data.linkId).catch(() => undefined));

  const pending = await hasRequest(data.linkId);
  return (
    <SponsorPortalViewPanel data={data}>
      {pending === null ? null : pending ? (
        <p className="mt-3 text-sm">Representative update pending review.</p>
      ) : (
        <RepForm token={parsed.data.token} current={data.repNames} />
      )}
    </SponsorPortalViewPanel>
  );
}
