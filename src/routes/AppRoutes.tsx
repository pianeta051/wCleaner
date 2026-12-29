import { FC } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { ForgotMyPassword } from "../pages/authentication/ForgotMyPassword/ForgotMyPassword";
import { Login } from "../pages/authentication/Login/Login";
import { ResetPassword } from "../pages/authentication/ResetPassword/ResetPassword";
import { NotFound } from "../pages/NotFound/NotFound";
import { AdminLayout } from "../components/AdminLayout/AdminLayout";
import { Customers } from "../pages/admin/customers/Customers/Customers";
import { SetPassword } from "../pages/authentication/SetPassword/SetPassword";
import { UsersPage } from "../pages/admin/users/Users/Users";
import { ProfilePage } from "../pages/admin/users/Profile/Profile";
import { CreateUserPage } from "../pages/admin/users/CreateUser/CreateUser";
import { CustomerDetails } from "../pages/admin/customers/CustomerDetails/CustomerDetails";
import { UnAuthenticatedRoute } from "./UnAuthenticateRoute";
import { AuthenticatedRoute } from "./AuthenticatedRoute";
import { AdminRoute } from "./AdminRoute";
import { JobsPage } from "../pages/admin/Jobs/Jobs";
import { JobDetailsPage } from "../pages/admin/JobDetails/JobDetails";
import { AdminLayoutFullWidth } from "../components/AdminLayout/AdminLayoutFullWidth";
import { useAuth } from "../context/AuthContext";
import { InvoicePreviewPage } from "../pages/admin/invoices/InvoicePreviewPage/InvoicePreviewPage";
import { InvoicesList } from "../pages/admin/invoices/InvoicesList/InvoicesList";
import { InvoiceSettingsPage } from "../pages/admin/invoices/InvoiceSettingsPage/InvoiceSettingsPage";
import { DueCleanings } from "../pages/admin/customers/addresses/DueCleanings";
import { BillingLayout } from "../components/Billing/BillingLayout/BillingLayout";
import { BillingJobs } from "../pages/admin/Billing/BillingJobs";

export const AppRoutes: FC = () => {
  const { isInGroup } = useAuth();
  const isAdmin = isInGroup("Admin");

  return (
    <Routes>
      <Route
        element={
          <UnAuthenticatedRoute>
            <Outlet />
          </UnAuthenticatedRoute>
        }
      >
        <Route index element={<Navigate to="/log-in" />} />
        <Route path="log-in" element={<Login />} />
        <Route path="forgot-password" element={<ForgotMyPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="set-password" element={<SetPassword />} />
      </Route>

      <Route
        path="admin"
        element={
          <AuthenticatedRoute>
            <AdminLayoutFullWidth />
          </AuthenticatedRoute>
        }
      >
        <Route
          index
          element={
            <Navigate to={isAdmin ? "/admin/customers" : "/admin/jobs"} />
          }
        />

        {isAdmin ? (
          <Route path="customers">
            <Route index element={<Customers />} />
            <Route path=":slug" element={<CustomerDetails />} />
            <Route path=":customerSlug">
              <Route path="jobs">
                <Route path=":jobId">
                  <Route index element={<JobDetailsPage />} />
                  <Route path="invoice" element={<InvoicePreviewPage />} />
                </Route>
              </Route>
            </Route>
          </Route>
        ) : (
          <Route path="customers">
            <Route path=":customerSlug">
              <Route path="jobs">
                <Route path=":jobId">
                  <Route index element={<JobDetailsPage />} />
                </Route>
              </Route>
            </Route>
          </Route>
        )}

        <Route path="profile">
          <Route index element={<ProfilePage />} />
        </Route>

        <Route
          path="users"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<UsersPage />} />
          <Route path="create" element={<CreateUserPage />} />
        </Route>

        <Route path="jobs">
          <Route index element={<JobsPage />} />
          <Route path="new" element={<JobsPage />} />
        </Route>

        <Route
          path="due-cleanings"
          element={
            <AdminRoute>
              <Outlet />
            </AdminRoute>
          }
        >
          <Route index element={<DueCleanings />} />
        </Route>

        <Route
          path="billing"
          element={
            <AdminRoute>
              <BillingLayout />
            </AdminRoute>
          }
        >
          <Route index element={<></>} />
          <Route path="all" element={<BillingJobs filter="all" />} />
          <Route path="paid" element={<BillingJobs filter="paid" />} />
          <Route path="unpaid" element={<BillingJobs filter="unpaid" />} />
        </Route>

        <Route
          path="invoices"
          element={
            <AdminRoute>
              <Outlet />
            </AdminRoute>
          }
        >
          <Route index element={<InvoicesList />} />
        </Route>

        <Route
          path="settings"
          element={
            <AdminRoute>
              <Outlet />
            </AdminRoute>
          }
        >
          <Route path="invoice" element={<InvoiceSettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};
