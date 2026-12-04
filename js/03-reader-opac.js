    // ==================== RENDER VIEWS ====================
    function updateDynamicBookCategories() {
     const defaultCats = ['Tin học & CNTT', 'Khoa học tự nhiên', 'Văn học & Nghệ thuật', 'Kỹ năng & Kinh tế', 'Sách giáo khoa', 'Sách tham khảo'];
     const catSet = new Set(defaultCats);
     (db.books || []).forEach(b => {
       if (b.category && String(b.category).trim()) catSet.add(String(b.category).trim());
     });
     const allCats = Array.from(catSet);
  
     const filterEl = document.getElementById('publicCategoryFilter');
       if (filterEl) {
       const currentVal = filterEl.value || 'ALL';
        filterEl.innerHTML = `<option value="ALL">Tất cả thể loại (${allCats.length})</option>` +
       allCats.map(c => `<option value="${c}" ${c === currentVal ? 'selected' : ''}>${c}</option>`).join('');
       }

     const dataListEl = document.getElementById('bookCategoryDataList');
       if (dataListEl) {
         dataListEl.innerHTML = allCats.map(c => `<option value="${c}"></option>`).join('');
       }
    }

   let __serverSearchTimer = null;
   let __serverSearchKey = '';

   async function fetchPublicBooksFromServer(query, cat, status, append = false) {
     if (!isCloudConnected || !supabaseClient || !window.__publicBooksServerMode) return;
     const statusParam = status === 'AVAILABLE' ? 'available' : (status === 'OUT' ? 'out' : 'ALL');
     const offset = append ? db.books.length : 0;
     try {
       const { data, error } = await supabaseClient.rpc('public_books_search', {
         p_query: query || '',
         p_category: cat || 'ALL',
         p_status: statusParam,
         p_limit: 48,
         p_offset: offset
       });
       if (error || !data || !Array.isArray(data.items)) return;
       const mapped = data.items.map(mapBookFromDB).filter(Boolean);
       window.__publicBooksServerTotal = Number(data.totalCount) || mapped.length;
       if (append) {
         const existingIds = new Set(db.books.map(b => b.id));
         mapped.forEach(b => { if (!existingIds.has(b.id)) db.books.push(b); });
       } else {
         db.books = mapped;
       }
       renderPublicBooks(true);
     } catch (e) {
       console.error('Lỗi tìm kiếm sách server-side:', e);
     }
   }

   function renderPublicBooks(skipServerFetch = false) {
     updateDynamicBookCategories();
     const query = (document.getElementById('publicSearchInput')?.value || '').trim();
     const cleanQ = removeVietnameseTones(query);
     const cat = document.getElementById('publicCategoryFilter')?.value || 'ALL';
     const status = document.getElementById('publicStatusFilter')?.value || 'ALL';

     if (!skipServerFetch && isCloudConnected && supabaseClient && window.__publicBooksServerMode) {
       const nextKey = `${query}||${cat}||${status}`;
       if (nextKey !== __serverSearchKey) {
         __serverSearchKey = nextKey;
         clearTimeout(__serverSearchTimer);
         __serverSearchTimer = setTimeout(() => fetchPublicBooksFromServer(query, cat, status, false), 200);
       }
     }

     const featuredList = db.books.filter(b => b.featured).slice(0, 4);
      document.getElementById('featuredBooksGrid').innerHTML = featuredList.map(b => createBookCardHTML(b, true)).join('');

      const filtered = db.books.filter(b => {
        const normTitle = removeVietnameseTones(b.title);
        const normAuthor = removeVietnameseTones(b.author);
        const normCode = removeVietnameseTones(b.code);
        const matchQuery = cleanQ === '' || normTitle.includes(cleanQ) || normAuthor.includes(cleanQ) || normCode.includes(cleanQ);
        const matchCat = cat === 'ALL' || b.category === cat;
        const matchStatus = status === 'ALL' || (status === 'AVAILABLE' ? b.available > 0 : b.available <= 0);
        return matchQuery && matchCat && matchStatus;
      });

      const serverTotal = window.__publicBooksServerMode ? (window.__publicBooksServerTotal || filtered.length) : filtered.length;
      document.getElementById('publicBookCount').textContent = `${serverTotal} đầu sách`;
      if (filtered.length === 0) {
        document.getElementById('publicBooksGrid').innerHTML = `
          <div class="col-span-full py-12 text-center text-slate-400">
            <i class="ph ph-magnifying-glass text-3xl mb-2 block"></i>
            Không có cuốn sách nào khớp với điều kiện tìm kiếm của bạn.
          </div>
        `;
      } else {
        const hasMore = window.__publicBooksServerMode && serverTotal > db.books.length;
        const loadMoreBtn = hasMore
          ? `<div class="col-span-full pt-4 text-center">
               <button type="button" onclick="fetchPublicBooksFromServer(document.getElementById('publicSearchInput')?.value?.trim() || '', document.getElementById('publicCategoryFilter')?.value || 'ALL', document.getElementById('publicStatusFilter')?.value || 'ALL', true)" class="px-5 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition shadow-xs">
                 <i class="ph-bold ph-plus-circle"></i> Tải thêm sách (${db.books.length} / ${serverTotal})
               </button>
             </div>`
          : '';
        document.getElementById('publicBooksGrid').innerHTML = filtered.map(b => createBookCardHTML(b, false)).join('') + loadMoreBtn;
      }
    }

    function getBookCategoryTheme(category) {
      const c = removeVietnameseTones(category || '');
      if (c.includes('tin hoc') || c.includes('cntt') || c.includes('cong nghe')) {
        return { gradient: 'from-blue-600 to-indigo-600', icon: 'ph-code', pill: 'bg-blue-50 text-blue-700 border-blue-200' };
      }
      if (c.includes('van hoc') || c.includes('nghe thuat') || c.includes('truyen')) {
        return { gradient: 'from-rose-500 to-orange-500', icon: 'ph-feather', pill: 'bg-rose-50 text-rose-700 border-rose-200' };
      }
      if (c.includes('khoa hoc') || c.includes('tu nhien') || c.includes('toan') || c.includes('vat ly') || c.includes('hoa')) {
        return { gradient: 'from-emerald-600 to-teal-600', icon: 'ph-atom', pill: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      }
      if (c.includes('ky nang') || c.includes('kinh te') || c.includes('tam ly')) {
        return { gradient: 'from-violet-600 to-purple-600', icon: 'ph-lightbulb', pill: 'bg-violet-50 text-violet-700 border-violet-200' };
      }
      if (c.includes('giao khoa')) {
        return { gradient: 'from-sky-500 to-cyan-600', icon: 'ph-graduation-cap', pill: 'bg-sky-50 text-sky-700 border-sky-200' };
      }
      return { gradient: 'from-indigo-600 to-blue-700', icon: 'ph-book-open-text', pill: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    }

    function createBookCardHTML(book, isFeatured) {
      const theme = getBookCategoryTheme(book.category);
      const availBadge = book.available > 0
        ? `<span class="px-2 py-0.5 text-[11px] font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">Còn ${book.available}/${book.total} bản</span>`
        : `<span class="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs">Tạm hết</span>`;
      const featuredBadge = isFeatured
        ? `<span class="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-300 text-amber-950 flex items-center gap-0.5"><i class="ph-fill ph-star"></i> Nổi bật</span>`
        : '';

      const safeCode = escapeHtml(book.code);
      const safeTitle = escapeHtml(book.title);
      const safeAuthor = escapeHtml(book.author || 'Nhiều tác giả');
      const safeCategory = escapeHtml(book.category || 'Khác');
      const safeShelf = escapeHtml(book.shelf || 'Kệ A');

      return `
        <div onclick="openBookDetailModal(${book.id})" class="book-card-hover cursor-pointer bg-white rounded-2xl border ${isFeatured ? 'border-blue-200 ring-1 ring-blue-100' : 'border-slate-200'} overflow-hidden shadow-xs flex flex-col h-full">
          <div class="bg-gradient-to-r ${theme.gradient} px-3.5 py-2.5 flex items-center justify-between gap-2 text-white">
            <div class="flex items-center gap-2 min-w-0">
              <div class="w-7 h-7 rounded-lg bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0">
                <i class="ph-bold ${theme.icon} text-sm"></i>
              </div>
              <span class="text-[11px] font-mono font-bold bg-black/20 px-2 py-0.5 rounded truncate">${safeCode}</span>
              ${featuredBadge}
            </div>
            <div class="shrink-0">${availBadge}</div>
          </div>

          <div class="p-4 flex-1 flex flex-col">
            <h4 class="font-bold text-slate-900 text-sm line-clamp-2 leading-snug min-h-[2.5rem]" title="${safeTitle}">${safeTitle}</h4>
            <p class="text-xs text-slate-500 mt-1 truncate"><i class="ph ph-user text-slate-400"></i> ${safeAuthor}</p>

            <div class="mt-auto pt-3 space-y-3">
              <div class="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span class="px-2 py-0.5 ${theme.pill} border rounded-md font-semibold truncate">${safeCategory}</span>
                <span class="shrink-0 text-slate-500 font-medium">${safeShelf}</span>
              </div>
              <div class="pt-3 border-t border-slate-100">
                <button type="button" onclick="event.stopPropagation(); openBookDetailModal(${book.id})" class="w-full py-2 rounded-xl text-xs font-semibold ${book.available > 0 ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs' : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:border-slate-400'} transition flex items-center justify-center gap-1.5">
                  <i class="ph-bold ${book.available > 0 ? 'ph-hand-pointing' : 'ph-info'}"></i> ${book.available > 0 ? 'Xem & Mượn sách' : 'Xem thông tin'}
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function openBookDetailModal(bookId) {
      const book = db.books.find(b => b.id === bookId);
      if (!book) return;
      selectedBookForBorrow = book;

      document.getElementById('detailBookCategory').textContent = book.category;
      document.getElementById('detailBookTitle').textContent = book.title;
      document.getElementById('detailBookAuthor').textContent = `Tác giả: ${book.author}`;
      document.getElementById('detailBookCode').textContent = book.code;
      document.getElementById('detailBookShelf').textContent = book.shelf || 'Chưa xếp kệ';
      document.getElementById('detailBookPublisher').textContent = book.publisher || 'Đang cập nhật';
      document.getElementById('detailBookYear').textContent = book.publishYear || '---';
      document.getElementById('detailBookPages').textContent = book.pages ? `${book.pages} trang` : '---';
      document.getElementById('detailBookStock').textContent = `${book.available} / ${book.total} cuốn sẵn sàng`;
      document.getElementById('detailBookDesc').textContent = book.desc || 'Chưa có mô tả chi tiết cho đầu sách này.';

      const defaultDue = new Date();
      defaultDue.setDate(defaultDue.getDate() + 14);
      document.getElementById('onlineBorrowDueDate').value = defaultDue.toISOString().split('T')[0];

      const btn = document.getElementById('btnConfirmOnlineBorrow');
      if (book.available <= 0) {
        btn.disabled = true;
        btn.className = 'w-full py-2.5 bg-slate-200 text-slate-500 font-semibold rounded-xl text-sm cursor-not-allowed';
        btn.innerHTML = 'Sách hiện đã hết bản có sẵn';
      } else {
        btn.disabled = false;
        btn.className = 'w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 shadow-md';
        btn.innerHTML = db.currentUser
          ? `<i class="ph-bold ph-paper-plane-tilt"></i> Đặt mượn với thẻ (${db.currentUser.cardCode || 'Admin'})`
          : `<i class="ph-bold ph-sign-in"></i> Đăng nhập để Đặt mượn Online`;
      }

      document.getElementById('bookDetailModal').classList.remove('hidden');
    }

    function closeBookDetailModal() {
      document.getElementById('bookDetailModal').classList.add('hidden');
    }

    async function confirmOnlineBorrow() {
      if (!selectedBookForBorrow) return;

      if (!db.currentUser) {
        closeBookDetailModal();
        openAuthModal('login');
        showToast('Vui lòng đăng nhập thẻ độc giả để đăng ký mượn sách!');
        return;
      }

      const dueDate = document.getElementById('onlineBorrowDueDate').value;
      if (!dueDate) { showNoticeModal('Thiếu thông tin', 'Vui lòng chọn hạn trả dự kiến!'); return; }

      const activeYear = db.currentSchoolYear && db.currentSchoolYear !== 'ALL' ? db.currentSchoolYear : '2026-2027';

      if (isCloudConnected && supabaseClient) {
        if (db.currentUser.role === 'reader') {
          const cred = getSavedReaderCred();
          const { data: res, error } = await supabaseClient.rpc('reader_borrow_online', {
            p_session_token: cred?.sessionToken || '',
            p_book_id: selectedBookForBorrow.id,
            p_due_date: dueDate,
            p_school_year: activeYear
          });
          if (error || !res || !res.success) {
            showNoticeModal('Không thể đặt mượn', res?.error || error?.message || 'Rất tiếc, cuốn sách này vừa hết bản trong kho!');
            return;
          }
          const book = db.books.find(b => b.id === selectedBookForBorrow.id);
          if (book) book.available = Number(res.remaining_available);
          db.borrows.unshift(res.borrow);
          renderAll();
          closeBookDetailModal();
          showToast(`Đã gửi phiếu đặt mượn ${res.borrow.ticketCode}! Chờ Thủ thư duyệt.`);
          return;
        }
        showNoticeModal('Dành cho Độc giả', 'Tài khoản Quản trị / Thủ thư vui lòng lập phiếu tại mục "Quản lý Mượn / Trả" hoặc "POS Quét mã"!');
        return;
      }

      if (isCloudConnected) await syncFromCloud(false);

      let readerId = db.currentUser.id;
      if (db.currentUser.role === 'admin') {
        readerId = db.users[0]?.id;
      }

      const book = db.books.find(b => b.id === selectedBookForBorrow.id);
      if (!book || book.available <= 0) { showNoticeModal('Hết sách', 'Rất tiếc, cuốn sách này vừa hết bản trong kho!'); return; }

      book.available -= 1;
      const ticketCode = 'ONL-' + Math.floor(1000 + Math.random() * 9000);
      db.borrows.unshift({
        id: Date.now(),
        ticketCode,
        userId: readerId,
        bookId: book.id,
        schoolYear: activeYear,
        borrowDate: new Date().toISOString().split('T')[0],
        dueDate,
        returnDate: null,
        status: 'pending'
      });

      await saveDB('ALL');
      closeBookDetailModal();
      showToast(`Đã gửi phiếu đặt mượn ${ticketCode}! Chờ Thủ thư duyệt.`);
    }

    function renderReaderProfile() {
      if (!db.currentUser) return;

      let activeReader = db.users.find(u => u.id === db.currentUser.id || u.cardCode === db.currentUser.cardCode) || db.users[0];
      if (!activeReader) return;

      document.getElementById('profileFullName').textContent = activeReader.fullName;
      const isTeacher = getUserType(activeReader) === 'teacher';
      const cohort = getUserCohort(activeReader, db.currentSchoolYear);
      document.getElementById('profileGroup').textContent = isTeacher 
        ? `Tổ / Đơn vị: ${activeReader.group} • Cán bộ - Giáo viên`
        : `Lớp: ${activeReader.group} • Niên khóa: ${cohort}`;
      document.getElementById('profileCardCode').textContent = activeReader.cardCode;
      renderBarcodeSvg('#profileBarcodeSvg', activeReader.cardCode, { height: 42, fontSize: 12, margin: 2 });
      document.getElementById('profileEmail').textContent = activeReader.email || 'Chưa cập nhật Email';
      document.getElementById('profilePhone').textContent = activeReader.phone || 'Chưa cập nhật SĐT';
      document.getElementById('readerFineRateLabel').textContent = (db.finePerDay || 5000).toLocaleString('vi-VN');

      const myBorrows = db.borrows.filter(b => b.userId === activeReader.id);
      const activeCount = myBorrows.filter(b => b.status === 'borrowing' || b.status === 'pending').length;
      const overdueCount = myBorrows.filter(b => isOverdue(b)).length;
      const returnedCount = myBorrows.filter(b => b.status === 'returned').length;

      document.getElementById('readerStatActive').textContent = activeCount;
      document.getElementById('readerStatOverdue').textContent = overdueCount;
      const retEl = document.getElementById('readerStatReturned');
      if (retEl) retEl.textContent = returnedCount;
      
      const badge = document.getElementById('readerBadgeCount');
      if (activeCount > 0) {
        badge.textContent = activeCount;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }

      const tbody = document.getElementById('readerBorrowTableBody');
      if (myBorrows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400">Bạn chưa có lịch sử mượn sách nào.</td></tr>`;
        return;
      }

      tbody.innerHTML = myBorrows.map(b => {
        const book = db.books.find(x => x.id === b.bookId) || { title: b.bookTitle || 'Sách đã xóa', code: b.bookCode || '---' };
        const overdueDays = getOverdueDays(b)
        let badgeHTML = '';
        if (b.status === 'pending') badgeHTML = `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">Chờ Thủ thư duyệt</span>`;
        else if (b.status === 'returned') badgeHTML = `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Đã trả (${b.returnDate})</span>`;
        else if (overdueDays > 0) badgeHTML = `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-200">Quá hạn</span>`;
        else badgeHTML = `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">Đang mượn</span>`;

        let cancelBtn = `<span class="text-xs text-slate-400">---</span>`;
        if (b.status === 'pending') {
          cancelBtn = `<button onclick="cancelPendingBorrow(${b.id})" class="text-xs font-semibold text-rose-600 hover:underline">Hủy đăng ký</button>`;
        } else if (b.status === 'borrowing' && overdueDays === 0 && !b.renewed) {
          cancelBtn = `<button onclick="renewBorrowTicket(${b.id})" class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-semibold transition">+ Gia hạn 7 ngày</button>`;
        } else if (b.renewed) {
          cancelBtn = `<span class="text-[11px] font-semibold text-emerald-600">Đã gia hạn</span>`;
        }

        return `
          <tr class="hover:bg-slate-50">
            <td class="py-3.5 px-4 font-mono font-bold text-xs text-slate-700">${b.ticketCode}</td>
            <td class="py-3.5 px-4">
              <p class="font-semibold text-slate-800">${book.title}</p>
              <span class="text-xs text-slate-400 font-mono">${book.code}</span>
            </td>
            <td class="py-3.5 px-4 text-xs text-slate-600">${b.borrowDate}</td>
            <td class="py-3.5 px-4 text-xs font-semibold text-slate-700">${b.dueDate}</td>
            <td class="py-3.5 px-4">${badgeHTML}</td>
            <td class="py-3.5 px-4 text-xs font-bold ${overdueDays > 0 ? 'text-rose-600' : 'text-emerald-600'}">${b.status === 'returned' ? 'Hoàn tất' : (overdueDays > 0 ? `Trễ ${overdueDays} ngày` : 'Đúng hạn')}</td>
            <td class="py-3.5 px-4 text-right">${cancelBtn}</td>
          </tr>
        `;
      }).join('');
    }

    async function cancelPendingBorrow(borrowId) {
      const idx = db.borrows.findIndex(b => b.id === borrowId && b.status === 'pending');
      if (idx === -1) return;

      if (isCloudConnected && supabaseClient && db.currentUser?.role === 'reader') {
        const cred = getSavedReaderCred();
        const { data: res, error } = await supabaseClient.rpc('reader_cancel_pending_borrow', {
          p_session_token: cred?.sessionToken || '',
          p_borrow_id: borrowId
        });
        if (error || !res || !res.success) {
          showNoticeModal('Không thể hủy phiếu', res?.error || error?.message || 'Lỗi kết nối Cloud!');
          return;
        }
        const book = db.books.find(b => b.id === db.borrows[idx].bookId);
        if (book) book.available = Math.min(book.total, book.available + 1);
        db.borrows.splice(idx, 1);
        renderAll();
        showToast('Đã hủy phiếu đăng ký mượn online.');
        return;
      }

      const book = db.books.find(b => b.id === db.borrows[idx].bookId);
      if (book) book.available += 1;
      db.borrows.splice(idx, 1);
      await saveDB('ALL');
      showToast('Đã hủy phiếu đăng ký mượn online.');
    }

    function changeGlobalSchoolYear(selectedYear) {
      db.currentSchoolYear = selectedYear;
      adminUserPage = 1;
      renderAll();
      showToast(`Đã chuyển bộ lọc hoạt động sang: Năm học ${selectedYear}`);
    }

