import { Communities } from "@/components/admin/communities";
import { PageHead } from "@/components/admin/table";
import { listGroups } from "@/lib/groups";
import { adminPage } from "@/lib/page-guard";
import { SITE } from "@/lib/site-url";
import { listAllProducts } from "@/lib/store";
import { listChats, telegramBot } from "@/lib/telegram";

export default async function Page() {
  await adminPage("people");
  const [groups, chats, bot, products] = await Promise.all([listGroups(false), listChats(), telegramBot(), listAllProducts()]);
  return (
    <>
      <PageHead title="Communities" note="Your own chat rooms on the site, like Discord, with your WhatsApp, Telegram and Discord groups next to them." />
      <Communities groups={groups} chats={chats} bot={bot} site={SITE} products={products.map(({ id, title }) => ({ id, title }))} />
    </>
  );
}
