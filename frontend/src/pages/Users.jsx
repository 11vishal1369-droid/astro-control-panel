import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import AllUsersTab from "@/pages/users/AllUsersTab";
import KundlisTab from "@/pages/users/KundlisTab";
import UserActivityTab from "@/pages/users/UserActivityTab";
import UserProfileSheet from "@/pages/users/UserProfileSheet";

const Users = () => {
  const [openUserId, setOpenUserId] = useState(null);
  return (
    <div className="space-y-6" data-testid="users-page">
      <div>
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Manage</div>
        <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">Users</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-2xl">Everyone who signed up on the User app — their kundlis, consultations, orders and wallet.</p>
      </div>

      <Tabs defaultValue="all" className="w-full">
        <TabsList className="bg-secondary/60 border border-border h-auto flex-wrap gap-1 p-1 rounded-lg justify-start w-full sm:w-auto sm:h-10 sm:flex-nowrap">
          <TabsTrigger value="all"       data-testid="tab-users-all"      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">All Users</TabsTrigger>
          <TabsTrigger value="kundlis"   data-testid="tab-users-kundlis"  className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">Kundli's</TabsTrigger>
          <TabsTrigger value="activity"  data-testid="tab-users-activity" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">Activity &amp; Consultation</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-6"><AllUsersTab onOpenProfile={setOpenUserId} /></TabsContent>
        <TabsContent value="kundlis" className="mt-6"><KundlisTab onOpenProfile={setOpenUserId} /></TabsContent>
        <TabsContent value="activity" className="mt-6"><UserActivityTab onOpenProfile={setOpenUserId} /></TabsContent>
      </Tabs>

      <UserProfileSheet userId={openUserId} onClose={() => setOpenUserId(null)} />
    </div>
  );
};

export default Users;
