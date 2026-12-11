import { Injectable } from '@nestjs/common';

export interface SmartReelItem {
  id: number;
  title: string;
  artist: string;
  movie: string;
  mood: string;
  tags: string[];
}

@Injectable()
export class SmartReelsService {
  private readonly allReels: SmartReelItem[] = [
    { id: 1, title: 'Thottu Thottu', artist: 'Haricharan', movie: 'Kadhal', mood: 'Romantic', tags: ['romantic', 'haricharan'] },
    { id: 2, title: 'Usure Pogudhey', artist: 'A.R. Rahman, Karthik', movie: 'Raavanan', mood: 'Dreamy', tags: ['arr', 'trending'] },
    { id: 3, title: 'Nenjukkul Pe பெய பெய', artist: 'Harris Jayaraj', movie: 'Vaaranam Aayiram', mood: 'Romantic', tags: ['harris', 'classic'] },
    { id: 4, title: 'Pachai Nirame', artist: 'A.R. Rahman', movie: 'Alaipayuthey', mood: 'Chill', tags: ['arr', 'nostalgic'] },
    { id: 5, title: 'Mun Andhi', artist: 'Harris Jayaraj', movie: '7 Arivu', mood: 'Energy', tags: ['harris', 'upbeat'] },
    { id: 6, title: 'Oru Deivam Thandha', artist: 'Ilaiyaraaja', movie: 'Kannathil Muthamittal', mood: 'Peaceful', tags: ['classic', 'ilayaraja'] },
  ];

  private playedHistory: number[] = [];

  getNextSmartReel(currentMood: string, userLikedTags: string[] = []): SmartReelItem {
    let available = this.allReels.filter(
      (reel) => (currentMood === 'All moods' || currentMood === 'all' || reel.mood === currentMood) && !this.playedHistory.includes(reel.id)
    );

    if (available.length === 0) {
      this.playedHistory = [];
      available = this.allReels.filter(
        (reel) => currentMood === 'All moods' || currentMood === 'all' || reel.mood === currentMood
      );
    }

    const scored = available.map((reel) => {
      let score = Math.random() * 50;
      if (reel.tags.some((tag) => userLikedTags.includes(tag))) {
        score += 40;
      }
      return { ...reel, finalScore: score };
    });

    scored.sort((a, b) => b.finalScore - a.finalScore);
    const selected = scored[0] || this.allReels[0];

    this.playedHistory.push(selected.id);
    if (this.playedHistory.length > this.allReels.length / 2) {
      this.playedHistory.shift();
    }

    return selected;
  }
}
