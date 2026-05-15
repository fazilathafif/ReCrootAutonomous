import { Server as HttpServer } from 'http';
import { Server as SocketServer, Socket } from 'socket.io';
import { verifyAccessToken } from '../utils/jwt';

class SocketService {
  private io: SocketServer | null = null;

  init(httpServer: HttpServer): void {
    this.io = new SocketServer(httpServer, {
      cors: {
        origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
        credentials: true,
      },
    });

    // JWT auth on every connection
    this.io.use((socket, next) => {
      const token = socket.handshake.auth?.token as string | undefined;
      if (!token) return next(new Error('Authentication token required'));
      try {
        const payload = verifyAccessToken(token);
        (socket as Socket & { userId: string; role: string }).userId = payload.sub;
        (socket as Socket & { userId: string; role: string }).role = payload.role;
        next();
      } catch {
        next(new Error('Invalid or expired token'));
      }
    });

    this.io.on('connection', (socket) => {
      const s = socket as Socket & { userId: string; role: string };

      // HR admins join the global hr-admin room for compliance alerts + new run notifications
      if (s.role === 'HR_ADMIN') {
        socket.join('hr-admin');
      }

      // Each recruiter joins their personal room
      if (s.role === 'RECRUITER' || s.role === 'HR_ADMIN' || s.role === 'HIRING_MANAGER') {
        socket.join(`recruiter:${s.userId}`);
      }

      // Client subscribes to a specific orchestration run
      socket.on('run:join', ({ runId }: { runId: string }) => {
        if (runId) socket.join(`run:${runId}`);
      });

      socket.on('run:leave', ({ runId }: { runId: string }) => {
        if (runId) socket.leave(`run:${runId}`);
      });

      socket.on('disconnect', () => { /* cleanup handled by socket.io */ });
    });
  }

  broadcastToRun(runId: string, event: string, data: object): void {
    this.io?.to(`run:${runId}`).emit(event, { runId, ...data });
  }

  broadcastGlobal(event: string, data: object): void {
    this.io?.to('hr-admin').emit(event, data);
  }

  broadcastComplianceFlag(runId: string, data: object): void {
    this.io?.to(`run:${runId}`).emit('compliance:flag', { runId, ...data });
    this.io?.to('hr-admin').emit('compliance:flag', { runId, ...data });
  }

  broadcastGateOpened(runId: string, data: object): void {
    this.io?.to(`run:${runId}`).emit('agent:gate:opened', { runId, ...data });
    this.io?.to('hr-admin').emit('agent:gate:opened', { runId, ...data });
  }

  broadcastPhaseChanged(runId: string, oldStatus: string, newStatus: string): void {
    this.io?.to(`run:${runId}`).emit('orchestration:phase:changed', {
      runId,
      oldStatus,
      newStatus,
      timestamp: new Date().toISOString(),
    });
  }

  broadcastRunCompleted(runId: string, data: object): void {
    this.io?.to(`run:${runId}`).emit('orchestration:completed', { runId, ...data });
    this.io?.to('hr-admin').emit('orchestration:completed', { runId, ...data });
  }

  broadcastRunFailed(runId: string, data: object): void {
    this.io?.to(`run:${runId}`).emit('orchestration:failed', { runId, ...data });
    this.io?.to('hr-admin').emit('orchestration:failed', { runId, ...data });
  }

  broadcastNewRun(data: object): void {
    this.io?.to('hr-admin').emit('run:new', data);
  }

  getIo(): SocketServer | null {
    return this.io;
  }
}

export const socketService = new SocketService();
