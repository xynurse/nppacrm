import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { followUpRules } from "@/lib/db/schema";
import { isUndefinedTableError } from "@/lib/db/errors";

export const intervals = [7, 14, 30] as const;

// Both paths use the same eligibility rules. An explicit next action takes
// precedence until superseded by a newer contact. All days are event-local.
function eligible(eventId: string, delayDays: number) {
  return sql`
 with triggers as (
   select ec.id, ec.event_id, c.name, ec.priority, u.id as owner_id, u.name as owner,
     (now() at time zone e.timezone)::date as today, e.end_date, e.timezone,
     case when ec.next_action_at is not null and
       (ec.last_contacted_at is null or ec.next_action_at > ec.last_contacted_at)
       then 'action' else 'contact' end as kind,
     greatest(ec.next_action_at,ec.last_contacted_at) as anchor
   from event_companies ec
   join events e on e.id=ec.event_id
   join companies c on c.id=ec.company_id
   left join users u on u.id=ec.owner_id and u.is_active
   where e.id=${eventId} and e.status='active'
     and ec.deleted_at is null and c.deleted_at is null
     and ec.status in ('prospect','contacted','engaged','proposal_sent','negotiating','committed')
     and not (c.tags_cache && array['BOUNCED','DEFERRED']::text[])
     and not exists (select 1 from tasks t where t.event_company_id=ec.id
       and t.completed_at is null and t.deleted_at is null)
 ), due as (
   select *, (anchor at time zone timezone)::date +
     case when kind='action' then 0 else ${delayDays}::integer end as due_date
   from triggers
 )
 select * from due d where due_date <= today and (end_date is null or end_date >= today)
   and not exists (select 1 from follow_up_claims f where f.event_company_id=d.id
     and f.trigger_kind=d.kind and f.trigger_at=d.anchor)
 `;
}

export async function followUpPreview(eventId: string, requested?: number) {
  try {
    const [rule] = await db
      .select()
      .from(followUpRules)
      .where(eq(followUpRules.eventId, eventId));
    const delayDays = requested ?? rule?.delayDays ?? 14;
    const rows = await db
      .select({
        id: sql<string>`p.id`,
        name: sql<string>`p.name`,
        owner: sql<string | null>`p.owner`,
        due: sql<string>`p.due_date::text`,
        kind: sql<string>`p.kind`,
      })
      .from(sql`(${eligible(eventId, delayDays)}) p`)
      .orderBy(sql`p.due_date,p.name`);
    return {
      rows,
      delayDays,
      enabled: rule?.enabled ?? false,
      savedDays: rule?.delayDays ?? 14,
    };
  } catch (e) {
    if (isUndefinedTableError(e)) return null;
    throw e;
  }
}

export async function createFollowUps(
  eventId: string,
  delayDays: number,
  userId: string | null,
) {
  // Claim, insert and audit in one statement so retries and concurrent runs
  // cannot duplicate a task or leave behind a claim after a failed insert.
  const scheduled = userId === null;
  const result = await db.execute(sql`
 with candidates as (${eligible(eventId, delayDays)}),
 claimed as (
   insert into follow_up_claims(event_company_id,trigger_kind,trigger_at)
   select id,kind,anchor from candidates where ${!scheduled}::boolean or exists (
     select 1 from follow_up_rules where event_id=${eventId} and enabled and delay_days=${delayDays}
   ) order by id on conflict do nothing returning event_company_id
 ), created as (
   insert into tasks(event_id,event_company_id,title,due_date,priority,assigned_to,created_by)
   select c.event_id,c.id,
     case when c.kind='action' then 'Next action for ' else 'Follow up with ' end || c.name,
     c.today,c.priority,c.owner_id,${userId}::uuid
   from candidates c join claimed on claimed.event_company_id=c.id
   returning id,event_id,event_company_id
 )
 insert into audit_log(user_id,event_id,action,entity_type,entity_id,changes)
 select ${userId}::uuid,event_id,'task.create','task',id::text,
   jsonb_build_object('source','follow_up','eventCompanyId',event_company_id,'scheduled',${scheduled}::boolean)
 from created returning id
 `);
  return result.rows.length;
}
