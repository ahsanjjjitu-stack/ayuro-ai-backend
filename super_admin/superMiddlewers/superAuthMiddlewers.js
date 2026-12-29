const jwt = require('jsonwebtoken');

const verifySuperAdmin = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. No token provided.',
            });
        }


        const token = authHeader.split(' ')[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Access denied. Invalid token format.',
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.role !== 'superadmin') {
            return res.status(403).json({
                success: false,
                message: 'Forbidden. Super admin privileges required.',
            });
        }

        req.admin = decoded;
        next();
    }
    catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: 'Session expired. Please sign in again.',
            });
        }

        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                success: false,
                message: 'Invalid token.',
            });
        }

        console.error('SuperAdmin Auth Middleware Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Authentication failed due to server error.',
        });
    }
}

module.exports = {
  verifySuperAdmin,
};