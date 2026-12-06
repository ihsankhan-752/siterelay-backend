import { io } from "socket.io-client";

console.log("Client script started");

const socket = io("http://localhost:8000", {
  auth: {
    token:
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJfaWQiOiI2YWVlMmEwZjc4MzQzZTZjNDA5MDdmYmMiLCJyb2xlIjoidXNlciIsImVtYWlsIjoidGVzdEBnbWFpbC5jb20iLCJpYXQiOjE3OTY1ODEwNzAsImV4cCI6MTc5NzE4NTg3MH0.T8_oE0CDb2Zi9hE0LZyUjnyeObVkf8GyzynGbWQCX58",
  },
});

socket.on("connect", () => {
  console.log("Connected To Server:", socket.id);

  socket.emit("hello", "Hello from SiteRelay");
});

socket.on("connect_error", (error) => {
  console.log("Connection Error:", error.message);
});

socket.on("disconnect", (reason) => {
  console.log("Disconnected:", reason);
});

socket.on("hello", (message) => {
  console.log(message);
});

socket.on("notification", (message) => {
  console.log("Notification received:", message);
});
