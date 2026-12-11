document.addEventListener('DOMContentLoaded', async () => {
  const {
    initSidebar,
    requireAdminAuth,
    apiFetch,
    formatDate,
    formatDateTime,
    getInitials,
    getStatusBadgeClass,
    showConfirmDialog,
    showToast,
    escapeHtml,
  } = window.CollegeAdmin;

  initSidebar('faculty');
  const user = await requireAdminAuth();
  if (!user) return;

  const loadingBox = document.getElementById('loadingBox');
  const detailsContent = document.getElementById('detailsContent');

  const params = new URLSearchParams(window.location.search);
  const recordId = params.get('id');

  if (!recordId) {
    loadingBox.innerHTML =
      '<p style="color: var(--danger);">Missing faculty ID parameter. <a href="faculty.html">Return to Faculty</a></p>';
    return;
  }

  try {
    const response = await apiFetch(`/faculty/${encodeURIComponent(recordId)}`);
    const f = response.data;

    const fullName = `${f.firstName} ${f.lastName}`;
    const isHod = f.designation === 'Head of Department';
    const statusClass = getStatusBadgeClass(f.status);

    document.getElementById('profileAvatar').textContent = getInitials(f.firstName, f.lastName);
    document.getElementById('profileFullName').textContent = fullName;
    document.getElementById('profileFacultyId').textContent = f.facultyId;

    const statusBadge = document.getElementById('profileStatusBadge');
    statusBadge.className = `badge ${statusClass}`;
    statusBadge.textContent = f.status;

    const designationBadge = document.getElementById('profileDesignationBadge');
    designationBadge.className = `badge ${isHod ? 'badge-hod' : 'badge-neutral'}`;
    designationBadge.textContent = f.designation;

    document.getElementById('editFacultyLink').href = `edit-faculty.html?id=${encodeURIComponent(
      f._id
    )}`;

    document.getElementById('detailGender').textContent = f.gender || '—';
    document.getElementById('detailEmail').textContent = f.email || '—';
    document.getElementById('detailPhone').textContent = f.phone || '—';
    document.getElementById('detailQualification').textContent = f.qualification || '—';
    document.getElementById('detailSpecialization').textContent =
      f.specialization || 'Not specified';

    const subjectsContainer = document.getElementById('detailSubjects');
    if (Array.isArray(f.subjects) && f.subjects.length > 0) {
      subjectsContainer.innerHTML = f.subjects
        .map((sub) => `<span class="subject-chip">${escapeHtml(sub)}</span>`)
        .join('');
    } else {
      subjectsContainer.innerHTML = '<span style="color: var(--text-muted);">None listed</span>';
    }

    document.getElementById('detailDepartment').textContent = f.department || '—';
    document.getElementById('detailDesignation').innerHTML = isHod
      ? `<span class="badge badge-hod">${escapeHtml(f.designation)}</span>`
      : escapeHtml(f.designation || '—');

    const expYears = Number(f.experience);
    document.getElementById('detailExperience').textContent = `${expYears} ${
      expYears === 1 ? 'year' : 'years'
    }`;
    document.getElementById('detailJoiningDate').textContent = formatDate(f.joiningDate);
    document.getElementById('detailSalary').textContent = Number(f.salary).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });
    document.getElementById('detailCreatedAt').textContent = formatDateTime(f.createdAt);
    document.getElementById('detailUpdatedAt').textContent = formatDateTime(f.updatedAt);

    document.getElementById('deleteFacultyBtn').addEventListener('click', async () => {
      const confirmed = await showConfirmDialog({
        title: 'Delete Faculty Record',
        message: `Are you sure you want to permanently delete ${fullName}?`,
        confirmText: 'Delete Faculty',
        danger: true,
      });

      if (!confirmed) return;

      try {
        await apiFetch(`/faculty/${encodeURIComponent(f._id)}`, { method: 'DELETE' });
        showToast('Faculty deleted successfully.', 'success');
        window.location.href = 'faculty.html';
      } catch (err) {
        showToast(err.message || 'Failed to delete faculty.', 'error');
      }
    });

    loadingBox.classList.add('hidden');
    detailsContent.classList.remove('hidden');
  } catch (err) {
    loadingBox.innerHTML = `<p style="color: var(--danger);">${escapeHtml(
      err.message || 'Unable to load faculty profile.'
    )} <a href="faculty.html">Return to Faculty</a></p>`;
  }
});
