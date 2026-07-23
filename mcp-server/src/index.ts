import { startMcpServer } from './server.js';

startMcpServer(Number(process.env.PORT) || 3742);
