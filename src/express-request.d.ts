export {};

declare global {
  namespace Express {
    interface Request {
      /** ตั้งค่าโดย JwtAuthGuard หลังตรวจ JWT แล้ว */
      user?: { sub: string; email: string };
    }
  }
}
