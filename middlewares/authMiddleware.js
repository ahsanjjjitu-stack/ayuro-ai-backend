const jwt = require('jsonwebtoken');

const authMiddleware = async (req, res, next) => {
    try {
        // Authorization header theke token ber kora (e.g. "Bearer eyJhbGci...")
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ 
                success: false, 
                message: 'Access denied. No token provided.' 
            });
        }

        // "Bearer " er porer main token string
        const token = authHeader.split(' ')[1];

        // Token verify kora
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Request object-e decoded user info (id) bosiye deya
        req.user = decoded;

        next(); // Protected route/controller-e pathaye deya
    } catch (error) {
        console.error('Auth Middleware Error:', error.message);
        return res.status(401).json({ 
            success: false, 
            message: 'Invalid or expired token.' 
        });
    }
};

module.exports = authMiddleware;