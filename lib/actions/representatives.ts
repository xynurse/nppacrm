"use server";
import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { playbookEvent } from "@/lib/db/queries/playbooks";
import { db } from "@/lib/db";
import { hashPortalToken } from "@/lib/db/queries/sponsor-portal";
import { portalTokenSchema } from "@/lib/schemas/sponsor-portal";

export async function requestRepresentatives(token: string, names: string) {
  const valid = z.string().trim().min(1).max(500).safeParse(names);
  if (!valid.success || !portalTokenSchema.safeParse({ token }).success)
    return false;
  // One outstanding request per portal. A public submission never updates a company.
  const inserted = await db.execute(sql`
 insert into representative_requests(link_id,names)
 select l.id,${valid.data} from sponsor_portal_links l
 join event_companies ec on ec.id=l.event_company_id
 join companies c on c.id=ec.company_id join events e on e.id=ec.event_id
 where l.token_hash=${hashPortalToken(token)} and l.deleted_at is null and l.revoked_at is null
 and ec.deleted_at is null and c.deleted_at is null and e.status='active'
 and ec.status in ('committed','confirmed') and ec.rep_names is distinct from ${valid.data}
 on conflict(link_id) do nothing returning id`);
  if (!inserted.rows.length) return false;
  revalidatePath("/fulfillment");
  return true;
}

export async function reviewRepresentatives(input: unknown) {
  const { user } = await requireAdmin();
  const event = await playbookEvent(user.activeEventId);
  const parsed = z
    .object({
      id: z.uuid(),
      approve: z.boolean(),
      current: z.string().nullable(),
    })
    .safeParse(input);
  if (!event || !parsed.success) return false;
  const { id, approve, current } = parsed.data;
  // Lock the reviewed record and require the displayed value to still match.
  const result = await db.execute(sql`
 with eligible as (
 select r.id,r.names,ec.id as company_id,ec.rep_names from representative_requests r
 join sponsor_portal_links l on l.id=r.link_id join event_companies ec on ec.id=l.event_company_id
 join companies c on c.id=ec.company_id
 where r.id=${id} and ec.event_id=${event.id} and l.revoked_at is null and l.deleted_at is null
 and c.deleted_at is null and ec.deleted_at is null and ec.status in ('confirmed','committed')
 and ec.rep_names is not distinct from ${current}::text
 for update of r,ec,l
 ), consumed as (
 delete from representative_requests r using eligible e where r.id=e.id returning e.company_id,e.names,e.rep_names
 ), updated as (
 update event_companies ec set rep_names=s.names,updated_at=now(),updated_by=${user.id}
 from consumed s where ec.id=s.company_id and ${approve}::boolean
 )
 insert into audit_log(user_id,event_id,action,entity_type,entity_id,changes)
 select ${user.id},${event.id},${approve ? "representatives.approve" : "representatives.dismiss"},'eventCompany',company_id::text,
 jsonb_build_object('previous',rep_names,'requested',names) from consumed returning id`);
  for (const path of ["/fulfillment", "/companies", "/sponsor/[token]"])
    revalidatePath(path, "page");
  return result.rows.length === 1;
}
