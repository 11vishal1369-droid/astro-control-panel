import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n";
import SupportList from "@/pages/support/SupportList";

const Support = () => {
  const { t } = useI18n();
  return (
    <div className="space-y-6" data-testid="support-page">
      <div>
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Care</div>
        <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">{t("support.title")}</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-2xl">{t("support.subtitle")}</p>
      </div>
      <Tabs defaultValue="user" className="w-full">
        <TabsList className="bg-secondary/60 border border-border h-auto flex-wrap gap-1 p-1 rounded-lg justify-start w-full sm:w-auto sm:h-10 sm:flex-nowrap">
          <TabsTrigger value="user"   data-testid="tab-support-user"   className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">{t("support.tab_user")}</TabsTrigger>
          <TabsTrigger value="guruji" data-testid="tab-support-guruji" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">{t("support.tab_guruji")}</TabsTrigger>
        </TabsList>
        <TabsContent value="user"   className="mt-6"><SupportList audience="user"  /></TabsContent>
        <TabsContent value="guruji" className="mt-6"><SupportList audience="guruji" /></TabsContent>
      </Tabs>
    </div>
  );
};

export default Support;
