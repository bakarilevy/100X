import cors from "cors"
import path from "path"
import express from "express"
import { ENV } from "./utils/env.js"
import cookieParser from "cookie-parser"
import authRoutes from "./routes/auth.routes.js"
import accountRoutes from "./routes/account.routes.js"
import predictionRoutes from "./routes/prediction.market.routes.js"
import evmRoutes from "./routes/evm.routes.js"
import { createServer } from 'http';
import { createWebSocketServer } from "./routes/websocket.routes.js"
import { dbClient } from "./utils/db.js"
import { redis } from "./utils/redis.js"
// Service imports
import { getDepositMonitorService } from "./services/deposit.monitor.js"
import { getWithdrawalProcessorService } from "./services/withdrawal.processor.js"
import { getPredictionMarketService } from "./services/prediction.market.js"
import { clearTables, seedDatabase } from "./models/seed.js"


const app = express();
const server = createServer(app);
createWebSocketServer(server);

const __dirname = path.resolve();
const PORT = ENV.PORT || 3030;

// Middlewares
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: ENV.CLIENT_URL, credentials: true }));

// Routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/accounts", accountRoutes);
app.use("/api/v1/blockchain/evm", evmRoutes);
app.use("/api/v1/prediction", predictionRoutes);

// Bundle for Production
if (ENV.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "../frontend/dist")));
    app.get("/{*any}", (req, res) => {
        res.sendFile(path.join(__dirname, "../frontend", "dist", "index.html"));
    });
}

// ---------- Initialize Services ----------
const depositMonitor = await getDepositMonitorService();
const withdrawalProcessor = await getWithdrawalProcessorService();
const predictionMarkets = await getPredictionMarketService();

// Error listeners
depositMonitor.on('error', (err) => console.error('DepositMonitor error:', err));
withdrawalProcessor.on('error', (err) => console.error('WithdrawalProcessor error:', err));

// ---------- Handle Shutdown ----------
async function shutdown() {
  console.log('Shutting down gracefully...');
  server.close(() => console.log('HTTP server closed'));
  // Shutdown services
  depositMonitor.shutdown();
  withdrawalProcessor.shutdown();
  // Close database connection
  await dbClient.end();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// ---------- Start Server ----------
server.listen(PORT, async () => {
  console.log(`Server listening on port: ${PORT}`);
  console.log(`WebSocket server available at ws://localhost:${PORT}`);
  if (dbClient) {
    console.log(`Database connected successfully`);
  }
  if (redis) {
    console.log(`Successfully connected to Redis`);
  }
});