import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AdminLayout from "@/layouts/AdminLayout";
import Dashboard from "@/pages/Dashboard";
import Placeholder from "@/pages/Placeholder";
import Gurujis from "@/pages/Gurujis";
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
            {SECTIONS.filter((s) => s.slug !== "dashboard" && s.slug !== "gurujis").map((s) => (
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
