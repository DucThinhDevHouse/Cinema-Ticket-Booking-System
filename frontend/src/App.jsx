import { RouterProvider } from 'react-router';
import { AuthProvider } from '@/contexts/AuthContext.jsx';
import { BookingProvider } from '@/contexts/BookingContext.jsx';
import { router } from '@/router/index.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BookingProvider>
        <RouterProvider router={router} />
      </BookingProvider>
    </AuthProvider>
  );
}
