const mongoose = require('mongoose');
const { DEPARTMENTS, GENDERS, isValidPhone } = require('./student');

const FACULTY_DESIGNATIONS = [
  'Professor',
  'Associate Professor',
  'Assistant Professor',
  'Lecturer',
  'Head of Department',
];

const FACULTY_STATUSES = ['Active', 'On Leave', 'Inactive'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const facultySchema = new mongoose.Schema(
  {
    facultyId: {
      type: String,
      required: [true, 'Faculty ID is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Faculty ID must be at least 3 characters'],
      maxlength: [30, 'Faculty ID cannot exceed 30 characters'],
    },
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
      minlength: [1, 'First name cannot be empty'],
      maxlength: [60, 'First name cannot exceed 60 characters'],
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
      minlength: [1, 'Last name cannot be empty'],
      maxlength: [60, 'Last name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [EMAIL_REGEX, 'Please enter a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      validate: {
        validator: isValidPhone,
        message: 'Please enter a valid phone number (7 to 15 digits)',
      },
    },
    gender: {
      type: String,
      required: [true, 'Gender is required'],
      enum: {
        values: GENDERS,
        message: 'Gender must be Male, Female, Other, or Prefer not to say',
      },
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      enum: {
        values: DEPARTMENTS,
        message: 'Please select a valid predefined department',
      },
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      enum: {
        values: FACULTY_DESIGNATIONS,
        message: 'Please select a valid faculty designation',
      },
    },
    qualification: {
      type: String,
      required: [true, 'Qualification is required'],
      trim: true,
      maxlength: [120, 'Qualification cannot exceed 120 characters'],
    },
    specialization: {
      type: String,
      trim: true,
      maxlength: [150, 'Specialization cannot exceed 150 characters'],
      default: '',
    },
    experience: {
      type: Number,
      required: [true, 'Experience in years is required'],
      min: [0, 'Experience cannot be negative'],
      max: [70, 'Experience cannot exceed 70 years'],
    },
    joiningDate: {
      type: Date,
      required: [true, 'Joining date is required'],
    },
    subjects: {
      type: [String],
      default: [],
      set: (items) => {
        if (!Array.isArray(items)) return [];
        return items
          .map((item) => (typeof item === 'string' ? item.trim() : ''))
          .filter(Boolean);
      },
    },
    salary: {
      type: Number,
      required: [true, 'Salary is required'],
      min: [0, 'Salary cannot be negative'],
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: FACULTY_STATUSES,
        message: 'Status must be Active, On Leave, or Inactive',
      },
      default: 'Active',
    },
  },
  {
    timestamps: true,
    collection: 'faculties',
  }
);

const Faculty = mongoose.model('Faculty', facultySchema);

module.exports = {
  Faculty,
  FACULTY_DESIGNATIONS,
  FACULTY_STATUSES,
};
