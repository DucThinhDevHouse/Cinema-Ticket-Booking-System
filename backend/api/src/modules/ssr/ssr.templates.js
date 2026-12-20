import { escapeHtml } from '@cinema/shared-s2s';

const currencyFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'decimal',
  maximumFractionDigits: 0
});

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric'
});

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
});

function formatCurrency(amount) {
  return `${currencyFormatter.format(Number(amount || 0))} đ`;
}

function formatDateTime(isoString) {
  const d = new Date(isoString);
  return `${dateFormatter.format(d)}, ${timeFormatter.format(d)}`;
}

function safeImageUrl(url, fallback) {
  if (typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
    return escapeHtml(url);
  }
  return escapeHtml(fallback);
}

export function renderMovieShareHtml({ movie, shareUrl, webAppUrl }) {
  const title = escapeHtml(movie.title);
  const description = escapeHtml(movie.synopsis || 'Đặt vé xem phim trực tuyến nhanh chóng.');
  const rawGenre = Array.isArray(movie.genres) && movie.genres.length > 0
    ? movie.genres.map((g) => g.name).join(', ')
    : (movie.genre || 'Điện ảnh');
  const genre = escapeHtml(rawGenre);
  const duration = escapeHtml(`${movie.durationMinutes || 120} phút`);
  const ageRating = escapeHtml(movie.ageRating || 'P');
  const posterUrl = safeImageUrl(movie.posterUrl, `${webAppUrl}/poster-placeholder.svg`);
  const safeShareUrl = escapeHtml(shareUrl);
  const moviePath = movie.slug ? `/movies/${encodeURIComponent(movie.slug)}` : '/';
  const bookingUrl = escapeHtml(`${webAppUrl.replace(/\/$/, '')}${moviePath}`);

  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} | Rạp Chiếu Phim</title>
    <meta name="description" content="${description}" />
    <meta property="og:type" content="video.movie" />
    <meta property="og:locale" content="vi_VN" />
    <meta property="og:site_name" content="Cinema Ticket Booking" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${posterUrl}" />
    <meta property="og:url" content="${safeShareUrl}" />
    <meta name="twitter:card" content="summary_large_image" />
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; background: #0f172a; color: #f8fafc; }
      main { max-width: 720px; margin: 40px auto; padding: 24px; background: #1e293b; border-radius: 12px; }
      img { width: 100%; max-height: 360px; object-fit: cover; border-radius: 8px; }
      .meta { color: #cbd5e1; margin: 12px 0; }
      .btn { display: inline-block; margin-top: 16px; background: #2563eb; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600; }
    </style>
  </head>
  <body>
    <main>
      <img src="${posterUrl}" alt="Poster phim ${title}" width="672" height="360" loading="lazy" />
      <h1>${title}</h1>
      <p class="meta">Thể loại: ${genre} | Thời lượng: ${duration} | Phân loại: ${ageRating}</p>
      <p>${description}</p>
      <a class="btn" href="${bookingUrl}">Đặt vé ngay</a>
    </main>
  </body>
</html>`;
}

export function renderShowtimeShareHtml({ showtime, shareUrl, webAppUrl }) {
  const rawMovieTitle = showtime.movie?.title || showtime.movieTitle || '';
  const rawCinemaName = showtime.cinema?.name || showtime.cinemaName || '';
  const rawRoomName = showtime.room?.name || showtime.roomName || '';
  const rawPrice = showtime.basePrice ?? showtime.price ?? 0;
  const rawPosterUrl = showtime.movie?.posterUrl || showtime.posterUrl;
  const movieTitle = escapeHtml(rawMovieTitle);
  const cinemaName = escapeHtml(rawCinemaName);
  const roomName = escapeHtml(rawRoomName);
  const formattedTime = escapeHtml(formatDateTime(showtime.startTime));
  const formattedPrice = escapeHtml(formatCurrency(rawPrice));
  const ogTitle = escapeHtml(`${rawMovieTitle} - ${rawCinemaName} (${formatDateTime(showtime.startTime)})`);
  const ogDesc = escapeHtml(`Suất chiếu lúc ${formatDateTime(showtime.startTime)} tại ${rawCinemaName}, ${rawRoomName}. Giá vé từ ${formatCurrency(rawPrice)}.`);
  const posterUrl = safeImageUrl(rawPosterUrl, `${webAppUrl}/poster-placeholder.svg`);
  const safeShareUrl = escapeHtml(shareUrl);
  const showtimePath = showtime.id ? `/booking/${encodeURIComponent(showtime.id)}` : '/';
  const bookingUrl = escapeHtml(`${webAppUrl.replace(/\/$/, '')}${showtimePath}`);

  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${ogTitle}</title>
    <meta name="description" content="${ogDesc}" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="vi_VN" />
    <meta property="og:site_name" content="Cinema Ticket Booking" />
    <meta property="og:title" content="${ogTitle}" />
    <meta property="og:description" content="${ogDesc}" />
    <meta property="og:image" content="${posterUrl}" />
    <meta property="og:url" content="${safeShareUrl}" />
    <meta name="twitter:card" content="summary_large_image" />
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; background: #0f172a; color: #f8fafc; }
      main { max-width: 720px; margin: 40px auto; padding: 24px; background: #1e293b; border-radius: 12px; }
      img { width: 100%; max-height: 320px; object-fit: cover; border-radius: 8px; }
      dl { display: grid; grid-template-columns: 140px 1fr; gap: 8px 16px; }
      dt { color: #94a3b8; }
      dd { margin: 0; font-weight: 600; }
      .btn { display: inline-block; margin-top: 20px; background: #2563eb; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600; }
    </style>
  </head>
  <body>
    <main>
      <img src="${posterUrl}" alt="Poster suất chiếu ${movieTitle}" width="672" height="320" loading="lazy" />
      <h1>${movieTitle}</h1>
      <dl>
        <dt>Cụm rạp</dt><dd>${cinemaName}</dd>
        <dt>Phòng chiếu</dt><dd>${roomName}</dd>
        <dt>Suất chiếu</dt><dd>${formattedTime}</dd>
        <dt>Giá vé</dt><dd>${formattedPrice}</dd>
      </dl>
      <a class="btn" href="${bookingUrl}">Chọn ghế và đặt vé</a>
    </main>
  </body>
</html>`;
}

export function renderNotFoundHtml(message = 'Không tìm thấy nội dung chia sẻ') {
  const safeMsg = escapeHtml(message);
  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <title>Không tìm thấy | Cinema Ticket Booking</title>
  </head>
  <body style="font-family: system-ui, sans-serif; padding: 32px;">
    <h1>404</h1>
    <p>${safeMsg}</p>
  </body>
</html>`;
}
