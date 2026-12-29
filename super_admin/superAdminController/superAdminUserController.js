const mongoose = require('mongoose');
const User = require('../../models/userSchema');


const getUsersForSuperAdmin = async (req, res) => {
    try {
        const rawStatus = (req.query.status || 'All').trim();
        const search = (req.query.search || '').trim();
        const cursor = (req.query.cursor || '').trim();
        const parsedLimit = parseInt(req.query.limit, 10);
        const limit = Number.isNaN(parsedLimit)
            ? 15
            : Math.min(Math.max(parsedLimit, 1), 50);

        const query = {};

        // Filter by subscriptionStatus unless "All"
        if (rawStatus && rawStatus.toLowerCase() !== 'all') {
            const normalizedStatus = rawStatus.toLowerCase();
            const allowedStatuses = ['inactive', 'active', 'expired', 'cancelled'];
            if (!allowedStatuses.includes(normalizedStatus)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid subscription status filter',
                });
            }
            query.subscriptionStatus = normalizedStatus;
        }

        // Search by name or email
        if (search) {
            const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escapedSearch, 'i');
            query.$or = [{ name: regex }, { email: regex }];
        }


        // Cursor pagination using MongoDB ObjectId (sorted by newest first: _id desc)
        if (cursor) {
            if (!mongoose.Types.ObjectId.isValid(cursor)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid cursor format',
                });
            }
            query._id = { $lt: new mongoose.Types.ObjectId(cursor) };
        }


        const docs = await User.find(query)
            .sort({ _id: -1 })
            .limit(limit + 1)
            .select('name email subscriptionStatus createdAt')
            .lean();



        const hasMore = docs.length > limit;
        const slicedDocs = hasMore ? docs.slice(0, limit) : docs;

        const nextCursor =
            slicedDocs.length > 0
                ? String(slicedDocs[slicedDocs.length - 1]._id)
                : null;

        const formattedUsers = slicedDocs.map((user) => ({
            userId: String(user._id),
            name: user.name || '',
            email: user.email || '',
            subscriptionStatus: user.subscriptionStatus || 'inactive',
            createdAt: user.createdAt || null,
        }));

        return res.status(200).json({
            success: true,
            message: 'Users fetched successfully',
            data: formattedUsers,
            pagination: {
                nextCursor: hasMore ? nextCursor : null,
                hasMore,
            },
        });
    }
    catch (error) {
        console.error('Get Users For SuperAdmin Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load users',
        });
    }
}


module.exports = {
  getUsersForSuperAdmin,
};