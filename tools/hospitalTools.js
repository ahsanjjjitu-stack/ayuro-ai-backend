
const getHospitalInfoDeclaration = {
    name: 'get_hospital_info',
    description: 'You MUST use this tool whenever the user asks for information about a hospital, clinic, diagnostic center, or medical college. Use it to find relevant database information about healthcare facilities in specific areas, including doctor consultation fees, cabin charges, medical departments, available medical services, facilities (such as ICU, CCU, blood banks, and emergency departments), and contact numbers. Regardless of whether the user asks in Bangla or English, ALWAYS convert relevant names and terms into standard Bangla before passing them to the location, hospitalName, department, serviceType, and hospitalType parameters. NEVER send English words in search query parameters. Use only relevant parameters based on the users request and leave unnecessary parameters empty.',

    parameters: {
        type: 'OBJECT',
        properties: {
            location: {
                type: 'STRING',
                description: 'The upazila, area, or city name MUST be in Bangla. Examples: "নাগেশ্বরী", "ভূরুঙ্গামারী", "কুড়িগ্রাম". Used to search the database location.area and location.city fields.'
            },
            hospitalName: {
                type: 'STRING',
                description: 'The full or partial hospital, clinic, or diagnostic center name MUST be in Bangla. Examples: "স্কয়ার হাসপাতাল", "সেবা ক্লিনিক". Matches the name field.'
            },
            department: {
                type: 'STRING',
                description: 'The specific medical department MUST be in Bangla. Examples: "হৃদরোগ বিভাগ", "শিশু ও শিশুস্বাস্থ্য", "মেডিসিন". Searches the departments array field.'
            },
            serviceType: {
                type: 'STRING',
                description: 'The required medical service or facility MUST be in Bangla. Examples: "আইসিইউ", "সিসিইউ", "ব্লাড ব্যাংক", "জরুরী বিভাগ", "অ্যাম্বুলেন্স সার্ভিস". Searches the facilities array field.'
            },
            hospitalType: {
                type: 'STRING',
                description: 'The healthcare institution type MUST be in Bangla. Use specific values when needed: "হাসপাতাল", "ক্লিনিক", "ডায়াগনস্টিক সেন্টার", "মেডিকেল কলেজ".'
            }
        },
        required: []
    }
};

module.exports = {
    getHospitalInfoDeclaration
};
