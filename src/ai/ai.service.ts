import { Injectable } from '@nestjs/common';
import { AIProvider } from './interfaces/ai-provider.interface';
import { OpenRouterProvider } from './providers/openrouter.provider';

@Injectable()
export class AIService {
  private provider: AIProvider;

  constructor() {
    // Strategy pattern: can be switched via config/env
    this.provider = new OpenRouterProvider();
  }

  async interpretIntent(prompt: string) {
    return this.provider.generateStructuredOutput<{
      moods: string[];
      energy: string;
      activity?: string;
      time?: string;
    }>(
      { prompt },
      {} // Schema would be passed here in real implementation
    );
  }

  async generatePlaylistConcept(prompt: string) {
    return this.provider.generateStructuredOutput<{
      title: string;
      description: string;
      suggestedMoods: string[];
    }>(
      { 
        prompt, 
        systemPrompt: 'You are a cinematic music curator. Generate a playlist concept.' 
      },
      {}
    );
  }

  async rankReelsWithAI(userTasteSummary: string, candidateTracks: Array<{ id: string; title: string; artist: string; mood?: string }>) {
    const prompt = `Given listener taste profile: "${userTasteSummary}", rank and score the following track candidates from 0 to 100 based on how well they match the user's emotional and musical preferences:\n${JSON.stringify(candidateTracks, null, 2)}`;
    try {
      const res = await this.provider.generateStructuredOutput<Array<{ id: string; score: number; reason: string }>>(
        { prompt, systemPrompt: 'You are an advanced AI music recommendation engine. Return JSON array of ranked tracks with id, score, and reason.' },
        {}
      );
      return res;
    } catch {
      return null;
    }
  }
}
