import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import KundliPaymentsTab from "@/pages/payments/KundliPaymentsTab";
import ConsultationPaymentsTab from "@/pages/payments/ConsultationPaymentsTab";
import ReferralWithdrawalsTab from "@/pages/payments/ReferralWithdrawalsTab";

const Payments = () => (
  <div className="space-y-6" data-testid="payments-page">
    <div>
      <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Finance</div>
      <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">Payments &amp; Payouts</h1>
      <p className="text-sm text-muted-foreground mt-2 max-w-2xl">Every rupee that moved through the platform — user payments, consultation splits, and Guruji referral withdrawals.</p>
    </div>

    <Tabs defaultValue="kundli" className="w-full">
      <TabsList className="bg-secondary/60 border border-border h-auto flex-wrap gap-1 p-1 rounded-lg justify-start w-full sm:w-auto sm:h-10 sm:flex-nowrap">
        <TabsTrigger value="kundli"       data-testid="tab-pay-kundli"   className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">Kundli / Muhurt Payments</TabsTrigger>
        <TabsTrigger value="consultation" data-testid="tab-pay-consult"  className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">Consultation Payments</TabsTrigger>
        <TabsTrigger value="withdrawals"  data-testid="tab-pay-payouts"  className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">Referral Withdrawal Request</TabsTrigger>
      </TabsList>
      <TabsContent value="kundli" className="mt-6"><KundliPaymentsTab /></TabsContent>
      <TabsContent value="consultation" className="mt-6"><ConsultationPaymentsTab /></TabsContent>
      <TabsContent value="withdrawals" className="mt-6"><ReferralWithdrawalsTab /></TabsContent>
    </Tabs>
  </div>
);

export default Payments;
