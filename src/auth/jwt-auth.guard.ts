import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const auth = req.headers.authorization;
    const token = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    if (!token) {
      throw new UnauthorizedException('ต้องล็อกอิน (ไม่พบโทเค็น)');
    }
    try {
      const payload = await this.jwt.verifyAsync<{
        sub: string;
        email?: string;
      }>(token);
      if (!payload?.sub) {
        throw new UnauthorizedException('โทเค็นไม่ถูกต้อง');
      }
      req.user = { sub: payload.sub, email: payload.email ?? '' };
      return true;
    } catch {
      throw new UnauthorizedException('โทเค็นหมดอายุหรือไม่ถูกต้อง');
    }
  }
}
