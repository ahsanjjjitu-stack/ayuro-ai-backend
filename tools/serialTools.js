
const getSerialInfoDeclaration = {
    name: "get_serial_info",
    description: 'You MUST use this tool whenever the user asks about serial bookings, appointment slots, or available serials for a specific doctor or hospital. Use it to find daily serial booking statuses and available serials based on the doctor name, hospital name, date, day of the week (dayOfWeek), or IDs (hospitalId, doctorId). Regardless of whether the user asks in Bangla or English, ALWAYS convert doctorName, hospitalName, and dayOfWeek parameter values into standard Bangla before passing them to the tool (e.g., "শনিবার", "সোমবার"). The date MUST be provided in YYYY-MM-DD format (e.g., "2026-11-07").',

    parameters: {
        type: "OBJECT",
        properties: {
            doctorId: {
                type: "STRING",
                description: 'The doctor’s MongoDB ObjectId, if available from the previous chat context or an object.'
            },
            hospitalId: {
                type: "STRING",
                description: 'The hospital’s MongoDB ObjectId, if available from the previous conversation context.'
            },
            doctorName: {
                type: "STRING",
                description: 'The doctor’s name MUST be provided in Bangla. Examples: "ডা. মোহাম্মদ তৌহিদুল ইসলাম" or a partial name such as "তৌহিদুল". Matches the doctorName field.'
            },
            hospitalName: {
                type: "STRING",
                description: 'The hospital or clinic name MUST be provided in Bangla. Examples: "স্কয়ার হাসপাতাল লিমিটেড" or "ভূরুঙ্গামারী সেন্ট্রাল". Searches the hospitalName field.'
            },
            date: {
                type: "STRING",
                description: 'The specific date for which the user wants to check serial availability. MUST be provided in YYYY-MM-DD format. Example: "2026-11-07".'
            },
            dayOfWeek: {
                type: "STRING",
                description: 'The day of the week MUST be provided in Bangla. Examples: "শনিবার", "রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার".'
            }
        },
        required: []
    }
};

module.exports = { getSerialInfoDeclaration };
