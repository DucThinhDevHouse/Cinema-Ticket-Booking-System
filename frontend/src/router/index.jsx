import { Suspense, lazy } from 'react';
import { createBrowserRouter } from 'react-router';
import { MainLayout } from '@/components/layout/MainLayout.jsx';
import { Skeleton } from '@/components/ui/Badge.jsx';
import { ProtectedRoute } from '@/features/admin/ProtectedRoute.jsx';

const HomePage = lazy(() => import('@/features/home/HomePage.jsx'));
const MoviesPage = lazy(() => import('@/features/movies/MoviesPage.jsx'));
const MovieDetailPage = lazy(() => import('@/features/movies/MovieDetailPage.jsx'));
const ShowtimesPage = lazy(() => import('@/features/movies/ShowtimesPage.jsx'));
const BookingPage = lazy(() => import('@/features/booking/BookingPage.jsx'));
const BookingLookupPage = lazy(() => import('@/features/booking/BookingLookupPage.jsx'));
const MyTicketsPage = lazy(() => import('@/features/booking/MyTicketsPage.jsx'));
const PaymentPage = lazy(() => import('@/features/booking/PaymentPage.jsx'));
const TicketPage = lazy(() => import('@/features/booking/TicketPage.jsx'));
const StaffCheckinPage = lazy(() => import('@/features/staff/StaffCheckinPage.jsx'));
const StaffAttendeesPage = lazy(() => import('@/features/staff/StaffAttendeesPage.jsx'));

const LoginPage = lazy(() => import('@/features/auth/LoginPage.jsx'));
const RegisterPage = lazy(() => import('@/features/auth/RegisterPage.jsx'));
const ProfilePage = lazy(() => import('@/features/account/ProfilePage.jsx'));

const AdminLayout = lazy(() => import('@/features/admin/AdminLayout.jsx'));
const AdminDashboardPage = lazy(() => import('@/features/admin/AdminDashboardPage.jsx'));
const AdminCinemasRoomsPage = lazy(() => import('@/features/admin/AdminCinemasRoomsPage.jsx'));
const AdminMoviesPage = lazy(() => import('@/features/admin/AdminMoviesPage.jsx'));
const AdminShowtimesPage = lazy(() => import('@/features/admin/AdminShowtimesPage.jsx'));
const AdminPricingConcessionsPage = lazy(() => import('@/features/admin/AdminPricingConcessionsPage.jsx'));
const AdminUsersPage = lazy(() => import('@/features/admin/AdminUsersPage.jsx'));

function PageFallback() {
  return (
    <div className="space-y-4 py-6" aria-busy="true" aria-label="Đang tải trang">
      <Skeleton className="h-10 w-1/3" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function withSuspense(Component) {
  return (
    <Suspense fallback={<PageFallback />}>
      <Component />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: withSuspense(HomePage) },
      { path: 'movies', element: withSuspense(MoviesPage) },
      { path: 'movies/:slug', element: withSuspense(MovieDetailPage) },
      { path: 'showtimes', element: withSuspense(ShowtimesPage) },
      { path: 'booking/:showtimeId', element: withSuspense(BookingPage) },
      { path: 'bookings/lookup', element: withSuspense(BookingLookupPage) },
      {
        path: 'my-tickets',
        element: (
          <ProtectedRoute>
            {withSuspense(MyTicketsPage)}
          </ProtectedRoute>
        ),
      },
      { path: 'payment/:sessionId', element: withSuspense(PaymentPage) },
      { path: 'tickets/:bookingCode', element: withSuspense(TicketPage) },
      { path: 'staff/checkin', element: withSuspense(StaffCheckinPage) },
      { path: 'staff/attendees', element: withSuspense(StaffAttendeesPage) },
      { path: 'login', element: withSuspense(LoginPage) },
      { path: 'register', element: withSuspense(RegisterPage) },
      {
        path: 'profile',
        element: (
          <ProtectedRoute>
            {withSuspense(ProfilePage)}
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin',
        element: (
          <ProtectedRoute roles={['admin', 'manager']}>
            {withSuspense(AdminLayout)}
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: withSuspense(AdminDashboardPage) },
          { path: 'cinemas', element: withSuspense(AdminCinemasRoomsPage) },
          { path: 'showtimes', element: withSuspense(AdminShowtimesPage) },
          {
            path: 'movies',
            element: (
              <ProtectedRoute roles={['admin']}>
                {withSuspense(AdminMoviesPage)}
              </ProtectedRoute>
            ),
          },
          {
            path: 'pricing',
            element: (
              <ProtectedRoute roles={['admin']}>
                {withSuspense(AdminPricingConcessionsPage)}
              </ProtectedRoute>
            ),
          },
          {
            path: 'users',
            element: (
              <ProtectedRoute roles={['admin']}>
                {withSuspense(AdminUsersPage)}
              </ProtectedRoute>
            ),
          },
        ],
      },
    ],
  },
]);
