import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

export interface ClockingNotification {
  teacherName: string;
  startTime: string;
  recordedAt: string;
}

/**
 * WebSocket gateway pour les bornes (terminaux).
 * Chaque borne rejoint une room = terminalId pour recevoir les notifications de pointage en temps réel.
 * URL : ws://API_HOST/pointages
 */
@WebSocketGateway({ namespace: '/pointages', cors: true })
export class ClockingGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(ClockingGateway.name);

  @WebSocketServer()
  private server!: Server;

  handleConnection(client: Socket): void {
    this.logger.debug(`Borne connectée : ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.debug(`Borne déconnectée : ${client.id}`);
  }

  /**
   * La borne envoie son terminalId pour rejoindre sa room.
   * Le client émet `join` avec { terminalId: string }.
   */
  @SubscribeMessage('join')
  handleJoin(client: Socket, payload: { terminalId: string }): void {
    if (payload?.terminalId) {
      void client.join(payload.terminalId);
      this.logger.debug(`Borne ${client.id} a rejoint la room ${payload.terminalId}`);
    }
  }

  /**
   * Pousse une notification de pointage vers la room de la borne concernée.
   * Appelé par ClockingService après un pointage réussi.
   */
  notifyTerminal(terminalId: string, notification: ClockingNotification): void {
    this.server.to(terminalId).emit('clocking:success', notification);
    this.logger.debug(`Notification envoyée à la borne ${terminalId}`);
  }
}
