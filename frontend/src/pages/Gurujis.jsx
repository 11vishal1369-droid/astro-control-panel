import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import NewRegistrationTab from "@/pages/gurujis/NewRegistrationTab";
import ActivityTab from "@/pages/gurujis/ActivityTab";
import BlacklistedTab from "@/pages/gurujis/BlacklistedTab";
import AllGurujisTab from "@/pages/gurujis/AllGurujisTab";
import GurujiProfileSheet from "@/pages/gurujis/GurujiProfileSheet";

const Gurujis = () => {
  const [openGurujiId, setOpenGurujiId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  return (
    <div className="space-y-6" data-testid="gurujis-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Manage</div>
          <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">Gurujis</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-2xl">
            Review new applications, approve documents, monitor live consultations & payouts, and bar bad actors from the Guruji app.
          </p>
        </div>
      </div>

      <Tabs defaultValue="registrations" className="w-full">
        <TabsList className="bg-secondary/60 border border-border h-auto flex-wrap gap-1 p-1 rounded-lg justify-start w-full sm:w-auto sm:h-10 sm:flex-nowrap">
          <TabsTrigger
            value="registrations"
            data-testid="tab-registrations"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8"
          >
            New Registration
          </TabsTrigger>
          <TabsTrigger
            value="activity"
            data-testid="tab-activity"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8"
          >
            Activity / Consultations
          </TabsTrigger>
          <TabsTrigger
            value="all"
            data-testid="tab-all-gurujis"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8"
          >
            All Gurujis
          </TabsTrigger>
          <TabsTrigger
            value="blacklisted"
            data-testid="tab-blacklisted"
            className="data-[state=active]:bg-rose-500 data-[state=active]:text-white text-sm px-3 sm:px-4 h-8"
          >
            See Blacklisted
          </TabsTrigger>
        </TabsList>

        <TabsContent value="registrations" className="mt-6">
          <NewRegistrationTab onChanged={bumpRefresh} />
        </TabsContent>

        <TabsContent value="activity" className="mt-6">
          <ActivityTab key={`act-${refreshKey}`} onOpenProfile={(id) => setOpenGurujiId(id)} />
        </TabsContent>

        <TabsContent value="all" className="mt-6">
          <AllGurujisTab onOpenProfile={(id) => setOpenGurujiId(id)} />
        </TabsContent>

        <TabsContent value="blacklisted" className="mt-6">
          <BlacklistedTab
            refreshSignal={refreshKey}
            onOpenProfile={(id) => setOpenGurujiId(id)}
          />
        </TabsContent>
      </Tabs>

      <GurujiProfileSheet
        gurujiId={openGurujiId}
        onClose={() => setOpenGurujiId(null)}
        onStatusChange={bumpRefresh}
      />
    </div>
  );
};

export default Gurujis;
