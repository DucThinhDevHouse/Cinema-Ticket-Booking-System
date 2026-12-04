import { createBrowserRouter } from 'react-router';

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">Cinema Ticket Booking System</h1>
          <p className="text-sm text-neutral-600">
            Cấu trúc dự án đã sẵn sàng. Hãy cấu hình các route lồng nhau và lazy-load tại đây.
          </p>
        </div>
      </main>
    ),
  },
]);
