import { STORY_SEEDS, pickStorySeed } from "./storySeeds";
import {
  GENRES, TONES, ENDINGS, PROTAGONIST_TRAITS, MAX_KEYWORDS, MAX_TONES, MAX_TRAITS,
} from "./generateOptions";

const toneValues = TONES.map((t) => t.value);
const endingValues = ENDINGS.map((e) => e.value);

describe("이야기 씨앗", () => {
  test("모든 씨앗은 만들기 화면에서 고를 수 있는 값만 쓴다", () => {
    STORY_SEEDS.forEach((seed) => {
      expect(GENRES).toContain(seed.genre);
      expect(endingValues).toContain(seed.ending);
      expect(seed.tones.length).toBeGreaterThan(0);
      expect(seed.tones.length).toBeLessThanOrEqual(MAX_TONES);
      seed.tones.forEach((tone) => expect(toneValues).toContain(tone));
      expect(seed.traits.length).toBeLessThanOrEqual(MAX_TRAITS);
      seed.traits.forEach((trait) => expect(PROTAGONIST_TRAITS).toContain(trait));
      expect(seed.keywords.length).toBeGreaterThan(0);
      expect(seed.keywords.length).toBeLessThanOrEqual(MAX_KEYWORDS);
      seed.keywords.forEach((keyword) => expect(keyword.length).toBeLessThanOrEqual(20));
      expect(new Set(seed.keywords).size).toBe(seed.keywords.length);
      expect(seed.synopsis.length).toBeGreaterThan(0);
      expect(seed.synopsis.length).toBeLessThanOrEqual(100);
    });
  });

  test("장르마다 씨앗이 하나 이상 있다", () => {
    GENRES.forEach((genre) => {
      expect(STORY_SEEDS.some((seed) => seed.genre === genre)).toBe(true);
    });
  });

  test("방금 뽑은 씨앗은 다시 나오지 않는다", () => {
    const first = STORY_SEEDS[0];
    for (let i = 0; i < 50; i += 1) {
      expect(pickStorySeed(first, () => i / 50)).not.toBe(first);
    }
  });
});
