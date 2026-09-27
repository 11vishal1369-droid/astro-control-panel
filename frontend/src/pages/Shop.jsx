import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n";
import ProductsTab from "@/pages/shop/ProductsTab";
import OrdersTab from "@/pages/shop/OrdersTab";
import CouponsTab from "@/pages/shop/CouponsTab";
import ReferralOrdersTab from "@/pages/shop/ReferralOrdersTab";

const Shop = () => {
  const { t } = useI18n();
  return (
    <div className="space-y-6" data-testid="shop-page">
      <div>
        <div className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Commerce</div>
        <h1 className="text-3xl sm:text-4xl tracking-tight font-semibold mt-1">{t("shop.title")}</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-2xl">{t("shop.subtitle")}</p>
      </div>
      <Tabs defaultValue="products" className="w-full">
        <TabsList className="bg-secondary/60 border border-border h-auto flex-wrap gap-1 p-1 rounded-lg justify-start w-full sm:w-auto sm:h-10 sm:flex-nowrap">
          <TabsTrigger value="products"    data-testid="tab-shop-products"    className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">{t("shop.tab_products")}</TabsTrigger>
          <TabsTrigger value="orders"      data-testid="tab-shop-orders"      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">{t("shop.tab_orders")}</TabsTrigger>
          <TabsTrigger value="coupons"     data-testid="tab-shop-coupons"     className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">{t("shop.tab_coupons")}</TabsTrigger>
          <TabsTrigger value="ref-orders"  data-testid="tab-shop-ref-orders"  className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-sm px-3 sm:px-4 h-8">Ordered Through Coupon Code</TabsTrigger>
        </TabsList>
        <TabsContent value="products"   className="mt-6"><ProductsTab /></TabsContent>
        <TabsContent value="orders"     className="mt-6"><OrdersTab /></TabsContent>
        <TabsContent value="coupons"    className="mt-6"><CouponsTab /></TabsContent>
        <TabsContent value="ref-orders" className="mt-6"><ReferralOrdersTab /></TabsContent>
      </Tabs>
    </div>
  );
};

export default Shop;
