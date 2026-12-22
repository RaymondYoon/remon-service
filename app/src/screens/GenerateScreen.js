import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../components/common/Button';
import { inputStyle } from '../components/common/FormField';
import LemonBadge from '../components/common/LemonBadge';
import TabHeader from '../components/common/TabHeader';
import GeneratingPanel from '../components/generate/GeneratingPanel';
import KeywordInput from '../components/generate/KeywordInput';
import OptionGroup from '../components/generate/OptionGroup';
import Section from '../components/generate/Section';
import StepCard from '../components/generate/StepCard';
import {
  DEFAULT_ENDING, DEFAULT_GENRE, DEFAULT_TONE, DEFAULT_VIEWPOINT,
  ENDINGS, GENRES, MAX_KEYWORDS, PROTAGONIST_TRAITS, TONES, VIEWPOINTS, toOptions,
} from '../constants/generateOptions';
import { ROUTES } from '../constants/routes';
import useBookGeneration from '../hooks/useBookGeneration';
import useLemon from '../hooks/useLemon';
import { colors, TAB_BAR_SPACE } from '../theme';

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
  const insets = useSafeAreaInsets();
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

  const noLemon = !!lemon && lemon.lemonCount <= 0;

  const handleGenerate = () => {
    if (keywords.length === 0) {
      Alert.alert('알림', '키워드를 1개 이상 입력해주세요.');
      return;
    }
    if (noLemon) {
      Alert.alert('레몬 부족', '레몬이 없습니다. 내일 다시 시도해주세요.');
      return;
    }
    start(buildPayload({ keywords, genre, tone, ending, viewpoint, trait, protagonistName }));
  };

  return (
    <View style={styles.container}>
      <TabHeader
        eyebrow="CREATE"
        title="책 만들기"
        sub="레몬 1개로 단편 소설 한 편"
        right={<LemonBadge lemon={lemon} detail />}
      />

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + TAB_BAR_SPACE }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <StepCard step="01" title="이야기의 씨앗">
          <KeywordInput keywords={keywords} onChange={setKeywords} max={MAX_KEYWORDS} />
          <OptionGroup label="장르" options={GENRE_OPTIONS} selected={genre} onSelect={setGenre} />
        </StepCard>

        <StepCard step="02" title="분위기와 결말">
          <OptionGroup label="분위기" options={TONES} selected={tone} onSelect={setTone} />
          <OptionGroup label="결말" options={ENDINGS} selected={ending} onSelect={setEnding} />
        </StepCard>

        <StepCard step="03" title="등장인물">
          <OptionGroup label="서술 시점" options={VIEWPOINTS} selected={viewpoint} onSelect={setViewpoint} />
          <Section label="주인공 이름" hint="선택">
            <TextInput
              style={styles.input}
              value={protagonistName}
              onChangeText={setProtagonistName}
              placeholder="비워두면 AI가 정해요"
              placeholderTextColor={colors.tabInactive}
            />
          </Section>
          <OptionGroup
            label="주인공 성격"
            hint="선택"
            options={TRAIT_OPTIONS}
            selected={trait}
            onSelect={setTrait}
            allowClear
          />
        </StepCard>

        {generating ? (
          <GeneratingPanel step={step} />
        ) : (
          <View style={styles.submit}>
            <Button
              title="소설 만들기"
              icon="edit-3"
              size="lg"
              onPress={handleGenerate}
              disabled={keywords.length === 0 || noLemon}
            />
            <Text style={styles.submitHint}>
              {noLemon
                ? '오늘 레몬을 다 썼어요. 내일 다시 충전돼요.'
                : keywords.length === 0
                  ? '키워드를 1개 이상 넣어 주세요.'
                  : '만드는 데 1~3분 정도 걸려요.'}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 14 },
  input: { ...inputStyle, backgroundColor: colors.background },
  submit: { gap: 10, marginTop: 4 },
  submitHint: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
});
