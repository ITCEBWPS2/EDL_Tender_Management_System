import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SelectedTenderProvider } from './context/SelectedTenderContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { WelcomePage } from './pages/WelcomePage';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { UpdatePasswordPage } from './pages/UpdatePasswordPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';

// Role-specific Dashboards
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { PlCodeCataloguePage } from './pages/admin/PlCodeCataloguePage';
import { ProcurementDashboard } from './pages/procurement/ProcurementDashboard';
import { CecomDashboard } from './pages/cecom/CecomDashboard';
import { ClerkDashboard } from './pages/clerk/ClerkDashboard';
import { Clerk1TenderFormPage } from './pages/clerk/Clerk1TenderFormPage';
import { BecLetterPage } from './pages/clerk/BecLetterPage';
import { OpeningSheetPage } from './pages/clerk/OpeningSheetPage';
import { BecAppointmentLetterListPage } from './pages/clerk/BecAppointmentLetterListPage';
import { OpeningSheetSidebarPage } from './pages/clerk/OpeningSheetSidebarPage';
import { Clerk2TenderManagePage } from './pages/clerk/Clerk2TenderManagePage';
import { Clerk3TenderManagePage } from './pages/clerk/Clerk3TenderManagePage';
import { UserDashboard } from './pages/user/UserDashboard';

import { RecordsPage } from './pages/RecordsPage';
import { AddEditRecordPage } from './pages/AddEditRecordPage';
import { ViewRecordPage } from './pages/ViewRecordPage';
import { AdminCombinedRecordPage } from './pages/admin/AdminCombinedRecordPage';
import { CategoryListPage } from './pages/CategoryListPage';
import { AddEditCategoryPage } from './pages/AddEditCategoryPage';
import { DepartmentListPage } from './pages/DepartmentListPage';
import { AddEditDepartmentPage } from './pages/AddEditDepartmentPage';
import { ExportPage } from './pages/ExportPage';
import { TecStaffPage } from './pages/TecStaffPage';
import { AddEditStaffPage } from './pages/AddEditStaffPage';
import { BidderListPage } from './pages/BidderListPage';
import { AddEditBidderPage } from './pages/AddEditBidderPage';
import { BidOpeningCommitteePage } from './pages/BidOpeningCommitteePage';
import { AddEditCommitteePage } from './pages/AddEditCommitteePage';
import { UserManagementPage } from './pages/UserManagementPage';
import { AddEditUserPage } from './pages/AddEditUserPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { NotificationLogPage } from './pages/NotificationLogPage';
import { NotificationPage } from './pages/NotificationPage';
import { AccessRightsPage } from './pages/AccessRightsPage';
import { EmailSettingsPage } from './pages/admin/EmailSettingsPage';
import { Clerk2ReportsPage } from './pages/clerk/Clerk2ReportsPage';
import { ErrorBoundary } from './components/shared/ErrorBoundary';

function RootRoute() {
    const { isAuthenticated, user, getRoleHomeRoute } = useAuth();
    if (isAuthenticated && user) {
        return <Navigate to={getRoleHomeRoute(user.role)} replace />;
    }
    return <Navigate to="/login" replace />;
}

function NotFoundRedirect() {
  const { isAuthenticated, user, getRoleHomeRoute } = useAuth();
  if (isAuthenticated && user) {
    return <Navigate to={getRoleHomeRoute(user.role)} replace />;
  }
  return <Navigate to="/" replace />;
}

function ChangePasswordRoute() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <ChangePasswordPage />;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<RootRoute />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/change-password" element={<ChangePasswordRoute />} />
      <Route path="/update-password" element={<UpdatePasswordPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      {/* Admin routes */}
      <Route element={<ProtectedRoute allowedRoles={['admin', 'super_admin']} />}>
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/records" element={<RecordsPage />} />
        <Route path="/admin/records/add" element={<AdminCombinedRecordPage initialMode="create" />} />
        <Route path="/admin/records/edit/:id" element={<AdminCombinedRecordPage initialMode="edit" />} />
        <Route path="/admin/records/:id/opening-sheet" element={<OpeningSheetPage />} />
        <Route path="/admin/records/:id/edit" element={<AdminCombinedRecordPage initialMode="edit" />} />
        <Route path="/admin/records/view/:id" element={<AdminCombinedRecordPage initialMode="view" />} />
        <Route path="/admin/records/:id" element={<AdminCombinedRecordPage initialMode="view" />} />
        <Route path="/admin/categories" element={<CategoryListPage />} />
        <Route path="/admin/categories/add" element={<AddEditCategoryPage />} />
        <Route path="/admin/categories/edit/:id" element={<AddEditCategoryPage />} />
        <Route path="/admin/departments" element={<DepartmentListPage />} />
        <Route path="/admin/departments/add" element={<AddEditDepartmentPage />} />
        <Route path="/admin/departments/edit/:id" element={<AddEditDepartmentPage />} />
        <Route path="/admin/tec-staff" element={<TecStaffPage />} />
        <Route path="/admin/pl-codes" element={<PlCodeCataloguePage />} />
        <Route path="/superadmin/pl-codes" element={<PlCodeCataloguePage />} />
        <Route path="/admin/tec-staff/add" element={<AddEditStaffPage />} />
        <Route path="/admin/tec-staff/edit/:id" element={<AddEditStaffPage />} />
        <Route path="/admin/bidders" element={<BidderListPage />} />
        <Route path="/admin/bidders/add" element={<AddEditBidderPage />} />
        <Route path="/admin/bidders/edit/:id" element={<AddEditBidderPage />} />
        <Route path="/admin/bid-opening" element={<BidOpeningCommitteePage />} />
        <Route path="/admin/bid-opening/add" element={<AddEditCommitteePage />} />
        <Route path="/admin/bid-opening/edit/:id" element={<AddEditCommitteePage />} />
        <Route path="/admin/users" element={<UserManagementPage />} />
        <Route path="/admin/users/add" element={<AddEditUserPage />} />
        <Route path="/admin/users/edit/:id" element={<AddEditUserPage />} />
        <Route path="/admin/audit-log" element={<AuditLogPage />} />
        <Route path="/admin/notifications" element={<NotificationLogPage />} />
        <Route path="/admin/email-settings" element={<EmailSettingsPage />} />
        <Route path="/admin/export" element={<ExportPage />} />
      </Route>

      {/* Access Rights – super_admin only */}
      <Route element={<ProtectedRoute allowedRoles={['super_admin']} />}>
        <Route
          path="/admin/access-rights"
          element={
            <ErrorBoundary fallbackTitle="Access Rights Unavailable" fallbackMessage="Could not load the Access Rights management console. Please retry or contact system administrator.">
              <AccessRightsPage />
            </ErrorBoundary>
          }
        />
      </Route>

      {/* Procurement routes */}
      <Route element={<ProtectedRoute allowedRoles={['procurement', 'user', 'clerk1', 'admin', 'super_admin']} />}>
        <Route path="/procurement/dashboard" element={<ProcurementDashboard />} />
        <Route path="/procurement/records" element={<RecordsPage />} />
        <Route path="/procurement/records/add" element={<AddEditRecordPage />} />
        <Route path="/procurement/records/edit/:id" element={<AddEditRecordPage />} />
        <Route path="/procurement/records/view/:id" element={<ViewRecordPage />} />
        <Route path="/procurement/categories" element={<CategoryListPage />} />
        <Route path="/procurement/categories/add" element={<AddEditCategoryPage />} />
        <Route path="/procurement/categories/edit/:id" element={<AddEditCategoryPage />} />
        <Route path="/procurement/departments" element={<DepartmentListPage />} />
        <Route path="/procurement/departments/add" element={<AddEditDepartmentPage />} />
        <Route path="/procurement/departments/edit/:id" element={<AddEditDepartmentPage />} />
        <Route path="/procurement/tec-staff" element={<TecStaffPage />} />
        <Route path="/procurement/tec-staff/add" element={<AddEditStaffPage />} />
        <Route path="/procurement/tec-staff/edit/:id" element={<AddEditStaffPage />} />
        <Route path="/procurement/bidders" element={<BidderListPage />} />
        <Route path="/procurement/bidders/add" element={<AddEditBidderPage />} />
        <Route path="/procurement/bidders/edit/:id" element={<AddEditBidderPage />} />
        <Route path="/procurement/bid-opening" element={<BidOpeningCommitteePage />} />
        <Route path="/procurement/bid-opening/add" element={<AddEditCommitteePage />} />
        <Route path="/procurement/bid-opening/edit/:id" element={<AddEditCommitteePage />} />
        <Route path="/procurement/export" element={<ExportPage />} />
      </Route>

      {/* CECOM routes */}
      <Route element={<ProtectedRoute allowedRoles={['ce_com']} />}>
        <Route path="/cecom/dashboard" element={<CecomDashboard />} />
        <Route path="/cecom/records" element={<RecordsPage />} />
        <Route path="/cecom/records/view/:id" element={<ViewRecordPage />} />
        <Route path="/cecom/categories" element={<CategoryListPage />} />
        <Route path="/cecom/departments" element={<DepartmentListPage />} />
        <Route path="/cecom/tec-staff" element={<TecStaffPage />} />
        <Route path="/cecom/bidders" element={<BidderListPage />} />
        <Route path="/cecom/bid-opening" element={<BidOpeningCommitteePage />} />
        <Route path="/cecom/export" element={<ExportPage />} />
      </Route>

      {/* Clerk routes */}
      <Route element={<ProtectedRoute allowedRoles={['clerk1', 'clerk2', 'clerk3']} />}>
        <Route path="/clerk/dashboard" element={<ClerkDashboard />} />
        <Route path="/clerk/records" element={<RecordsPage />} />
        <Route path="/clerk/records/add" element={<AddEditRecordPage />} />
        <Route path="/clerk/records/edit/:id" element={<AddEditRecordPage />} />
        <Route path="/clerk/records/view/:id" element={<ViewRecordPage />} />
        <Route path="/clerk/categories" element={<CategoryListPage />} />
        <Route path="/clerk/categories/add" element={<AddEditCategoryPage />} />
        <Route path="/clerk/categories/edit/:id" element={<AddEditCategoryPage />} />
        <Route path="/clerk/departments" element={<DepartmentListPage />} />
        <Route path="/clerk/departments/add" element={<AddEditDepartmentPage />} />
        <Route path="/clerk/departments/edit/:id" element={<AddEditDepartmentPage />} />
        <Route path="/clerk/tec-staff" element={<TecStaffPage />} />
        <Route path="/clerk/tec-staff/add" element={<AddEditStaffPage />} />
        <Route path="/clerk/tec-staff/edit/:id" element={<AddEditStaffPage />} />
        <Route path="/clerk/bidders" element={<BidderListPage />} />
        <Route path="/clerk/bidders/add" element={<AddEditBidderPage />} />
        <Route path="/clerk/bidders/edit/:id" element={<AddEditBidderPage />} />
        <Route path="/clerk/bid-opening" element={<BidOpeningCommitteePage />} />
        <Route path="/clerk/bid-opening/add" element={<AddEditCommitteePage />} />
        <Route path="/clerk/bid-opening/edit/:id" element={<AddEditCommitteePage />} />
        <Route path="/clerk/export" element={<ExportPage />} />
      </Route>

      {/* Clerk1 dedicated routes */}
      <Route element={<ProtectedRoute allowedRoles={['clerk1', 'admin', 'super_admin', 'ce_com']} />}>
        <Route
          path="/clerk/clerk1/tenders/add"
          element={
            <ErrorBoundary fallbackTitle="Tender Form Error" fallbackMessage="Could not load the Add Tender form. Please refresh or contact support.">
              <Clerk1TenderFormPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/tenders/edit/:id"
          element={
            <ErrorBoundary fallbackTitle="Tender Form Error" fallbackMessage="Could not load the Edit Tender form. Please refresh or contact support.">
              <Clerk1TenderFormPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/tenders/:id/edit"
          element={
            <ErrorBoundary fallbackTitle="Tender Form Error" fallbackMessage="Could not load the Edit Tender form. Please refresh or contact support.">
              <Clerk1TenderFormPage />
            </ErrorBoundary>
          }
        />
        {/* Letters -> BEC Appointment Letter */}
        <Route
          path="/clerk/clerk1/letters/bec-appointment"
          element={
            <ErrorBoundary fallbackTitle="BEC Letters Unavailable" fallbackMessage="Could not load BEC Appointment Letters. Please refresh or contact support.">
              <BecAppointmentLetterListPage />
            </ErrorBoundary>
          }
        />
        {/* BEC Appointment Letter Editor & Live Preview */}
        <Route
          path="/clerk/clerk1/tenders/:id/bec-letter"
          element={
            <ErrorBoundary fallbackTitle="BEC Letter Unavailable" fallbackMessage="Could not load the BEC Appointment Letter. Please refresh or contact support.">
              <BecLetterPage />
            </ErrorBoundary>
          }
        />
      </Route>

      {/* Opening Sheets routes (Clerk 1 only) */}
      <Route element={<ProtectedRoute allowedRoles={['clerk1']} />}>
        <Route
          path="/clerk/clerk1/opening-sheets/building-rental"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load Building Rental opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="building-rental" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/vehicle-hiring"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load Vehicle Hiring opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="vehicle-hiring" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/security-services"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load Security Services opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="security-services" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/janitorial-services"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load Janitorial Services opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="janitorial-services" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/canteen-services"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load Canteen Services opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="canteen-services" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/material-1"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load Material 1 opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="material-1" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/material-2"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load Material 2 opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="material-2" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/material-supply"
          element={<Navigate to="/clerk/clerk1/opening-sheets/material-1" replace />}
        />
        <Route
          path="/clerk/clerk1/opening-sheets/materials-supply"
          element={<Navigate to="/clerk/clerk1/opening-sheets/material-1" replace />}
        />
        <Route
          path="/clerk/clerk1/opening-sheets/poles-supply"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load Poles Supply opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="poles-supply" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/unserviceable-items"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load Unserviceable Items opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="unserviceable-items" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/civil"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load Civil opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="civil" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/it-related-items"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load IT Related Items opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="it-related-items" />
            </ErrorBoundary>
          }
        />
        <Route
          path="/clerk/clerk1/opening-sheets/it-relevant-items"
          element={
            <ErrorBoundary fallbackTitle="Opening Sheet Unavailable" fallbackMessage="Could not load IT Related Items opening sheets. Please refresh or contact support.">
              <OpeningSheetSidebarPage typeKey="it-related-items" />
            </ErrorBoundary>
          }
        />
        <Route path="/clerk/clerk1/opening-sheet" element={<OpeningSheetPage />} />
        <Route path="/clerk/clerk1/tenders/:id/opening-sheet" element={<OpeningSheetPage />} />
      </Route>

      {/* Clerk2 dedicated routes */}
      <Route element={<ProtectedRoute allowedRoles={['clerk2', 'admin', 'super_admin', 'ce_com']} />}>
        <Route path="/clerk/clerk2/tenders" element={<Clerk2TenderManagePage />} />
        <Route path="/clerk/clerk2/reports" element={
          <ErrorBoundary fallbackTitle="Reports Unavailable" fallbackMessage="Could not load Reports. Please retry or contact system administrator.">
            <Clerk2ReportsPage />
          </ErrorBoundary>
        } />
        {/* Backward-compatible redirects from previous separate report URLs */}
        <Route path="/clerk/clerk2/reports/poles" element={<Navigate to="/clerk/clerk2/reports?tab=poles" replace />} />
        <Route path="/clerk/clerk2/reports/materials" element={<Navigate to="/clerk/clerk2/reports?tab=materials" replace />} />
        <Route path="/clerk/clerk2/reports/services" element={<Navigate to="/clerk/clerk2/reports?tab=services" replace />} />
      </Route>

      {/* Clerk3 dedicated routes */}
      <Route element={<ProtectedRoute allowedRoles={['clerk3', 'admin', 'super_admin']} />}>
        <Route path="/clerk/clerk3/records/add" element={<Clerk3TenderManagePage />} />
        <Route path="/clerk/clerk3/tenders" element={<Clerk3TenderManagePage />} />
      </Route>

      {/* User routes - redirected to procurement for seamless transition */}
      <Route element={<ProtectedRoute allowedRoles={['procurement', 'user']} />}>
        <Route path="/user/dashboard" element={<Navigate to="/procurement/dashboard" replace />} />
        <Route path="/user/records" element={<Navigate to="/procurement/records" replace />} />
        <Route path="/user/records/view/:id" element={<Navigate to="/procurement/records" replace />} />
        <Route path="/user/categories" element={<Navigate to="/procurement/categories" replace />} />
        <Route path="/user/departments" element={<Navigate to="/procurement/departments" replace />} />
        <Route path="/user/tec-staff" element={<Navigate to="/procurement/tec-staff" replace />} />
        <Route path="/user/bidders" element={<Navigate to="/procurement/bidders" replace />} />
        <Route path="/user/bid-opening" element={<Navigate to="/procurement/bid-opening" replace />} />
        <Route path="/user/export" element={<Navigate to="/procurement/export" replace />} />
      </Route>

      {/* Authenticated user general routes */}
      <Route element={<ProtectedRoute allowedRoles={['super_admin', 'admin', 'ce_com', 'clerk1', 'clerk2', 'clerk3', 'procurement', 'user']} />}>
        <Route path="/notifications" element={<NotificationPage />} />
      </Route>

      {/* Fallback route */}
      <Route path="*" element={<NotFoundRedirect />} />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <SelectedTenderProvider>
        <Router>
          <ErrorBoundary>
            <AppRoutes />
          </ErrorBoundary>
        </Router>
      </SelectedTenderProvider>
    </AuthProvider>
  );
}
