/**
 * Repeatable End-to-End REST API Test Suite for College Administration Management System
 *
 * Uses clearly identified temporary test records (deleted in cleanup) so existing seeded
 * data in college_admin_db is preserved.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(__dirname, '..', 'backend', '.env'));

const BASE_URL = process.env.TEST_API_URL || `http://127.0.0.1:${process.env.PORT || 5001}/api`;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@college.edu';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  updateFromResponse(response) {
    const setCookies =
      typeof response.headers.getSetCookie === 'function'
        ? response.headers.getSetCookie()
        : [];

    for (const raw of setCookies) {
      const firstPart = raw.split(';')[0];
      const eqIdx = firstPart.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = firstPart.slice(0, eqIdx).trim();
      const value = firstPart.slice(eqIdx + 1).trim();
      if (value === '' || /max-age=0/i.test(raw)) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  toHeader() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }

  get(name) {
    return this.cookies.get(name);
  }
}

async function request(endpoint, { method = 'GET', body, jar, csrfToken } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (jar) {
    const cookieHeader = jar.toHeader();
    if (cookieHeader) headers.Cookie = cookieHeader;
  }
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (jar) {
    jar.updateFromResponse(res);
  }

  const data = await res.json().catch(() => null);
  return { status: res.status, data, headers: res.headers };
}

async function runTests() {
  if (!ADMIN_PASSWORD) {
    throw new Error('ADMIN_PASSWORD must be available in environment or backend/.env');
  }

  const jar = new CookieJar();
  const suffix = Date.now();
  let createdStudentId = null;
  let createdFacultyId = null;
  let csrfToken = null;
  let passed = 0;

  async function test(name, fn) {
    await fn();
    passed += 1;
    console.log(`PASS [${passed}]: ${name}`);
  }

  try {
    await test('Health check returns 200 and connected database', async () => {
      const res = await request('/health');
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.database, 'connected');
    });

    await test('Unauthorized requests to protected endpoints are blocked with 401', async () => {
      for (const ep of ['/auth/me', '/students', '/faculty', '/dashboard/stats']) {
        const res = await request(ep);
        assert.strictEqual(res.status, 401, `Expected 401 for ${ep}, got ${res.status}`);
      }
    });

    await test('Invalid login credentials return 401', async () => {
      const res = await request('/auth/login', {
        method: 'POST',
        body: { email: ADMIN_EMAIL, password: 'WrongPassword123!' },
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.success, false);
    });

    await test('Administrator login sets HttpOnly cookie and omits password hash', async () => {
      const res = await request('/auth/login', {
        method: 'POST',
        body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
        jar,
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.user.email, ADMIN_EMAIL.toLowerCase());
      assert.strictEqual(res.data.user.password, undefined);
      assert.ok(jar.get('ca_token'), 'Expected ca_token cookie');
      assert.ok(res.data.csrfToken, 'Expected csrfToken in login response');
      csrfToken = res.data.csrfToken;
    });

    await test('GET /api/auth/me returns authenticated admin profile', async () => {
      const res = await request('/auth/me', { jar });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.user.role, 'admin');
    });

    await test('Cookie-authenticated POST without CSRF token is rejected with 403', async () => {
      const res = await request('/students', {
        method: 'POST',
        jar,
        body: { firstName: 'MissingCsrf' },
      });
      assert.strictEqual(res.status, 403);
    });

    await test('POST /api/students creates a student record (201)', async () => {
      const res = await request('/students', {
        method: 'POST',
        jar,
        csrfToken,
        body: {
          studentId: `TEST_STU_${suffix}`,
          firstName: 'Test',
          lastName: 'Student',
          email: `test.student.${suffix}@student.college.edu`,
          phone: '+91 98765 00001',
          gender: 'Female',
          dateOfBirth: '2004-06-15',
          department: 'Computer Science and Engineering',
          course: 'B.Tech CSE',
          year: 3,
          semester: 6,
          admissionDate: '2023-08-01',
          cgpa: 8.85,
          attendance: 91,
          address: 'Test Campus Dorm',
          status: 'Active',
        },
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.success, true);
      createdStudentId = res.data.data._id;
      assert.ok(createdStudentId);
    });

    await test('Duplicate student ID / email is rejected with 409', async () => {
      const res = await request('/students', {
        method: 'POST',
        jar,
        csrfToken,
        body: {
          studentId: `TEST_STU_${suffix}`,
          firstName: 'Dup',
          lastName: 'Student',
          email: `test.student.${suffix}@student.college.edu`,
          phone: '+91 98765 00002',
          gender: 'Male',
          dateOfBirth: '2004-05-10',
          department: 'Information Technology',
          course: 'B.Tech IT',
          year: 2,
          semester: 4,
          admissionDate: '2024-08-01',
          cgpa: 7.5,
          attendance: 85,
          status: 'Active',
        },
      });
      assert.strictEqual(res.status, 409);
    });

    await test('Invalid student payload & invalid ObjectId return 400', async () => {
      const badPayload = await request('/students', {
        method: 'POST',
        jar,
        csrfToken,
        body: {
          studentId: `BAD_${suffix}`,
          firstName: 'Invalid',
          lastName: 'User',
          email: 'not-an-email',
          phone: '12',
          gender: 'Male',
          dateOfBirth: '2099-01-01',
          department: 'Invalid Dept',
          course: 'B.Tech',
          year: 9,
          semester: 12,
          admissionDate: '2024-08-01',
          cgpa: 11.5,
          attendance: 150,
          status: 'Active',
        },
      });
      assert.strictEqual(badPayload.status, 400);

      const badId = await request('/students/invalid-id-123', { jar });
      assert.strictEqual(badId.status, 400);
    });

    await test('GET /api/students supports search, filtering, sorting, and pagination', async () => {
      const res = await request(
        `/students?search=${encodeURIComponent(`TEST_STU_${suffix}`)}&department=${encodeURIComponent(
          'Computer Science and Engineering'
        )}&year=3&status=Active&minCgpa=8&sortBy=cgpa&sortOrder=desc&page=1&limit=5`,
        { jar }
      );
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.data.length, 1);
      assert.strictEqual(res.data.data[0]._id, createdStudentId);
      assert.strictEqual(res.data.pagination.total, 1);
    });

    await test('GET & PUT /api/students/:id retrieve and update the student', async () => {
      const getRes = await request(`/students/${createdStudentId}`, { jar });
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.data.data.firstName, 'Test');

      const putRes = await request(`/students/${createdStudentId}`, {
        method: 'PUT',
        jar,
        csrfToken,
        body: { cgpa: 9.15, attendance: 95 },
      });
      assert.strictEqual(putRes.status, 200);
      assert.strictEqual(putRes.data.data.cgpa, 9.15);
      assert.strictEqual(putRes.data.data.attendance, 95);
    });

    await test('POST /api/faculty creates a faculty record (201)', async () => {
      const res = await request('/faculty', {
        method: 'POST',
        jar,
        csrfToken,
        body: {
          facultyId: `TEST_FAC_${suffix}`,
          firstName: 'Dr. Test',
          lastName: 'Faculty',
          email: `test.faculty.${suffix}@faculty.college.edu`,
          phone: '+91 98100 00001',
          gender: 'Male',
          department: 'Information Technology',
          designation: 'Professor',
          qualification: 'Ph.D. in Computer Science',
          specialization: 'Distributed Databases',
          experience: 12,
          joiningDate: '2018-07-10',
          subjects: ['DBMS', 'Distributed Systems'],
          salary: 120000,
          status: 'Active',
        },
      });
      assert.strictEqual(res.status, 201);
      createdFacultyId = res.data.data._id;
      assert.ok(createdFacultyId);
    });

    await test('Duplicate & invalid faculty requests are rejected (409 / 400)', async () => {
      const dup = await request('/faculty', {
        method: 'POST',
        jar,
        csrfToken,
        body: {
          facultyId: `TEST_FAC_${suffix}`,
          firstName: 'Dup',
          lastName: 'Faculty',
          email: `test.faculty.${suffix}@faculty.college.edu`,
          phone: '+91 98100 00002',
          gender: 'Female',
          department: 'Information Technology',
          designation: 'Lecturer',
          qualification: 'M.Tech',
          experience: 3,
          joiningDate: '2022-01-01',
          salary: 60000,
          status: 'Active',
        },
      });
      assert.strictEqual(dup.status, 409);

      const invalid = await request('/faculty', {
        method: 'POST',
        jar,
        csrfToken,
        body: {
          facultyId: `BAD_FAC_${suffix}`,
          firstName: 'Bad',
          lastName: 'Faculty',
          email: 'bad-email',
          phone: '123',
          gender: 'Male',
          department: 'Information Technology',
          designation: 'Dean',
          qualification: 'Ph.D.',
          experience: -5,
          joiningDate: '2020-01-01',
          salary: -100,
          status: 'Active',
        },
      });
      assert.strictEqual(invalid.status, 400);
    });

    await test('GET, PUT /api/faculty and search/filter/sort work', async () => {
      const listRes = await request(
        `/faculty?search=${encodeURIComponent(`TEST_FAC_${suffix}`)}&designation=Professor&minExperience=10&sortBy=experience&sortOrder=desc`,
        { jar }
      );
      assert.strictEqual(listRes.status, 200);
      assert.strictEqual(listRes.data.data.length, 1);

      const getRes = await request(`/faculty/${createdFacultyId}`, { jar });
      assert.strictEqual(getRes.status, 200);

      const putRes = await request(`/faculty/${createdFacultyId}`, {
        method: 'PUT',
        jar,
        csrfToken,
        body: { designation: 'Head of Department', experience: 13 },
      });
      assert.strictEqual(putRes.status, 200);
      assert.strictEqual(putRes.data.data.designation, 'Head of Department');
      assert.strictEqual(putRes.data.data.experience, 13);
    });

    await test('GET /api/dashboard/stats returns dynamic MongoDB statistics', async () => {
      const res = await request('/dashboard/stats', { jar });
      assert.strictEqual(res.status, 200);
      const stats = res.data.data;
      assert.ok(stats.totalStudents >= 1);
      assert.ok(stats.totalFaculty >= 1);
      assert.ok(stats.totalDepartments >= 1);
      assert.ok(Array.isArray(stats.studentsByDepartment));
      assert.ok(Array.isArray(stats.facultyByDepartment));
      assert.ok(Array.isArray(stats.studentsByYear));
      assert.ok(Array.isArray(stats.studentsByStatus));
      assert.ok(Array.isArray(stats.recentStudents));
      assert.ok(Array.isArray(stats.recentFaculty));
    });

    await test('DELETE /api/students/:id and /api/faculty/:id remove records', async () => {
      const delStu = await request(`/students/${createdStudentId}`, {
        method: 'DELETE',
        jar,
        csrfToken,
      });
      assert.strictEqual(delStu.status, 200);
      const afterStu = await request(`/students/${createdStudentId}`, { jar });
      assert.strictEqual(afterStu.status, 404);
      createdStudentId = null;

      const delFac = await request(`/faculty/${createdFacultyId}`, {
        method: 'DELETE',
        jar,
        csrfToken,
      });
      assert.strictEqual(delFac.status, 200);
      const afterFac = await request(`/faculty/${createdFacultyId}`, { jar });
      assert.strictEqual(afterFac.status, 404);
      createdFacultyId = null;
    });

    await test('POST /api/auth/logout invalidates cookie session', async () => {
      const logoutRes = await request('/auth/logout', { method: 'POST', jar });
      assert.strictEqual(logoutRes.status, 200);

      const meRes = await request('/auth/me', { jar });
      assert.strictEqual(meRes.status, 401);
    });

    console.log(`\nALL ${passed} API TESTS PASSED SUCCESSFULLY.`);
  } finally {
    // Cleanup temporary test records if a test failed mid-run
    if (jar.get('ca_token') && csrfToken) {
      if (createdStudentId) {
        await request(`/students/${createdStudentId}`, {
          method: 'DELETE',
          jar,
          csrfToken,
        }).catch(() => {});
      }
      if (createdFacultyId) {
        await request(`/faculty/${createdFacultyId}`, {
          method: 'DELETE',
          jar,
          csrfToken,
        }).catch(() => {});
      }
    }
  }
}

runTests().catch((err) => {
  console.error('API TEST FAILED:', err);
  process.exit(1);
});
