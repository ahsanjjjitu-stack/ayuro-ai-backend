
const searchDoctorsDeclaration = {
    name: "search_doctors",

    description: "You MUST use this tool whenever the user wants to find a doctor, specialist, or medical expert. Search for suitable doctors based on the patient's needs, including doctor name, specialty, sub-specialty, degree, hospital or chamber, chamber days, and consultation fee. If the user asks for a doctor who treats a specific disease, identify the relevant medical specialty and sub-specialty before searching. Regardless of whether the user asks in Bangla or English, ALWAYS convert relevant names and terms into standard Bangla before passing them to the location, specialty, specialties, hospitalName, doctorName, degrees, and chamberDay parameters. NEVER send English words in search query parameters. Pass maxVisitFee as a numeric value representing the maximum consultation fee. Use only relevant parameters based on the user's request and leave unnecessary parameters empty.",

    parameters: {
        type: "OBJECT",
        properties: {
            location: {
                type: "STRING",
                description: 'The name of the upazila, area, or city MUST be in Bangla. Examples: "নাগেশ্বরী", "ভূরুঙ্গামারী", "পান্থপথ". Searches the location field.'
            },

            specialty: {
                type: "STRING",
                description: 'The doctors primary medical department or specialty MUST be in Bangla. Examples: "মেডিসিন", "হৃদরোগ বিভাগ", "শিশু রোগ", "চর্ম ও যৌন রোগ". Matches the specialty field.'
            },

            specialties: {
                type: "STRING",
                description: 'The doctors specific sub-specialty or treated conditions MUST be in Bangla. Examples: "উচ্চ রক্তচাপ", "করোনারি আর্টারি ডিজিজ", "ডায়াবেটিস". Searches the specialties array field.'
            },

            hospitalName: {
                type: "STRING",
                description: 'The hospital, clinic, or diagnostic center name MUST be in Bangla. Examples: "স্কয়ার হাসপাতাল লিমিটেড", "সেবা ক্লিনিক". Searches the hospitalName field.'
            },

            doctorName: {
                type: "STRING",
                description: 'If a specific doctor is mentioned, provide their name in Bangla. Example: "তৌহিদুল ইসলাম". Matches the name field.'
            },

            degrees: {
                type: "STRING",
                description: 'The requested medical degree must be provided in Bangla or its commonly used abbreviation. Examples: "এফসিপিএস", "এমআরসিপি", "এমবিবিএস". Searches the degrees array field.'
            },

            maxVisitFee: {
                type: "NUMBER",
                description: 'The maximum consultation fee the patient is willing to pay, as a numeric value. Examples: 1000, 1500. Finds doctors whose visitFee is less than or equal to this amount.'
            },

            chamberDay: {
                type: "STRING",
                description: 'The chamber day MUST be provided in Bangla. Examples: "শনিবার", "সোমবার", "শুক্রবার". Searches the chamberDays array field.'
            }
        },

        required: []
    }
};

module.exports = { searchDoctorsDeclaration };
