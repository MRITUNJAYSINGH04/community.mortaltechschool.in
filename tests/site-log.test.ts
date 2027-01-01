/* The log of everything that happens. */
import test from "node:test"; import assert from "node:assert/strict";
process.env.LOCAL_DATA="memory://"; process.env.JWT_SECRET="x".repeat(40); delete process.env.DATABASE_URL;
const { query } = await import("../lib/db.ts"); const store = await import("../lib/store.ts"); const { TABS, queueEverything } = await import("../lib/sheet.ts");
test("what runs by itself is noted, and the day adds up", async () => {
  const p = (await store.listProducts())[0]!;
  await store.saveOrder({ id: "o1", productId: p.id, title: "C", email: "a@x.com", amount: 44900, currency: "INR", country: "IN" } as never); await store.fulfil("o1", "p1"); await query("update orders set status='refunded' where id='o1'");
  await store.saveOrder({ id: "o2", productId: p.id, title: "C", email: "b@x.com", amount: 44900, currency: "INR", country: "IN" } as never); await query("update orders set created_at = now() - interval '1 hour' where id='o2'");
  await store.saveOrder({ id: "o3", productId: p.id, title: "C", email: "a@x.com", amount: 44900, currency: "INR", country: "IN" } as never);
  const [a] = await query<{id:string}>("insert into social_accounts (platform, external_id, name, token) values ('instagram','1','n','t') returning id");
  await query("insert into dm_jobs (comment_id, account_id, person, body) values ('c1',$1,'ravi','link please'),('c2',$1,'sam','hi')",[a!.id]); await query("update dm_jobs set status='sent' where comment_id='c1'"); await query("update dm_jobs set status='failed', problem='closed' where comment_id='c2'");
  await query("insert into yt_jobs (comment_id, account_id, video_id, person, reply) values ('y1',$1,'v','mia','thanks')",[a!.id]); await query("update yt_jobs set status='sent'");
  const [post] = await query<{id:string}>("insert into social_posts (caption) values ('My new post') returning id"); await query("insert into social_targets (post_id, account_id) values ($1,$2)",[post!.id,a!.id]); await query("update social_targets set status='posted', link='https://x'");
  await query("insert into reviews (email,name,product_id,stars,body) values ('a@x.com','A',$1,5,'good')",[p.id]); await query("insert into leads (email, interest) values ('a@x.com','cheatsheet')"); await query("insert into community_members (email,name,profession) values ('a@x.com','A','student')"); await query("insert into passwords (email,hash) values ('a@x.com','h')"); await query("update passwords set hash='i'");
  const log = await query<{type:string;email:string;target_title:string;ok:boolean;meta:object}>("select type,email,target_title,ok,meta from events order by at");
  assert.deepEqual(new Set(log.map(l=>l.type)), new Set(["REFUND","DM_SENT","DM_FAILED","YT_REPLY","POST_LIVE","REVIEW","LEAD","COMMUNITY_JOIN","PASSWORD_CHANGED"]));
  await queueEverything(); const t = TABS.find(t=>t.name==="Daily_Summary")!; const [d]=await query<{c:unknown[]}>(`select jsonb_build_array(${Object.values(t.columns).join(",")}) c from ${t.from}`,[JSON.stringify([new Date(Date.now()+19800000).toISOString().slice(0,10)])]); const day = Object.fromEntries(Object.keys(t.columns).map((k, i) => [k, d!.c[i]]));
  assert.deepEqual([day.Pressed_Pay, day.Not_Finished, day.Refunds, day.Auto_DMs_Sent, day.YouTube_Replies, day.Posts_Published, day.Community_Joins], [2, 1, 1, 1, 1, 1, 1]);
});
