const mongoose = require('mongoose');
const {
  Faculty,
  FACULTY_DESIGNATIONS,
  FACULTY_STATUSES,
} = require('../models/faculty');
const { DEPARTMENTS } = require('../models/student');
const { AppError } = require('../middleware/errorMiddleware');

const ALLOWED_FACULTY_FIELDS = [
  'facultyId',
  'firstName',
  'lastName',
  'email',
  'phone',
  'gender',
  'department',
  'designation',
  'qualification',
  'specialization',
  'experience',
  'joiningDate',
  'subjects',
  'salary',
  'status',
];

const ALLOWED_SORT_FIELDS = new Set([
  'createdAt',
  'updatedAt',
  'facultyId',
  'firstName',
  'lastName',
  'department',
  'designation',
  'experience',
  'joiningDate',
  'salary',
  'status',
]);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function pickAllowedFields(body) {
  const result = {};
  if (!body || typeof body !== 'object') return result;

  for (const field of ALLOWED_FACULTY_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
      result[field] = body[field];
    }
  }

  // Normalize comma-separated subject string into an array of strings
  if (typeof result.subjects === 'string') {
    result.subjects = result.subjects
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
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
 * POST /api/faculty
 * Create a new faculty record.
 */
const createFaculty = async (req, res, next) => {
  try {
    const payload = pickAllowedFields(req.body);
    const faculty = await Faculty.create(payload);

    return res.status(201).json({
      success: true,
      message: 'Faculty record created successfully.',
      data: faculty,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/faculty
 * Retrieve faculty members with search, filtering, sorting, and pagination.
 */
const getAllFaculty = async (req, res, next) => {
  try {
    const {
      search,
      department,
      designation,
      status,
      minExperience,
      maxExperience,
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
        { facultyId: regex },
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

    if (designation) {
      if (!FACULTY_DESIGNATIONS.includes(designation)) {
        throw new AppError('Invalid designation filter.', 400);
      }
      filter.designation = designation;
    }

    if (status) {
      if (!FACULTY_STATUSES.includes(status)) {
        throw new AppError('Invalid status filter.', 400);
      }
      filter.status = status;
    }

    const parsedMinExp = parseOptionalNumber(minExperience, 'Minimum experience', {
      min: 0,
      max: 70,
    });
    const parsedMaxExp = parseOptionalNumber(maxExperience, 'Maximum experience', {
      min: 0,
      max: 70,
    });
    if (parsedMinExp !== undefined && parsedMaxExp !== undefined && parsedMinExp > parsedMaxExp) {
      throw new AppError('Minimum experience cannot be greater than maximum experience.', 400);
    }
    if (parsedMinExp !== undefined || parsedMaxExp !== undefined) {
      filter.experience = {};
      if (parsedMinExp !== undefined) filter.experience.$gte = parsedMinExp;
      if (parsedMaxExp !== undefined) filter.experience.$lte = parsedMaxExp;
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

    const [faculty, total] = await Promise.all([
      Faculty.find(filter).sort(sortSpec).skip(skip).limit(limitNum),
      Faculty.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: faculty,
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
 * GET /api/faculty/:id
 * Retrieve a single faculty member by MongoDB ObjectId.
 */
const getFacultyById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid faculty ID format.', 400);
    }

    const faculty = await Faculty.findById(id);
    if (!faculty) {
      throw new AppError('Faculty record not found.', 404);
    }

    return res.status(200).json({
      success: true,
      data: faculty,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/faculty/:id
 * Update an existing faculty member record.
 */
const updateFaculty = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid faculty ID format.', 400);
    }

    const payload = pickAllowedFields(req.body);
    if (Object.keys(payload).length === 0) {
      throw new AppError('No valid fields provided for update.', 400);
    }

    const faculty = await Faculty.findByIdAndUpdate(id, payload, {
      new: true,
      runValidators: true,
      context: 'query',
    });

    if (!faculty) {
      throw new AppError('Faculty record not found.', 404);
    }

    return res.status(200).json({
      success: true,
      message: 'Faculty record updated successfully.',
      data: faculty,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/faculty/:id
 * Delete a faculty record by MongoDB ObjectId.
 */
const deleteFaculty = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid faculty ID format.', 400);
    }

    const faculty = await Faculty.findByIdAndDelete(id);
    if (!faculty) {
      throw new AppError('Faculty record not found.', 404);
    }

    return res.status(200).json({
      success: true,
      message: 'Faculty record deleted successfully.',
      data: faculty,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createFaculty,
  getAllFaculty,
  getFacultyById,
  updateFaculty,
  deleteFaculty,
};
