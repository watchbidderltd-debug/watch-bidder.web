import { Injectable, InternalServerErrorException } from '@nestjs/common';
import sharp from 'sharp';

const MAX_DIMENSION = 1024;
const MAX_BYTES = 500 * 1024;

const PROMPT = `You are a luxury watch expert. Analyze the watch image(s) and respond ONLY with a single-line minified JSON object — no markdown, no explanation, no newlines, no whitespace outside string values.

Return exactly this shape (minified, all on one line):
{"brand":"...","model":"...","reference":"...","year":"...","aiValuationMin":0,"aiValuationMax":0,"confidence":"high|medium|low"}

Rules:
- Empty string if unknown, integer 0 if cannot estimate
- confidence: "high" "medium" or "low" only
- Output nothing except the JSON object`;

export interface WatchRecognitionResult {
  brand: string;
  model: string;
  reference: string;
  year: string;
  aiValuationMin: number;
  aiValuationMax: number;
  confidence: string;
}

@Injectable()
export class WatchRecognitionService {
  private readonly apiKey = process.env.OPENROUTER_API_KEY;
  private readonly model = 'anthropic/claude-sonnet-4.6';

  async recognise(
    files: Express.Multer.File[],
  ): Promise<WatchRecognitionResult> {
    const imageContents = await Promise.all(
      files.map(async (f) => {
        const { base64, mime } = await this.compress(f);
        return {
          type: 'image_url' as const,
          image_url: { url: `data:${mime};base64,${base64}` },
        };
      }),
    );

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          {
            role: 'user',
            content: [{ type: 'text', text: PROMPT }, ...imageContents],
          },
        ],
        max_tokens: 2000,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error('[WatchRecognition] API error:', err);
      throw new InternalServerErrorException('Watch recognition failed');
    }

    const data = (await res.json()) as {
      choices: { message: { content: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content ?? '';

    return this.parse(raw);
  }

  private async compress(
    file: Express.Multer.File,
  ): Promise<{ base64: string; mime: string }> {
    const img = sharp(file.buffer);
    const meta = await img.metadata();

    const needsResize =
      (meta.width ?? 0) > MAX_DIMENSION || (meta.height ?? 0) > MAX_DIMENSION;
    const needsReencode = file.size > MAX_BYTES;

    if (!needsResize && !needsReencode) {
      return { base64: file.buffer.toString('base64'), mime: file.mimetype };
    }

    const out = await img
      .resize(MAX_DIMENSION, MAX_DIMENSION, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toBuffer();

    return { base64: out.toString('base64'), mime: 'image/jpeg' };
  }

  private parse(raw: string): WatchRecognitionResult {
    const fallback: WatchRecognitionResult = {
      brand: '',
      model: '',
      reference: '',
      year: '',
      aiValuationMin: 0,
      aiValuationMax: 0,
      confidence: 'low',
    };

    try {
      const cleaned = raw.replace(/```json|```/g, '').trim();
      return {
        ...fallback,
        ...(JSON.parse(cleaned) as WatchRecognitionResult),
      };
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        try {
          return {
            ...fallback,
            ...(JSON.parse(match[0]) as WatchRecognitionResult),
          };
        } catch {
          // fall through
        }
      }
      console.error('[WatchRecognition] parse failed, raw:', raw);
      return fallback;
    }
  }
}
