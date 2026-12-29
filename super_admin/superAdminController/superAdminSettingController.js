const bcrypt = require('bcryptjs');
const ClinicAdmin = require('../../admin/adminModel/adminSchema');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


const createHospitalAdmin = async (req, res) => {
    try {
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body.password === 'string' ? req.body.password : '';

        if (!name) {
            return res.status(400).json({
                success: false,
                message: 'Admin name is required',
            });
        }

        if (!email || !EMAIL_REGEX.test(email)) {
            return res.status(400).json({
                success: false,
                message: 'A valid email address is required',
            });
        }

        if (!password || password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters long',
            });
        }

        const existingAdmin = await ClinicAdmin.findOne({ email }).lean();
        if (existingAdmin) {
            return res.status(409).json({
                success: false,
                message: 'An admin with this email already exists',
            });
        }



        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const createdAdmin = await ClinicAdmin.create({
            name,
            email,
            password: hashedPassword,
            role: 'admin',
            status: 'approved',
            accountStatus: 'active',
            subscriptionStatus: 'inactive',
            subscriptionPlan: null,
            subscriptionStartDate: null,
            subscriptionEndDate: null,
            fcmTokens: [],
            pushNotificationsEnabled: true,
        });

        return res.status(201).json({
            success: true,
            message: 'Hospital admin created successfully',
            data: {
                adminId: String(createdAdmin._id),
                name: createdAdmin.name,
                email: createdAdmin.email,
                role: createdAdmin.role,
                status: createdAdmin.status,
                accountStatus: createdAdmin.accountStatus,
                subscriptionStatus: createdAdmin.subscriptionStatus,
                pushNotificationsEnabled: createdAdmin.pushNotificationsEnabled,
                createdAt: createdAdmin.createdAt,
            },
        });


    } catch (error) {
        if (error && error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'An admin with this email already exists',
            });
        }

        console.error('Create Hospital Admin Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to create hospital admin',
        });
    }
}



module.exports = {
  createHospitalAdmin,
};