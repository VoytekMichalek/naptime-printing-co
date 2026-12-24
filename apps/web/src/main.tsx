import { Reports } from "./pages/reports/Reports";
import { Transactions } from "./pages/finances/Transactions";
import { Products } from "./pages/products/Products";
import { ProductDetail } from "./pages/products/ProductDetail";
import React from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from "react-router-dom";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "sonner";
import type { Person } from "@naptime/shared";
import { api, ApiError, queryClient } from "./lib/api";
import { Shell } from "./components/Shell";
import { Loading, ErrorState } from "./components/ui/primitives";
import { Access } from "./pages/access/Access";
import { Account } from "./pages/access/Account";
import { Users } from "./pages/access/Users";
import { CustomerDetail } from "./pages/CustomerDetail";
import { Customers } from "./pages/Customers";

import { NewOrder } from "./pages/orders/OrderForm";
import { Orders } from "./pages/orders/Orders";
import { OrderDetail } from "./pages/orders/OrderDetail";
import { System, Guides } from "./pages/System";
import "./styles.css";
import "./studio-layout.css";
function LegacyFinances() {
  const { search, hash } = useLocation();
  return <Navigate replace to={{ pathname: "/transactions", search, hash }} />;
}
function App() {
  const q = useQuery({
    queryKey: ["me"],
    queryFn: () => api<Person>("/access/me"),
  });
  if (q.isPending) return <Loading />;
  if (q.error) {
    if (q.error instanceof ApiError && q.error.status === 401)
      return <Access />;
    return (
      <div className="p-8">
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      </div>
    );
  }
  return (
    <BrowserRouter basename="/admin">
      <Routes>
        <Route element={<Shell user={q.data} />}>
          <Route index element={<Navigate to="/orders" replace />} />
          <Route path="customers/:id" element={<CustomerDetail />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="finances" element={<LegacyFinances />} />
          <Route path="reports" element={<Reports />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:id" element={<ProductDetail />} />
          <Route path="customers" element={<Customers />} />
          <Route
            path="enquiries"
            element={<Navigate to="/orders?stage=Enquiry" replace />}
          />
          <Route path="orders" element={<Orders />} />
          <Route
            path="completed"
            element={<Orders key="completed" completed />}
          />
          <Route path="orders/new" element={<NewOrder />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="account" element={<Account />} />
          <Route path="users" element={<Users />} />
          <Route path="system" element={<System />} />
          <Route path="guides" element={<Guides />} />
          <Route
            path="*"
            element={
              <div>
                That studio page doesn’t exist.{" "}
                <Link to="/">Return to orders</Link>
              </div>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <Toaster richColors position="bottom-right" />
    </QueryClientProvider>
  </React.StrictMode>,
);
