
const setFreezeSerialDeclaration = {
    name: "freeze_serial",

    description: `
Use this tool when the user explicitly selects a specific available serial for a specific doctor and date and wants to temporarily reserve it (Freeze).

CRITICAL REQUIREMENTS:
- You MUST provide ALL FOUR parameters when calling this tool:
  1. hospitalName: The exact hospital name.
  2. doctorName: The exact doctor's name.
  3. date: The selected appointment date in YYYY-MM-DD format.
  4. serialNo: The exact serial number selected by the user (e.g., 3).

- NEVER omit any of these four parameters.
- Retrieve the exact hospital name, doctor name, date, and serial number from the previous conversation history or get_serial_info tool results before calling this tool.
- NEVER freeze a serial automatically. The user must explicitly select a specific serial first and give clear consent to freeze it.
- NEVER claim that a serial has been successfully reserved unless the backend returns success: true.
- The user's identity will be automatically determined from the authenticated backend user session.
`,

    parameters: {
        type: "OBJECT",
        properties: {
            hospitalName: {
                type: "STRING",
                description: "The exact hospital name. Examples: 'স্কয়ার হাসপাতাল লিমিটেড' or 'লাইফ কেয়ার জেনারেল হাসপাতাল'. Must be obtained from previous get_serial_info results."
            },

            doctorName: {
                type: "STRING",
                description: "The exact doctor's name. Example: 'ডা. মোহাম্মদ তৌহিদুল ইসলাম'. Must be obtained from previous get_serial_info results."
            },

            date: {
                type: "STRING",
                description: "The selected appointment date in YYYY-MM-DD format. Example: '2026-11-07'. Must be obtained from previous get_serial_info results."
            },

            serialNo: {
                type: "NUMBER",
                description: "The exact serial number explicitly selected by the user (e.g., 1, 2, 3)."
            }
        },

        required: [
            "hospitalName",
            "doctorName",
            "date",
            "serialNo"
        ]
    }
};

module.exports = { setFreezeSerialDeclaration };
