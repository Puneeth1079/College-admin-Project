const { Student, DEPARTMENTS, STUDENT_STATUSES } = require('../models/student');
const { Faculty } = require('../models/faculty');

/**
 * GET /api/dashboard/stats
 * Dynamically aggregate college statistics from MongoDB collections.
 */
const getDashboardStats = async (_req, res, next) => {
  try {
    const [
      studentAgg,
      facultyAgg,
      studentDeptAgg,
      facultyDeptAgg,
      studentYearAgg,
      studentStatusAgg,
      recentStudents,
      recentFaculty,
    ] = await Promise.all([
      Student.aggregate([
        {
          $group: {
            _id: null,
            totalStudents: { $sum: 1 },
            activeStudents: {
              $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] },
            },
            graduatedStudents: {
              $sum: { $cond: [{ $eq: ['$status', 'Graduated'] }, 1, 0] },
            },
            avgCgpa: { $avg: '$cgpa' },
            avgAttendance: { $avg: '$attendance' },
          },
        },
      ]),
      Faculty.aggregate([
        {
          $group: {
            _id: null,
            totalFaculty: { $sum: 1 },
            activeFaculty: {
              $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] },
            },
            facultyOnLeave: {
              $sum: { $cond: [{ $eq: ['$status', 'On Leave'] }, 1, 0] },
            },
          },
        },
      ]),
      Student.aggregate([
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Faculty.aggregate([
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Student.aggregate([
        { $group: { _id: '$year', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Student.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Student.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select('studentId firstName lastName department year cgpa attendance status createdAt'),
      Faculty.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select('facultyId firstName lastName department designation experience status createdAt'),
    ]);

    const studentSummary = studentAgg[0] || {
      totalStudents: 0,
      activeStudents: 0,
      graduatedStudents: 0,
      avgCgpa: 0,
      avgAttendance: 0,
    };

    const facultySummary = facultyAgg[0] || {
      totalFaculty: 0,
      activeFaculty: 0,
      facultyOnLeave: 0,
    };

    // Count distinct departments represented across student and faculty collections
    const representedDepartments = new Set([
      ...studentDeptAgg.map((d) => d._id).filter(Boolean),
      ...facultyDeptAgg.map((d) => d._id).filter(Boolean),
    ]);

    const studentDeptMap = new Map(studentDeptAgg.map((d) => [d._id, d.count]));
    const facultyDeptMap = new Map(facultyDeptAgg.map((d) => [d._id, d.count]));
    const yearMap = new Map(studentYearAgg.map((y) => [y._id, y.count]));
    const statusMap = new Map(studentStatusAgg.map((s) => [s._id, s.count]));

    const studentsByDepartment = DEPARTMENTS.map((dept) => ({
      department: dept,
      count: studentDeptMap.get(dept) || 0,
    }));

    const facultyByDepartment = DEPARTMENTS.map((dept) => ({
      department: dept,
      count: facultyDeptMap.get(dept) || 0,
    }));

    const studentsByYear = [1, 2, 3, 4].map((yr) => ({
      year: yr,
      label: `Year ${yr}`,
      count: yearMap.get(yr) || 0,
    }));

    const studentsByStatus = STUDENT_STATUSES.map((st) => ({
      status: st,
      count: statusMap.get(st) || 0,
    }));

    // Safely round averages, returning 0 when collections are empty
    const averageCgpa =
      studentSummary.totalStudents > 0 && Number.isFinite(studentSummary.avgCgpa)
        ? Number(studentSummary.avgCgpa.toFixed(2))
        : 0;

    const averageAttendance =
      studentSummary.totalStudents > 0 && Number.isFinite(studentSummary.avgAttendance)
        ? Number(studentSummary.avgAttendance.toFixed(2))
        : 0;

    return res.status(200).json({
      success: true,
      data: {
        totalStudents: studentSummary.totalStudents,
        totalFaculty: facultySummary.totalFaculty,
        totalDepartments: representedDepartments.size,
        activeStudents: studentSummary.activeStudents,
        graduatedStudents: studentSummary.graduatedStudents,
        activeFaculty: facultySummary.activeFaculty,
        facultyOnLeave: facultySummary.facultyOnLeave,
        averageCgpa,
        averageAttendance,
        studentsByDepartment,
        facultyByDepartment,
        studentsByYear,
        studentsByStatus,
        recentStudents,
        recentFaculty,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboardStats,
};
