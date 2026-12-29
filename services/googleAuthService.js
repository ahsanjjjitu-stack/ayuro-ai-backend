const { OAuth2Client } = require("google-auth-library");
const jwt = require("jsonwebtoken");
const User = require("../models/userSchema");



const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);


const googleLoginService = async (idToken, fcmToken) => {

    const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID,
    });


    const payload = ticket.getPayload();


    if (!payload || !payload.sub || !payload.email) {
        throw new Error("Invalid Google Account");
    }

    if (!payload.email_verified) {
        throw new Error("Google email is not verified");
    }



    const googleId = payload.sub;
    const email = payload.email;
    const name = payload.name || "Unknown User";



    let user = await User.findOne({
        $or: [
            { googleId },
            { email }
        ]
    });



    if (!user) {
        user = new User({
            name,
            email,
            googleId,
            fcmToken: fcmToken || undefined,
            role: "user"
        });
    } else {
        user.googleId = googleId;
        user.name = name;
        if (fcmToken) {
            user.fcmTokens = fcmToken;
        }
    }




    await user.save();

    // 4. Generate your own JWT
    const accessToken = jwt.sign(
        {
            userId: user._id,
            role: user.role
        },
        process.env.JWT_SECRET

    );



    return {
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        },
        accessToken
    };

};

module.exports = googleLoginService;