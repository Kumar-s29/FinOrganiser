import { Controller, Get, Query, Res } from '@nestjs/common';
import { AuthService } from './auth.service';
import express from 'express';

@Controller('auth/google')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Get('url')
  getUrl() {
    return { url: this.auth.getAuthUrl() };
  }

  @Get('callback')
  async callback(@Query('code') code: string, @Res() res: express.Response) {
    await this.auth.handleOAuthCallback(code);
    return res.send('✅ Google OAuth successful. You can now POST /scan');
  }
}
