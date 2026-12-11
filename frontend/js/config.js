(function () {
  const apiHost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? window.location.hostname
      : '127.0.0.1';

  window.APP_CONFIG = {
    API_BASE_URL: `http://${apiHost}:5001/api`,
    DEPARTMENTS: [
      'Computer Science and Engineering',
      'Information Technology',
      'Electronics and Communication Engineering',
      'Electrical and Electronics Engineering',
      'Mechanical Engineering',
      'Civil Engineering',
    ],
    GENDERS: ['Male', 'Female', 'Other', 'Prefer not to say'],
    STUDENT_STATUSES: ['Active', 'Graduated', 'Inactive'],
    FACULTY_DESIGNATIONS: [
      'Professor',
      'Associate Professor',
      'Assistant Professor',
      'Lecturer',
      'Head of Department',
    ],
    FACULTY_STATUSES: ['Active', 'On Leave', 'Inactive'],
  };
})();
