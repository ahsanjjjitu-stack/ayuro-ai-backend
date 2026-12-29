const { searchDoctorsService } = require("../services/doctorService");
const freezeSerialService = require("../services/freezeSerialService");
const { getHospitalInfoService } = require("../services/hospitalService");
const { getSerialInfoService } = require("../services/serialService");


const executeToolCall = async (call, userId) => {
    let toolResult = null;

    console.log(`\n🔍 [Tool Call Debug] Tool Name: ${call.name}`);
    console.log(`📦 [Tool Call Args]:`, JSON.stringify(call.args, null, 2));
    console.log(`👤 [User ID]:`, userId, "\n");

    if (call.name === "search_doctors") {
        toolResult = await searchDoctorsService(call.args);
    }
    else if (call.name === "get_hospital_info") {
        toolResult = await getHospitalInfoService(call.args);
    }
    else if (call.name === "get_serial_info") {
        toolResult = await getSerialInfoService(call.args);
    }
    else if (call.name === "freeze_serial") {
        toolResult = await freezeSerialService({ ...call.args, userId });
    }

    return toolResult;
};


module.exports = { executeToolCall }
