import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import NewRegistrationTab from "@/pages/gurujis/NewRegistrationTab";
import ActivityTab from "@/pages/gurujis/ActivityTab";
import GurujiProfileSheet from "@/pages/gurujis/GurujiProfileSheet";

const Gurujis = () => {
  const [openGurujiId, setOpenGurujiId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="space-y-6" data-testid="gurujis-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Manage</div>
          <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">Gurujis</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-2xl">
            Review new applications, approve documents, and monitor live consultations, earnings & payouts.
          </p>
        </div>
      </div>

      <Tabs defaultValue="registrations" className="w-full">
        <TabsList className="bg-secondary/60 border border-border h-10 p-1 rounded-lg">
          <TabsTrigger
            value="registrations"
            data-testid="tab-registrations"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-4 h-8"
          >
            New Registration
          </TabsTrigger>
          <TabsTrigger
            value="activity"
            data-testid="tab-activity"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-4 h-8"
          >
            Activity / Consultations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="registrations" className="mt-6">
          <NewRegistrationTab onChanged={() => setRefreshKey((k) => k + 1)} />
        </TabsContent>

        <TabsContent value="activity" className="mt-6">
          <ActivityTab
            key={refreshKey}
            onOpenProfile={(id) => setOpenGurujiId(id)}
          />
        </TabsContent>
      </Tabs>

      <GurujiProfileSheet
        gurujiId={openGurujiId}
        onClose={() => setOpenGurujiId(null)}
      />
    </div>
  );
};

export default Gurujis;
