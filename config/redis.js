const { createClient } = require("redis");


const redisClient = createClient({
    url: process.env.REDIS_URL || "redis://localhost:6379",
});




redisClient.on("error", (err) => console.error("❌ Redis Client Error:", err));
redisClient.on("connect", () => console.log("⚡ Connected to Redis Cache Successfully!"));




// Connect to Redis
(async () => {
  try {
    await redisClient.connect();
  } catch (error) {
    console.error("Could not connect to Redis:", error);
  }
})();

module.exports = redisClient;