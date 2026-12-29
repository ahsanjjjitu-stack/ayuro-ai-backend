const Admin = require("../adminModel/adminSchema");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");



const createAdmin = async (req, res) => {

    try {

        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required"
            });
        }



        const existingAdmin = await Admin.findOne({ email: email.toLowerCase().trim() });


        if (existingAdmin) {
            return res.status(409).json({
                success: false,
                message: "Admin account already exists"
            });
        }



        const hashedPassword = await bcrypt.hash(password, 10);

        // Create admin
        const admin = await Admin.create({
            name,
            email: email.toLowerCase().trim(),
            password: hashedPassword,
            fcmTokens: []
        });

        return res.status(201).json({
            success: true,
            message: "Clinic Admin created successfully",
            admin: {
                id: admin._id,
                name: admin.name,
                email: admin.email
            }
        });


    }

    catch (error) {
        console.error("Admin Signup Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }

}











// admin login controller 

const adminLogin = async (req, res) => {

    try {

        const { email, password, fcmToken } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }



        const admin = await Admin.findOne({ email: email.toLowerCase().trim() });



        if (!admin) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // 3. Check admin status
        if (admin.status !== "approved") {
            return res.status(403).json({
                success: false,
                message: "Your admin account is not active"
            });
        }




        // 4. Compare password
        const isPasswordValid = await bcrypt.compare(password, admin.password);

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }




        // save fcm token if provided 

        if (fcmToken && typeof fcmToken === "string") {

            await Admin.updateOne(
                { _id: admin._id },
                { $addToSet: { fcmTokens: fcmToken } }
            );

        }





        // 6. Generate JWT
        const accessToken = jwt.sign(
            {
                adminId: admin._id,
                role: "admin"
            },
            process.env.JWT_SECRET
        );





        // 7. Send response
        return res.status(200).json({
            success: true,
            message: "Admin login successful",
            accessToken: accessToken,
            fcmToken: fcmToken || null,
            admin: {
                adminId: admin._id,
                name: admin.name,
                email: admin.email,
                role: admin.role
            }
        });


    }
    catch (error) {
        console.error("Admin Login Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }

}



module.exports = {
    createAdmin,
    adminLogin
}