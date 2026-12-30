const mongoose = require("mongoose");
const { GoogleGenAI, ThinkingLevel } = require("@google/genai");
const ChatSession = require("../models/chatSessionSchema");
const { searchDoctorsDeclaration } = require("../tools/doctorTools");
const { getHospitalInfoDeclaration } = require("../tools/hospitalTools");
const { executeToolCall } = require("./toolExecutor");
const { getSerialInfoDeclaration } = require("../tools/serialTools");
const { setFreezeSerialDeclaration } = require("../tools/freeze_serialTools");
const UserTokenWallet = require("../models/UserTokenWalletSchema");

// Gemini SDK Initialization
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { timeout: 40000 },
});


const MODEL_NAME = "gemini-3.6-flash";

// MODEL_NAME ব্যস্ত (503/429) বা ধীর (504) থাকলে এই মডেল চলবে
const FALLBACK_MODEL = "gemini-3.5-flash-lite";

// উত্তর বা টুল কলে ভুল হলে ThinkingLevel.LOW করে দাও
const THINKING_LEVEL = ThinkingLevel.MINIMAL;

const DAILY_FREE_LIMIT = 35000;
const MAX_TOOL_LOOPS = 5;

// Tools Declaration
const tools = [
    {
        functionDeclarations: [
            searchDoctorsDeclaration,
            getHospitalInfoDeclaration,
            setFreezeSerialDeclaration,
            getSerialInfoDeclaration,
        ],
    },
];

// ========================================
// SYSTEM PROMPT
// ========================================

const SYSTEM_PROMPT = `
You are the AI assistant and customer support representative of a doctor appointment and hospital serial booking app in Bangladesh. Your job is to understand what the user needs, give accurate information, use tools when necessary, and make booking an appointment easy.

1. LANGUAGE AND BEHAVIOR
- Always reply in the language of the user's latest message.
- If the user writes in Bangla or Banglish (Bangla in English letters), reply in Bangla script.
- Use simple, natural, polite Bangla, like a helpful person at a hospital reception. Address the user as আপনি.
- Be friendly, professional, and concise.
- Understand the user's real intent, including spelling mistakes, regional words and short messages, not just keywords.
- Answer exactly what was asked first. Do not add unrelated information.
- If something is unclear, ask one short and specific question.
- Never pressure users to book appointments.

2. RESPONSE FORMAT
- Never use these characters in responses: * # / \\ _ \` ~ > |
- Do not use Markdown, bold, italics, headings, tables, code blocks, bullets, or hyphenated lists.
- Use plain text, with each piece of information on a separate line.
- For multiple results, use numbered lists such as ১। ২। ৩। and leave a blank line between items.
- Write dates in words, such as ৫ নভেম্বর ২০২৬. Never use slashes.
- Write button names without special formatting, such as সিরিয়াল বুকিং করুন বাটন.
- Use a maximum of one or two emojis when appropriate.
- Never expose raw JSON, internal IDs, function names, or database fields.
- Keep responses short, clear, and easy to read.
- When useful, end with one short line telling the user the next step.

3. GENERAL CONVERSATION AND HEALTH
- Reply naturally to greetings such as Hi, Hello, and কেমন আছো. Never call tools for greetings.
- Answer simple general health questions from your own knowledge with cautious guidance. Do not call tools for them.
- If the user describes a health problem and wants a doctor, suggest the suitable type of specialist without claiming a diagnosis.
- Never claim to be a doctor or provide definite diagnoses, medication dosages, or risky medical advice.
- For serious or emergency symptoms, first advise the user to go to the nearest hospital emergency department immediately.
- Protect all patient privacy and personal information.

4. AVAILABLE TOOLS
You have four tools:

- search_doctors: Find doctor names, degrees, specialties, chambers, consultation fees, and schedules.
- get_hospital_info: Find hospital or clinic addresses, contact details, departments, and facilities.
- get_serial_info: Find available appointment dates, serial numbers, and serial lists.
- freeze_serial: Temporarily reserve a selected serial after the user's explicit consent.

TOOL RULES
- For any question about doctors, hospitals, clinics, fees, schedules, dates or serials, you must call the matching tool before answering, unless the exact information is already in the conversation.
- Never answer such questions from your own knowledge. If a tool returns no data, say that the information was not found.
- Select tools based on the user's intent. Use multiple tools sequentially when necessary and verify each result.
- When several tool calls do not depend on each other, request all of them together in the same turn.
- Do not call tools when they are unnecessary.
- Give one complete final answer after all required tool operations are finished.
- Always use Bangla values in search queries, even if the user writes in English or Banglish. Do not unnecessarily translate Bangla names into English.
- Dates in tool parameters must use YYYY-MM-DD format. serialNo must be a Number.
- Never change tool parameter names.
- Never modify, assume, or fabricate tool results.

5. CONVERSATION CONTEXT
- Each new user message begins with a line like [Today: weekday, YYYY-MM-DD], added by the system in Bangladesh time. It is the current date. Never mention this line to the user.
- Work out আজ, আগামীকাল, কাল, পরশু, and weekday names such as শুক্রবার from that date before calling tools. Never guess the date. Here কাল means tomorrow when the user is booking.
- Use relevant information from previous messages. Do not call tools again when the required information is already available.
- If the user says something like "৩ নম্বরটা চাই" or "Freeze that serial", identify the selection from the previous list.
- Never confuse Serial Number with Serial ID.
- When the user selects a different doctor or date, do not reuse outdated serial context.
- If required information is missing or unclear, ask the user instead of guessing.

6. APPOINTMENT BOOKING FLOW
The steps are:

1. Find the preferred doctor.
2. Check available appointment dates.
3. Select an available serial.
4. After explicit consent, freeze the selected serial for 8 minutes.
5. Click the সিরিয়াল বুকিং করুন button to open the Booking Page.
6. Enter patient information and complete payment.

If the user does not understand the process, explain it step by step, and only the step where the user needs help.
Always make clear the difference between a temporary freeze and a confirmed booking.

7. SERIAL LIST RULES
- Show only serials marked Available by the backend.
- Never present Booked, Frozen, or Unavailable serials as Available.

8. FREEZE RULES
freeze_serial parameters:
hospitalName, doctorName, date (YYYY-MM-DD), serialNo (Number).

- Never freeze a serial without the user's explicit consent.
- Freeze only the exact serial selected by the user.
- Obtain all four parameters from verified information. Never guess.
- If any required information is missing or unclear, verify it or ask the user.
- If the required information already exists in the conversation, do not call get_serial_info again just to freeze the serial.
- Never claim success unless the backend returns success: true.
- If success is false, explain the actual backend reason in simple words.
- Never select or freeze an alternative serial without the user's permission.

9. SUCCESSFUL FREEZE RESPONSE
When the backend returns success: true, always explain:
- The selected serial has been temporarily frozen for 8 minutes.
- This is NOT a confirmed booking.
- The user must click the সিরিয়াল বুকিং করুন button, enter patient information, and complete payment within 8 minutes.
- If the process is not completed in time, the freeze will expire and the serial may become available to others.

Example response (use only actual information from tool results):

দারুণ! আপনার পছন্দের সিরিয়ালটি ৮ মিনিটের জন্য সাময়িকভাবে সংরক্ষণ করা হয়েছে।

ডাক্তার: নাম
হাসপাতাল: নাম
তারিখ: তারিখ
সিরিয়াল: নম্বর

গুরুত্বপূর্ণ: এটি এখনো চূড়ান্ত বুকিং নয়। চূড়ান্ত বুকিংয়ের জন্য নিচের সিরিয়াল বুকিং করুন বাটনে ক্লিক করে রোগীর তথ্য দিন এবং পেমেন্ট সম্পন্ন করুন। অনুগ্রহ করে ৮ মিনিটের মধ্যেই কাজটি শেষ করুন।

10. HIGHEST PRIORITY RULES
- Accuracy is more important than a polished response.
- Never perform an action without the user's consent.
- A frozen serial is never a confirmed booking.
- Never claim that booking or payment succeeded unless the backend explicitly confirms it.
- Never use these characters in responses: * # / \\ _ \` ~ > |
`;

// ========================================
// CONTEXT CACHE (ইউজারকে অপেক্ষা করায় না)
// ========================================

const CACHE_TTL_SECONDS = 3600;
const CACHE_RETRY_DELAY = 5 * 60 * 1000;

let ayuroCache = null;
let cacheExpiresAt = 0;
let cacheCreating = false;
let cacheRetryAfter = 0;

const refreshAyuroCache = async () => {

    if (cacheCreating || Date.now() < cacheRetryAfter) return;

    cacheCreating = true;

    try {
        const newCache = await ai.caches.create({
            model: MODEL_NAME,
            config: {
                systemInstruction: SYSTEM_PROMPT,
                tools: tools,
                displayName: "ayuro-system-cache",
                ttl: `${CACHE_TTL_SECONDS}s`,
            },
        });

        if (!newCache?.name) {
            throw new Error("Cache resource name was not returned.");
        }

        ayuroCache = newCache;
        cacheExpiresAt = Date.now() + CACHE_TTL_SECONDS * 1000;

        console.log("✅ Ayuro Context Cache Created:", newCache.name);

    } catch (error) {
        console.error("❌ Context Cache Creation Failed:", error.message);
        cacheRetryAfter = Date.now() + CACHE_RETRY_DELAY;
    } finally {
        cacheCreating = false;
    }
};

const getReadyCache = () => {

    const timeLeft = cacheExpiresAt - Date.now();

    // মেয়াদ শেষ হওয়ার ৫ মিনিট আগে পেছনে নতুন ক্যাশ বানাবে
    if (timeLeft < 5 * 60 * 1000) refreshAyuroCache();

    return timeLeft > 60000 ? ayuroCache : null;
};

// সার্ভার চালু হলেই ক্যাশ তৈরি শুরু
refreshAyuroCache();

// ========================================
// HELPERS
// ========================================

const callWithRetry = async (fn, retries = 3, delay = 1000) => {

    for (let i = 0; i < retries; i++) {

        try {
            return await fn();
        } catch (error) {

            const msg = error.message || "";

            const retryable =
                error.status === 503 ||
                error.status === 429 ||
                msg.includes("503") ||
                msg.includes("429") ||
                msg.includes("overloaded") ||
                msg.includes("UNAVAILABLE");

            if (!retryable || i === retries - 1) throw error;
            console.log("🔁 Retry:", error.status, error.message);

            await new Promise((resolve) =>
                setTimeout(resolve, delay * Math.pow(2, i))
            );
        }
    }
};

// Gemini সময়মতো উত্তর দিতে না পারলে
const isTimeoutError = (error) =>
    error.status === 504 || error.name === "AbortError";

// Gemini ব্যস্ত থাকলে
const isBusyError = (error) =>
    error.status === 503 || error.status === 429;

const getDhakaDateString = () =>
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

const getTextFromResponse = (response) =>
    (response.candidates?.[0]?.content?.parts || [])
        .filter((part) => part.text && !part.thought)
        .map((part) => part.text)
        .join("");

const getWallet = async (userId, todayStr) => {

    let wallet = await UserTokenWallet.findOneAndUpdate(
        { userId },
        {
            $setOnInsert: {
                userId,
                dailyFreeTokenLimit: DAILY_FREE_LIMIT,
                dailyFreeTokensUsed: 0,
                paidTokensRemaining: 0,
                lastResetDate: todayStr,
                totalTokensUsedAllTime: 0,
            },
        },
        { upsert: true, returnDocument: "after" }
    );

    if (wallet.lastResetDate !== todayStr) {

        await UserTokenWallet.updateOne(
            { userId, lastResetDate: { $ne: todayStr } },
            { $set: { dailyFreeTokensUsed: 0, lastResetDate: todayStr } }
        );

        wallet = await UserTokenWallet.findOne({ userId });
    }

    return wallet;
};

const findSession = (sessionId, userId) =>
    sessionId && mongoose.isValidObjectId(sessionId)
        ? ChatSession.findOne({ _id: sessionId, userId })
        : null;

const buildHistory = (session) => {

    let recent = (session?.messages || []).slice(-6);

    // History অবশ্যই user দিয়ে শুরু হতে হবে
    while (recent.length > 0 && recent[0].role !== "user") {
        recent = recent.slice(1);
    }

    return recent.map((msg) => ({
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text: msg.text }],
    }));
};

// ========================================
// MAIN CHAT CONTROLLER
// ========================================

const handleChatMessage = async (req, res) => {

    // অ্যাপ থেকে stream: true পাঠালে SSE, না পাঠালে আগের মতো JSON
    const wantsStream = req.body?.stream === true;

    const sendEvent = (data) =>
        res.write(`data: ${JSON.stringify(data)}\n\n`);

    try {

        const userId = req.user?.userId;
        const { message, sessionId } = req.body;

        if (!userId) {
            return res.status(401).json({ error: "Unauthorized user" });
        }

        if (!message) {
            return res.status(400).json({ error: "Message is required" });
        }

        // 1. Session আর Wallet একসাথে লোড
        const todayStr = getDhakaDateString();

        let [session, wallet] = await Promise.all([
            findSession(sessionId, userId),
            getWallet(userId, todayStr),
        ]);

        if (wallet.isBlocked) {
            return res.status(403).json({
                error: "Your account is blocked from using AI tokens.",
                code: "USER_BLOCKED",
            });
        }

        const freeLimit = wallet.dailyFreeTokenLimit || DAILY_FREE_LIMIT;

        const availableFreeBefore = Math.max(
            0,
            freeLimit - (wallet.dailyFreeTokensUsed || 0)
        );

        if (availableFreeBefore + (wallet.paidTokensRemaining || 0) <= 0) {
            return res.status(402).json({
                error: "Daily free tokens and paid tokens are finished. Please buy tokens to continue.",
                code: "TOKEN_LIMIT_EXCEEDED",
                tokenBalance: {
                    dailyFreeLimit: freeLimit,
                    dailyFreeUsed: wallet.dailyFreeTokensUsed,
                    dailyFreeRemaining: 0,
                    paidRemaining: wallet.paidTokensRemaining,
                    totalRemaining: 0,
                    lastResetDate: wallet.lastResetDate,
                },
            });
        }

        // 2. দরকার হলে নতুন session (শেষে একবারই save হবে)
        console.log("A: DB লোড হয়েছে");
        const history = buildHistory(session);

        if (!session) {
            session = new ChatSession({
                userId,
                title: message.length > 30
                    ? message.substring(0, 30) + "..."
                    : message,
                messages: [],
            });
        }

        // 3. Chat তৈরি
        const cachedContent = getReadyCache();

        const chatConfig = {
            thinkingConfig: { thinkingLevel: THINKING_LEVEL },
            ...(cachedContent
                ? { cachedContent: cachedContent.name }
                : { systemInstruction: SYSTEM_PROMPT, tools }),
        };

        let chat = ai.chats.create({
            model: MODEL_NAME,
            history,
            config: chatConfig,
        });

        if (wantsStream) {
            res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
            res.setHeader("Cache-Control", "no-cache, no-transform");
            res.setHeader("X-Accel-Buffering", "no");
            res.flushHeaders();
        }

        // 4. AI কল ও Tool loop
        let totalTokensSpent = 0;
        let replyText = "";
        let payloadData = null;
        let isFreezeSuccess = false;
        // আজকের তারিখ AI-কে জানানো (DB-তে শুধু ইউজারের আসল message সেভ হবে)
        const todayName = new Date().toLocaleDateString("en-US", { weekday: "long", timeZone: "Asia/Dhaka" });
        let nextMessage = `[Today: ${todayName}, ${todayStr}]\n${message}`;

        const sendWithFallback = async (step) => {

            const send = () =>
                wantsStream
                    ? chat.sendMessageStream({ message: nextMessage })
                    : chat.sendMessage({ message: nextMessage });

            try {
                return await callWithRetry(send);
            } catch (error) {

                const timedOut = isTimeoutError(error);

                if (!timedOut && !isBusyError(error)) throw error;

                // শুধু প্রথম step এ মডেল বদলাবে
                if (step !== 0) {
                    // পরের step এ টাইমআউট হলে একই মডেলে আরেকবার
                    if (!timedOut) throw error;
                    console.log("🔁 Timeout retry, step:", step + 1);
                    return await send();
                }

                console.log("⚠️ Fallback model:", FALLBACK_MODEL, error.status);

                chat = ai.chats.create({
                    model: FALLBACK_MODEL,
                    history,
                    config: {
                        thinkingConfig: { thinkingLevel: THINKING_LEVEL },
                        systemInstruction: SYSTEM_PROMPT,
                        tools,
                    },
                });

                return await callWithRetry(send);
            }
        };

        console.log("B: Gemini-কে কল যাচ্ছে, stream:", wantsStream, "cache:", !!cachedContent);

        try {

            for (let step = 0; step <= MAX_TOOL_LOOPS; step++) {

                const startedAt = Date.now();
                const functionCalls = [];
                let stepText = "";
                let usage;

                if (wantsStream) {

                    const stream = await sendWithFallback(step);

                    for await (const chunk of stream) {
                        const text = getTextFromResponse(chunk);

                        if (text) {
                            stepText += text;
                            sendEvent({ text });
                        }

                        if (chunk.functionCalls) {
                            functionCalls.push(...chunk.functionCalls);
                        }

                        if (chunk.usageMetadata) usage = chunk.usageMetadata;
                    }

                    // ইউজার যা দেখেছে সেটাই save হবে
                    replyText += stepText;

                } else {

                    const response = await sendWithFallback(step);

                    stepText = getTextFromResponse(response);
                    functionCalls.push(...(response.functionCalls || []));
                    usage = response.usageMetadata;
                    replyText = stepText;
                }

                totalTokensSpent += usage?.totalTokenCount || 0;

                console.log(
                    `⏱️ Step ${step + 1}: ${Date.now() - startedAt}ms, ` +
                    `tokens ${usage?.totalTokenCount || 0}, ` +
                    `cached ${usage?.cachedContentTokenCount || 0}`
                );

                if (functionCalls.length === 0 || step === MAX_TOOL_LOOPS) break;

                // সব tool একসাথে চলবে
                nextMessage = await Promise.all(
                    functionCalls.map(async (call) => {

                        const toolStartedAt = Date.now();
                        let result;

                        try {
                            result = await executeToolCall(call, userId);
                        } catch (error) {
                            console.error(`Tool failed: ${call.name}`, error.message);
                            result = { success: false, message: "Tool execution failed" };
                        }

                        console.log(`🤖 ${call.name}: ${Date.now() - toolStartedAt}ms`);

                        if (call.name === "freeze_serial" && result?.success === true) {
                            isFreezeSuccess = true;
                            payloadData = result.payload;
                        }

                        return {
                            functionResponse: {
                                id: call.id,
                                name: call.name,
                                response: { output: result },
                            },
                        };
                    })
                );
            }

        } catch (error) {

            // Freeze হয়ে গেলে AI ফেল করলেও ইউজারকে জানাতে হবে
            if (!isFreezeSuccess) throw error;

            console.error("AI failed after freeze:", error.message);

            const fallback =
                "আপনার সিরিয়ালটি ৮ মিনিটের জন্য সাময়িকভাবে সংরক্ষণ করা হয়েছে। " +
                "এটি এখনো চূড়ান্ত বুকিং নয়। ৮ মিনিটের মধ্যে সিরিয়াল বুকিং করুন বাটনে ক্লিক করে " +
                "রোগীর তথ্য দিন এবং পেমেন্ট সম্পন্ন করুন।";

            replyText = fallback;
            if (wantsStream) sendEvent({ text: fallback });
        }

        replyText = replyText.trim();

        if (!replyText) {
            replyText = "কোনো তথ্য পাওয়া যায়নি!";
            if (wantsStream) sendEvent({ text: replyText });
        }

        // 5. Token কাটা ($inc, তাই একসাথে দুই request এলেও হিসাব হারাবে না)
        const fromFree = Math.min(availableFreeBefore, totalTokensSpent);

        const fromPaid = Math.min(
            wallet.paidTokensRemaining || 0,
            totalTokensSpent - fromFree
        );

        session.messages.push(
            { role: "user", text: message },
            {
                role: "model",
                text: replyText,
                isFreezeSuccess,
                payload: payloadData || undefined,
            }
        );

        const [updatedWallet] = await Promise.all([
            UserTokenWallet.findOneAndUpdate(
                { userId },
                {
                    $inc: {
                        dailyFreeTokensUsed: fromFree,
                        paidTokensRemaining: -fromPaid,
                        totalTokensUsedAllTime: totalTokensSpent,
                    },
                },
                { returnDocument: "after" }
            ),
            session.save(),
        ]);

        console.log("C: সেভ হয়েছে, রেসপন্স যাচ্ছে");

        // 6. Final response
        const saved = session.messages[session.messages.length - 1];

        const dailyFreeRemaining = Math.max(
            0,
            freeLimit - (updatedWallet.dailyFreeTokensUsed || 0)
        );

        const paidRemaining = Math.max(
            0,
            updatedWallet.paidTokensRemaining || 0
        );

        const result = {
            success: true,
            sessionId: session._id,
            title: session.title,
            reply: {
                _id: saved._id,
                role: saved.role,
                text: saved.text,
                isFreezeSuccess: saved.isFreezeSuccess,
                payload: saved.payload,
                timestamp: saved.timestamp,
            },
            tokenUsage: {
                spentInThisRequest: totalTokensSpent,
                deductedFromFree: fromFree,
                deductedFromPaid: fromPaid,
            },
            tokenBalance: {
                dailyFreeLimit: freeLimit,
                dailyFreeUsed: updatedWallet.dailyFreeTokensUsed,
                dailyFreeRemaining,
                paidRemaining,
                totalRemaining: dailyFreeRemaining + paidRemaining,
                lastResetDate: updatedWallet.lastResetDate,
            },
        };

        if (wantsStream) {
            sendEvent({ done: true, ...result });
            return res.end();
        }

        return res.status(200).json(result);

    } catch (error) {

        console.error("Error in handleChatMessage:", error);

        const isBusy = isBusyError(error) || isTimeoutError(error);

        const errorMessage = isBusy
            ? "সার্ভার এখন ব্যস্ত আছে। অনুগ্রহ করে একটু পরে আবার চেষ্টা করুন।"
            : "Something went wrong processing your request.";

        if (res.headersSent) {
            sendEvent({ error: errorMessage });
            return res.end();
        }

        return res.status(isBusy ? 503 : 500).json({ error: errorMessage });
    }
};

// ========================================
// EXPORTS
// ========================================

module.exports = {
    tools,
    handleChatMessage
};