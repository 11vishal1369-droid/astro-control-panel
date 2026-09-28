import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AdminLayout from "@/layouts/AdminLayout";
import Dashboard from "@/pages/Dashboard";
import Placeholder from "@/pages/Placeholder";
import Gurujis from "@/pages/Gurujis";
import Users from "@/pages/Users";
import Schedule from "@/pages/Schedule";
import Payments from "@/pages/Payments";
import Content from "@/pages/Content";
import Support from "@/pages/Support";
import Settings from "@/pages/Settings";
import Shop from "@/pages/Shop";
import PujaInquiries from "@/pages/PujaInquiries";
import UpdatePricing from "@/pages/UpdatePricing";
import Login from "@/pages/Login";
import ProtectedRoute from "@/components/ProtectedRoute";
import { Toaster } from "@/components/ui/sonner";
import { LanguageProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import { SECTIONS } from "@/lib/sections";

const BUILT = ["dashboard","gurujis","users","schedule","payments","content","support","settings","shop","puja-inquiries","pricing"];

function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <div className="App">
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/gurujis" element={<Gurujis />} />
                <Route path="/users" element={<Users />} />
                <Route path="/schedule" element={<Schedule />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/puja-inquiries" element={<PujaInquiries />} />
                <Route path="/payments" element={<Payments />} />
                <Route path="/pricing" element={<UpdatePricing />} />
                <Route path="/content" element={<Content />} />
                <Route path="/support" element={<Support />} />
                <Route path="/settings" element={<Settings />} />
                {SECTIONS.filter((s) => !BUILT.includes(s.slug)).map((s) => (
                  <Route key={s.slug} path={`/${s.slug}`} element={<Placeholder section={s} />} />
                ))}
              </Route>
            </Routes>
          </BrowserRouter>
          <Toaster richColors position="top-right" />
        </div>
      </LanguageProvider>
    </AuthProvider>
  );
}

export default App;
