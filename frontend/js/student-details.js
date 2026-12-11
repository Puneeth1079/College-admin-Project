document.addEventListener('DOMContentLoaded', async () => {
  const {
    initSidebar,
    requireAdminAuth,
    apiFetch,
    formatDate,
    formatDateTime,
    getInitials,
    getCgpaIndicator,
    getAttendanceIndicator,
    getStatusBadgeClass,
    showConfirmDialog,
    showToast,
    escapeHtml,
  } = window.CollegeAdmin;

  initSidebar('students');
  const user = await requireAdminAuth();
  if (!user) return;

  const loadingBox = document.getElementById('loadingBox');
  const detailsContent = document.getElementById('detailsContent');

  const params = new URLSearchParams(window.location.search);
  const recordId = params.get('id');

  if (!recordId) {
    loadingBox.innerHTML =
      '<p style="color: var(--danger);">Missing student ID parameter. <a href="students.html">Return to Students</a></p>';
    return;
  }

  try {
    const response = await apiFetch(`/students/${encodeURIComponent(recordId)}`);
    const s = response.data;

    const fullName = `${s.firstName} ${s.lastName}`;
    const cgpaMeta = getCgpaIndicator(s.cgpa);
    const attMeta = getAttendanceIndicator(s.attendance);
    const statusClass = getStatusBadgeClass(s.status);

    document.getElementById('profileAvatar').textContent = getInitials(s.firstName, s.lastName);
    document.getElementById('profileFullName').textContent = fullName;
    document.getElementById('profileStudentId').textContent = s.studentId;

    const statusBadge = document.getElementById('profileStatusBadge');
    statusBadge.className = `badge ${statusClass}`;
    statusBadge.textContent = s.status;

    const cgpaBadge = document.getElementById('profileCgpaBadge');
    cgpaBadge.className = `badge ${cgpaMeta.className}`;
    cgpaBadge.textContent = `CGPA: ${cgpaMeta.label}`;

    document.getElementById('editStudentLink').href = `edit-student.html?id=${encodeURIComponent(
      s._id
    )}`;

    document.getElementById('detailGender').textContent = s.gender || '—';
    document.getElementById('detailDob').textContent = formatDate(s.dateOfBirth);
    document.getElementById('detailEmail').textContent = s.email || '—';
    document.getElementById('detailPhone').textContent = s.phone || '—';
    document.getElementById('detailAddress').textContent = s.address || 'Not provided';

    document.getElementById('detailDepartment').textContent = s.department || '—';
    document.getElementById('detailCourse').textContent = s.course || '—';
    document.getElementById('detailYearSem').textContent = `Year ${s.year} / Semester ${s.semester}`;
    document.getElementById('detailCgpa').innerHTML = `${Number(s.cgpa).toFixed(
      2
    )} / 10 <span class="badge ${cgpaMeta.className}" style="margin-left: 0.4rem;">${escapeHtml(
      cgpaMeta.label
    )}</span>`;

    const attendanceVal = Math.max(0, Math.min(100, Number(s.attendance) || 0));
    document.getElementById('detailAttendanceText').innerHTML = `${attendanceVal}% <span class="badge ${
      attMeta.className
    }" style="margin-left: 0.4rem;">${escapeHtml(attMeta.label)}</span>`;

    const progressBar = document.getElementById('attendanceProgressBar');
    progressBar.style.width = `${attendanceVal}%`;
    progressBar.style.backgroundColor =
      attendanceVal >= 85 ? '#16a34a' : attendanceVal >= 75 ? '#d97706' : '#dc2626';

    document.getElementById('detailAdmissionDate').textContent = formatDate(s.admissionDate);
    document.getElementById('detailCreatedAt').textContent = formatDateTime(s.createdAt);
    document.getElementById('detailUpdatedAt').textContent = formatDateTime(s.updatedAt);

    document.getElementById('deleteStudentBtn').addEventListener('click', async () => {
      const confirmed = await showConfirmDialog({
        title: 'Delete Student Record',
        message: `Are you sure you want to permanently delete ${fullName}?`,
        confirmText: 'Delete Student',
        danger: true,
      });

      if (!confirmed) return;

      try {
        await apiFetch(`/students/${encodeURIComponent(s._id)}`, { method: 'DELETE' });
        showToast('Student deleted successfully.', 'success');
        window.location.href = 'students.html';
      } catch (err) {
        showToast(err.message || 'Failed to delete student.', 'error');
      }
    });

    loadingBox.classList.add('hidden');
    detailsContent.classList.remove('hidden');
  } catch (err) {
    loadingBox.innerHTML = `<p style="color: var(--danger);">${escapeHtml(
      err.message || 'Unable to load student profile.'
    )} <a href="students.html">Return to Students</a></p>`;
  }
});
