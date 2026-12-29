const User = require('../../models/userSchema');
const Hospital = require('../../models/hospitalSchema');
const Doctor = require('../../models/doctorSchema');
const DailySerial = require('../../models/dailySerialSchema');


const getDashboardStats = async (req, res) => {

    try {

        const [totalUsers, totalHospitals, totalDoctors, serialStatsAgg,] = await Promise.all([
            User.countDocuments({ role: 'user' }),
            Hospital.countDocuments(),
            Doctor.countDocuments(),
            DailySerial.aggregate([
                {
                    $project: {
                        totalSlots: { $size: { $ifNull: ['$serials', []] } },
                        bookedSlots: {
                            $size: {
                                $filter: {
                                    input: { $ifNull: ['$serials', []] },
                                    as: 'item',
                                    cond: { $eq: ['$$item.status', 'booked'] },
                                },
                            },
                        },
                    }
                },
                {
                    $group: {
                        _id: null,
                        totalSerial: { $sum: '$totalSlots' },
                        totalBookedSerials: { $sum: '$bookedSlots' },
                    },
                },
            ]),
        ]);



        const { totalSerial = 0, totalBookedSerials = 0 } = serialStatsAgg[0] || {};

        return res.status(200).json({
            success: true,
            message: 'Dashboard stats fetched successfully',
            data: {
                totalUsers,
                totalHospitals,
                totalDoctors,
                totalSerial,
                totalBookedSerials,
            },
        });

    }
    catch (error) {
        console.error('Get Dashboard Stats Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load dashboard statistics',
        });
    }

}

module.exports = {
    getDashboardStats,
};