require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const cors = require("cors");
const rateLimit = require("express-rate-limit");


const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

app.set("io", io);

app.use(cors());
app.use(express.json());






const limiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute window
  max: 100,
  message: {
    status: 429,
    message: "Anek beshi request asche, doya kore 1 minute por abar chesta korun."
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);










mongoose.connect(process.env.MONGO_URI, {
  maxPoolSize: 50,
  minPoolSize: 10,
  socketTimeoutMS: 45000,
  serverSelectionTimeoutMS: 5000
})
  .then(() => console.log('MongoDB Connected Successfully with High-Concurrency Pool!'))
  .catch((err) => console.log('Database Connection Error: ', err));










// socket 

io.on("connection", (socket) => {

  console.log(`New client connected: ${socket.id}`);

  socket.on("register_admin", (adminId) => {
    if (adminId) {
      socket.join(adminId.toString());
      console.log(`Admin joined room: ${adminId}`);
    }
  });



  socket.on("register_user", (userId) => {
    if (userId) {
      socket.join(userId.toString());
      console.log(`User joined room: ${userId}`);
    }
  });


  socket.on("disconnect", () => {
    console.log(`Client disconnected: ${socket.id}`);
  });


});






// user post api
app.use("/api", require("./routes/authRoutes"));
app.use("/api", require("./routes/dataSaveRoutes"));
app.use("/api", require("./routes/chatRoutes"));
// user get api 
app.use("/api", require("./routes/getChatRoutes"));
// user booking api 
app.use("/api", require("./routes/bookingRoutes"));
// user notification api 
app.use("/api", require("./routes/notificationRoutes"));




// admin api 
app.use("/api/admin", require("./admin/adminRouter/AdminAuthRouter"));
app.use("/api/admin", require("./admin/adminRouter/adminHospitalRouters"));
app.use("/api/admin", require("./admin/adminRouter/adminDoctorRouters"));
app.use("/api/admin", require("./admin/adminRouter/adminSerialRouters"));
app.use("/api/admin", require("./admin/adminRouter/adminDashBoardRouters"));
app.use("/api/admin", require("./admin/adminRouter/adminNotificationRouters"));



// super admin api
app.use("/api/super-admin", require("./super_admin/superAdminRouter/superAdminAuthRoutes"));
app.use("/api/super-admin", require("./super_admin/superAdminRouter/superAdminDashRoutes"));
app.use("/api/super-admin", require("./super_admin/superAdminRouter/superAdminHospitalRouters"));
app.use("/api/super-admin", require("./super_admin/superAdminRouter/superAdminUserRoutes"));
app.use("/api/super-admin", require("./super_admin/superAdminRouter/superAdminSettingRouter"));


server.listen(process.env.PORT, () => {
  console.log(`Server is running on http://localhost:${process.env.PORT}`);
});