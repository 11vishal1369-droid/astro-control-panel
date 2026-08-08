import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import BannersTab from "@/pages/content/BannersTab";
import NotificationsTab from "@/pages/content/NotificationsTab";
import LanguagesTab from "@/pages/content/LanguagesTab";

const Content = () => (
  <div className="space-y-6" data-testid="content-page">
    <div>
      <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Content</div>
      <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">Content &amp; Language</h1>
      <p className="text-sm text-muted-foreground mt-2 max-w-2xl">Push banners, in-app notifications, and translations to the User &amp; Guruji apps — no rebuild required.</p>
    </div>
    <Tabs defaultValue="banners" className="w-full">
      <TabsList className="bg-secondary/60 border border-border h-auto flex-wrap gap-1 p-1 rounded-lg justify-start w-full sm:w-auto sm:h-10 sm:flex-nowrap">
        <TabsTrigger value="banners"       data-testid="tab-content-banners"  className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">Banners</TabsTrigger>
        <TabsTrigger value="notifications" data-testid="tab-content-notif"    className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">Notifications</TabsTrigger>
        <TabsTrigger value="languages"     data-testid="tab-content-lang"     className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">Languages</TabsTrigger>
      </TabsList>
      <TabsContent value="banners" className="mt-6"><BannersTab /></TabsContent>
      <TabsContent value="notifications" className="mt-6"><NotificationsTab /></TabsContent>
      <TabsContent value="languages" className="mt-6"><LanguagesTab /></TabsContent>
    </Tabs>
  </div>
);

export default Content;
