import 'dotenv/config';
import http from 'http';
import app, { prisma } from './app';
import { socketService } from './services/socket.service';
import { startWorker, stopWorker } from './workers/agent.worker';

const PORT = parseInt(process.env.PORT || '4000', 10);

async function main() {
  await prisma.$connect();
  console.log('✅ Database connected');

  const server = http.createServer(app);

  // Attach Socket.IO
  socketService.init(server);
  console.log('✅ Socket.IO attached');

  // Start pg-boss agent worker
  await startWorker();

  server.listen(PORT, () => {
    console.log(`🚀 API server running on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

process.on('SIGTERM', async () => {
  await stopWorker();
  await prisma.$disconnect();
  process.exit(0);
});
