import { io } from "socket.io-client";

console.log("Client script started");

const socket = io("http://localhost:8000");

socket.on("connect", () => {
  socket.emit("hello", "Hello from SiteRelay");
  console.log("Connected To Server:", socket.id);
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
