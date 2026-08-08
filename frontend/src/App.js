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
import { Toaster } from "@/components/ui/sonner";
import { SECTIONS } from "@/lib/sections";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/gurujis" element={<Gurujis />} />
            <Route path="/users" element={<Users />} />
            <Route path="/schedule" element={<Schedule />} />
            <Route path="/payments" element={<Payments />} />
            <Route path="/content" element={<Content />} />
            {SECTIONS.filter((s) => !["dashboard","gurujis","users","schedule","payments","content"].includes(s.slug)).map((s) => (
              <Route
                key={s.slug}
                path={`/${s.slug}`}
                element={<Placeholder section={s} />}
              />
            ))}
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster richColors position="top-right" />
    </div>
  );
}

export default App;
