document.addEventListener('DOMContentLoaded', async () => {
  const {
    initSidebar,
    requireAdminAuth,
    apiFetch,
    populateSelect,
    clearFormErrors,
    showFieldError,
    setButtonLoading,
    showToast,
  } = window.CollegeAdmin;

  initSidebar('add-faculty');
  const user = await requireAdminAuth();
  if (!user) return;

  const { DEPARTMENTS, GENDERS, FACULTY_DESIGNATIONS, FACULTY_STATUSES } = window.APP_CONFIG;
  populateSelect(document.getElementById('department'), DEPARTMENTS, 'Select Department');
  populateSelect(document.getElementById('gender'), GENDERS, 'Select Gender');
  populateSelect(document.getElementById('designation'), FACULTY_DESIGNATIONS, 'Select Designation');
  populateSelect(document.getElementById('status'), FACULTY_STATUSES);

  const form = document.getElementById('addFacultyForm');
  const formAlert = document.getElementById('formAlert');
  const submitBtn = document.getElementById('submitBtn');

  function collectAndValidate() {
    clearFormErrors(form);
    formAlert.classList.add('hidden');
    formAlert.textContent = '';

    const rawSubjects = document.getElementById('subjects').value;
    const subjects = rawSubjects
      .split(',')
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
    if (!data.gender) {
      showFieldError('gender', 'Please select a gender.');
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

    setButtonLoading(submitBtn, true, 'Saving Faculty...');
    try {
      await apiFetch('/faculty', { method: 'POST', body: payload });
      showToast('Faculty record created successfully!', 'success');
      window.location.href = 'faculty.html';
    } catch (err) {
      formAlert.textContent = err.message || 'Unable to create faculty record.';
      formAlert.classList.remove('hidden');
      showToast(err.message || 'Failed to create faculty.', 'error');
      setButtonLoading(submitBtn, false);
    }
  });
});
