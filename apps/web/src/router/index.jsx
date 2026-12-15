import { Suspense, lazy } from 'react';
import { createBrowserRouter } from 'react-router';
import { MainLayout } from '@/components/layout/MainLayout.jsx';
import { Skeleton } from '@/components/ui/Badge.jsx';

const HomePage = lazy(() => import('@/features/home/HomePage.jsx'));
const MoviesPage = lazy(() => import('@/features/movies/MoviesPage.jsx'));
const MovieDetailPage = lazy(() => import('@/features/movies/MovieDetailPage.jsx'));
const ShowtimesPage = lazy(() => import('@/features/movies/ShowtimesPage.jsx'));
const BookingPage = lazy(() => import('@/features/booking/BookingPage.jsx'));
const BookingLookupPage = lazy(() => import('@/features/booking/BookingLookupPage.jsx'));
const PaymentPage = lazy(() => import('@/features/booking/PaymentPage.jsx'));
const TicketPage = lazy(() => import('@/features/booking/TicketPage.jsx'));
const StaffCheckinPage = lazy(() => import('@/features/staff/StaffCheckinPage.jsx'));
const StaffAttendeesPage = lazy(() => import('@/features/staff/StaffAttendeesPage.jsx'));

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
      { path: 'payment/:sessionId', element: withSuspense(PaymentPage) },
      { path: 'tickets/:bookingCode', element: withSuspense(TicketPage) },
      { path: 'staff/checkin', element: withSuspense(StaffCheckinPage) },
      { path: 'staff/attendees', element: withSuspense(StaffAttendeesPage) },
    ],
  },
]);
