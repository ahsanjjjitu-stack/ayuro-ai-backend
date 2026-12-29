const googleLoginService = require('../services/googleAuthService');

const googleLogin = async (req, res) => {

    try {

        const { idToken, fcmToken } = req.body;

        // Validate request
        if (!idToken) {
            return res.status(400).json({
                success: false,
                message: "Google ID Token is required"
            });
        }


        const result = await googleLoginService(idToken, fcmToken);


        return res.status(200).json({
            success: true,
            message: "Google Login Successful",
            data: result
        });

    }

    catch (error) {
        console.error("Google Login Error:", error.message);

        return res.status(401).json({
            success: false,
            message: "Google Authentication Failed"
        });
    }


}


module.exports = {
    googleLogin
}



