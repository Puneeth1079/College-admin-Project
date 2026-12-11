document.addEventListener('DOMContentLoaded', async () => {
  const {
    initSidebar,
    requireAdminAuth,
    apiFetch,
    escapeHtml,
    getStatusBadgeClass,
    showToast,
  } = window.CollegeAdmin;

  initSidebar('dashboard');
  const user = await requireAdminAuth();
  if (!user) return;

  const loadingEl = document.getElementById('dashboardLoading');
  const contentEl = document.getElementById('dashboardContent');

  let latestStats = null;
  const chartInstances = {};

  function shortenDepartment(name) {
    const map = {
      'Computer Science and Engineering': 'CSE',
      'Information Technology': 'IT',
      'Electronics and Communication Engineering': 'ECE',
      'Electrical and Electronics Engineering': 'EEE',
      'Mechanical Engineering': 'MECH',
      'Civil Engineering': 'CIVIL',
    };
    return map[name] || name;
  }

  function destroyCharts() {
    Object.keys(chartInstances).forEach((key) => {
      if (chartInstances[key]) {
        chartInstances[key].destroy();
        delete chartInstances[key];
      }
    });
  }

  function renderCharts(stats) {
    if (typeof window.Chart === 'undefined') {
      return;
    }

    destroyCharts();

    const styles = getComputedStyle(document.documentElement);
    const textColor = styles.getPropertyValue('--text-secondary').trim() || '#475569';
    const gridColor = styles.getPropertyValue('--border-color').trim() || '#dce4ef';

    const studentDeptLabels = stats.studentsByDepartment.map((item) =>
      shortenDepartment(item.department)
    );
    const studentDeptCounts = stats.studentsByDepartment.map((item) => item.count);

    chartInstances.studentsDept = new window.Chart(
      document.getElementById('studentsByDeptChart'),
      {
        type: 'bar',
        data: {
          labels: studentDeptLabels,
          datasets: [
            {
              label: 'Students',
              data: studentDeptCounts,
              backgroundColor: '#2563eb',
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: textColor }, grid: { display: false } },
            y: {
              beginAtZero: true,
              ticks: { precision: 0, color: textColor },
              grid: { color: gridColor },
            },
          },
        },
      }
    );

    const facultyDeptLabels = stats.facultyByDepartment.map((item) =>
      shortenDepartment(item.department)
    );
    const facultyDeptCounts = stats.facultyByDepartment.map((item) => item.count);

    chartInstances.facultyDept = new window.Chart(
      document.getElementById('facultyByDeptChart'),
      {
        type: 'bar',
        data: {
          labels: facultyDeptLabels,
          datasets: [
            {
              label: 'Faculty',
              data: facultyDeptCounts,
              backgroundColor: '#0f766e',
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: textColor }, grid: { display: false } },
            y: {
              beginAtZero: true,
              ticks: { precision: 0, color: textColor },
              grid: { color: gridColor },
            },
          },
        },
      }
    );

    chartInstances.studentsYear = new window.Chart(
      document.getElementById('studentsByYearChart'),
      {
        type: 'doughnut',
        data: {
          labels: stats.studentsByYear.map((item) => item.label),
          datasets: [
            {
              data: stats.studentsByYear.map((item) => item.count),
              backgroundColor: ['#1e497a', '#2563eb', '#0ea5e9', '#38bdf8'],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { color: textColor } },
          },
        },
      }
    );

    chartInstances.studentsStatus = new window.Chart(
      document.getElementById('studentsByStatusChart'),
      {
        type: 'pie',
        data: {
          labels: stats.studentsByStatus.map((item) => item.status),
          datasets: [
            {
              data: stats.studentsByStatus.map((item) => item.count),
              backgroundColor: ['#16a34a', '#2563eb', '#dc2626'],
              borderWidth: 0,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { color: textColor } },
          },
        },
      }
    );
  }

  function renderRecentTables(stats) {
    const studentsBody = document.getElementById('recentStudentsBody');
    const facultyBody = document.getElementById('recentFacultyBody');

    if (!stats.recentStudents.length) {
      studentsBody.innerHTML =
        '<tr><td colspan="5" class="empty-state">No student records available yet.</td></tr>';
    } else {
      studentsBody.innerHTML = stats.recentStudents
        .map(
          (s) => `
          <tr>
            <td><a href="student-details.html?id=${encodeURIComponent(s._id)}">${escapeHtml(
            s.studentId
          )}</a></td>
            <td>${escapeHtml(`${s.firstName} ${s.lastName}`)}</td>
            <td>${escapeHtml(shortenDepartment(s.department))}</td>
            <td>${Number(s.cgpa).toFixed(2)}</td>
            <td><span class="badge ${getStatusBadgeClass(s.status)}">${escapeHtml(
            s.status
          )}</span></td>
          </tr>
        `
        )
        .join('');
    }

    if (!stats.recentFaculty.length) {
      facultyBody.innerHTML =
        '<tr><td colspan="5" class="empty-state">No faculty records available yet.</td></tr>';
    } else {
      facultyBody.innerHTML = stats.recentFaculty
        .map(
          (f) => `
          <tr>
            <td><a href="faculty-details.html?id=${encodeURIComponent(f._id)}">${escapeHtml(
            f.facultyId
          )}</a></td>
            <td>${escapeHtml(`${f.firstName} ${f.lastName}`)}</td>
            <td>${escapeHtml(f.designation)}</td>
            <td>${Number(f.experience)} yrs</td>
            <td><span class="badge ${getStatusBadgeClass(f.status)}">${escapeHtml(
            f.status
          )}</span></td>
          </tr>
        `
        )
        .join('');
    }
  }

  try {
    const response = await apiFetch('/dashboard/stats');
    const stats = response.data;
    latestStats = stats;

    document.getElementById('statTotalStudents').textContent = stats.totalStudents;
    document.getElementById('statGraduatedSub').textContent = `${stats.graduatedStudents} graduated`;
    document.getElementById('statTotalFaculty').textContent = stats.totalFaculty;
    document.getElementById('statFacultySub').textContent = `${stats.activeFaculty} active • ${stats.facultyOnLeave} on leave`;
    document.getElementById('statTotalDepartments').textContent = stats.totalDepartments;
    document.getElementById('statActiveStudents').textContent = stats.activeStudents;
    document.getElementById('statAverageCgpa').textContent = Number(stats.averageCgpa).toFixed(2);
    document.getElementById('statAverageAttendance').textContent = `${Number(
      stats.averageAttendance
    ).toFixed(1)}%`;

    renderRecentTables(stats);
    loadingEl.classList.add('hidden');
    contentEl.classList.remove('hidden');
    renderCharts(stats);

    window.addEventListener('themechange', () => {
      if (latestStats) renderCharts(latestStats);
    });
  } catch (err) {
    loadingEl.innerHTML = `<p style="color: var(--danger);">${escapeHtml(
      err.message || 'Unable to load dashboard statistics.'
    )}</p>`;
    showToast(err.message || 'Failed to load dashboard statistics.', 'error');
  }
});
