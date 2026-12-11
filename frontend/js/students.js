document.addEventListener('DOMContentLoaded', async () => {
  const {
    initSidebar,
    requireAdminAuth,
    apiFetch,
    populateSelect,
    escapeHtml,
    getCgpaIndicator,
    getAttendanceIndicator,
    getStatusBadgeClass,
    exportToCsv,
    showToast,
    showConfirmDialog,
  } = window.CollegeAdmin;

  initSidebar('students');
  const user = await requireAdminAuth();
  if (!user) return;

  const { DEPARTMENTS, STUDENT_STATUSES } = window.APP_CONFIG;

  const searchInput = document.getElementById('searchInput');
  const departmentFilter = document.getElementById('departmentFilter');
  const yearFilter = document.getElementById('yearFilter');
  const semesterFilter = document.getElementById('semesterFilter');
  const statusFilter = document.getElementById('statusFilter');
  const minCgpaFilter = document.getElementById('minCgpaFilter');
  const maxCgpaFilter = document.getElementById('maxCgpaFilter');
  const minAttendanceFilter = document.getElementById('minAttendanceFilter');
  const maxAttendanceFilter = document.getElementById('maxAttendanceFilter');
  const sortBySelect = document.getElementById('sortBySelect');
  const sortOrderSelect = document.getElementById('sortOrderSelect');
  const pageSizeSelect = document.getElementById('pageSizeSelect');

  const tableBody = document.getElementById('studentsTableBody');
  const recordsCountLabel = document.getElementById('recordsCountLabel');
  const paginationInfo = document.getElementById('paginationInfo');
  const prevPageBtn = document.getElementById('prevPageBtn');
  const nextPageBtn = document.getElementById('nextPageBtn');

  populateSelect(departmentFilter, DEPARTMENTS, 'All Departments');
  populateSelect(statusFilter, STUDENT_STATUSES, 'All Statuses');

  let currentPage = 1;
  let totalPages = 1;
  let debounceTimer = null;

  function buildQueryParams(overrides = {}) {
    const params = new URLSearchParams();
    const values = {
      search: searchInput.value.trim(),
      department: departmentFilter.value,
      year: yearFilter.value,
      semester: semesterFilter.value,
      status: statusFilter.value,
      minCgpa: minCgpaFilter.value.trim(),
      maxCgpa: maxCgpaFilter.value.trim(),
      minAttendance: minAttendanceFilter.value.trim(),
      maxAttendance: maxAttendanceFilter.value.trim(),
      sortBy: sortBySelect.value,
      sortOrder: sortOrderSelect.value,
      page: String(currentPage),
      limit: pageSizeSelect.value,
      ...overrides,
    };

    Object.entries(values).forEach(([key, val]) => {
      if (val !== '' && val !== null && val !== undefined) {
        params.set(key, val);
      }
    });
    return params;
  }

  async function loadStudents() {
    tableBody.innerHTML =
      '<tr><td colspan="10" class="loading-state"><span class="spinner" aria-hidden="true"></span></td></tr>';

    try {
      const params = buildQueryParams();
      const response = await apiFetch(`/students?${params.toString()}`);
      const students = response.data || [];
      const pagination = response.pagination || { total: 0, page: 1, totalPages: 1 };

      currentPage = pagination.page;
      totalPages = pagination.totalPages;

      recordsCountLabel.textContent = `Showing ${students.length} of ${pagination.total} matching student${
        pagination.total === 1 ? '' : 's'
      }`;
      paginationInfo.textContent = `Page ${currentPage} of ${totalPages}`;
      prevPageBtn.disabled = currentPage <= 1;
      nextPageBtn.disabled = currentPage >= totalPages;

      if (students.length === 0) {
        tableBody.innerHTML =
          '<tr><td colspan="10" class="empty-state">No students match your current search or filter criteria.</td></tr>';
        return;
      }

      tableBody.innerHTML = students
        .map((student) => {
          const cgpaMeta = getCgpaIndicator(student.cgpa);
          const attMeta = getAttendanceIndicator(student.attendance);
          const statusClass = getStatusBadgeClass(student.status);

          return `
            <tr>
              <td><strong>${escapeHtml(student.studentId)}</strong></td>
              <td>${escapeHtml(`${student.firstName} ${student.lastName}`)}</td>
              <td>${escapeHtml(student.email)}</td>
              <td>${escapeHtml(student.department)}</td>
              <td>Year ${escapeHtml(student.year)}</td>
              <td>Sem ${escapeHtml(student.semester)}</td>
              <td>
                <div><strong>${Number(student.cgpa).toFixed(2)}</strong></div>
                <span class="badge ${cgpaMeta.className}">${escapeHtml(cgpaMeta.label)}</span>
              </td>
              <td>
                <div><strong>${Number(student.attendance)}%</strong></div>
                <span class="badge ${attMeta.className}">${escapeHtml(attMeta.label)}</span>
              </td>
              <td><span class="badge ${statusClass}">${escapeHtml(student.status)}</span></td>
              <td>
                <div class="row-actions">
                  <a href="student-details.html?id=${encodeURIComponent(
                    student._id
                  )}" class="btn btn-secondary btn-sm">View</a>
                  <a href="edit-student.html?id=${encodeURIComponent(
                    student._id
                  )}" class="btn btn-secondary btn-sm">Edit</a>
                  <button type="button" class="btn btn-danger btn-sm delete-student-btn" data-id="${escapeHtml(
                    student._id
                  )}" data-name="${escapeHtml(
            `${student.firstName} ${student.lastName}`
          )}">Delete</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    } catch (err) {
      tableBody.innerHTML = `<tr><td colspan="10" class="empty-state" style="color: var(--danger);">${escapeHtml(
        err.message || 'Failed to load students.'
      )}</td></tr>`;
      showToast(err.message || 'Failed to load students.', 'error');
    }
  }

  tableBody.addEventListener('click', async (e) => {
    const deleteBtn = e.target.closest('.delete-student-btn');
    if (!deleteBtn) return;

    const studentId = deleteBtn.dataset.id;
    const studentName = deleteBtn.dataset.name;

    const confirmed = await showConfirmDialog({
      title: 'Delete Student Record',
      message: `Are you sure you want to permanently delete ${studentName}? This action cannot be undone.`,
      confirmText: 'Delete Student',
      danger: true,
    });

    if (!confirmed) return;

    try {
      await apiFetch(`/students/${encodeURIComponent(studentId)}`, { method: 'DELETE' });
      showToast(`${studentName} was deleted successfully.`, 'success');
      if (tableBody.querySelectorAll('tr').length === 1 && currentPage > 1) {
        currentPage -= 1;
      }
      await loadStudents();
    } catch (err) {
      showToast(err.message || 'Failed to delete student.', 'error');
    }
  });

  function applyFiltersFromStart() {
    currentPage = 1;
    loadStudents();
  }

  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyFiltersFromStart, 300);
  });

  [
    departmentFilter,
    yearFilter,
    semesterFilter,
    statusFilter,
    sortBySelect,
    sortOrderSelect,
    pageSizeSelect,
  ].forEach((el) => el.addEventListener('change', applyFiltersFromStart));

  document.getElementById('applyFiltersBtn').addEventListener('click', applyFiltersFromStart);

  document.getElementById('resetFiltersBtn').addEventListener('click', () => {
    searchInput.value = '';
    departmentFilter.value = '';
    yearFilter.value = '';
    semesterFilter.value = '';
    statusFilter.value = '';
    minCgpaFilter.value = '';
    maxCgpaFilter.value = '';
    minAttendanceFilter.value = '';
    maxAttendanceFilter.value = '';
    sortBySelect.value = 'createdAt';
    sortOrderSelect.value = 'desc';
    pageSizeSelect.value = '10';
    applyFiltersFromStart();
  });

  prevPageBtn.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      loadStudents();
    }
  });

  nextPageBtn.addEventListener('click', () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      loadStudents();
    }
  });

  document.getElementById('exportStudentsCsvBtn').addEventListener('click', async () => {
    try {
      const params = buildQueryParams({ page: '1', limit: '1000' });
      const response = await apiFetch(`/students?${params.toString()}`);
      const records = response.data || [];

      if (records.length === 0) {
        showToast('No student records to export for the current filters.', 'warning');
        return;
      }

      const headers = [
        'Student ID',
        'First Name',
        'Last Name',
        'Email',
        'Phone',
        'Gender',
        'Department',
        'Course',
        'Year',
        'Semester',
        'CGPA',
        'Attendance (%)',
        'Status',
        'Address',
      ];

      const rows = records.map((s) => [
        s.studentId,
        s.firstName,
        s.lastName,
        s.email,
        s.phone,
        s.gender,
        s.department,
        s.course,
        s.year,
        s.semester,
        s.cgpa,
        s.attendance,
        s.status,
        s.address || '',
      ]);

      exportToCsv('students_export.csv', headers, rows);
      showToast(`Exported ${records.length} student record(s) to CSV.`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to export students CSV.', 'error');
    }
  });

  await loadStudents();
});
