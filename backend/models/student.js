const mongoose = require('mongoose');

const DEPARTMENTS = [
  'Computer Science and Engineering',
  'Information Technology',
  'Electronics and Communication Engineering',
  'Electrical and Electronics Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
];

const GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say'];
const STUDENT_STATUSES = ['Active', 'Graduated', 'Inactive'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s\-()]{7,20}$/;

function isValidPhone(value) {
  if (typeof value !== 'string') return false;
  if (!PHONE_REGEX.test(value)) return false;
  const digitCount = value.replace(/\D/g, '').length;
  return digitCount >= 7 && digitCount <= 15;
}

const studentSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: [true, 'Student ID is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Student ID must be at least 3 characters'],
      maxlength: [30, 'Student ID cannot exceed 30 characters'],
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
    dateOfBirth: {
      type: Date,
      required: [true, 'Date of birth is required'],
      validate: {
        validator: function (value) {
          if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
            return false;
          }
          const today = new Date();
          return value < today;
        },
        message: 'Date of birth must be a valid date in the past',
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
    course: {
      type: String,
      required: [true, 'Course is required'],
      trim: true,
      maxlength: [100, 'Course cannot exceed 100 characters'],
    },
    year: {
      type: Number,
      required: [true, 'Academic year is required'],
      min: [1, 'Year must be between 1 and 4'],
      max: [4, 'Year must be between 1 and 4'],
      validate: {
        validator: Number.isInteger,
        message: 'Year must be a whole number between 1 and 4',
      },
    },
    semester: {
      type: Number,
      required: [true, 'Semester is required'],
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
      validate: {
        validator: Number.isInteger,
        message: 'Semester must be a whole number between 1 and 8',
      },
    },
    admissionDate: {
      type: Date,
      required: [true, 'Admission date is required'],
    },
    cgpa: {
      type: Number,
      required: [true, 'CGPA is required'],
      min: [0, 'CGPA cannot be less than 0'],
      max: [10, 'CGPA cannot exceed 10'],
    },
    attendance: {
      type: Number,
      required: [true, 'Attendance percentage is required'],
      min: [0, 'Attendance cannot be less than 0%'],
      max: [100, 'Attendance cannot exceed 100%'],
    },
    address: {
      type: String,
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
      default: '',
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: STUDENT_STATUSES,
        message: 'Status must be Active, Graduated, or Inactive',
      },
      default: 'Active',
    },
  },
  {
    timestamps: true,
    collection: 'students',
  }
);

const Student = mongoose.model('Student', studentSchema);

module.exports = {
  Student,
  DEPARTMENTS,
  GENDERS,
  STUDENT_STATUSES,
  isValidPhone,
};
