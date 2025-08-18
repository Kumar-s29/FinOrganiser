import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { loadTokens, saveTokens } from './token.store';

@Injectable()
export class AuthService {
  private oAuthClient: OAuth2Client;

  constructor(private config: ConfigService) {
    this.oAuthClient = new google.auth.OAuth2(
      this.config.get<string>('GOOGLE_CLIENT_ID'),
      this.config.get<string>('GOOGLE_CLIENT_SECRET'),
      this.config.get<string>('GOOGLE_REDIRECT_URI'),
    );
    const tokens = loadTokens();
    if (tokens) this.oAuthClient.setCredentials(tokens);
  }

  getAuthUrl(): string {
    const scopes = (this.config.get<string>('SCOPES') || '')
      .split(',')
      .map((s) => s.trim());
    return this.oAuthClient.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: scopes,
    });
  }

  async handleOAuthCallback(code: string) {
    const { tokens } = await this.oAuthClient.getToken(code);
    if (!tokens || !tokens.access_token)
      throw new UnauthorizedException('Invalid OAuth code');
    saveTokens(tokens);
    this.oAuthClient.setCredentials(tokens);
    return { ok: true };
  }
  getClient(): OAuth2Client | undefined {
    const creds = this.oAuthClient.credentials;

    if (!creds || (!creds.access_token && !creds.refresh_token)) {
      console.warn(
        '⚠️ No valid credentials found. Visit /auth/google/url to authorize.',
      );
      return undefined;
    }

    return this.oAuthClient;
  }
}
