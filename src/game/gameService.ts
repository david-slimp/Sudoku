import { Difficulty } from './types';

interface GameRecord {
  gid: string;
  difficulty: Difficulty;
  solution: string;
  puzzle: string;
}

class GameService {
  private games: GameRecord[] = [];
  private loaded = false;
  private loadPromise: Promise<void> | null = null;

  private async loadGames(): Promise<void> {
    if (this.loaded) return;
    if (this.loadPromise) return this.loadPromise;

    console.log('Loading games database...');
    this.loadPromise = (async () => {
      try {
        const dbPath = './data/valid_games.db';
        console.log(`Fetching database from: ${dbPath}`);
        const response = await fetch(dbPath);
        if (!response.ok) {
          throw new Error(`Failed to load games database: ${response.status} ${response.statusText}`);
        }
        const text = await response.text();
        console.log(`Successfully loaded database, ${text.length} characters received`);
        
        this.games = text
          .split('\n')
          .filter(line => line.trim() && line.includes(','))
          .map(line => {
            const [gid, difficulty, solution, puzzle] = line.split(',');
            if (!gid || !difficulty || !solution || !puzzle) {
              console.warn('Skipping malformed game record:', line);
              return null;
            }
            const diff = difficulty.trim();
            // Convert to lowercase for standard difficulties, but keep 'Level-1' as is
            const normalizedDiff = (diff === 'Level-1') ? 'Level-1' : diff.toLowerCase();
            return { 
              gid: gid.trim(), 
              difficulty: normalizedDiff as Difficulty, 
              solution: solution.trim(), 
              puzzle: puzzle.trim() 
            };
          })
          .filter((game): game is GameRecord => game !== null);
          
        console.log(`Loaded ${this.games.length} games from database`);
        this.loaded = true;
      } catch (error) {
        console.error('Failed to load games database:', error);
        this.games = [];
      }
    })();

    return this.loadPromise;
  }

  public async getRandomGame(difficulty: Difficulty): Promise<GameRecord | null> {
    try {
      await this.loadGames();
      console.log(`Looking for games with difficulty: ${difficulty}`);
      const filtered = this.games.filter(game => game.difficulty === difficulty);
      console.log(`Found ${filtered.length} games for difficulty: ${difficulty}`);
      
      if (filtered.length === 0) {
        console.warn(`No games found for difficulty: ${difficulty}`);
        return null;
      }
      
      const randomGame = filtered[Math.floor(Math.random() * filtered.length)];
      console.log(`Selected game with ID: ${randomGame.gid}`);
      return randomGame;
    } catch (error) {
      console.error('Error in getRandomGame:', error);
      return null;
    }
  }

  public async getGameByGid(gid: string): Promise<GameRecord | null> {
    await this.loadGames();
    return this.games.find(game => game.gid === gid) || null;
  }
}

export const gameService = new GameService();
