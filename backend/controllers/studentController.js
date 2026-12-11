const mongoose = require('mongoose');
const {
  Student,
  DEPARTMENTS,
  STUDENT_STATUSES,
} = require('../models/student');
const { AppError } = require('../middleware/errorMiddleware');

const ALLOWED_STUDENT_FIELDS = [
  'studentId',
  'firstName',
  'lastName',
  'email',
  'phone',
  'gender',
  'dateOfBirth',
  'department',
  'course',
  'year',
  'semester',
  'admissionDate',
  'cgpa',
  'attendance',
  'address',
  'status',
];

const ALLOWED_SORT_FIELDS = new Set([
  'createdAt',
  'updatedAt',
  'studentId',
  'firstName',
  'lastName',
  'department',
  'year',
  'semester',
  'cgpa',
  'attendance',
  'admissionDate',
  'status',
]);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function pickAllowedFields(body, allowedList) {
  const result = {};
  if (!body || typeof body !== 'object') return result;

  for (const field of allowedList) {
    if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
      result[field] = body[field];
    }
  }
  return result;
}

function parseOptionalNumber(rawValue, fieldName, { min, max, integer = false } = {}) {
  if (rawValue === undefined || rawValue === '') return undefined;
  const num = Number(rawValue);
  if (!Number.isFinite(num)) {
    throw new AppError(`${fieldName} must be a valid number.`, 400);
  }
  if (integer && !Number.isInteger(num)) {
    throw new AppError(`${fieldName} must be a whole number.`, 400);
  }
  if (min !== undefined && num < min) {
    throw new AppError(`${fieldName} cannot be less than ${min}.`, 400);
  }
  if (max !== undefined && num > max) {
    throw new AppError(`${fieldName} cannot exceed ${max}.`, 400);
  }
  return num;
}

/**
 * POST /api/students
 * Create a new student record.
 */
const createStudent = async (req, res, next) => {
  try {
    const payload = pickAllowedFields(req.body, ALLOWED_STUDENT_FIELDS);
    const student = await Student.create(payload);

    return res.status(201).json({
      success: true,
      message: 'Student created successfully.',
      data: student,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/students
 * Retrieve students with search, filtering, sorting, and pagination.
 */
const getAllStudents = async (req, res, next) => {
  try {
    const {
      search,
      department,
      year,
      semester,
      status,
      minCgpa,
      maxCgpa,
      minAttendance,
      maxAttendance,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = '1',
      limit = '10',
    } = req.query;

    const filter = {};

    if (search && typeof search === 'string' && search.trim()) {
      const safeTerm = escapeRegex(search.trim());
      const regex = new RegExp(safeTerm, 'i');
      filter.$or = [
        { studentId: regex },
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        {
          $expr: {
            $regexMatch: {
              input: { $concat: ['$firstName', ' ', '$lastName'] },
              regex: safeTerm,
              options: 'i',
            },
          },
        },
      ];
    }

    if (department) {
      if (!DEPARTMENTS.includes(department)) {
        throw new AppError('Invalid department filter.', 400);
      }
      filter.department = department;
    }

    if (status) {
      if (!STUDENT_STATUSES.includes(status)) {
        throw new AppError('Invalid status filter.', 400);
      }
      filter.status = status;
    }

    const parsedYear = parseOptionalNumber(year, 'Year', { min: 1, max: 4, integer: true });
    if (parsedYear !== undefined) filter.year = parsedYear;

    const parsedSemester = parseOptionalNumber(semester, 'Semester', {
      min: 1,
      max: 8,
      integer: true,
    });
    if (parsedSemester !== undefined) filter.semester = parsedSemester;

    const parsedMinCgpa = parseOptionalNumber(minCgpa, 'Minimum CGPA', { min: 0, max: 10 });
    const parsedMaxCgpa = parseOptionalNumber(maxCgpa, 'Maximum CGPA', { min: 0, max: 10 });
    if (parsedMinCgpa !== undefined && parsedMaxCgpa !== undefined && parsedMinCgpa > parsedMaxCgpa) {
      throw new AppError('Minimum CGPA cannot be greater than maximum CGPA.', 400);
    }
    if (parsedMinCgpa !== undefined || parsedMaxCgpa !== undefined) {
      filter.cgpa = {};
      if (parsedMinCgpa !== undefined) filter.cgpa.$gte = parsedMinCgpa;
      if (parsedMaxCgpa !== undefined) filter.cgpa.$lte = parsedMaxCgpa;
    }

    const parsedMinAtt = parseOptionalNumber(minAttendance, 'Minimum attendance', {
      min: 0,
      max: 100,
    });
    const parsedMaxAtt = parseOptionalNumber(maxAttendance, 'Maximum attendance', {
      min: 0,
      max: 100,
    });
    if (parsedMinAtt !== undefined && parsedMaxAtt !== undefined && parsedMinAtt > parsedMaxAtt) {
      throw new AppError('Minimum attendance cannot be greater than maximum attendance.', 400);
    }
    if (parsedMinAtt !== undefined || parsedMaxAtt !== undefined) {
      filter.attendance = {};
      if (parsedMinAtt !== undefined) filter.attendance.$gte = parsedMinAtt;
      if (parsedMaxAtt !== undefined) filter.attendance.$lte = parsedMaxAtt;
    }

    if (!ALLOWED_SORT_FIELDS.has(sortBy)) {
      throw new AppError('Invalid sort field.', 400);
    }
    if (sortOrder !== 'asc' && sortOrder !== 'desc') {
      throw new AppError('Sort order must be asc or desc.', 400);
    }

    const pageNum = parseOptionalNumber(page, 'Page', { min: 1, integer: true }) || 1;
    const limitNum = parseOptionalNumber(limit, 'Limit', { min: 1, max: 1000, integer: true }) || 10;
    const skip = (pageNum - 1) * limitNum;

    const sortSpec = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [students, total] = await Promise.all([
      Student.find(filter).sort(sortSpec).skip(skip).limit(limitNum),
      Student.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: students,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/students/:id
 * Retrieve a single student record by MongoDB ObjectId.
 */
const getStudentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid student ID format.', 400);
    }

    const student = await Student.findById(id);
    if (!student) {
      throw new AppError('Student record not found.', 404);
    }

    return res.status(200).json({
      success: true,
      data: student,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/students/:id
 * Update an existing student record.
 */
const updateStudent = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid student ID format.', 400);
    }

    const payload = pickAllowedFields(req.body, ALLOWED_STUDENT_FIELDS);
    if (Object.keys(payload).length === 0) {
      throw new AppError('No valid fields provided for update.', 400);
    }

    const student = await Student.findByIdAndUpdate(id, payload, {
      new: true,
      runValidators: true,
      context: 'query',
    });

    if (!student) {
      throw new AppError('Student record not found.', 404);
    }

    return res.status(200).json({
      success: true,
      message: 'Student updated successfully.',
      data: student,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/students/:id
 * Delete a student record by MongoDB ObjectId.
 */
const deleteStudent = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid student ID format.', 400);
    }

    const student = await Student.findByIdAndDelete(id);
    if (!student) {
      throw new AppError('Student record not found.', 404);
    }

    return res.status(200).json({
      success: true,
      message: 'Student deleted successfully.',
      data: student,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createStudent,
  getAllStudents,
  getStudentById,
  updateStudent,
  deleteStudent,
};
