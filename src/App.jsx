import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Alert, Box, CircularProgress, Snackbar } from "@mui/material";
import InventoryDialog from "./components/InventoryDialog.jsx";
import InventoryLayout from "./components/InventoryLayout.jsx";
import LoginScreen from "./components/LoginScreen.jsx";
import { apiRequest } from "./lib/api.js";
import { createNewProduct } from "./features/inventoryConfig.js";

const OverviewPage = lazy(() => import("./features/overview/OverviewPage.jsx"));
const ProductsPage = lazy(() => import("./features/products/ProductsPage.jsx"));
const AssignmentsPage = lazy(
  () => import("./features/assignments/AssignmentsPage.jsx"),
);
const ActivityLogPage = lazy(
  () => import("./features/logs/ActivityLogPage.jsx"),
);
const CategoriesPage = lazy(
  () => import("./features/categories/CategoriesPage.jsx"),
);
const UnitsPage = lazy(() => import("./features/units/UnitsPage.jsx"));
const ReportsPage = lazy(() => import("./features/reports/ReportsPage.jsx"));
const UsersPage = lazy(() => import("./features/users/UsersPage.jsx"));

function App() {
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const [user, setUser] = useState(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [apiError, setApiError] = useState("");
  const [section, setSection] = useState("overview");
  const [records, setRecords] = useState({
    products: [],
    assignments: [],
    logs: [],
    categories: [],
    units: [],
    users: [],
  });
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [toastSeverity, setToastSeverity] = useState("success");

  const loadSession = useCallback(async () => {
    try {
      const session = await apiRequest("auth/me");
      setUser(session.user);
      setCsrfToken(session.csrfToken || "");
      setApiError("");
    } catch (error) {
      setApiError(error.message);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const loadRecords = useCallback(async () => {
    if (!user) return;
    const resources =
      user.role === "admin"
        ? ["products", "assignments", "logs", "categories", "units", "users"]
        : ["products", "assignments", "logs", "categories", "units"];
    try {
      const results = await Promise.all(
        resources.map((resource) => apiRequest(resource)),
      );
      setRecords((current) => ({
        ...current,
        ...Object.fromEntries(
          resources.map((resource, index) => [resource, results[index].data]),
        ),
      }));
      setApiError("");
    } catch (error) {
      setApiError(error.message);
    }
  }, [user]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleLogin = async (credential) => {
    if (!credential) {
      setAuthError("Google sign-in did not complete. Please try again.");
      return;
    }
    setAuthBusy(true);
    setAuthError("");
    try {
      const session = await apiRequest("auth/google", {
        method: "POST",
        body: { credential },
      });
      setUser(session.user);
      setCsrfToken(session.csrfToken);
      setApiError("");
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest("auth/logout", { method: "POST", csrfToken });
    } catch (error) {
      setApiError(error.message);
    } finally {
      setUser(null);
      setCsrfToken("");
      setRecords({
        products: [],
        assignments: [],
        logs: [],
        categories: [],
        units: [],
        users: [],
      });
      setSection("overview");
      setQuery("");
    }
  };

  const openSection = (nextSection) => {
    setSection(nextSection);
    setQuery("");
  };

  const saveRecord = async (values) => {
    setSaving(true);
    try {
      const method = values.id ? "PUT" : "POST";
      const saved = await apiRequest(section, {
        method,
        body: values,
        csrfToken,
      });
      await loadRecords();
      if (section === "products" && saved.stock_status === "out_of_stock") {
        setToastSeverity("error");
        setToast(
          `${values.product_name}: out of stock (quantity is 0).`,
        );
        return;
      }
      if (section === "products" && saved.stock_status === "low_stock") {
        setToastSeverity("warning");
        setToast(
          `Low stock: ${values.product_name} has fewer than 5 remaining.`,
        );
        return;
      }
      const labels = {
        products: "Product",
        categories: "Category",
        units: "Unit of measure",
        users: "User",
      };
      setToastSeverity("success");
      setToast(`${labels[section]} saved`);
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = async (record) => {
    const recordName = record.product_name || record.name || record.email;
    if (!window.confirm(`Delete "${recordName}"?`)) return;
    try {
      await apiRequest(`${section}/${record.id}`, {
        method: "DELETE",
        csrfToken,
      });
      await loadRecords();
      setToastSeverity("success");
      setToast("Record deleted");
    } catch (error) {
      setApiError(error.message);
    }
  };

  const createAssignment = async (values) => {
    await apiRequest("assignments", {
      method: "POST",
      body: values,
      csrfToken,
    });
    await loadRecords();
    setToastSeverity("success");
    setToast(`${values.quantity} assigned to ${values.location}`);
  };

  const returnAssignment = async (id, values) => {
    await apiRequest(`assignments/${id}/return`, {
      method: "POST",
      body: values,
      csrfToken,
    });
    await loadRecords();
    setToastSeverity("success");
    setToast(`${values.quantity} returned to available stock`);
  };

  const visibleRecords = useMemo(() => {
    const rows = records[section] || [];
    const needle = query.trim().toLowerCase();
    return needle
      ? rows.filter((row) =>
          Object.values(row).some((value) =>
            String(value ?? "")
              .toLowerCase()
              .includes(needle),
          ),
        )
      : rows;
  }, [query, records, section]);

  if (authLoading) {
    return (
      <Box className="loading-screen">
        <CircularProgress />
      </Box>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        busy={authBusy}
        error={
          authError ||
          (!apiError
            ? ""
            : `Could not connect to the inventory API: ${apiError}`)
        }
        googleClientId={googleClientId}
      />
    );
  }

  const canEditProducts = user.role !== "viewer";
  const handleAdd = () => {
    setDialog(section === "products" ? createNewProduct() : {});
  };

  return (
    <>
      <InventoryLayout
        user={user}
        section={section}
        onNavigate={openSection}
        onLogout={handleLogout}
        error={apiError}
        onDismissError={() => setApiError("")}
      >
        <Suspense
          fallback={
            <Box display="grid" justifyContent="center" py={8}>
              <CircularProgress size={28} />
            </Box>
          }
        >
          {section === "overview" ? (
            <OverviewPage
              user={user}
              products={records.products}
              onNavigate={openSection}
            />
          ) : section === "products" ? (
            <ProductsPage
              rows={visibleRecords}
              query={query}
              onQueryChange={setQuery}
              canEdit={canEditProducts}
              onAdd={handleAdd}
              onEdit={setDialog}
              onDelete={deleteRecord}
            />
          ) : section === "assignments" ? (
            <AssignmentsPage
              rows={records.assignments}
              products={records.products}
              canEdit={canEditProducts}
              onCreate={createAssignment}
              onReturn={returnAssignment}
            />
          ) : section === "logs" ? (
            <ActivityLogPage rows={records.logs} />
          ) : section === "categories" ? (
            <CategoriesPage
              rows={visibleRecords}
              query={query}
              onQueryChange={setQuery}
              onAdd={handleAdd}
              onEdit={setDialog}
              onDelete={deleteRecord}
            />
          ) : section === "units" ? (
            <UnitsPage
              rows={visibleRecords}
              query={query}
              onQueryChange={setQuery}
              onAdd={handleAdd}
              onEdit={setDialog}
              onDelete={deleteRecord}
            />
          ) : section === "reports" ? (
            <ReportsPage products={records.products} />
          ) : (
            <UsersPage
              rows={visibleRecords}
              query={query}
              onQueryChange={setQuery}
              onAdd={handleAdd}
              onEdit={setDialog}
              onDelete={deleteRecord}
            />
          )}
        </Suspense>
      </InventoryLayout>
      {dialog && (
        <InventoryDialog
          key={`${section}-${dialog.id ?? "new"}`}
          open={Boolean(dialog)}
          section={section}
          initialValue={dialog}
          categories={records.categories}
          units={records.units}
          onClose={() => setDialog(null)}
          onSave={saveRecord}
          busy={saving}
        />
      )}
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3000}
        onClose={() => setToast("")}
      >
        <Alert
          severity={toastSeverity}
          variant="filled"
          onClose={() => setToast("")}
        >
          {toast}
        </Alert>
      </Snackbar>
    </>
  );
}

export default App;
