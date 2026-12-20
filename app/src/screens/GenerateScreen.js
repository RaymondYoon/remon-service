import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Button from '../components/common/Button';
import TabHeader from '../components/common/TabHeader';
import GeneratingPanel from '../components/generate/GeneratingPanel';
import KeywordInput from '../components/generate/KeywordInput';
import OptionGroup from '../components/generate/OptionGroup';
import Section from '../components/generate/Section';
import {
  DEFAULT_ENDING, DEFAULT_GENRE, DEFAULT_TONE, DEFAULT_VIEWPOINT,
  ENDINGS, GENRES, MAX_KEYWORDS, PROTAGONIST_TRAITS, TONES, VIEWPOINTS, toOptions,
} from '../constants/generateOptions';
import { ROUTES } from '../constants/routes';
import useBookGeneration from '../hooks/useBookGeneration';
import useLemon from '../hooks/useLemon';
import { colors, radius } from '../theme';

const GENRE_OPTIONS = toOptions(GENRES);
const TRAIT_OPTIONS = toOptions(PROTAGONIST_TRAITS);

/** 폼 상태 → POST /api/books/generate 요청 본문 (tone·주인공 이름·성격은 배열로 보낸다) */
function buildPayload({ keywords, genre, tone, ending, viewpoint, trait, protagonistName }) {
  const name = protagonistName.trim();
  return {
    keywords,
    genre,
    tone: [tone],
    ending,
    viewpoint,
    protagonistNames: name ? [name] : null,
    protagonistTrait: trait ? [trait] : null,
  };
}

export default function GenerateScreen({ navigation }) {
  const [keywords, setKeywords] = useState([]);
  const [genre, setGenre] = useState(DEFAULT_GENRE);
  const [tone, setTone] = useState(DEFAULT_TONE);
  const [ending, setEnding] = useState(DEFAULT_ENDING);
  const [viewpoint, setViewpoint] = useState(DEFAULT_VIEWPOINT);
  const [trait, setTrait] = useState(null);
  const [protagonistName, setProtagonistName] = useState('');

  const { lemon, reloadLemon } = useLemon();

  const handleDone = useCallback((bookId) => {
    reloadLemon();
    navigation.navigate(ROUTES.READ, { bookId });
  }, [navigation, reloadLemon]);

  const handleFailed = useCallback((message) => {
    reloadLemon(); // 실패 시 서버가 레몬을 환불한다
    Alert.alert('생성 실패', message);
  }, [reloadLemon]);

  const { generating, step, start } = useBookGeneration({ onDone: handleDone, onFailed: handleFailed });

  const handleGenerate = () => {
    if (keywords.length === 0) {
      Alert.alert('알림', '키워드를 1개 이상 입력해주세요.');
      return;
    }
    if (lemon && lemon.lemonCount <= 0) {
      Alert.alert('레몬 부족', '레몬이 없습니다. 내일 다시 시도해주세요.');
      return;
    }
    start(buildPayload({ keywords, genre, tone, ending, viewpoint, trait, protagonistName }));
  };

  return (
    <View style={styles.container}>
      <TabHeader
        emoji="✨"
        title="책 만들기"
        right={lemon && (
          <View style={styles.lemonBadge}>
            <Text style={styles.lemonText}>
              🍋 {lemon.lemonCount}개 · {lemon.usedToday}/{lemon.maxDaily}회
            </Text>
          </View>
        )}
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <KeywordInput keywords={keywords} onChange={setKeywords} max={MAX_KEYWORDS} />

        <OptionGroup label="장르" options={GENRE_OPTIONS} selected={genre} onSelect={setGenre} />
        <OptionGroup label="분위기" options={TONES} selected={tone} onSelect={setTone} />
        <OptionGroup label="결말" options={ENDINGS} selected={ending} onSelect={setEnding} />
        <OptionGroup label="서술 시점" options={VIEWPOINTS} selected={viewpoint} onSelect={setViewpoint} />
        <OptionGroup
          label="주인공 성격 (선택)"
          options={TRAIT_OPTIONS}
          selected={trait}
          onSelect={setTrait}
          allowClear
        />

        <Section label="주인공 이름 (선택)">
          <TextInput
            style={styles.input}
            value={protagonistName}
            onChangeText={setProtagonistName}
            placeholder="비워두면 AI가 결정"
            placeholderTextColor={colors.textMuted}
          />
        </Section>

        {generating ? (
          <GeneratingPanel step={step} />
        ) : (
          <Button
            title="🍋 소설 생성하기"
            size="lg"
            onPress={handleGenerate}
            disabled={keywords.length === 0}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  lemonBadge: {
    backgroundColor: colors.lemonBadge,
    borderRadius: radius.lg,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  lemonText: { fontSize: 12, fontWeight: '600', color: colors.lemonText },
  scroll: { padding: 20, paddingBottom: 48 },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
});
