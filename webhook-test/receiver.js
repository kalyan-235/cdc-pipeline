
const http = require("http");

const PORT = process.env.PORT || 6001;

const server = http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/webhook") {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk.toString();
    });

    req.on("end", () => {
      console.log("\nWebhook Event Received:");

      try {
        const event = JSON.parse(body);
        console.log(JSON.stringify(event, null, 2));
      } catch (error) {
        console.log(body);
      }

      res.writeHead(200, {
        "Content-Type": "application/json"
      });

      res.end(JSON.stringify({
        success: true,
        message: "Webhook received successfully"
      }));
    });

    return;
  }

  res.writeHead(404, {
    "Content-Type": "application/json"
  });

  res.end(JSON.stringify({
    success: false,
    message: "Route not found"
  }));
});

server.listen(PORT, () => {
  console.log(`Webhook Receiver running on port ${PORT}`);
});
