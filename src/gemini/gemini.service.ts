import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';

@Injectable()
export class GeminiService {
  private model: ReturnType<GoogleGenerativeAI['getGenerativeModel']>;

  constructor(cfg: ConfigService) {
    const key = cfg.get<string>('GEMINI_API_KEY');
    const genAI = new GoogleGenerativeAI(key!);
    // Choose a stable text model; adjust if your org prefers another
    this.model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  }

  async classifyEmail(
    subject: string,
    snippet: string,
  ): Promise<{ isFinancial: boolean; confidence: number }> {
    const prompt = `
You are an assistant that classifies emails as FINANCIAL or NON_FINANCIAL.
FINANCIAL examples: invoices, receipts, bills, payment confirmations, salary slips, tax statements, statements from banks/wallets/cards.
Return strict JSON: {"isFinancial": true/false, "confidence": 0..1}

Subject: ${subject || '(none)'}
Snippet: ${snippet || '(none)'}
    `.trim();

    const res = await this.model.generateContent(prompt);
    const text = res.response.text();
    try {
      const json = JSON.parse(text);
      return {
        isFinancial: Boolean(json.isFinancial),
        confidence: Math.max(0, Math.min(1, Number(json.confidence) || 0)),
      };
    } catch {
      // Fallback: heuristic if model replies non-JSON
      const guess =
        /invoice|receipt|bill|payment|paid|salary|tax|bank|statement/i.test(
          subject + ' ' + snippet,
        );
      return { isFinancial: guess, confidence: 0.5 };
    }
  }
}
