const jwt = require('jsonwebtoken');

const adminAuthMiddleware = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: "অথেন্টিকেশন টোকেন পাওয়া যায়নি বা ফরম্যাট ভুল আছে!"
            });
        }

        const token = authHeader.split(' ')[1];

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: "আপনার এই কাজ করার অনুমতি নেই (অ্যাডমিন এক্সেস প্রয়োজন)!"
            });
        }

        req.user = decoded; 
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "টোকেন মেয়াদোত্তীর্ণ অথবা অবৈধ!"
        });
    }
};

module.exports = adminAuthMiddleware;