document.addEventListener('DOMContentLoaded', async () => {
  const {
    initSidebar,
    requireAdminAuth,
    apiFetch,
    populateSelect,
    formatDateInput,
    clearFormErrors,
    showFieldError,
    setButtonLoading,
    showToast,
    escapeHtml,
  } = window.CollegeAdmin;

  initSidebar('faculty');
  const user = await requireAdminAuth();
  if (!user) return;

  const { DEPARTMENTS, GENDERS, FACULTY_DESIGNATIONS, FACULTY_STATUSES } = window.APP_CONFIG;
  populateSelect(document.getElementById('department'), DEPARTMENTS, 'Select Department');
  populateSelect(document.getElementById('gender'), GENDERS, 'Select Gender');
  populateSelect(document.getElementById('designation'), FACULTY_DESIGNATIONS, 'Select Designation');
  populateSelect(document.getElementById('status'), FACULTY_STATUSES);

  const loadingBox = document.getElementById('loadingBox');
  const editCard = document.getElementById('editCard');
  const form = document.getElementById('editFacultyForm');
  const formAlert = document.getElementById('formAlert');
  const submitBtn = document.getElementById('submitBtn');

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

    document.getElementById('facultyId').value = f.facultyId || '';
    document.getElementById('firstName').value = f.firstName || '';
    document.getElementById('lastName').value = f.lastName || '';
    document.getElementById('email').value = f.email || '';
    document.getElementById('phone').value = f.phone || '';
    document.getElementById('gender').value = f.gender || '';
    document.getElementById('department').value = f.department || '';
    document.getElementById('designation').value = f.designation || '';
    document.getElementById('qualification').value = f.qualification || '';
    document.getElementById('specialization').value = f.specialization || '';
    document.getElementById('experience').value = f.experience ?? '';
    document.getElementById('joiningDate').value = formatDateInput(f.joiningDate);
    document.getElementById('salary').value = f.salary ?? '';
    document.getElementById('status').value = f.status || 'Active';
    document.getElementById('subjects').value = Array.isArray(f.subjects)
      ? f.subjects.join(', ')
      : '';

    loadingBox.classList.add('hidden');
    editCard.classList.remove('hidden');
  } catch (err) {
    loadingBox.innerHTML = `<p style="color: var(--danger);">${escapeHtml(
      err.message || 'Unable to load faculty record.'
    )} <a href="faculty.html">Return to Faculty</a></p>`;
    return;
  }

  function collectAndValidate() {
    clearFormErrors(form);
    formAlert.classList.add('hidden');
    formAlert.textContent = '';

    const subjects = document
      .getElementById('subjects')
      .value.split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const data = {
      facultyId: document.getElementById('facultyId').value.trim(),
      firstName: document.getElementById('firstName').value.trim(),
      lastName: document.getElementById('lastName').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      gender: document.getElementById('gender').value,
      department: document.getElementById('department').value,
      designation: document.getElementById('designation').value,
      qualification: document.getElementById('qualification').value.trim(),
      specialization: document.getElementById('specialization').value.trim(),
      experience: Number(document.getElementById('experience').value),
      joiningDate: document.getElementById('joiningDate').value,
      salary: Number(document.getElementById('salary').value),
      status: document.getElementById('status').value,
      subjects,
    };

    let valid = true;

    if (data.facultyId.length < 3) {
      showFieldError('facultyId', 'Faculty ID must be at least 3 characters.');
      valid = false;
    }
    if (!data.firstName) {
      showFieldError('firstName', 'First name is required.');
      valid = false;
    }
    if (!data.lastName) {
      showFieldError('lastName', 'Last name is required.');
      valid = false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      showFieldError('email', 'Please enter a valid email address.');
      valid = false;
    }
    const digits = data.phone.replace(/\D/g, '');
    if (!/^[+\d\s\-()]{7,20}$/.test(data.phone) || digits.length < 7 || digits.length > 15) {
      showFieldError('phone', 'Please enter a valid phone number (7 to 15 digits).');
      valid = false;
    }
    if (!data.department) {
      showFieldError('department', 'Please select a department.');
      valid = false;
    }
    if (!data.designation) {
      showFieldError('designation', 'Please select a designation.');
      valid = false;
    }
    if (!data.qualification) {
      showFieldError('qualification', 'Qualification is required.');
      valid = false;
    }
    const rawExp = document.getElementById('experience').value;
    if (rawExp === '' || !Number.isFinite(data.experience) || data.experience < 0) {
      showFieldError('experience', 'Experience must be a non-negative number.');
      valid = false;
    }
    if (!data.joiningDate) {
      showFieldError('joiningDate', 'Joining date is required.');
      valid = false;
    }
    const rawSalary = document.getElementById('salary').value;
    if (rawSalary === '' || !Number.isFinite(data.salary) || data.salary < 0) {
      showFieldError('salary', 'Salary must be a non-negative number.');
      valid = false;
    }

    return valid ? data : null;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = collectAndValidate();
    if (!payload) return;

    setButtonLoading(submitBtn, true, 'Saving Changes...');
    try {
      await apiFetch(`/faculty/${encodeURIComponent(recordId)}`, {
        method: 'PUT',
        body: payload,
      });
      showToast('Faculty record updated successfully!', 'success');
      window.location.href = `faculty-details.html?id=${encodeURIComponent(recordId)}`;
    } catch (err) {
      formAlert.textContent = err.message || 'Unable to update faculty record.';
      formAlert.classList.remove('hidden');
      showToast(err.message || 'Failed to update faculty.', 'error');
      setButtonLoading(submitBtn, false);
    }
  });
});
