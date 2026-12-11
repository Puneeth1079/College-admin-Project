document.addEventListener('DOMContentLoaded', async () => {
  const {
    initSidebar,
    requireAdminAuth,
    apiFetch,
    populateSelect,
    escapeHtml,
    getStatusBadgeClass,
    exportToCsv,
    showToast,
    showConfirmDialog,
  } = window.CollegeAdmin;

  initSidebar('faculty');
  const user = await requireAdminAuth();
  if (!user) return;

  const { DEPARTMENTS, FACULTY_DESIGNATIONS, FACULTY_STATUSES } = window.APP_CONFIG;

  const searchInput = document.getElementById('searchInput');
  const departmentFilter = document.getElementById('departmentFilter');
  const designationFilter = document.getElementById('designationFilter');
  const statusFilter = document.getElementById('statusFilter');
  const minExpFilter = document.getElementById('minExpFilter');
  const maxExpFilter = document.getElementById('maxExpFilter');
  const sortBySelect = document.getElementById('sortBySelect');
  const sortOrderSelect = document.getElementById('sortOrderSelect');
  const pageSizeSelect = document.getElementById('pageSizeSelect');

  const tableBody = document.getElementById('facultyTableBody');
  const recordsCountLabel = document.getElementById('recordsCountLabel');
  const paginationInfo = document.getElementById('paginationInfo');
  const prevPageBtn = document.getElementById('prevPageBtn');
  const nextPageBtn = document.getElementById('nextPageBtn');

  populateSelect(departmentFilter, DEPARTMENTS, 'All Departments');
  populateSelect(designationFilter, FACULTY_DESIGNATIONS, 'All Designations');
  populateSelect(statusFilter, FACULTY_STATUSES, 'All Statuses');

  let currentPage = 1;
  let totalPages = 1;
  let debounceTimer = null;

  function buildQueryParams(overrides = {}) {
    const params = new URLSearchParams();
    const values = {
      search: searchInput.value.trim(),
      department: departmentFilter.value,
      designation: designationFilter.value,
      status: statusFilter.value,
      minExperience: minExpFilter.value.trim(),
      maxExperience: maxExpFilter.value.trim(),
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

  async function loadFaculty() {
    tableBody.innerHTML =
      '<tr><td colspan="9" class="loading-state"><span class="spinner" aria-hidden="true"></span></td></tr>';

    try {
      const params = buildQueryParams();
      const response = await apiFetch(`/faculty?${params.toString()}`);
      const facultyList = response.data || [];
      const pagination = response.pagination || { total: 0, page: 1, totalPages: 1 };

      currentPage = pagination.page;
      totalPages = pagination.totalPages;

      recordsCountLabel.textContent = `Showing ${facultyList.length} of ${pagination.total} matching faculty member${
        pagination.total === 1 ? '' : 's'
      }`;
      paginationInfo.textContent = `Page ${currentPage} of ${totalPages}`;
      prevPageBtn.disabled = currentPage <= 1;
      nextPageBtn.disabled = currentPage >= totalPages;

      if (facultyList.length === 0) {
        tableBody.innerHTML =
          '<tr><td colspan="9" class="empty-state">No faculty members match your current search or filter criteria.</td></tr>';
        return;
      }

      tableBody.innerHTML = facultyList
        .map((member) => {
          const isHod = member.designation === 'Head of Department';
          const statusClass = getStatusBadgeClass(member.status);
          const expYears = Number(member.experience);
          const expLabel = `${expYears} ${expYears === 1 ? 'year' : 'years'}`;

          return `
            <tr>
              <td><strong>${escapeHtml(member.facultyId)}</strong></td>
              <td>${escapeHtml(`${member.firstName} ${member.lastName}`)}</td>
              <td>${escapeHtml(member.email)}</td>
              <td>${escapeHtml(member.department)}</td>
              <td>
                ${
                  isHod
                    ? `<span class="badge badge-hod">${escapeHtml(member.designation)}</span>`
                    : escapeHtml(member.designation)
                }
              </td>
              <td>${escapeHtml(member.qualification)}</td>
              <td><strong>${escapeHtml(expLabel)}</strong></td>
              <td><span class="badge ${statusClass}">${escapeHtml(member.status)}</span></td>
              <td>
                <div class="row-actions">
                  <a href="faculty-details.html?id=${encodeURIComponent(
                    member._id
                  )}" class="btn btn-secondary btn-sm">View</a>
                  <a href="edit-faculty.html?id=${encodeURIComponent(
                    member._id
                  )}" class="btn btn-secondary btn-sm">Edit</a>
                  <button type="button" class="btn btn-danger btn-sm delete-faculty-btn" data-id="${escapeHtml(
                    member._id
                  )}" data-name="${escapeHtml(
            `${member.firstName} ${member.lastName}`
          )}">Delete</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    } catch (err) {
      tableBody.innerHTML = `<tr><td colspan="9" class="empty-state" style="color: var(--danger);">${escapeHtml(
        err.message || 'Failed to load faculty records.'
      )}</td></tr>`;
      showToast(err.message || 'Failed to load faculty records.', 'error');
    }
  }

  tableBody.addEventListener('click', async (e) => {
    const deleteBtn = e.target.closest('.delete-faculty-btn');
    if (!deleteBtn) return;

    const recordId = deleteBtn.dataset.id;
    const fullName = deleteBtn.dataset.name;

    const confirmed = await showConfirmDialog({
      title: 'Delete Faculty Record',
      message: `Are you sure you want to permanently delete ${fullName}? This action cannot be undone.`,
      confirmText: 'Delete Faculty',
      danger: true,
    });

    if (!confirmed) return;

    try {
      await apiFetch(`/faculty/${encodeURIComponent(recordId)}`, { method: 'DELETE' });
      showToast(`${fullName} was deleted successfully.`, 'success');
      if (tableBody.querySelectorAll('tr').length === 1 && currentPage > 1) {
        currentPage -= 1;
      }
      await loadFaculty();
    } catch (err) {
      showToast(err.message || 'Failed to delete faculty member.', 'error');
    }
  });

  function applyFiltersFromStart() {
    currentPage = 1;
    loadFaculty();
  }

  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyFiltersFromStart, 300);
  });

  [
    departmentFilter,
    designationFilter,
    statusFilter,
    sortBySelect,
    sortOrderSelect,
    pageSizeSelect,
  ].forEach((el) => el.addEventListener('change', applyFiltersFromStart));

  document.getElementById('applyFiltersBtn').addEventListener('click', applyFiltersFromStart);

  document.getElementById('resetFiltersBtn').addEventListener('click', () => {
    searchInput.value = '';
    departmentFilter.value = '';
    designationFilter.value = '';
    statusFilter.value = '';
    minExpFilter.value = '';
    maxExpFilter.value = '';
    sortBySelect.value = 'createdAt';
    sortOrderSelect.value = 'desc';
    pageSizeSelect.value = '10';
    applyFiltersFromStart();
  });

  prevPageBtn.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      loadFaculty();
    }
  });

  nextPageBtn.addEventListener('click', () => {
    if (currentPage < totalPages) {
      currentPage += 1;
      loadFaculty();
    }
  });

  document.getElementById('exportFacultyCsvBtn').addEventListener('click', async () => {
    try {
      const params = buildQueryParams({ page: '1', limit: '1000' });
      const response = await apiFetch(`/faculty?${params.toString()}`);
      const records = response.data || [];

      if (records.length === 0) {
        showToast('No faculty records to export for the current filters.', 'warning');
        return;
      }

      const headers = [
        'Faculty ID',
        'First Name',
        'Last Name',
        'Email',
        'Phone',
        'Gender',
        'Department',
        'Designation',
        'Qualification',
        'Specialization',
        'Experience (Years)',
        'Subjects',
        'Salary',
        'Status',
      ];

      const rows = records.map((f) => [
        f.facultyId,
        f.firstName,
        f.lastName,
        f.email,
        f.phone,
        f.gender,
        f.department,
        f.designation,
        f.qualification,
        f.specialization || '',
        f.experience,
        (f.subjects || []).join('; '),
        f.salary,
        f.status,
      ]);

      exportToCsv('faculty_export.csv', headers, rows);
      showToast(`Exported ${records.length} faculty record(s) to CSV.`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to export faculty CSV.', 'error');
    }
  });

  await loadFaculty();
});
