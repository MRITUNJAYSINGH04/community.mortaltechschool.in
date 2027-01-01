/* Admin, Communities: groups, channels, their chat and invite links. */
import { Communities } from "@/components/admin/communities";
import { Invites } from "@/components/admin/link-page";
import { PageHead } from "@/components/admin/table";
import { listGroups } from "@/lib/groups";
import { getInvites } from "@/lib/link-page";
import { adminPage } from "@/lib/page-guard";
import { SITE } from "@/lib/site-url";
import { listAllProducts } from "@/lib/store";
import { listChats, telegramBot } from "@/lib/telegram";

export default async function Page() {
  await adminPage("people");
  const [groups, chats, bot, products, invites] = await Promise.all([listGroups(false), listChats(), telegramBot(), listAllProducts(), getInvites()]);
  return (
    <>
      <PageHead title="Communities" note="Your WhatsApp and Telegram groups, and your own chat rooms on the site." />
      <Invites initial={invites} />
      <h2 className="mb-4 text-lg">Chat rooms on your site</h2>
      <Communities groups={groups} chats={chats} bot={bot} site={SITE} products={products.map(({ id, title }) => ({ id, title }))} />
    </>
  );
}
