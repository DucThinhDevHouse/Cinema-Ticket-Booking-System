function makePosterDataUri(title, accent, bg) {
  const safe = String(title).replace(/[<>&'"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="${accent}"/></linearGradient></defs><rect width="400" height="600" fill="url(#g)"/><circle cx="200" cy="220" r="90" fill="rgba(255,255,255,0.12)"/><text x="200" y="232" font-family="sans-serif" font-size="48" font-weight="700" fill="rgba(255,255,255,0.9)" text-anchor="middle">CINEMA</text><text x="200" y="470" font-family="sans-serif" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function futureIso(daysFromNow, hourVn, minute = 0) {
  const now = new Date();
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysFromNow, hourVn - 7, minute, 0));
  return base.toISOString();
}

export function buildSampleDataset() {
  const cinemas = [
    {
      id: 1,
      name: 'Cinema Quận 1 - Vincom Đồng Khởi',
      slug: 'cinema-quan-1-vincom-dong-khoi',
      address: '72 Lê Thánh Tôn, Phường Bến Nghé, Quận 1',
      city: 'TP. Hồ Chí Minh',
      phone: '02838234567',
      isActive: true,
    },
    {
      id: 2,
      name: 'Cinema Thủ Đức - Gigamall Phạm Văn Đồng',
      slug: 'cinema-thu-duc-gigamall',
      address: '240 Phạm Văn Đồng, TP. Thủ Đức',
      city: 'TP. Hồ Chí Minh',
      phone: '02837219988',
      isActive: true,
    },
    {
      id: 3,
      name: 'Cinema Tân Bình - Hoàng Văn Thụ',
      slug: 'cinema-tan-binh-hoang-van-thu',
      address: '415 Hoàng Văn Thụ, Quận Tân Bình',
      city: 'TP. Hồ Chí Minh',
      phone: '02838445566',
      isActive: true,
    },
  ];

  const rooms = [
    { id: 1, cinemaId: 1, name: 'Phòng chiếu 01', format: '2D', totalRows: 8, totalCols: 10, isActive: true },
    { id: 2, cinemaId: 1, name: 'Phòng IMAX 02', format: 'IMAX', totalRows: 8, totalCols: 10, isActive: true },
    { id: 3, cinemaId: 2, name: 'Phòng 3D 01', format: '3D', totalRows: 8, totalCols: 10, isActive: true },
    { id: 4, cinemaId: 3, name: 'Phòng chiếu 01', format: '2D', totalRows: 8, totalCols: 10, isActive: true },
  ];

  const seats = [];
  let seatId = 1;
  const rowLabels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  for (const room of rooms) {
    for (let r = 0; r < rowLabels.length; r++) {
      const rowLabel = rowLabels[r];
      const isCoupleRow = rowLabel === 'H';
      const isVipRow = r >= 4 && r <= 6;
      const colCount = isCoupleRow ? 5 : room.totalCols;
      for (let col = 1; col <= colCount; col++) {
        seats.push({
          id: seatId++,
          roomId: room.id,
          rowLabel,
          colNumber: col,
          seatCode: `${rowLabel}${col}`,
          seatType: isCoupleRow ? 'couple' : isVipRow ? 'vip' : 'standard',
          isActive: true,
        });
      }
    }
  }

  const genres = [
    { id: 1, name: 'Hành động', slug: 'hanh-dong' },
    { id: 2, name: 'Khoa học viễn tưởng', slug: 'khoa-hoc-vien-tuong' },
    { id: 3, name: 'Tâm lý', slug: 'tam-ly' },
    { id: 4, name: 'Hoạt hình', slug: 'hoat-hinh' },
    { id: 5, name: 'Hài hước', slug: 'hai-huoc' },
    { id: 6, name: 'Phiêu lưu', slug: 'phieu-luu' },
  ];

  const movies = [
    {
      id: 1,
      title: 'Hành Tinh Cát: Phần Hai',
      originalTitle: 'Dune: Part Two',
      slug: 'hanh-tinh-cat-phan-hai',
      synopsis:
        'Paul Atreides hợp sức cùng Chani và tộc người Fremen trên hành trình phục thù những kẻ đã hủy diệt gia tộc, đồng thời đối mặt với lựa chọn giữa tình yêu và số phận vũ trụ.',
      durationMinutes: 166,
      releaseDate: '2026-11-15',
      ageRating: 'T13',
      director: 'Denis Villeneuve',
      castList: 'Timothée Chalamet, Zendaya, Rebecca Ferguson',
      posterUrl: makePosterDataUri('Hành Tinh Cát 2', '#b45309', '#1c1917'),
      backdropUrl: makePosterDataUri('Dune Part Two', '#78350f', '#0c0a09'),
      trailerUrl: 'https://www.youtube.com/watch?v=Way9Dexny3w',
      rating: 8.9,
      status: 'now_showing',
      formats: ['2D', '3D', 'IMAX'],
      genreIds: [1, 2, 6],
    },
    {
      id: 2,
      title: 'Đào, Phở và Piano',
      originalTitle: 'Dao, Pho va Piano',
      slug: 'dao-pho-va-piano',
      synopsis:
        'Câu chuyện tình yêu lãng mạn và hào hùng giữa chàng tự vệ và cô tiểu thư Hà Nội trong những ngày cuối cùng của cuộc chiến bảo vệ Thủ đô mùa đông năm 1946.',
      durationMinutes: 100,
      releaseDate: '2026-11-20',
      ageRating: 'T13',
      director: 'Phi Tiến Sơn',
      castList: 'Doãn Quốc Đam, Cao Thị Thùy Linh, NSND Trung Hiếu',
      posterUrl: makePosterDataUri('Đào, Phở và Piano', '#be123c', '#1f2937'),
      backdropUrl: makePosterDataUri('Dao Pho Piano', '#881337', '#111827'),
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      rating: 8.5,
      status: 'now_showing',
      formats: ['2D'],
      genreIds: [3],
    },
    {
      id: 3,
      title: 'Những Mảnh Ghép Cảm Xúc 2',
      originalTitle: 'Inside Out 2',
      slug: 'nhung-manh-ghep-cam-xuc-2',
      synopsis:
        'Khi Riley bước vào tuổi thiếu niên, trụ sở cảm xúc đón chào những nhân vật mới như Lo Âu, Đố Kỵ và Xấu Hổ, tạo nên hàng loạt tình huống dở khóc dở cười.',
      durationMinutes: 96,
      releaseDate: '2026-11-25',
      ageRating: 'P',
      director: 'Kelsey Mann',
      castList: 'Amy Poehler, Maya Hawke, Phyllis Smith',
      posterUrl: makePosterDataUri('Mảnh Ghép Cảm Xúc 2', '#2563eb', '#1e1b4b'),
      backdropUrl: makePosterDataUri('Inside Out 2', '#1d4ed8', '#0f172a'),
      trailerUrl: 'https://www.youtube.com/watch?v=LEjhY15eCx0',
      rating: 8.7,
      status: 'now_showing',
      formats: ['2D', '3D'],
      genreIds: [4, 5, 6],
    },
    {
      id: 4,
      title: 'Biệt Đội Săn Ma: Kỷ Băng Hà',
      originalTitle: 'Ghostbusters: Frozen Empire',
      slug: 'biet-doi-san-ma-ky-bang-ha',
      synopsis:
        'Gia đình Spengler quay lại trạm cứu hỏa biểu tượng ở New York, nơi họ phải hợp lực cùng thế hệ săn ma huyền thoại để ngăn chặn thảm họa đóng băng toàn cầu.',
      durationMinutes: 115,
      releaseDate: '2026-12-01',
      ageRating: 'T13',
      director: 'Gil Kenan',
      castList: 'Paul Rudd, Carrie Coon, Finn Wolfhard',
      posterUrl: makePosterDataUri('Biệt Đội Săn Ma', '#0891b2', '#0f172a'),
      backdropUrl: makePosterDataUri('Ghostbusters', '#0e7490', '#020617'),
      trailerUrl: 'https://www.youtube.com/watch?v=HpOBXh02rNY',
      rating: 7.8,
      status: 'now_showing',
      formats: ['2D', 'IMAX'],
      genreIds: [1, 5, 6],
    },
    {
      id: 5,
      title: 'Lật Mặt 8: Vòng Tay Nắng',
      originalTitle: 'Lat Mat 8',
      slug: 'lat-mat-8-vong-tay-nang',
      synopsis:
        'Hành trình cảm động về tình cảm gia đình, ước mơ tuổi trẻ và sự gắn kết giữa các thế hệ tại vùng đất miền Trung đầy nắng gió.',
      durationMinutes: 132,
      releaseDate: '2026-12-05',
      ageRating: 'K',
      director: 'Lý Hải',
      castList: 'NSƯT Kim Phương, Quách Ngọc Tuyên, Đoàn Thế Vinh',
      posterUrl: makePosterDataUri('Lật Mặt 8', '#d97706', '#292524'),
      backdropUrl: makePosterDataUri('Lat Mat 8', '#92400e', '#1c1917'),
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      rating: 8.3,
      status: 'now_showing',
      formats: ['2D'],
      genreIds: [3, 5],
    },
    {
      id: 6,
      title: 'Chân Trời Vô Tận',
      originalTitle: 'Endless Horizon',
      slug: 'chan-troi-vo-tan',
      synopsis:
        'Phi hành đoàn cuối cùng rời Trái Đất vượt qua hố sâu không gian nhằm tìm kiếm hành tinh mới cho nhân loại trước khi mặt trời tắt dần.',
      durationMinutes: 148,
      releaseDate: '2026-12-28',
      ageRating: 'T16',
      director: 'Christopher Nolan',
      castList: 'Cillian Murphy, Florence Pugh',
      posterUrl: makePosterDataUri('Chân Trời Vô Tận', '#7c3aed', '#0f172a'),
      backdropUrl: makePosterDataUri('Endless Horizon', '#5b21b6', '#020617'),
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      rating: 0,
      status: 'coming_soon',
      formats: ['2D', 'IMAX'],
      genreIds: [2, 6],
    },
  ];

  const priceRules = [
    { id: 1, name: 'Ghế thường 2D', seatType: 'standard', format: '2D', basePrice: 85000, weekendSurcharge: 15000, primeTimeSurcharge: 10000, isActive: true },
    { id: 2, name: 'Ghế VIP 2D', seatType: 'vip', format: '2D', basePrice: 105000, weekendSurcharge: 15000, primeTimeSurcharge: 10000, isActive: true },
    { id: 3, name: 'Ghế đôi 2D', seatType: 'couple', format: '2D', basePrice: 190000, weekendSurcharge: 20000, primeTimeSurcharge: 15000, isActive: true },
    { id: 4, name: 'Ghế thường 3D', seatType: 'standard', format: '3D', basePrice: 110000, weekendSurcharge: 15000, primeTimeSurcharge: 10000, isActive: true },
    { id: 5, name: 'Ghế VIP 3D', seatType: 'vip', format: '3D', basePrice: 135000, weekendSurcharge: 15000, primeTimeSurcharge: 10000, isActive: true },
    { id: 6, name: 'Ghế đôi 3D', seatType: 'couple', format: '3D', basePrice: 240000, weekendSurcharge: 20000, primeTimeSurcharge: 15000, isActive: true },
    { id: 7, name: 'Ghế thường IMAX', seatType: 'standard', format: 'IMAX', basePrice: 145000, weekendSurcharge: 20000, primeTimeSurcharge: 15000, isActive: true },
    { id: 8, name: 'Ghế VIP IMAX', seatType: 'vip', format: 'IMAX', basePrice: 175000, weekendSurcharge: 20000, primeTimeSurcharge: 15000, isActive: true },
    { id: 9, name: 'Ghế đôi IMAX', seatType: 'couple', format: 'IMAX', basePrice: 320000, weekendSurcharge: 30000, primeTimeSurcharge: 20000, isActive: true },
  ];

  const concessions = [
    {
      id: 1,
      name: 'Combo Solo (1 Bắp Lớn + 1 Nước Ngọt)',
      description: '1 bắp rang bơ vị caramel/phô mai cỡ lớn và 1 ly nước ngọt 22oz.',
      price: 79000,
      imageUrl: makePosterDataUri('Combo Solo', '#ea580c', '#431407'),
      category: 'combo',
      isActive: true,
    },
    {
      id: 2,
      name: 'Combo Couple (1 Bắp Lớn + 2 Nước Ngọt)',
      description: '1 bắp rang bơ cỡ lớn kèm 2 ly nước ngọt 22oz dành cho 2 người.',
      price: 109000,
      imageUrl: makePosterDataUri('Combo Couple', '#e11d48', '#4c0519'),
      category: 'combo',
      isActive: true,
    },
    {
      id: 3,
      name: 'Combo Gia Đình (2 Bắp Lớn + 4 Nước)',
      description: 'Tiết kiệm hơn cho nhóm bạn hoặc gia đình đi xem phim cuối tuần.',
      price: 199000,
      imageUrl: makePosterDataUri('Combo Family', '#0284c7', '#082f49'),
      category: 'combo',
      isActive: true,
    },
    {
      id: 4,
      name: 'Bắp Rang Bơ Phô Mai (Lớn)',
      description: 'Bắp nổ nóng giòn phủ bột phô mai béo thơm.',
      price: 55000,
      imageUrl: makePosterDataUri('Bắp Phô Mai', '#ca8a04', '#422006'),
      category: 'popcorn',
      isActive: true,
    },
    {
      id: 5,
      name: 'Nước Suối / Trà Đào Cam Sả',
      description: 'Giải khát tươi mát phục vụ suốt buổi chiếu.',
      price: 35000,
      imageUrl: makePosterDataUri('Trà Đào', '#16a34a', '#052e16'),
      category: 'drink',
      isActive: true,
    },
  ];

  const makeEnd = (startIso, durationMin) =>
    new Date(new Date(startIso).getTime() + durationMin * 60_000).toISOString();

  const showtimes = [
    {
      id: 1,
      movieId: 1,
      roomId: 2,
      cinemaId: 1,
      format: 'IMAX',
      language: 'Phụ đề tiếng Việt',
      startTime: futureIso(1, 19, 30),
      endTime: makeEnd(futureIso(1, 19, 30), 166),
      basePrice: 145000,
      status: 'on_sale',
    },
    {
      id: 2,
      movieId: 1,
      roomId: 1,
      cinemaId: 1,
      format: '2D',
      language: 'Phụ đề tiếng Việt',
      startTime: futureIso(1, 14, 0),
      endTime: makeEnd(futureIso(1, 14, 0), 166),
      basePrice: 85000,
      status: 'on_sale',
    },
    {
      id: 3,
      movieId: 1,
      roomId: 3,
      cinemaId: 2,
      format: '3D',
      language: 'Phụ đề tiếng Việt',
      startTime: futureIso(2, 20, 0),
      endTime: makeEnd(futureIso(2, 20, 0), 166),
      basePrice: 110000,
      status: 'on_sale',
    },
    {
      id: 4,
      movieId: 2,
      roomId: 1,
      cinemaId: 1,
      format: '2D',
      language: 'Tiếng Việt',
      startTime: futureIso(1, 10, 15),
      endTime: makeEnd(futureIso(1, 10, 15), 100),
      basePrice: 85000,
      status: 'on_sale',
    },
    {
      id: 5,
      movieId: 2,
      roomId: 4,
      cinemaId: 3,
      format: '2D',
      language: 'Tiếng Việt',
      startTime: futureIso(1, 18, 30),
      endTime: makeEnd(futureIso(1, 18, 30), 100),
      basePrice: 85000,
      status: 'on_sale',
    },
    {
      id: 6,
      movieId: 3,
      roomId: 3,
      cinemaId: 2,
      format: '3D',
      language: 'Lồng tiếng Việt',
      startTime: futureIso(1, 15, 30),
      endTime: makeEnd(futureIso(1, 15, 30), 96),
      basePrice: 110000,
      status: 'on_sale',
    },
    {
      id: 7,
      movieId: 4,
      roomId: 2,
      cinemaId: 1,
      format: 'IMAX',
      language: 'Phụ đề tiếng Việt',
      startTime: futureIso(2, 22, 15),
      endTime: makeEnd(futureIso(2, 22, 15), 115),
      basePrice: 145000,
      status: 'on_sale',
    },
    {
      id: 8,
      movieId: 5,
      roomId: 4,
      cinemaId: 3,
      format: '2D',
      language: 'Tiếng Việt',
      startTime: futureIso(2, 19, 0),
      endTime: makeEnd(futureIso(2, 19, 0), 132),
      basePrice: 85000,
      status: 'on_sale',
    },
  ];

  return {
    cinemas,
    rooms,
    seats,
    genres,
    movies,
    priceRules,
    concessions,
    showtimes,
  };
}
