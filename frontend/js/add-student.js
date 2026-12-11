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

  initSidebar('add-student');
  const user = await requireAdminAuth();
  if (!user) return;

  const { DEPARTMENTS, GENDERS, STUDENT_STATUSES } = window.APP_CONFIG;
  populateSelect(document.getElementById('department'), DEPARTMENTS, 'Select Department');
  populateSelect(document.getElementById('gender'), GENDERS, 'Select Gender');
  populateSelect(document.getElementById('status'), STUDENT_STATUSES);

  const form = document.getElementById('addStudentForm');
  const formAlert = document.getElementById('formAlert');
  const submitBtn = document.getElementById('submitBtn');

  function collectAndValidate() {
    clearFormErrors(form);
    formAlert.classList.add('hidden');
    formAlert.textContent = '';

    const data = {
      studentId: document.getElementById('studentId').value.trim(),
      firstName: document.getElementById('firstName').value.trim(),
      lastName: document.getElementById('lastName').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      gender: document.getElementById('gender').value,
      dateOfBirth: document.getElementById('dateOfBirth').value,
      department: document.getElementById('department').value,
      course: document.getElementById('course').value.trim(),
      year: Number(document.getElementById('year').value),
      semester: Number(document.getElementById('semester').value),
      admissionDate: document.getElementById('admissionDate').value,
      cgpa: Number(document.getElementById('cgpa').value),
      attendance: Number(document.getElementById('attendance').value),
      address: document.getElementById('address').value.trim(),
      status: document.getElementById('status').value,
    };

    let valid = true;

    if (data.studentId.length < 3) {
      showFieldError('studentId', 'Student ID must be at least 3 characters.');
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
    if (!data.dateOfBirth || new Date(data.dateOfBirth) >= new Date()) {
      showFieldError('dateOfBirth', 'Date of birth must be a valid past date.');
      valid = false;
    }
    if (!data.department) {
      showFieldError('department', 'Please select a department.');
      valid = false;
    }
    if (!data.course) {
      showFieldError('course', 'Course is required.');
      valid = false;
    }
    if (!Number.isInteger(data.year) || data.year < 1 || data.year > 4) {
      showFieldError('year', 'Select an academic year between 1 and 4.');
      valid = false;
    }
    if (!Number.isInteger(data.semester) || data.semester < 1 || data.semester > 8) {
      showFieldError('semester', 'Select a semester between 1 and 8.');
      valid = false;
    }
    if (!data.admissionDate) {
      showFieldError('admissionDate', 'Admission date is required.');
      valid = false;
    }
    const rawCgpa = document.getElementById('cgpa').value;
    if (rawCgpa === '' || !Number.isFinite(data.cgpa) || data.cgpa < 0 || data.cgpa > 10) {
      showFieldError('cgpa', 'CGPA must be between 0 and 10.');
      valid = false;
    }
    const rawAtt = document.getElementById('attendance').value;
    if (rawAtt === '' || !Number.isFinite(data.attendance) || data.attendance < 0 || data.attendance > 100) {
      showFieldError('attendance', 'Attendance must be between 0 and 100.');
      valid = false;
    }

    return valid ? data : null;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = collectAndValidate();
    if (!payload) return;

    setButtonLoading(submitBtn, true, 'Saving Student...');
    try {
      await apiFetch('/students', { method: 'POST', body: payload });
      showToast('Student record created successfully!', 'success');
      window.location.href = 'students.html';
    } catch (err) {
      formAlert.textContent = err.message || 'Unable to create student record.';
      formAlert.classList.remove('hidden');
      showToast(err.message || 'Failed to create student.', 'error');
      setButtonLoading(submitBtn, false);
    }
  });
});
