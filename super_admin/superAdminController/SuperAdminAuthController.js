const SuperAdmin = require('../superAdminModel/SuperAdminAuthSchema');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');


const generateToken = (super_admin) => {
  return jwt.sign(
    {
      id: super_admin._id,
      email: super_admin.email,
      role: super_admin.role,
    },
    process.env.JWT_SECRET
  );
};





const createSuperAdmin = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // 1. Basic validation
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required',
      });
    }



    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address',
      });
    }




    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
      });
    }



    // 2. Duplicate email check
    const existingAdmin = await SuperAdmin.findOne({ email: normalizedEmail });
    if (existingAdmin) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }




    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);


    const createdAdmin = await SuperAdmin.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });



    const adminData = createdAdmin.toObject();
    delete adminData.password;

    // 6. JWT token generate করা
    const token = generateToken(createdAdmin);

    return res.status(201).json({
      success: true,
      message: 'Super admin account created successfully',
      token,
      admin: adminData,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }

    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((val) => val.message);
      return res.status(400).json({
        success: false,
        message: messages.join(', '),
      });
    }

    console.error('Create SuperAdmin Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

module.exports = {
  createSuperAdmin,
};